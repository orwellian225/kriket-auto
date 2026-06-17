<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Create your workspace · Kriket Automation</title>
</svelte:head>

<main class="auth">
	<section class="card panel">
		<h1>Create your workspace</h1>
		<p class="sub">Your stock, buyers, and negotiations live inside a workspace.</p>

		<form method="post" action="?/create" use:enhance>
			<label>
				Workspace name
				<input
					class="input"
					name="name"
					value={form?.name ?? ''}
					placeholder="Acme Trading"
					required
				/>
			</label>

			{#if form?.message}
				<p class="error">{form.message}</p>
			{/if}

			<button class="btn btn-primary" type="submit">Create workspace</button>
		</form>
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
		max-width: 26rem;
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
</style>
