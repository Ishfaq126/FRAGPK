# FragPK

PUBG custom-room and TDM platform for Pakistan. Players join paid matches or
wager against each other, freelance moderators run the rooms and submit results,
and admins approve payouts, deposits and withdrawals.

Built with Next.js 16, React 19, Prisma 7 (PostgreSQL), Supabase Realtime and Tailwind CSS 4.

## Getting started

You need Node.js 20+, a PostgreSQL database and a Supabase project (for Realtime).

```bash
npm install
cp .env.example .env        # then fill in the values
npx prisma generate
npx prisma migrate deploy
npx prisma db seed          # optional: demo users and matches, local use only
npm run dev
```

Open <http://localhost:3000>. The demo logins are in `prisma/seed.ts`. Their
passwords are public, so never seed a production database.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Build and run for production |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and run TypeScript |
| `npm test` | Integration tests for the money flows |

The tests need a disposable, migrated Postgres database. They only read
`TEST_DATABASE_URL`, never the `DATABASE_URL` in your environment:

```bash
export TEST_DATABASE_URL="postgresql://user:password@localhost:5432/fragpk_test"
DIRECT_URL="$TEST_DATABASE_URL" npx prisma migrate deploy
npm test
```

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/app` | Player area: matches, TDM, squads, LFG, wallet, chat |
| `src/app/moderator` | Freelance moderator area |
| `src/app/admin` | Admin area |
| `src/app/api` | Route handlers (auth and validation, then a call into `src/lib`) |
| `src/lib` | Business logic; `escrow.ts`, `matches.ts` and `tdm.ts` move money |
| `prisma` | Schema, migrations and seed |

### Rules for code that moves money

- Amounts are whole rupees stored as integers.
- Do every wallet change for one action inside a single `prisma.$transaction`.
- Claim a record with a conditional `updateMany` (`where: { id, status: ... }`)
  before paying out. Checking the status first and updating later allows double payouts.
- Add a test in `tests/` for each new flow.

## Deployment

The `Dockerfile` builds a production image and applies pending migrations on
start. Pass `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as
build arguments, and the other variables at runtime.

## License

Copyright (C) 2026 Ishfaq126

Licensed under the [GNU Affero General Public License v3.0](LICENSE)
(`AGPL-3.0-only`). If you run a modified version as a network service, you must
offer its source code to its users.

The Prisma agent skills in `.agents`, `.claude` and `.windsurf` are third-party
files under the MIT license.
