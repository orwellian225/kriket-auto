# Kriket Automation — Build Plan

> Living document. Check phases/tasks off as they land. Decisions below are confirmed unless marked _(open)_.

## 1. Product in one loop

KA automates selling dead stock by letting an LLM negotiate with buyers over email. The seller uploads stock (with a price floor + starting price); the platform negotiates on their behalf and hands off to a human once a Purchase Order / Invoice is on the table.

```
Seller uploads stock ──▶ match buyers (by product type + company)
        │                         │
        │                         ▼
        │              LLM drafts outreach ──▶ email sent to buyer
        ▼                                            │
 buyer emails in  ──────────────┐   ┌────────────────┘
 (intake address)               ▼   ▼
                       Inbound webhook ──▶ match to conversation
                                │
                                ▼
                    Enqueue LLM turn (worker)
                                │
              ┌─────────────────┼──────────────────────┐
              ▼                 ▼                        ▼
       send next email   floor breached?         PO/Invoice detected
                         → escalate to human      → state: awaiting_human
                                                  → notify user, LLM stops
```

## 2. Confirmed decisions

| Area                  | Decision                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| Negotiation direction | **Both** — seller-initiated outreach **and** buyer-initiated inbound intake                                 |
| Buyer sourcing        | A **buyer directory** keyed by **product type** and **company**; stock is matched to buyers by product type |
| LLM                   | **Claude `claude-sonnet-4-6`** for negotiation turns, with tool-use for structured actions                  |
| Email gateway         | **Postmark** — outbound send + inbound parsing webhooks, per-conversation reply addressing                  |
| Background jobs       | **pg-boss** on the existing Postgres (no Redis/new infra)                                                   |
| Multi-tenancy         | **Better Auth organization plugin** (stock, conversations, buyers are org-scoped)                           |
| Realtime UI           | Polling for MVP → SSE later                                                                                 |

### Hard guardrails (non-negotiable engine rules)

- Never quote below a stock item's `price_floor`.
- Detect PO/Invoice intent → move conversation to `awaiting_human`, stop the LLM, notify the user.
- When a human takes over (`controller = human`), the LLM never sends.
- Inbound processing is idempotent on email `message_id`.
- Verify Postmark webhook signatures; enforce tenant isolation on every query.

## 3. Data model (Drizzle)

- `organization`, `member` — via Better Auth org plugin
- `product_type` — category taxonomy (shared); referenced by stock + buyers
- `buyer` — directory: `company`, `email`, contact info
- `buyer_product_type` — join: which product types / companies a buyer wants (the matching key)
- `stock_item` — `org_id`, `product_type_id`, `sku`, `quantity`, `price_floor`, `price_start`, `currency`, `status`, `custom jsonb` (company-dependent fields)
- `conversation` — `org_id`, `stock_item_id`, `buyer_id`, `reply_token` (unique inbound address), `state`, `controller` (`llm`|`human`), `current_offer`
- `message` — `conversation_id`, `direction` (`inbound`|`outbound`), `author` (`llm`|`user`|`buyer`), email `message_id` / `in_reply_to`, `subject`, `body_text`, `body_html`, `created_at`
- `document` — `conversation_id`, `type` (`po`|`invoice`), `status`, file ref
- pg-boss owns its own job tables

Conversation states: `draft → outreach_sent → negotiating → awaiting_human → closed_won | closed_lost`
(orthogonal `controller` flag for human takeover).

## 4. Phased delivery

### Phase 0 — Foundation & cleanup ✅

- [x] Generate Better Auth schema (`auth:schema`)
- [x] Strip demo cruft (`task` table, `/demo` routes, `vitest-examples`, placeholder home)
- [x] Preserve auth wiring as real routes (`/login` register + sign-in, client `signOut`)
- [x] Add Better Auth **organization** plugin + onboarding (`/onboarding`)
- [x] Design system: cyan(30)/orange(10) on neutral 60/30/10 base, light+dark, sans type
- [x] App shell + nav (Dashboard / Stock / Conversations)

### Phase 1 — Domain model, buyer directory & stock 🚧

- [x] Drizzle schemas + migrations for the model above
- [x] Product-type taxonomy CRUD (`/settings`)
- [x] Buyer directory CRUD (+ product-type associations) — _CSV import deferred_
- [x] Stock Processing page: create/list stock, `jsonb` custom fields, status transitions — _inline edit + CSV import deferred_
- [x] Dashboard skeleton (static cards) _(delivered in Phase 0)_
- [ ] _Follow-ups:_ CSV import (buyers + stock), inline edit of buyers/stock

### Phase 2 — Email gateway (both directions) ✅

- [x] Postmark outbound send wrapper (dev console fallback when no token)
- [x] Inbound webhook route (`/api/inbound`) with secret auth (Basic Auth / `?token=`)
- [x] Per-conversation reply addressing (`conv+<token>@…`) + `In-Reply-To` threading
- [x] Outreach send path + inbound-intake path against shared conversation/message model
- [x] Buyer matching (stock `product_type` → buyers) to seed conversations
- [x] Persist + render a conversation as a chat thread (+ manual reply → human takeover)
- [ ] _Follow-ups:_ Postmark inbound signature verification proper, References-chain accumulation

### Phase 3 — LLM negotiation engine ✅

- [x] Claude client (`@anthropic-ai/sdk`, `claude-sonnet-4-6`) with a forced `negotiate` tool — **gated behind `ANTHROPIC_API_KEY`; deterministic stub when unset (no API usage/billing)**
- [x] Floor clamping (`clampOffer`) + PO/Invoice detection (`detectHandoff`) → `awaiting_human`; `controller=human` no-op
- [x] pg-boss queue; webhook enqueues turns (singleton-key deduped, retried). **Worker runs in-process** (SvelteKit `$lib`/`$env` can't be imported by a bare worker binary)
- [x] Auto-outreach: opening email drafted by the same decider on stock activation
- [ ] _Follow-ups:_ extract a standalone worker process for horizontal scaling; richer prompt/transcript context; notify user on escalation

### Phase 4 — Conversations UI & human takeover ✅

- [x] Chat thread with live updates (4s poll via `invalidate('app:conversation')`) → SSE later
- [x] "Take over" / "Hand back to assistant" toggle (hand-back re-queues a turn) + manual send
- [x] Real dashboard metrics (active stock, live, awaiting human, closed this month) + recent conversations

### Phase 5 — Stock selling / handoff

- [ ] PO/Invoice capture + escalation
- [ ] Notifications, won/lost close-out

### Phase 6 — Hardening

- [ ] Vitest coverage of guardrails + state machine
- [ ] Webhook retry/idempotency, rate limiting, tenant-isolation checks
- [ ] Deployment adapter, enterprise custom-pipeline hooks (jsonb-driven)

## 5. Conventions

- Commits per `CLAUDE.md`: `scope: short-description [type]` + long description + `Claude Code - <model>(<effort>)`.
- Svelte work runs through the Svelte MCP autofixer before being considered done.
