import { redirect, type RequestEvent } from '@sveltejs/kit';
import { auth } from './auth';

export interface OrgContext {
	userId: string;
	organizationId: string;
	organizationName: string;
}

/**
 * Resolve the signed-in user and their active organization for a request.
 * Redirects to /login or /onboarding when prerequisites are missing, so page
 * loads and actions can call this and trust the returned ids.
 */
export async function requireOrgContext(event: RequestEvent): Promise<OrgContext> {
	if (!event.locals.user) {
		throw redirect(302, '/login');
	}

	const orgs = await auth.api.listOrganizations({ headers: event.request.headers });
	if (orgs.length === 0) {
		throw redirect(302, '/onboarding');
	}

	const activeId = event.locals.session?.activeOrganizationId;
	const active = orgs.find((o) => o.id === activeId) ?? orgs[0];

	return { userId: event.locals.user.id, organizationId: active.id, organizationName: active.name };
}
