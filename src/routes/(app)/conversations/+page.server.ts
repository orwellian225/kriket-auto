import { desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { conversation } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);

	const rows = await db.query.conversation.findMany({
		where: eq(conversation.organizationId, organizationId),
		orderBy: desc(conversation.updatedAt),
		with: {
			stockItem: { columns: { sku: true, currency: true } },
			buyer: { columns: { company: true } }
		}
	});

	return {
		conversations: rows.map((c) => ({
			id: c.id,
			state: c.state,
			controller: c.controller,
			subject: c.subject,
			currentOffer: c.currentOffer,
			currency: c.stockItem?.currency ?? 'USD',
			sku: c.stockItem?.sku ?? '—',
			company: c.buyer?.company ?? '—',
			updatedAt: c.updatedAt
		}))
	};
};
