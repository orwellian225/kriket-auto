<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const stateLabels: Record<string, string> = {
		draft: 'Draft',
		outreach_sent: 'Outreach sent',
		negotiating: 'Negotiating',
		awaiting_human: 'Awaiting human',
		closed_won: 'Closed · won',
		closed_lost: 'Closed · lost'
	};

	function money(amount: string | null, currency: string) {
		if (amount === null) return '—';
		const n = Number(amount);
		try {
			return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n);
		} catch {
			return `${currency} ${n.toFixed(2)}`;
		}
	}
</script>

<svelte:head>
	<title>Conversations · Kriket Automation</title>
</svelte:head>

<header class="head">
	<h1>Conversations</h1>
	<p>Every live negotiation. Jump in and take over from the assistant at any time.</p>
</header>

{#if data.conversations.length === 0}
	<section class="card empty">
		<p>No conversations yet. Activate a stock item and start outreach to open negotiations.</p>
	</section>
{:else}
	<section class="card table-card">
		<table>
			<thead>
				<tr>
					<th>Buyer</th>
					<th>Stock</th>
					<th>State</th>
					<th>Handled by</th>
					<th class="num">Current offer</th>
				</tr>
			</thead>
			<tbody>
				{#each data.conversations as c (c.id)}
					<tr>
						<td>
							<a class="link" href="/conversations/{c.id}">{c.company}</a>
							{#if c.subject}<span class="subject">{c.subject}</span>{/if}
						</td>
						<td>{c.sku}</td>
						<td><span class="state state-{c.state}">{stateLabels[c.state] ?? c.state}</span></td>
						<td>
							<span class="controller" class:human={c.controller === 'human'}>
								{c.controller === 'human' ? 'You' : 'Assistant'}
							</span>
						</td>
						<td class="num">{money(c.currentOffer, c.currency)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}

<style>
	.head {
		margin-bottom: 1.5rem;
	}
	.head p {
		color: var(--text-muted);
		margin: 0;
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
		vertical-align: top;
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
	.link {
		font-weight: 600;
	}
	.subject {
		display: block;
		color: var(--text-muted);
		font-size: 0.8rem;
	}
	.state {
		font-size: 0.78rem;
		font-weight: 600;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--text-muted);
		white-space: nowrap;
	}
	.state-negotiating {
		background: var(--primary-subtle);
		color: var(--primary);
	}
	.state-awaiting_human {
		background: var(--accent-subtle);
		color: var(--accent);
	}
	.state-closed_won {
		background: color-mix(in srgb, var(--success) 16%, transparent);
		color: var(--success);
	}
	.controller {
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.controller.human {
		color: var(--accent);
		font-weight: 600;
	}
</style>
