import { randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

const INBOUND_DOMAIN = env.EMAIL_INBOUND_DOMAIN || 'inbound.localhost';

/** A URL/email-safe token uniquely identifying a conversation's reply address. */
export function generateReplyToken(): string {
	return randomBytes(12).toString('base64url');
}

/**
 * The per-conversation inbound address. Buyers reply here; Postmark delivers it
 * to /api/inbound with the token exposed as the MailboxHash (the part after +).
 */
export function replyAddress(token: string): string {
	return `conv+${token}@${INBOUND_DOMAIN}`;
}

/** Extract a conversation token from an inbound recipient address, if present. */
export function tokenFromAddress(address: string | null | undefined): string | null {
	if (!address) return null;
	const match = address.match(/conv\+([^@]+)@/i);
	return match ? match[1] : null;
}
