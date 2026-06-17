<script lang="ts">
	import type { LayoutData } from './$types';

	let { data }: { data: LayoutData } = $props();

	// Placeholder metrics — wired to real data in Phase 1/4.
	const stats = [
		{ label: 'Active stock', value: '—', accent: false },
		{ label: 'Live negotiations', value: '—', accent: false },
		{ label: 'Awaiting human', value: '—', accent: true },
		{ label: 'Closed this month', value: '—', accent: false }
	];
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

<section class="card empty">
	<h2>Recent conversations</h2>
	<p>Negotiations will appear here once you upload stock and outreach begins.</p>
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
	.empty h2 {
		font-size: 1.1rem;
	}
	.empty p {
		color: var(--text-muted);
		margin: 0;
	}
</style>
