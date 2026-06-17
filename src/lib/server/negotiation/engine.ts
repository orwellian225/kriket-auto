import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { conversation, message } from '../db/schema';
import { replyAddress } from '../email/address';
import { sendEmail } from '../email/gateway';
import { decideTurn } from './decider';
import { detectHandoff } from './handoff';
import type { TurnContext, TurnDecision } from './types';

const TERMINAL_STATES = new Set(['awaiting_human', 'closed_won', 'closed_lost']);

async function loadConversation(conversationId: string) {
	return db.query.conversation.findFirst({
		where: eq(conversation.id, conversationId),
		with: {
			buyer: { columns: { company: true, email: true, contactName: true } },
			stockItem: {
				columns: {
					sku: true,
					description: true,
					quantity: true,
					currency: true,
					priceFloor: true,
					priceStart: true
				}
			},
			messages: { orderBy: asc(message.createdAt) }
		}
	});
}

type LoadedConversation = NonNullable<Awaited<ReturnType<typeof loadConversation>>>;

function buildContext(conv: LoadedConversation, organizationName: string): TurnContext {
	return {
		organizationName,
		buyerCompany: conv.buyer.company,
		contactName: conv.buyer.contactName,
		sku: conv.stockItem.sku,
		description: conv.stockItem.description,
		quantity: conv.stockItem.quantity,
		currency: conv.stockItem.currency,
		priceFloor: Number(conv.stockItem.priceFloor),
		priceStart: Number(conv.stockItem.priceStart),
		currentOffer: conv.currentOffer === null ? null : Number(conv.currentOffer),
		history: conv.messages
			.filter((m) => m.bodyText)
			.map((m) => ({
				role: m.direction === 'inbound' ? ('buyer' as const) : ('assistant' as const),
				text: m.bodyText as string
			}))
	};
}

/** Apply the hard price floor to whatever offer the decision proposes. */
function clampOffer(
	decision: TurnDecision,
	floor: number,
	currentOffer: number | null
): number | null {
	if (decision.newOffer === null) return currentOffer;
	return Math.max(decision.newOffer, floor);
}

/**
 * Draft (but do not persist) the opening outreach message for a fresh
 * conversation. Used by the outreach flow so the first email shares the
 * negotiator's voice. Returns the message body and the offer it implies.
 */
export async function draftOpening(
	ctx: Omit<TurnContext, 'history'>
): Promise<{ message: string; offer: number }> {
	const decision = await decideTurn({ ...ctx, history: [] });
	const offer = Math.max(decision.newOffer ?? ctx.priceStart, ctx.priceFloor);
	return { message: decision.message, offer };
}

/**
 * Run one negotiation turn for a conversation: enforce the guardrails, ask the
 * decider for a move, and either send a reply or escalate to a human.
 */
export async function runNegotiationTurn(conversationId: string): Promise<void> {
	const conv = await loadConversation(conversationId);
	if (!conv) return;

	// A human is driving, or the conversation is already finished — stay out.
	if (conv.controller === 'human') return;
	if (TERMINAL_STATES.has(conv.state)) return;

	const lastInbound = [...conv.messages].reverse().find((m) => m.direction === 'inbound');

	// Hard guardrail: a PO/Invoice on the table means a human takes over.
	if (detectHandoff(lastInbound?.bodyText)) {
		await escalate(conv.id);
		return;
	}

	// We need org name for copy; fetch it lazily from the org table.
	const organizationName = await orgName(conv.organizationId);
	const ctx = buildContext(conv, organizationName);

	const decision = await decideTurn(ctx);

	if (decision.action === 'escalate') {
		await escalate(conv.id);
		return;
	}

	const offer = clampOffer(decision, ctx.priceFloor, ctx.currentOffer);
	const subject = conv.subject ?? `Re: ${conv.stockItem.sku}`;
	const lastWithId = [...conv.messages].reverse().find((m) => m.emailMessageId);

	const { messageId } = await sendEmail({
		to: conv.buyer.email,
		toName: conv.buyer.contactName,
		replyAddress: replyAddress(conv.replyToken),
		subject,
		text: decision.message,
		inReplyTo: lastWithId?.emailMessageId ?? null,
		references: lastWithId?.emailMessageId ?? null
	});

	await db.transaction(async (tx) => {
		await tx.insert(message).values({
			conversationId: conv.id,
			direction: 'outbound',
			author: 'llm',
			emailMessageId: messageId,
			subject,
			bodyText: decision.message
		});
		await tx
			.update(conversation)
			.set({
				state: 'negotiating',
				currentOffer: offer === null ? null : offer.toFixed(2)
			})
			.where(eq(conversation.id, conv.id));
	});
}

async function escalate(conversationId: string): Promise<void> {
	await db
		.update(conversation)
		.set({ state: 'awaiting_human' })
		.where(eq(conversation.id, conversationId));
}

async function orgName(organizationId: string): Promise<string> {
	const row = await db.query.organization.findFirst({
		where: (o, { eq: eqq }) => eqq(o.id, organizationId),
		columns: { name: true }
	});
	return row?.name ?? 'our team';
}
