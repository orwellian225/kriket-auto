<svelte:head>
	<title>Stock · Kriket Automation</title>
</svelte:head>

<header class="head">
	<div>
		<h1>Stock</h1>
		<p>Manage dead stock, price floors, and starting prices.</p>
	</div>
	<button class="btn btn-primary" disabled>Add stock</button>
</header>

<section class="card empty">
	<p>No stock yet. Stock upload and management arrives in Phase 1.</p>
</section>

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
	.empty p {
		color: var(--text-muted);
		margin: 0;
	}
</style>
