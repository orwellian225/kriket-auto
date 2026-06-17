<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const conv = $derived(data.conversation);

	// Poll for buyer replies and assistant turns that arrive out of band.
	onMount(() => {
		const id = setInterval(() => invalidate('app:conversation'), 4000);
		return () => clearInterval(id);
	});

	const stateLabels: Record<string, string> = {
		draft: 'Draft',
		outreach_sent: 'Outreach sent',
		negotiating: 'Negotiating',
		awaiting_human: 'Awaiting human',
		closed_won: 'Closed · won',
		closed_lost: 'Closed · lost'
	};

	function authorLabel(author: string) {
		if (author === 'buyer') return conv.buyer.company;
		if (author === 'user') return 'You';
		return 'Assistant';
	}

	function time(value: string | Date) {
		return new Date(value).toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<svelte:head>
	<title>{conv.buyer.company} · Conversations</title>
</svelte:head>

<a class="back" href="/conversations">← All conversations</a>

<header class="head card">
	<div>
		<h1>{conv.buyer.company}</h1>
		<p class="meta">
			{conv.stockItem?.sku ?? '—'} · {conv.buyer.email}
		</p>
	</div>
	<div class="badges">
		<span class="state state-{conv.state}">{stateLabels[conv.state] ?? conv.state}</span>
		<span class="controller" class:human={conv.controller === 'human'}>
			{conv.controller === 'human' ? 'You have control' : 'Assistant has control'}
		</span>
		{#if conv.controller === 'human'}
			<form method="post" action="?/handBack" use:enhance>
				<button class="btn ctrl-btn" type="submit">Hand back to assistant</button>
			</form>
		{:else}
			<form method="post" action="?/takeOver" use:enhance>
				<button class="btn ctrl-btn" type="submit">Take over</button>
			</form>
		{/if}
	</div>
</header>

<section class="thread">
	{#each conv.messages as m (m.id)}
		<article class="msg" class:out={m.direction === 'outbound'}>
			<div class="bubble">
				<div class="msg-head">
					<span class="author">{authorLabel(m.author)}</span>
					<span class="when">{time(m.createdAt)}</span>
				</div>
				<p class="body">{m.bodyText}</p>
			</div>
		</article>
	{:else}
		<p class="empty">No messages yet.</p>
	{/each}
</section>

<form class="composer card" method="post" action="?/sendReply" use:enhance>
	<textarea
		class="input"
		name="body"
		rows="3"
		placeholder="Write a reply to {conv.buyer.company}…"
		required></textarea>
	<div class="composer-foot">
		{#if form?.message}
			<span class="error">{form.message}</span>
		{:else if form?.success}
			<span class="ok">Sent.</span>
		{:else}
			<span class="hint">Sending takes over the negotiation from the assistant.</span>
		{/if}
		<button class="btn btn-primary" type="submit">Send reply</button>
	</div>
</form>

<style>
	.back {
		display: inline-block;
		margin-bottom: 1rem;
		font-size: 0.875rem;
		color: var(--text-muted);
	}
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}
	.head h1 {
		margin: 0;
	}
	.meta {
		color: var(--text-muted);
		margin: 0.25rem 0 0;
		font-size: 0.9rem;
	}
	.badges {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.4rem;
	}
	.thread {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		margin-bottom: 1.5rem;
	}
	.msg {
		display: flex;
		justify-content: flex-start;
	}
	.msg.out {
		justify-content: flex-end;
	}
	.bubble {
		max-width: 38rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: 0.75rem 1rem;
		box-shadow: var(--shadow-sm);
	}
	.msg.out .bubble {
		background: var(--primary-subtle);
		border-color: transparent;
	}
	.msg-head {
		display: flex;
		gap: 0.75rem;
		justify-content: space-between;
		align-items: baseline;
		margin-bottom: 0.35rem;
	}
	.author {
		font-weight: 600;
		font-size: 0.85rem;
	}
	.when {
		font-size: 0.75rem;
		color: var(--text-muted);
	}
	.body {
		margin: 0;
		white-space: pre-wrap;
		font-size: 0.92rem;
	}
	.empty {
		color: var(--text-muted);
	}
	.composer {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.composer textarea {
		resize: vertical;
	}
	.composer-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.hint {
		font-size: 0.8rem;
		color: var(--text-muted);
	}
	.error {
		font-size: 0.85rem;
		color: var(--danger);
	}
	.ok {
		font-size: 0.85rem;
		color: var(--success);
		font-weight: 600;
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
	.controller {
		font-size: 0.8rem;
		color: var(--text-muted);
	}
	.controller.human {
		color: var(--accent);
		font-weight: 600;
	}
	.ctrl-btn {
		padding: 0.3rem 0.6rem;
		font-size: 0.8rem;
	}
</style>
