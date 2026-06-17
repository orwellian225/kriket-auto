import { fail } from '@sveltejs/kit';
import { and, eq, asc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { buyer, buyerProductType, productType } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);

	const [buyers, productTypes] = await Promise.all([
		db.query.buyer.findMany({
			where: eq(buyer.organizationId, organizationId),
			orderBy: asc(buyer.company),
			with: { productTypes: { with: { productType: true } } }
		}),
		db
			.select()
			.from(productType)
			.where(eq(productType.organizationId, organizationId))
			.orderBy(asc(productType.name))
	]);

	return {
		buyers: buyers.map((b) => ({
			id: b.id,
			company: b.company,
			contactName: b.contactName,
			email: b.email,
			productTypes: b.productTypes.map((link) => ({
				id: link.productType.id,
				name: link.productType.name
			}))
		})),
		productTypes
	};
};

export const actions: Actions = {
	createBuyer: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const company = data.get('company')?.toString().trim() ?? '';
		const email = data.get('email')?.toString().trim() ?? '';
		const contactName = data.get('contactName')?.toString().trim() || null;
		const productTypeIds = data.getAll('productTypeIds').map((v) => v.toString());

		if (!company || !email) {
			return fail(400, { message: 'Company and email are required', company, email });
		}

		try {
			await db.transaction(async (tx) => {
				const [created] = await tx
					.insert(buyer)
					.values({ organizationId, company, email, contactName })
					.returning({ id: buyer.id });

				if (productTypeIds.length > 0) {
					// Only link product types that belong to this org.
					const owned = await tx
						.select({ id: productType.id })
						.from(productType)
						.where(eq(productType.organizationId, organizationId));
					const ownedIds = new Set(owned.map((o) => o.id));
					const links = productTypeIds
						.filter((id) => ownedIds.has(id))
						.map((productTypeId) => ({ buyerId: created.id, productTypeId }));
					if (links.length > 0) {
						await tx.insert(buyerProductType).values(links);
					}
				}
			});
		} catch {
			return fail(400, { message: `A buyer with email "${email}" already exists`, company, email });
		}

		return { success: true };
	},

	deleteBuyer: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const id = data.get('id')?.toString() ?? '';

		await db.delete(buyer).where(and(eq(buyer.id, id), eq(buyer.organizationId, organizationId)));

		return { success: true };
	}
};
