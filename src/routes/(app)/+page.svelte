<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const stats = $derived([
		{ label: 'Active stock', value: data.stats.activeStock, accent: false },
		{ label: 'Live negotiations', value: data.stats.live, accent: false },
		{ label: 'Awaiting human', value: data.stats.awaiting, accent: data.stats.awaiting > 0 },
		{ label: 'Closed this month', value: data.stats.closed, accent: false }
	]);

	const stateLabels: Record<string, string> = {
		draft: 'Draft',
		outreach_sent: 'Outreach sent',
		negotiating: 'Negotiating',
		awaiting_human: 'Awaiting human',
		closed_won: 'Closed · won',
		closed_lost: 'Closed · lost'
	};

	function when(value: string | Date) {
		return new Date(value).toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<svelte:head>
	<title>Dashboard · Kriket Automation</title>
</svelte:head>

<header class="head">
	<h1>Dashboard</h1>
	<p>Welcome back, {data.user.name.split(' ')[0]}.</p>
</header>

<section class="grid">
	{#each stats as stat (stat.label)}
		<div class="card stat" class:accent={stat.accent}>
			<span class="stat-label">{stat.label}</span>
			<span class="stat-value">{stat.value}</span>
		</div>
	{/each}
</section>

<section class="card recent">
	<h2>Recent conversations</h2>
	{#if data.recent.length === 0}
		<p class="muted">Negotiations will appear here once you upload stock and outreach begins.</p>
	{:else}
		<ul>
			{#each data.recent as c (c.id)}
				<li>
					<a class="who" href="/conversations/{c.id}">{c.company}</a>
					<span class="sku">{c.sku}</span>
					<span class="state state-{c.state}">{stateLabels[c.state] ?? c.state}</span>
					<span class="when">{when(c.updatedAt)}</span>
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
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 1rem;
		margin-bottom: 1.5rem;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.stat.accent {
		border-color: var(--accent);
		background: var(--accent-subtle);
	}
	.stat-label {
		font-size: 0.8rem;
		color: var(--text-muted);
	}
	.stat-value {
		font-size: 1.75rem;
		font-weight: 700;
	}
	.recent h2 {
		font-size: 1.1rem;
		margin-top: 0;
	}
	.muted {
		color: var(--text-muted);
		margin: 0;
	}
	.recent ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.recent li {
		display: grid;
		grid-template-columns: 1fr auto auto auto;
		align-items: center;
		gap: 1rem;
		padding: 0.6rem 0;
		border-top: 1px solid var(--border);
		font-size: 0.9rem;
	}
	.recent li:first-child {
		border-top: none;
	}
	.who {
		font-weight: 600;
	}
	.sku {
		color: var(--text-muted);
	}
	.when {
		color: var(--text-muted);
		font-size: 0.8rem;
		white-space: nowrap;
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
</style>
