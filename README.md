# Satsquatch (formerly CAD Sats Tracker)

Track down the cheapest bitcoin in Canada.

How many sats does C$100 actually get you in Canada? A live comparison of Canadian bitcoin platforms and spot bitcoin ETFs, fees and spreads included.

- Next.js (App Router, TypeScript), Neon Postgres via `@neondatabase/serverless`
- Live prices: NDAX and Kraken public order books, Bull Bitcoin public buy price, Coinbase spot (reference only)
- Fee data: `data/entries.json` (every number has a source URL + last-verified date), loaded into Postgres with `npm run db:setup`

## Setup
```
cp .env.example .env.local   # fill DATABASE_URL and ADMIN_TOKEN
npm install
npm run db:setup             # creates tables + seeds entries
npm run dev
```

## Tests
- `npm test` — unit tests (pricing math, email validation)
- `BASE=https://your-deploy ADMIN_TOKEN=... npm run smoke` — end-to-end checks against a deployment (writes test rows; clean up with `scripts/smoke-cleanup.sql`)

## Admin API (Authorization: Bearer $ADMIN_TOKEN)
- `GET /api/admin/queue` — pending fee-change reports
- `POST /api/admin/approve` — `{ id, action: "approve"|"reject", note?, update?: { slug, fields } }`
- `GET /api/admin/stats` — pageviews, signups, outbound clicks, errors
- `GET /api/admin/searches` — zero-result searches
- `GET|POST /api/admin/sponsors` — inquiries and sponsor weeks

## Newsletter
Signups are stored in Postgres. Set `RESEND_API_KEY` + `RESEND_AUDIENCE_ID` to also sync new signups to Resend (`src/lib/email.ts`).

## Referral links
Every outbound link goes through `/go/<slug>`, which logs a click and redirects to `referral_url` (if set) or the official site.

Not financial advice.

## Deploying (current setup)
The Vercel project isn't linked to GitHub yet (the Vercel account needs a GitHub login connection first). Until then, deployments are created through the Vercel API with an install command that downloads this public repo at a specific commit from `codeload.github.com` and runs `npm ci`. Once GitHub is connected in Vercel, link the repo in Project → Settings → Git and every push/PR will deploy automatically.
