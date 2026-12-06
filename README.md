# BRO TECH — ULTRA MODERN (Design 2)

Full-stack e-commerce platform for **BRO TECH**, Station Bazar, Jaleswar, Near Bharat Petroleum, Balasore, Odisha - 756032, India.

## Tech Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide React, React Router
- **Backend / Edge API**: Cloudflare Pages & Cloudflare Pages Functions (`functions/api/[[route]].ts` with Hono)
- **Database & ORM**: Neon Serverless PostgreSQL (`@neondatabase/serverless` `neon-http`) + Drizzle ORM (`drizzle-orm/neon-http`)
- **Authentication**: Edge-native WebCrypto PBKDF2-SHA256 + HMAC-signed `HttpOnly` session cookies backed by Auth.js-compatible PostgreSQL `users` & `sessions` tables
- **Payments**: Intentionally deferred to Phase 2 (no card/UPI gateway or credentials collected)

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables for Neon PostgreSQL (copy `.dev.vars.example` to `.dev.vars` and `.env`):
   ```env
   DATABASE_URL="postgresql://neondb_owner:PASSWORD@ep-xxx.aws.neon.tech/neondb?sslmode=require"
   AUTH_SECRET="your-random-64-char-secret"
   ```
   *(If `DATABASE_URL` is omitted during local `npm run dev`, Vite automatically launches a local persistent PGlite PostgreSQL instance in `.local-pgdata/` and runs the Drizzle migrations + seed data so you can preview immediately.)*

3. Push Drizzle schema migrations & seed your Neon database:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Run Vite development server:
   ```bash
   npm run dev
   ```

5. Test the full Cloudflare Pages build & Functions locally with Wrangler:
   ```bash
   npm run pages:dev
   ```

## Verification
- Typecheck frontend & Cloudflare Pages Functions: `npm run typecheck`
- Build production assets: `npm run build`
- Run full PostgreSQL & API integration test suite: `npm test`

## Seeded Demonstration Accounts
- **Admin**: `admin@brotech.in` / `BroTechAdmin!2026` (override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` before seeding)
- **Customer**: `aarav@example.com` / `Customer!2026`
- **Promo Codes**: `BROTECH10`, `FLYBEYOND`, `JALESWAR500`
