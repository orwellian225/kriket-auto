import Anthropic from '@anthropic-ai/sdk';
import { env } from '$env/dynamic/private';
import type { TurnContext, TurnDecision } from './types';

/**
 * Decide the next negotiation move. When ANTHROPIC_API_KEY is set this calls
 * Claude; otherwise it runs a deterministic local stub so the whole flow works
 * end to end without any API usage or billing. Switching modes needs no code
 * change — just set the key.
 */
export async function decideTurn(ctx: TurnContext): Promise<TurnDecision> {
	const key = env.ANTHROPIC_API_KEY;
	return key ? claudeDecision(ctx, key) : stubDecision(ctx);
}

export function usingRealModel(): boolean {
	return Boolean(env.ANTHROPIC_API_KEY);
}

// ── Claude ───────────────────────────────────────────────────────────────────

const NEGOTIATE_TOOL: Anthropic.Tool = {
	name: 'negotiate',
	description:
		'Record your next move in the negotiation: either reply to the buyer or escalate to a human.',
	input_schema: {
		type: 'object',
		properties: {
			action: {
				type: 'string',
				enum: ['reply', 'escalate'],
				description: 'reply to send an email to the buyer; escalate to hand off to a human.'
			},
			message: {
				type: 'string',
				description: 'The plain-text email body to send to the buyer when action is "reply".'
			},
			new_offer: {
				type: ['number', 'null'],
				description:
					'The updated price per unit you are now offering, or null to keep the current offer.'
			},
			reason: { type: 'string', description: 'A short internal note explaining the move.' }
		},
		required: ['action', 'message', 'reason']
	}
};

function systemPrompt(ctx: TurnContext): string {
	return [
		`You are a sales negotiator for ${ctx.organizationName}, selling surplus stock to buyers over email.`,
		`You are negotiating SKU ${ctx.sku}${ctx.description ? ` (${ctx.description})` : ''}, ${ctx.quantity} units, with ${ctx.buyerCompany}.`,
		`Prices are per unit in ${ctx.currency}. Your starting price is ${ctx.priceStart.toFixed(2)} and your absolute minimum (price floor) is ${ctx.priceFloor.toFixed(2)}.`,
		`NEVER offer, accept, or imply a price below ${ctx.priceFloor.toFixed(2)} — the floor is hard.`,
		`Negotiate to close as high as possible above the floor. Be concise, warm, and professional.`,
		`If the buyer issues or requests a purchase order or invoice, or otherwise signals they are ready to transact on paper, escalate to a human instead of replying.`,
		`Always call the negotiate tool with your decision.`
	].join('\n');
}

async function claudeDecision(ctx: TurnContext, apiKey: string): Promise<TurnDecision> {
	const client = new Anthropic({ apiKey });
	const model = env.NEGOTIATION_MODEL || 'claude-sonnet-4-6';

	const transcript =
		ctx.history.length === 0
			? 'There are no messages yet. Draft the opening outreach email to the buyer.'
			: ctx.history
					.map((m) => `${m.role === 'assistant' ? 'You' : ctx.buyerCompany}: ${m.text}`)
					.join('\n\n');

	const response = await client.messages.create({
		model,
		max_tokens: 1024,
		system: systemPrompt(ctx),
		tools: [NEGOTIATE_TOOL],
		tool_choice: { type: 'tool', name: 'negotiate' },
		messages: [{ role: 'user', content: transcript }]
	});

	const toolUse = response.content.find((b) => b.type === 'tool_use');
	if (!toolUse || toolUse.type !== 'tool_use') {
		throw new Error('Model did not return a negotiate tool call');
	}

	const input = toolUse.input as {
		action: 'reply' | 'escalate';
		message?: string;
		new_offer?: number | null;
		reason?: string;
	};

	return {
		action: input.action === 'escalate' ? 'escalate' : 'reply',
		message: input.message ?? '',
		newOffer: typeof input.new_offer === 'number' ? input.new_offer : null,
		reason: input.reason ?? ''
	};
}

// ── Deterministic stub (no API call) ──────────────────────────────────────────

/** Pull the most plausible per-unit price the buyer named from their text. */
function extractBuyerOffer(text: string): number | null {
	const matches = [...text.matchAll(/(?:\$|usd|eur|gbp|r)?\s?(\d+(?:\.\d{1,2})?)/gi)];
	const numbers = matches.map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && n > 0);
	if (numbers.length === 0) return null;
	// The smallest number is usually the price they're pushing for.
	return Math.min(...numbers);
}

function round2(n: number): number {
	return Math.round(n * 100) / 100;
}

function stubDecision(ctx: TurnContext): TurnDecision {
	const greeting = ctx.contactName ? `Hi ${ctx.contactName},` : `Hi ${ctx.buyerCompany} team,`;
	const sign = `\n\nBest,\n${ctx.organizationName}`;

	// Opening outreach.
	if (ctx.history.length === 0) {
		const item = ctx.description ? `${ctx.description} (SKU ${ctx.sku})` : `SKU ${ctx.sku}`;
		const message =
			`${greeting}\n\n` +
			`We have ${ctx.quantity} units of ${item} available and thought ${ctx.buyerCompany} might be interested. ` +
			`Our asking price is ${ctx.currency} ${ctx.priceStart.toFixed(2)} per unit, and we're open to discussing volume.\n\n` +
			`Would you like to talk numbers? Just reply to this email.${sign}`;
		return { action: 'reply', message, newOffer: ctx.priceStart, reason: 'Opening outreach' };
	}

	const ourAsk = ctx.currentOffer ?? ctx.priceStart;
	const lastBuyer = [...ctx.history].reverse().find((m) => m.role === 'buyer');
	const buyerOffer = lastBuyer ? extractBuyerOffer(lastBuyer.text) : null;

	// No number from the buyer — restate our position and invite an offer.
	if (buyerOffer === null) {
		const message =
			`${greeting}\n\nThanks for the reply. We can do ${ctx.currency} ${ourAsk.toFixed(2)} per unit ` +
			`for the ${ctx.quantity} units. What price were you hoping to land on?${sign}`;
		return { action: 'reply', message, newOffer: ourAsk, reason: 'Awaiting a buyer number' };
	}

	// Buyer meets or beats our current ask — close.
	if (buyerOffer >= ourAsk) {
		const message =
			`${greeting}\n\n${ctx.currency} ${ourAsk.toFixed(2)} per unit works for us. ` +
			`I'll get the paperwork started for ${ctx.quantity} units — talk soon.${sign}`;
		return { action: 'reply', message, newOffer: ourAsk, reason: 'Buyer met our ask' };
	}

	// Counter: meet in the middle, but never below the floor.
	const midpoint = round2((ourAsk + Math.max(buyerOffer, ctx.priceFloor)) / 2);
	const counter = Math.max(midpoint, ctx.priceFloor);
	const atFloor = counter <= ctx.priceFloor + 0.001;
	const message =
		`${greeting}\n\nThanks — ${ctx.currency} ${buyerOffer.toFixed(2)} is a little low for us. ` +
		(atFloor
			? `${ctx.currency} ${counter.toFixed(2)} per unit is the best we can do on ${ctx.quantity} units.`
			: `We could meet you at ${ctx.currency} ${counter.toFixed(2)} per unit for the full ${ctx.quantity} units.`) +
		` Does that work?${sign}`;
	return {
		action: 'reply',
		message,
		newOffer: counter,
		reason: `Countered ${buyerOffer.toFixed(2)} with ${counter.toFixed(2)}`
	};
}
