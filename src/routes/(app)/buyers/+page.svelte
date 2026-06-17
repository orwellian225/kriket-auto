<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let showForm = $state(false);
</script>

<svelte:head>
	<title>Buyers · Kriket Automation</title>
</svelte:head>

<header class="head">
	<div>
		<h1>Buyers</h1>
		<p>Your directory of potential buyers, matched to stock by product type.</p>
	</div>
	<button class="btn btn-primary" onclick={() => (showForm = !showForm)}>
		{showForm ? 'Cancel' : 'Add buyer'}
	</button>
</header>

{#if showForm}
	<section class="card form-card">
		{#if data.productTypes.length === 0}
			<p class="muted">
				Add at least one <a href="/settings">product type</a> first so buyers can be matched to stock.
			</p>
		{/if}
		<form method="post" action="?/createBuyer" use:enhance>
			<div class="grid">
				<label>
					Company
					<input class="input" name="company" value={form?.company ?? ''} required />
				</label>
				<label>
					Email
					<input class="input" type="email" name="email" value={form?.email ?? ''} required />
				</label>
				<label>
					Contact name <span class="optional">(optional)</span>
					<input class="input" name="contactName" />
				</label>
			</div>

			{#if data.productTypes.length > 0}
				<fieldset>
					<legend>Interested in</legend>
					<div class="checks">
						{#each data.productTypes as pt (pt.id)}
							<label class="check">
								<input type="checkbox" name="productTypeIds" value={pt.id} />
								{pt.name}
							</label>
						{/each}
					</div>
				</fieldset>
			{/if}

			{#if form?.message}
				<p class="error">{form.message}</p>
			{/if}

			<button class="btn btn-primary" type="submit">Save buyer</button>
		</form>
	</section>
{/if}

{#if data.buyers.length === 0}
	<section class="card empty">
		<p>No buyers yet. Add buyers to build your matching directory.</p>
	</section>
{:else}
	<section class="card table-card">
		<table>
			<thead>
				<tr>
					<th>Company</th>
					<th>Contact</th>
					<th>Email</th>
					<th>Product types</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each data.buyers as b (b.id)}
					<tr>
						<td class="strong">{b.company}</td>
						<td>{b.contactName ?? '—'}</td>
						<td>{b.email}</td>
						<td>
							{#if b.productTypes.length === 0}
								<span class="muted">—</span>
							{:else}
								<span class="tags">
									{#each b.productTypes as pt (pt.id)}
										<span class="tag">{pt.name}</span>
									{/each}
								</span>
							{/if}
						</td>
						<td class="right">
							<form method="post" action="?/deleteBuyer" use:enhance>
								<input type="hidden" name="id" value={b.id} />
								<button class="btn-text" type="submit" aria-label="Delete {b.company}"
									>Remove</button
								>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}
	.head p {
		color: var(--text-muted);
		margin: 0;
	}
	.form-card {
		margin-bottom: 1.5rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1rem;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.optional {
		font-weight: 400;
		color: var(--text-muted);
	}
	fieldset {
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		margin: 1rem 0;
		padding: 0.75rem 1rem;
	}
	legend {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text-muted);
		padding: 0 0.4rem;
	}
	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.check {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 500;
	}
	.error {
		color: var(--danger);
		font-size: 0.875rem;
		margin: 0 0 0.75rem;
	}
	.muted {
		color: var(--text-muted);
	}
	.empty p {
		color: var(--text-muted);
		margin: 0;
	}
	.table-card {
		padding: 0;
		overflow: hidden;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.75rem 1rem;
	}
	thead th {
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--text-muted);
		border-bottom: 1px solid var(--border);
	}
	tbody tr + tr td {
		border-top: 1px solid var(--border);
	}
	.strong {
		font-weight: 600;
	}
	.right {
		text-align: right;
	}
	.tags {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.tag {
		background: var(--primary-subtle);
		color: var(--primary);
		border-radius: 999px;
		padding: 0.1rem 0.55rem;
		font-size: 0.78rem;
		font-weight: 600;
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
