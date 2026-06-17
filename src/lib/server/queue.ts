import { PgBoss } from 'pg-boss';
import { env } from '$env/dynamic/private';
import { runNegotiationTurn } from './negotiation/engine';

export const NEGOTIATION_QUEUE = 'negotiation-turn';

interface TurnJob {
	conversationId: string;
}

let bossPromise: Promise<PgBoss> | null = null;

/**
 * Start (once) a pg-boss instance backed by the app's Postgres and register the
 * in-process negotiation worker. Colocated with the web server so it shares the
 * SvelteKit module context; still a durable, retried queue decoupled from the
 * request that enqueues it.
 */
async function init(): Promise<PgBoss> {
	const boss = new PgBoss({ connectionString: env.DATABASE_URL });
	boss.on('error', (err) => console.error('[pg-boss]', err));
	await boss.start();
	await boss.createQueue(NEGOTIATION_QUEUE);

	await boss.work<TurnJob>(NEGOTIATION_QUEUE, async ([job]) => {
		await runNegotiationTurn(job.data.conversationId);
	});

	return boss;
}

export function getBoss(): Promise<PgBoss> {
	if (!bossPromise) bossPromise = init();
	return bossPromise;
}

/**
 * Queue a negotiation turn. The singleton key collapses duplicate enqueues for
 * the same conversation while one is still pending.
 */
export async function enqueueNegotiationTurn(conversationId: string): Promise<void> {
	const boss = await getBoss();
	await boss.send(
		NEGOTIATION_QUEUE,
		{ conversationId },
		{ singletonKey: conversationId, retryLimit: 2, retryBackoff: true }
	);
}
