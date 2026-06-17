<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let showForm = $state(false);

	const v = $derived((form?.values ?? {}) as Record<string, string>);

	function money(amount: string, currency: string) {
		const n = Number(amount);
		try {
			return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n);
		} catch {
			return `${currency} ${n.toFixed(2)}`;
		}
	}

	const statusActions: Record<string, { label: string; next: string }> = {
		draft: { label: 'Activate', next: 'active' },
		active: { label: 'Pause', next: 'paused' },
		paused: { label: 'Activate', next: 'active' }
	};
</script>

<svelte:head>
	<title>Stock · Kriket Automation</title>
</svelte:head>

<header class="head">
	<div>
		<h1>Stock</h1>
		<p>Manage dead stock, price floors, and starting prices.</p>
	</div>
	<button class="btn btn-primary" onclick={() => (showForm = !showForm)}>
		{showForm ? 'Cancel' : 'Add stock'}
	</button>
</header>

{#if form?.outreach}
	<p class="banner">{form.outreach}</p>
{:else if form?.message && !showForm}
	<p class="banner banner-error">{form.message}</p>
{/if}

{#if showForm}
	<section class="card form-card">
		<form method="post" action="?/createStock" use:enhance>
			<div class="grid">
				<label>
					SKU
					<input class="input" name="sku" value={v.sku ?? ''} required />
				</label>
				<label>
					Product type
					<select class="input" name="productTypeId" value={v.productTypeId ?? ''}>
						<option value="">— None —</option>
						{#each data.productTypes as pt (pt.id)}
							<option value={pt.id}>{pt.name}</option>
						{/each}
					</select>
				</label>
				<label>
					Quantity
					<input
						class="input"
						type="number"
						name="quantity"
						min="0"
						step="1"
						value={v.quantity ?? '0'}
						required
					/>
				</label>
				<label>
					Currency
					<input class="input" name="currency" maxlength="3" value={v.currency ?? 'USD'} />
				</label>
				<label>
					Price floor
					<input
						class="input"
						type="number"
						name="priceFloor"
						min="0"
						step="0.01"
						value={v.priceFloor ?? ''}
						required
					/>
				</label>
				<label>
					Starting price
					<input
						class="input"
						type="number"
						name="priceStart"
						min="0"
						step="0.01"
						value={v.priceStart ?? ''}
						required
					/>
				</label>
			</div>

			<label class="block">
				Description <span class="optional">(optional)</span>
				<input class="input" name="description" value={v.description ?? ''} />
			</label>

			<label class="block">
				Custom fields <span class="optional">(optional JSON, e.g. {'{ "condition": "new" }'})</span>
				<textarea class="input" name="custom" rows="3" placeholder={'{ }'}
					>{v.custom ?? ''}</textarea
				>
			</label>

			{#if form?.message}
				<p class="error">{form.message}</p>
			{/if}

			<button class="btn btn-primary" type="submit">Save stock</button>
		</form>
	</section>
{/if}

{#if data.items.length === 0}
	<section class="card empty">
		<p>No stock yet. Add an item to start matching buyers and negotiating.</p>
	</section>
{:else}
	<section class="card table-card">
		<table>
			<thead>
				<tr>
					<th>SKU</th>
					<th>Product type</th>
					<th class="num">Qty</th>
					<th class="num">Floor</th>
					<th class="num">Start</th>
					<th>Status</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each data.items as item (item.id)}
					<tr>
						<td class="strong">{item.sku}</td>
						<td>{item.productType?.name ?? '—'}</td>
						<td class="num">{item.quantity}</td>
						<td class="num">{money(item.priceFloor, item.currency)}</td>
						<td class="num">{money(item.priceStart, item.currency)}</td>
						<td><span class="status status-{item.status}">{item.status}</span></td>
						<td class="right">
							<div class="row-actions">
								{#if item.status === 'active'}
									<form method="post" action="?/startOutreach" use:enhance>
										<input type="hidden" name="id" value={item.id} />
										<button class="btn-text primary" type="submit">Start outreach</button>
									</form>
								{/if}
								{#if statusActions[item.status]}
									<form method="post" action="?/setStatus" use:enhance>
										<input type="hidden" name="id" value={item.id} />
										<input type="hidden" name="status" value={statusActions[item.status].next} />
										<button class="btn-text primary" type="submit">
											{statusActions[item.status].label}
										</button>
									</form>
								{/if}
								<form method="post" action="?/deleteStock" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<button class="btn-text" type="submit" aria-label="Delete {item.sku}"
										>Remove</button
									>
								</form>
							</div>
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
	.banner {
		margin: 0 0 1.5rem;
		padding: 0.7rem 1rem;
		border-radius: var(--radius-md);
		background: var(--primary-subtle);
		color: var(--primary);
		font-weight: 600;
		font-size: 0.9rem;
	}
	.banner-error {
		background: var(--accent-subtle);
		color: var(--accent);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 1rem;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	label.block {
		margin-top: 1rem;
	}
	.optional {
		font-weight: 400;
		color: var(--text-muted);
	}
	textarea {
		resize: vertical;
		font-family: var(--font-mono);
		font-size: 0.85rem;
	}
	.error {
		color: var(--danger);
		font-size: 0.875rem;
		margin: 0.75rem 0;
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
		white-space: nowrap;
	}
	.num {
		text-align: right;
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
	.row-actions {
		display: inline-flex;
		gap: 0.85rem;
		justify-content: flex-end;
	}
	.status {
		text-transform: capitalize;
		font-size: 0.78rem;
		font-weight: 600;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--text-muted);
	}
	.status-active {
		background: var(--primary-subtle);
		color: var(--primary);
	}
	.status-sold {
		background: var(--accent-subtle);
		color: var(--accent);
	}
	.btn-text {
		background: none;
		border: none;
		font: inherit;
		color: var(--danger);
		cursor: pointer;
		padding: 0;
	}
	.btn-text.primary {
		color: var(--primary);
	}
	.btn-text:hover {
		text-decoration: underline;
	}
</style>
