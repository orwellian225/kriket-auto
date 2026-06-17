<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();

	let mode = $state<'signIn' | 'signUp'>('signIn');
</script>

<svelte:head>
	<title>Sign in · Kriket Automation</title>
</svelte:head>

<main class="auth">
	<section class="card panel">
		<h1>Kriket Automation</h1>
		<p class="sub">
			{mode === 'signIn' ? 'Sign in to your workspace.' : 'Create your account.'}
		</p>

		<form method="post" action={mode === 'signIn' ? '?/signIn' : '?/signUp'} use:enhance>
			{#if mode === 'signUp'}
				<label>
					Name
					<input class="input" name="name" value={form?.name ?? ''} required />
				</label>
			{/if}
			<label>
				Email
				<input class="input" type="email" name="email" value={form?.email ?? ''} required />
			</label>
			<label>
				Password
				<input class="input" type="password" name="password" required />
			</label>

			{#if form?.message}
				<p class="error">{form.message}</p>
			{/if}

			<button class="btn btn-primary" type="submit">
				{mode === 'signIn' ? 'Sign in' : 'Create account'}
			</button>
		</form>

		<p class="switch">
			{#if mode === 'signIn'}
				No account?
				<button type="button" class="link" onclick={() => (mode = 'signUp')}>Register</button>
			{:else}
				Already have an account?
				<button type="button" class="link" onclick={() => (mode = 'signIn')}>Sign in</button>
			{/if}
		</p>
	</section>
</main>

<style>
	.auth {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem;
	}
	.panel {
		width: 100%;
		max-width: 24rem;
	}
	.sub {
		color: var(--text-muted);
		margin-top: -0.25rem;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		margin-top: 1rem;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.error {
		color: var(--danger);
		font-size: 0.875rem;
		margin: 0;
	}
	.switch {
		margin-top: 1rem;
		font-size: 0.875rem;
		color: var(--text-muted);
	}
	.link {
		background: none;
		border: none;
		padding: 0;
		font: inherit;
		font-weight: 600;
		color: var(--primary);
		cursor: pointer;
	}
	.link:hover {
		text-decoration: underline;
	}
</style>
