import { env } from '$env/dynamic/private';

export interface SendEmailInput {
	to: string;
	toName?: string | null;
	/** Display name for the From address; the address itself is the reply address. */
	fromName?: string;
	/** The conversation reply address — used as both From and Reply-To. */
	replyAddress: string;
	subject: string;
	text: string;
	html?: string;
	/** Message-ID of the email we're replying to, for threading. */
	inReplyTo?: string | null;
	references?: string | null;
}

export interface SendEmailResult {
	messageId: string;
}

const POSTMARK_ENDPOINT = 'https://api.postmarkapp.com/email';

function formatAddress(name: string | null | undefined, address: string): string {
	return name ? `${name} <${address}>` : address;
}

/**
 * Send an email through Postmark. When POSTMARK_SERVER_TOKEN is unset (local
 * development) the message is logged and a synthetic Message-ID returned, so the
 * full negotiation flow can be exercised without a live email account.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
	const token = env.POSTMARK_SERVER_TOKEN;
	const fromName = input.fromName || env.EMAIL_FROM_NAME || 'Kriket Automation';
	const from = formatAddress(fromName, input.replyAddress);

	const headers: { Name: string; Value: string }[] = [];
	if (input.inReplyTo) headers.push({ Name: 'In-Reply-To', Value: input.inReplyTo });
	if (input.references) headers.push({ Name: 'References', Value: input.references });

	if (!token) {
		const syntheticId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
		console.info(
			`[email:dev] (no POSTMARK_SERVER_TOKEN) would send:\n` +
				`  From: ${from}\n  To: ${formatAddress(input.toName, input.to)}\n` +
				`  Reply-To: ${input.replyAddress}\n  Subject: ${input.subject}\n` +
				(input.inReplyTo ? `  In-Reply-To: ${input.inReplyTo}\n` : '') +
				`  ---\n${input.text}\n`
		);
		return { messageId: syntheticId };
	}

	const res = await fetch(POSTMARK_ENDPOINT, {
		method: 'POST',
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			'X-Postmark-Server-Token': token
		},
		body: JSON.stringify({
			From: from,
			To: formatAddress(input.toName, input.to),
			ReplyTo: input.replyAddress,
			Subject: input.subject,
			TextBody: input.text,
			HtmlBody: input.html,
			MessageStream: 'outbound',
			Headers: headers
		})
	});

	if (!res.ok) {
		const detail = await res.text();
		throw new Error(`Postmark send failed (${res.status}): ${detail}`);
	}

	const data = (await res.json()) as { MessageID: string };
	// Postmark returns a bare id; format it as a real Message-ID for threading.
	const messageId = data.MessageID.includes('@') ? data.MessageID : `<${data.MessageID}@mtasv.net>`;
	return { messageId };
}
