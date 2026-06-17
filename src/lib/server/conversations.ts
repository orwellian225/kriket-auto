import { and, eq, inArray } from 'drizzle-orm';
import { db } from './db';
import { buyer, buyerProductType, conversation, message, stockItem } from './db/schema';
import { generateReplyToken, replyAddress } from './email/address';
import { sendEmail } from './email/gateway';

export interface OutreachResult {
	matched: number;
	created: number;
	skipped: number;
}

interface OutreachOptions {
	organizationId: string;
	organizationName: string;
	stockItemId: string;
}

/**
 * Match buyers to a stock item by product type and open a negotiation with each
 * one that doesn't already have a conversation for this item. A templated first
 * email is sent now; Phase 3 replaces the copy with an LLM-drafted message.
 */
export async function startOutreach(opts: OutreachOptions): Promise<OutreachResult> {
	const { organizationId, organizationName, stockItemId } = opts;

	const [item] = await db
		.select()
		.from(stockItem)
		.where(and(eq(stockItem.id, stockItemId), eq(stockItem.organizationId, organizationId)));

	if (!item) throw new Error('Stock item not found');
	if (!item.productTypeId) {
		// No category, nothing to match against.
		return { matched: 0, created: 0, skipped: 0 };
	}

	// Buyers in this org interested in the item's product type.
	const matchedBuyers = await db
		.select({
			id: buyer.id,
			company: buyer.company,
			email: buyer.email,
			contactName: buyer.contactName
		})
		.from(buyer)
		.innerJoin(buyerProductType, eq(buyerProductType.buyerId, buyer.id))
		.where(
			and(
				eq(buyer.organizationId, organizationId),
				eq(buyerProductType.productTypeId, item.productTypeId)
			)
		);

	if (matchedBuyers.length === 0) {
		return { matched: 0, created: 0, skipped: 0 };
	}

	// Skip buyers that already have a conversation for this stock item.
	const existing = await db
		.select({ buyerId: conversation.buyerId })
		.from(conversation)
		.where(
			and(
				eq(conversation.organizationId, organizationId),
				eq(conversation.stockItemId, stockItemId),
				inArray(
					conversation.buyerId,
					matchedBuyers.map((b) => b.id)
				)
			)
		);
	const alreadyContacted = new Set(existing.map((e) => e.buyerId));

	let created = 0;
	for (const b of matchedBuyers) {
		if (alreadyContacted.has(b.id)) continue;

		const token = generateReplyToken();
		const subject = `${item.sku} — availability and pricing`;
		const text = composeOutreach({
			organizationName,
			buyerCompany: b.company,
			contactName: b.contactName,
			sku: item.sku,
			description: item.description,
			quantity: item.quantity,
			price: item.priceStart,
			currency: item.currency
		});

		await db.transaction(async (tx) => {
			const [conv] = await tx
				.insert(conversation)
				.values({
					organizationId,
					stockItemId,
					buyerId: b.id,
					replyToken: token,
					state: 'outreach_sent',
					controller: 'llm',
					currentOffer: item.priceStart,
					subject
				})
				.returning({ id: conversation.id });

			const { messageId } = await sendEmail({
				to: b.email,
				toName: b.contactName,
				replyAddress: replyAddress(token),
				subject,
				text
			});

			await tx.insert(message).values({
				conversationId: conv.id,
				direction: 'outbound',
				author: 'llm',
				emailMessageId: messageId,
				subject,
				bodyText: text
			});
		});

		created++;
	}

	return {
		matched: matchedBuyers.length,
		created,
		skipped: matchedBuyers.length - created
	};
}

interface OutreachCopy {
	organizationName: string;
	buyerCompany: string;
	contactName: string | null;
	sku: string;
	description: string | null;
	quantity: number;
	price: string;
	currency: string;
}

function composeOutreach(c: OutreachCopy): string {
	const greeting = c.contactName ? `Hi ${c.contactName},` : `Hi ${c.buyerCompany} team,`;
	const itemLine = c.description ? `${c.description} (SKU ${c.sku})` : `SKU ${c.sku}`;
	return [
		greeting,
		'',
		`We have ${c.quantity} units of ${itemLine} available and thought ${c.buyerCompany} might be interested.`,
		`Our asking price is ${c.currency} ${Number(c.price).toFixed(2)} per unit, and we're open to discussing volume.`,
		'',
		'Would you like to talk numbers? Just reply to this email.',
		'',
		`Best,`,
		`${c.organizationName}`
	].join('\n');
}
