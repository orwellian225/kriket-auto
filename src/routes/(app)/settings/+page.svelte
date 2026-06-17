<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Settings · Kriket Automation</title>
</svelte:head>

<header class="head">
	<h1>Settings</h1>
	<p>Product types categorise your stock and tell us which buyers to match.</p>
</header>

<section class="card">
	<h2>Product types</h2>

	<form method="post" action="?/createProductType" use:enhance class="add">
		<input class="input" name="name" placeholder="e.g. Footwear, Electronics" required />
		<button class="btn btn-primary" type="submit">Add</button>
	</form>
	{#if form?.message}
		<p class="error">{form.message}</p>
	{/if}

	{#if data.productTypes.length === 0}
		<p class="muted">No product types yet. Add your first above.</p>
	{:else}
		<ul class="list">
			{#each data.productTypes as pt (pt.id)}
				<li>
					<span>{pt.name}</span>
					<form method="post" action="?/deleteProductType" use:enhance>
						<input type="hidden" name="id" value={pt.id} />
						<button class="btn-text" type="submit" aria-label="Delete {pt.name}">Remove</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.head {
		margin-bottom: 1.5rem;
	}
	.head p {
		color: var(--text-muted);
		margin: 0;
	}
	.card {
		max-width: 38rem;
	}
	.card h2 {
		font-size: 1.1rem;
		margin-top: 0;
	}
	.add {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}
	.error {
		color: var(--danger);
		font-size: 0.875rem;
		margin: 0.25rem 0 0;
	}
	.muted {
		color: var(--text-muted);
	}
	.list {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	.list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.6rem 0;
		border-top: 1px solid var(--border);
	}
	.btn-text {
		background: none;
		border: none;
		font: inherit;
		color: var(--danger);
		cursor: pointer;
		padding: 0;
	}
	.btn-text:hover {
		text-decoration: underline;
	}
</style>
