<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { signOut } from '$lib/auth-client';
	import { theme } from '$lib/theme.svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();

	const nav = [
		{ href: '/', label: 'Dashboard', icon: '◉' },
		{ href: '/stock', label: 'Stock', icon: '▦' },
		{ href: '/buyers', label: 'Buyers', icon: '◈' },
		{ href: '/conversations', label: 'Conversations', icon: '✉' },
		{ href: '/settings', label: 'Settings', icon: '⚙' }
	];

	function isActive(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}

	async function handleSignOut() {
		await signOut();
		await goto('/login');
	}
</script>

<div class="app">
	<aside class="sidebar">
		<div class="brand">
			<span class="mark">KA</span>
			<span class="name">Kriket</span>
		</div>

		<nav>
			{#each nav as item (item.href)}
				<a href={item.href} class="nav-item" class:active={isActive(item.href)}>
					<span class="icon" aria-hidden="true">{item.icon}</span>
					{item.label}
				</a>
			{/each}
		</nav>

		<div class="org card">
			<span class="org-label">Workspace</span>
			<span class="org-name">{data.activeOrg.name}</span>
		</div>
	</aside>

	<div class="main">
		<header class="topbar">
			<div class="spacer"></div>
			<button class="btn icon-btn" onclick={() => theme.toggle()} title="Toggle theme">
				{theme.current === 'dark' ? '☀' : '☾'}
			</button>
			<div class="user">
				<span class="user-name">{data.user.name}</span>
				<button class="btn" onclick={handleSignOut}>Sign out</button>
			</div>
		</header>

		<main class="content">
			{@render children()}
		</main>
	</div>
</div>

<style>
	.app {
		display: grid;
		grid-template-columns: 16rem 1fr;
		min-height: 100dvh;
	}
	.sidebar {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		padding: 1.25rem;
		background: var(--surface);
		border-right: 1px solid var(--border);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 700;
		font-size: 1.1rem;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: var(--radius-md);
		background: var(--primary);
		color: var(--primary-fg);
		font-size: 0.8rem;
	}
	nav {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.nav-item {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.55rem 0.7rem;
		border-radius: var(--radius-md);
		color: var(--text-muted);
		font-weight: 600;
	}
	.nav-item:hover {
		background: var(--surface-2);
		color: var(--text);
		text-decoration: none;
	}
	.nav-item.active {
		background: var(--primary-subtle);
		color: var(--primary);
	}
	.icon {
		width: 1.25rem;
		text-align: center;
	}
	.org {
		margin-top: auto;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.75rem;
	}
	.org-label {
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--text-muted);
	}
	.org-name {
		font-weight: 600;
	}
	.main {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.topbar {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.85rem 1.5rem;
		border-bottom: 1px solid var(--border);
		background: var(--surface);
	}
	.spacer {
		flex: 1;
	}
	.icon-btn {
		padding: 0.5rem 0.6rem;
	}
	.user {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.user-name {
		font-weight: 600;
		font-size: 0.9rem;
	}
	.content {
		padding: 1.5rem;
	}
</style>
