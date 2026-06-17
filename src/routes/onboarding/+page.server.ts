import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) {
		return redirect(302, '/login');
	}
	// Already a member of an org? Skip onboarding.
	const orgs = await auth.api.listOrganizations({ headers: event.request.headers });
	if (orgs.length > 0) {
		return redirect(302, '/');
	}
	return {};
};

function slugify(name: string) {
	return name
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 48);
}

export const actions: Actions = {
	create: async (event) => {
		const data = await event.request.formData();
		const name = data.get('name')?.toString().trim() ?? '';
		if (!name) {
			return fail(400, { name: '', message: 'Workspace name is required' });
		}

		const slug = `${slugify(name) || 'workspace'}-${Math.random().toString(36).slice(2, 7)}`;

		try {
			const org = await auth.api.createOrganization({
				body: { name, slug },
				headers: event.request.headers
			});
			if (org) {
				await auth.api.setActiveOrganization({
					body: { organizationId: org.id },
					headers: event.request.headers
				});
			}
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { name, message: error.message || 'Could not create workspace' });
			}
			return fail(500, { name, message: 'Unexpected error' });
		}

		return redirect(302, '/');
	}
};
