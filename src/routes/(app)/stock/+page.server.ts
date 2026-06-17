import { fail } from '@sveltejs/kit';
import { and, eq, asc, desc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { stockItem, productType } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import { startOutreach } from '$lib/server/conversations';
import type { Actions, PageServerLoad } from './$types';

const STATUSES = ['draft', 'active', 'paused', 'sold', 'archived'] as const;

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);

	const [items, productTypes] = await Promise.all([
		db.query.stockItem.findMany({
			where: eq(stockItem.organizationId, organizationId),
			orderBy: desc(stockItem.createdAt),
			with: { productType: { columns: { id: true, name: true } } }
		}),
		db
			.select()
			.from(productType)
			.where(eq(productType.organizationId, organizationId))
			.orderBy(asc(productType.name))
	]);

	return { items, productTypes };
};

function parsePrice(value: string): number | null {
	const n = Number(value);
	return Number.isFinite(n) && n >= 0 ? n : null;
}

export const actions: Actions = {
	createStock: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();

		const sku = data.get('sku')?.toString().trim() ?? '';
		const description = data.get('description')?.toString().trim() || null;
		const productTypeId = data.get('productTypeId')?.toString() || null;
		const quantity = Number(data.get('quantity'));
		const priceFloor = parsePrice(data.get('priceFloor')?.toString() ?? '');
		const priceStart = parsePrice(data.get('priceStart')?.toString() ?? '');
		const currency = data.get('currency')?.toString().trim().toUpperCase() || 'USD';
		const customRaw = data.get('custom')?.toString().trim() ?? '';

		const values = Object.fromEntries(data) as Record<string, string>;

		if (!sku) return fail(400, { message: 'SKU is required', values });
		if (!Number.isInteger(quantity) || quantity < 0)
			return fail(400, { message: 'Quantity must be a non-negative whole number', values });
		if (priceFloor === null || priceStart === null)
			return fail(400, { message: 'Prices must be non-negative numbers', values });
		if (priceFloor > priceStart)
			return fail(400, { message: 'Price floor cannot exceed the starting price', values });

		let custom: Record<string, unknown> = {};
		if (customRaw) {
			try {
				const parsed = JSON.parse(customRaw);
				if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
					throw new Error('not an object');
				}
				custom = parsed;
			} catch {
				return fail(400, { message: 'Custom fields must be a valid JSON object', values });
			}
		}

		try {
			await db.insert(stockItem).values({
				organizationId,
				sku,
				description,
				productTypeId: productTypeId || null,
				quantity,
				priceFloor: priceFloor.toFixed(2),
				priceStart: priceStart.toFixed(2),
				currency,
				custom
			});
		} catch {
			return fail(400, { message: `SKU "${sku}" already exists`, values });
		}

		return { success: true };
	},

	setStatus: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const id = data.get('id')?.toString() ?? '';
		const status = data.get('status')?.toString() ?? '';

		if (!STATUSES.includes(status as (typeof STATUSES)[number])) {
			return fail(400, { message: 'Invalid status' });
		}

		await db
			.update(stockItem)
			.set({ status })
			.where(and(eq(stockItem.id, id), eq(stockItem.organizationId, organizationId)));

		return { success: true };
	},

	deleteStock: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const id = data.get('id')?.toString() ?? '';

		await db
			.delete(stockItem)
			.where(and(eq(stockItem.id, id), eq(stockItem.organizationId, organizationId)));

		return { success: true };
	},

	startOutreach: async (event) => {
		const { organizationId, organizationName } = await requireOrgContext(event);
		const data = await event.request.formData();
		const id = data.get('id')?.toString() ?? '';

		try {
			const result = await startOutreach({ organizationId, organizationName, stockItemId: id });
			if (result.matched === 0) {
				return fail(400, {
					message: 'No buyers match this item — set a product type and tag buyers with it first.'
				});
			}
			return {
				success: true,
				outreach: `Opened ${result.created} new conversation(s)${
					result.skipped ? `, skipped ${result.skipped} already contacted` : ''
				}.`
			};
		} catch {
			return fail(500, { message: 'Could not start outreach' });
		}
	}
};
