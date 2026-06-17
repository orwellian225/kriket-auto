import { json, type RequestHandler } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { conversation, message } from '$lib/server/db/schema';
import { tokenFromAddress } from '$lib/server/email/address';
import { enqueueNegotiationTurn } from '$lib/server/queue';

/** Postmark inbound webhook payload (only the fields we use). */
interface InboundPayload {
	MailboxHash?: string;
	From?: string;
	FromName?: string;
	OriginalRecipient?: string;
	ToFull?: { Email: string; Name?: string; MailboxHash?: string }[];
	Subject?: string;
	TextBody?: string;
	StrippedTextReply?: string;
	HtmlBody?: string;
	MessageID?: string;
	Headers?: { Name: string; Value: string }[];
}

function authorized(request: Request, url: URL): boolean {
	const secret = env.INBOUND_WEBHOOK_SECRET;
	if (!secret) {
		console.warn('[inbound] INBOUND_WEBHOOK_SECRET is unset — accepting unauthenticated webhook');
		return true;
	}
	if (url.searchParams.get('token') === secret) return true;

	const auth = request.headers.get('authorization');
	if (auth?.startsWith('Basic ')) {
		const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
		const password = decoded.slice(decoded.indexOf(':') + 1);
		if (password === secret) return true;
	}
	return false;
}

function resolveToken(payload: InboundPayload): string | null {
	if (payload.MailboxHash) return payload.MailboxHash;
	const fromOriginal = tokenFromAddress(payload.OriginalRecipient);
	if (fromOriginal) return fromOriginal;
	for (const to of payload.ToFull ?? []) {
		if (to.MailboxHash) return to.MailboxHash;
		const t = tokenFromAddress(to.Email);
		if (t) return t;
	}
	return null;
}

function headerValue(payload: InboundPayload, name: string): string | null {
	const lower = name.toLowerCase();
	return payload.Headers?.find((h) => h.Name.toLowerCase() === lower)?.Value ?? null;
}

export const POST: RequestHandler = async ({ request, url }) => {
	if (!authorized(request, url)) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	let payload: InboundPayload;
	try {
		payload = (await request.json()) as InboundPayload;
	} catch {
		return json({ error: 'invalid payload' }, { status: 400 });
	}

	const token = resolveToken(payload);
	if (!token) {
		// Nothing to route to — ack so Postmark doesn't retry.
		return json({ ignored: 'no token' });
	}

	const [conv] = await db.select().from(conversation).where(eq(conversation.replyToken, token));
	if (!conv) {
		return json({ ignored: 'unknown conversation' });
	}

	const emailMessageId = payload.MessageID ?? null;

	// Idempotency: skip if we've already stored this email.
	if (emailMessageId) {
		const [existing] = await db
			.select({ id: message.id })
			.from(message)
			.where(and(eq(message.conversationId, conv.id), eq(message.emailMessageId, emailMessageId)));
		if (existing) {
			return json({ ok: true, deduped: true });
		}
	}

	const bodyText = payload.StrippedTextReply || payload.TextBody || '';

	await db.transaction(async (tx) => {
		await tx.insert(message).values({
			conversationId: conv.id,
			direction: 'inbound',
			author: 'buyer',
			emailMessageId,
			inReplyTo: headerValue(payload, 'In-Reply-To'),
			subject: payload.Subject ?? null,
			bodyText,
			bodyHtml: payload.HtmlBody ?? null
		});

		// A buyer reply moves the negotiation forward unless a human has taken
		// over or it's already terminal.
		if (conv.state === 'outreach_sent' || conv.state === 'draft') {
			await tx
				.update(conversation)
				.set({ state: 'negotiating' })
				.where(eq(conversation.id, conv.id));
		}
	});

	// Let the assistant respond, unless a human has taken control or the
	// conversation is already closed. The worker runs the turn out of band.
	const dormant = conv.state === 'closed_won' || conv.state === 'closed_lost';
	if (conv.controller === 'llm' && !dormant) {
		await enqueueNegotiationTurn(conv.id);
	}

	return json({ ok: true });
};
