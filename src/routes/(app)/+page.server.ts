import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { conversation, stockItem } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);

	const monthStart = new Date();
	monthStart.setDate(1);
	monthStart.setHours(0, 0, 0, 0);

	const orgConv = eq(conversation.organizationId, organizationId);

	const [activeStock, live, awaiting, closed, recent] = await Promise.all([
		db
			.select({ n: count() })
			.from(stockItem)
			.where(and(eq(stockItem.organizationId, organizationId), eq(stockItem.status, 'active'))),
		db
			.select({ n: count() })
			.from(conversation)
			.where(and(orgConv, inArray(conversation.state, ['outreach_sent', 'negotiating']))),
		db
			.select({ n: count() })
			.from(conversation)
			.where(and(orgConv, eq(conversation.state, 'awaiting_human'))),
		db
			.select({ n: count() })
			.from(conversation)
			.where(
				and(
					orgConv,
					inArray(conversation.state, ['closed_won', 'closed_lost']),
					gte(conversation.updatedAt, monthStart)
				)
			),
		db.query.conversation.findMany({
			where: orgConv,
			orderBy: desc(conversation.updatedAt),
			limit: 5,
			with: {
				buyer: { columns: { company: true } },
				stockItem: { columns: { sku: true } }
			}
		})
	]);

	return {
		stats: {
			activeStock: activeStock[0].n,
			live: live[0].n,
			awaiting: awaiting[0].n,
			closed: closed[0].n
		},
		recent: recent.map((c) => ({
			id: c.id,
			state: c.state,
			company: c.buyer?.company ?? '—',
			sku: c.stockItem?.sku ?? '—',
			updatedAt: c.updatedAt
		}))
	};
};
