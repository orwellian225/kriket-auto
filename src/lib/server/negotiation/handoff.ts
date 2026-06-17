/**
 * Detect when a buyer message signals that a deal-closing document (a purchase
 * order from the buyer, or a request for an invoice) is on the table. At that
 * point a human must take over — the assistant never issues or confirms these.
 */
const HANDOFF_PATTERNS = [
	/\bpurchase order\b/i,
	/\bp\.?o\.?\b/i,
	/\bpo number\b/i,
	/\binvoice\b/i,
	/\bproforma\b/i,
	/\bpro forma\b/i,
	/\braise (?:a|the) (?:po|invoice|order)\b/i,
	/\bsend (?:me )?(?:an? )?invoice\b/i,
	/\bissue (?:a|an|the) (?:po|invoice|purchase order)\b/i
];

export function detectHandoff(text: string | null | undefined): boolean {
	if (!text) return false;
	return HANDOFF_PATTERNS.some((re) => re.test(text));
}
