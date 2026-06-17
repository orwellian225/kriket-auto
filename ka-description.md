# Kriket Automation (Temporary Name)

KA is a Software-as-a-service platform designed to help automate and smooth over the dead stock selling process.
KA works by providing an LLM negotiation component for dead stock.
A user uploads their stock to the platform, sets a minimum and starting price point, then lets the LLM reach out and negotiate with sellers.

## Features

- Dashboard: a summary of stock uploaded onto the site, recent conversations and any other useful information.
- Stock Processing: A page to manage stock
    - current data about stock: SKU, Amount, Price Floor
    - Stock is a very company dependent data field so this will be a custom outline with minimum information we use to process stock through our site.
    - Custom processing and pipelines available to enterprise customers.
- Conversations: All current negotiations
    - User can hop in at any time and take over from the LLM with full access to the entire chat history
    - The conversation is managed through email - so a human on the other side will receive an email, but a KA user will see a chat window.
- Stock Selling: The LLM conversations work until a Purchase Order (from buyer) / Invoice (from seller) is issued / requested as part of the conversation.
    - Once that PO/I is issued, a human is expected to pick up the PO and confirm it etc i.e. the platform gets to the document that indicates a purchase


## User Interface

- clean, simple, 60, 30, 10 colour rule using a cyan (30) and orange (10) colour scheme.
- Both light mode and dark mode available
- Typography is sans for clarity

## Tech stack

1. Sveltekit
2. Drizzle
3. Postgres
4. Better Auth
