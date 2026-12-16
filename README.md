# Ruphl Store

Standalone Next.js storefront for Ruphl. This project is separate from the existing WordPress site.

## Development

```bash
npm install
npm run dev
```

## Current scope

The current build is a storefront UI prototype with responsive navigation, collection filters, search, wishlist toggles and a client-side shopping bag. Product records and prices are demonstration placeholders. Checkout is intentionally disabled until backend, inventory and payment integration are complete.

## Planned production stack

- Next.js App Router + TypeScript on Vercel
- Supabase Postgres, Auth, Storage and Row Level Security
- Paystack server-side checkout initialization and verified webhooks
- Server-side stock reservation and order state transitions
- Admin catalogue, inventory and order management
- Resend transactional email

Do not put provider secrets in client-side code or commit them to Git.
