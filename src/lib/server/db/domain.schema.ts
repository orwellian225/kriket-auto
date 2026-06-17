import { relations } from 'drizzle-orm';
import {
	pgTable,
	uuid,
	text,
	integer,
	numeric,
	timestamp,
	jsonb,
	primaryKey,
	index,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { organization } from './auth.schema';

/**
 * All domain tables are scoped to an organization (workspace). The
 * `organizationId` column references the Better Auth organization table and
 * every query must filter by it for tenant isolation.
 */

export const productType = pgTable(
	'product_type',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('product_type_org_idx').on(t.organizationId),
		uniqueIndex('product_type_org_name_uidx').on(t.organizationId, t.name)
	]
);

export const buyer = pgTable(
	'buyer',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		company: text('company').notNull(),
		contactName: text('contact_name'),
		email: text('email').notNull(),
		notes: text('notes'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [
		index('buyer_org_idx').on(t.organizationId),
		uniqueIndex('buyer_org_email_uidx').on(t.organizationId, t.email)
	]
);

/** Which product types a buyer is interested in — the stock→buyer matching key. */
export const buyerProductType = pgTable(
	'buyer_product_type',
	{
		buyerId: uuid('buyer_id')
			.notNull()
			.references(() => buyer.id, { onDelete: 'cascade' }),
		productTypeId: uuid('product_type_id')
			.notNull()
			.references(() => productType.id, { onDelete: 'cascade' })
	},
	(t) => [
		primaryKey({ columns: [t.buyerId, t.productTypeId] }),
		index('buyer_product_type_product_idx').on(t.productTypeId)
	]
);

export const stockItem = pgTable(
	'stock_item',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		productTypeId: uuid('product_type_id').references(() => productType.id, {
			onDelete: 'set null'
		}),
		sku: text('sku').notNull(),
		description: text('description'),
		quantity: integer('quantity').notNull().default(0),
		priceFloor: numeric('price_floor', { precision: 12, scale: 2 }).notNull(),
		priceStart: numeric('price_start', { precision: 12, scale: 2 }).notNull(),
		currency: text('currency').notNull().default('USD'),
		// draft | active | paused | sold | archived
		status: text('status').notNull().default('draft'),
		// Company-dependent fields live here so the model stays flexible.
		custom: jsonb('custom').notNull().default({}),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [
		index('stock_item_org_idx').on(t.organizationId),
		index('stock_item_product_idx').on(t.productTypeId),
		uniqueIndex('stock_item_org_sku_uidx').on(t.organizationId, t.sku)
	]
);

export const conversation = pgTable(
	'conversation',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: text('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		stockItemId: uuid('stock_item_id')
			.notNull()
			.references(() => stockItem.id, { onDelete: 'cascade' }),
		buyerId: uuid('buyer_id')
			.notNull()
			.references(() => buyer.id, { onDelete: 'cascade' }),
		// Unique token used to build the per-conversation inbound reply address.
		replyToken: text('reply_token').notNull(),
		// draft | outreach_sent | negotiating | awaiting_human | closed_won | closed_lost
		state: text('state').notNull().default('draft'),
		// llm | human
		controller: text('controller').notNull().default('llm'),
		currentOffer: numeric('current_offer', { precision: 12, scale: 2 }),
		subject: text('subject'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [
		index('conversation_org_idx').on(t.organizationId),
		index('conversation_stock_idx').on(t.stockItemId),
		index('conversation_buyer_idx').on(t.buyerId),
		uniqueIndex('conversation_reply_token_uidx').on(t.replyToken)
	]
);

export const message = pgTable(
	'message',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		conversationId: uuid('conversation_id')
			.notNull()
			.references(() => conversation.id, { onDelete: 'cascade' }),
		// inbound | outbound
		direction: text('direction').notNull(),
		// llm | user | buyer
		author: text('author').notNull(),
		// Email Message-ID — used to dedupe inbound webhooks.
		emailMessageId: text('email_message_id'),
		inReplyTo: text('in_reply_to'),
		subject: text('subject'),
		bodyText: text('body_text'),
		bodyHtml: text('body_html'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('message_conversation_idx').on(t.conversationId),
		uniqueIndex('message_email_message_id_uidx').on(t.emailMessageId)
	]
);

export const document = pgTable(
	'document',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		conversationId: uuid('conversation_id')
			.notNull()
			.references(() => conversation.id, { onDelete: 'cascade' }),
		// po | invoice
		type: text('type').notNull(),
		// pending | confirmed | rejected
		status: text('status').notNull().default('pending'),
		fileRef: text('file_ref'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [index('document_conversation_idx').on(t.conversationId)]
);

// ── Relations ────────────────────────────────────────────────────────────────

export const productTypeRelations = relations(productType, ({ many }) => ({
	buyers: many(buyerProductType),
	stockItems: many(stockItem)
}));

export const buyerRelations = relations(buyer, ({ many }) => ({
	productTypes: many(buyerProductType),
	conversations: many(conversation)
}));

export const buyerProductTypeRelations = relations(buyerProductType, ({ one }) => ({
	buyer: one(buyer, { fields: [buyerProductType.buyerId], references: [buyer.id] }),
	productType: one(productType, {
		fields: [buyerProductType.productTypeId],
		references: [productType.id]
	})
}));

export const stockItemRelations = relations(stockItem, ({ one, many }) => ({
	productType: one(productType, {
		fields: [stockItem.productTypeId],
		references: [productType.id]
	}),
	conversations: many(conversation)
}));

export const conversationRelations = relations(conversation, ({ one, many }) => ({
	stockItem: one(stockItem, {
		fields: [conversation.stockItemId],
		references: [stockItem.id]
	}),
	buyer: one(buyer, { fields: [conversation.buyerId], references: [buyer.id] }),
	messages: many(message),
	documents: many(document)
}));

export const messageRelations = relations(message, ({ one }) => ({
	conversation: one(conversation, {
		fields: [message.conversationId],
		references: [conversation.id]
	})
}));

export const documentRelations = relations(document, ({ one }) => ({
	conversation: one(conversation, {
		fields: [document.conversationId],
		references: [conversation.id]
	})
}));
