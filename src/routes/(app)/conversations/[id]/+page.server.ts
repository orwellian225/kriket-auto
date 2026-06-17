import { error, fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { conversation, message } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import { replyAddress } from '$lib/server/email/address';
import { sendEmail } from '$lib/server/email/gateway';
import { enqueueNegotiationTurn } from '$lib/server/queue';
import type { Actions, PageServerLoad } from './$types';

async function loadConversation(organizationId: string, id: string) {
	return db.query.conversation.findFirst({
		where: and(eq(conversation.id, id), eq(conversation.organizationId, organizationId)),
		with: {
			buyer: { columns: { company: true, email: true, contactName: true } },
			stockItem: { columns: { sku: true, currency: true, priceFloor: true, priceStart: true } },
			messages: { orderBy: asc(message.createdAt) }
		}
	});
}

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);
	// Lets the client re-fetch this load on a timer to pick up buyer replies and
	// assistant turns that land out of band.
	event.depends('app:conversation');
	const conv = await loadConversation(organizationId, event.params.id);
	if (!conv) error(404, 'Conversation not found');

	return {
		conversation: {
			id: conv.id,
			state: conv.state,
			controller: conv.controller,
			subject: conv.subject,
			currentOffer: conv.currentOffer,
			replyAddress: replyAddress(conv.replyToken),
			buyer: conv.buyer,
			stockItem: conv.stockItem,
			messages: conv.messages.map((m) => ({
				id: m.id,
				direction: m.direction,
				author: m.author,
				bodyText: m.bodyText,
				createdAt: m.createdAt
			}))
		}
	};
};

export const actions: Actions = {
	sendReply: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const conv = await loadConversation(organizationId, event.params.id);
		if (!conv) error(404, 'Conversation not found');

		const data = await event.request.formData();
		const body = data.get('body')?.toString().trim() ?? '';
		if (!body) return fail(400, { message: 'Message cannot be empty' });

		// Thread against the most recent email we have a Message-ID for.
		const lastWithId = [...conv.messages].reverse().find((m) => m.emailMessageId);
		const subject = conv.subject ?? `Re: ${conv.stockItem?.sku ?? 'your enquiry'}`;

		const { messageId } = await sendEmail({
			to: conv.buyer.email,
			toName: conv.buyer.contactName,
			replyAddress: replyAddress(conv.replyToken),
			subject,
			text: body,
			inReplyTo: lastWithId?.emailMessageId ?? null,
			references: lastWithId?.emailMessageId ?? null
		});

		await db.transaction(async (tx) => {
			await tx.insert(message).values({
				conversationId: conv.id,
				direction: 'outbound',
				author: 'user',
				emailMessageId: messageId,
				subject,
				bodyText: body
			});
			// A human stepping in takes control from the assistant.
			await tx
				.update(conversation)
				.set({ controller: 'human' })
				.where(eq(conversation.id, conv.id));
		});

		return { success: true };
	},

	takeOver: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		await db
			.update(conversation)
			.set({ controller: 'human' })
			.where(
				and(eq(conversation.id, event.params.id), eq(conversation.organizationId, organizationId))
			);
		return { success: true };
	},

	handBack: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const conv = await loadConversation(organizationId, event.params.id);
		if (!conv) error(404, 'Conversation not found');

		// Return control to the assistant. If it was escalated or the buyer is
		// waiting on a reply, resume negotiating and queue the next turn.
		const lastInbound = [...conv.messages].reverse().find((m) => m.direction === 'inbound');
		const lastMessage = conv.messages.at(-1);
		const resumable = conv.state !== 'closed_won' && conv.state !== 'closed_lost';

		await db
			.update(conversation)
			.set({ controller: 'llm', state: resumable ? 'negotiating' : conv.state })
			.where(eq(conversation.id, conv.id));

		if (resumable && lastInbound && lastMessage?.direction === 'inbound') {
			await enqueueNegotiationTurn(conv.id);
		}
		return { success: true };
	}
};
