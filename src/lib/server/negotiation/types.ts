export interface TurnContext {
	organizationName: string;
	buyerCompany: string;
	contactName: string | null;
	sku: string;
	description: string | null;
	quantity: number;
	currency: string;
	priceFloor: number;
	priceStart: number;
	currentOffer: number | null;
	/** Oldest → newest. Empty when drafting the opening outreach. */
	history: { role: 'assistant' | 'buyer'; text: string }[];
}

export interface TurnDecision {
	/** reply: send `message` to the buyer. escalate: hand off to a human. */
	action: 'reply' | 'escalate';
	message: string;
	/** Updated price per unit being offered, or null to hold the current offer. */
	newOffer: number | null;
	reason: string;
}
