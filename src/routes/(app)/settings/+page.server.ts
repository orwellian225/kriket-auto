import { fail } from '@sveltejs/kit';
import { and, eq, asc } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { productType } from '$lib/server/db/schema';
import { requireOrgContext } from '$lib/server/context';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { organizationId } = await requireOrgContext(event);

	const productTypes = await db
		.select()
		.from(productType)
		.where(eq(productType.organizationId, organizationId))
		.orderBy(asc(productType.name));

	return { productTypes };
};

export const actions: Actions = {
	createProductType: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const name = data.get('name')?.toString().trim() ?? '';

		if (!name) {
			return fail(400, { message: 'Name is required' });
		}

		try {
			await db.insert(productType).values({ organizationId, name });
		} catch {
			return fail(400, { message: `"${name}" already exists` });
		}

		return { success: true };
	},

	deleteProductType: async (event) => {
		const { organizationId } = await requireOrgContext(event);
		const data = await event.request.formData();
		const id = data.get('id')?.toString() ?? '';

		await db
			.delete(productType)
			.where(and(eq(productType.id, id), eq(productType.organizationId, organizationId)));

		return { success: true };
	}
};
