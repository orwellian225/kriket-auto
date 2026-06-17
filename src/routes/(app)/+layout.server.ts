import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	if (!event.locals.user) {
		return redirect(302, '/login');
	}

	const orgs = await auth.api.listOrganizations({ headers: event.request.headers });
	if (orgs.length === 0) {
		return redirect(302, '/onboarding');
	}

	const activeId = event.locals.session?.activeOrganizationId;
	const activeOrg = orgs.find((o) => o.id === activeId) ?? orgs[0];

	return {
		user: { name: event.locals.user.name, email: event.locals.user.email },
		activeOrg: { id: activeOrg.id, name: activeOrg.name },
		orgs: orgs.map((o) => ({ id: o.id, name: o.name }))
	};
};
