// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

// Infer user/session types from the configured auth instance so plugin fields
// (e.g. the organization plugin's activeOrganizationId) are included.
type Auth = typeof import('$lib/server/auth').auth;

declare global {
	namespace App {
		interface Locals {
			user?: Auth['$Infer']['Session']['user'];
			session?: Auth['$Infer']['Session']['session'];
		}

		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
