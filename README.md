# Time Capsule

Write a message to your future self. It stays encrypted and locked until a date
you choose, then arrives by email.

**Live**: https://timecapsule-seven-eta.vercel.app

<p>
  <img src="docs/screenshots/homepage.jpg" alt="Time Capsule homepage: email, message, and reveal date form on a dark, warm-accented background" width="49%" />
  <img src="docs/screenshots/sealed.jpg" alt="Confirmation screen reading 'Sealed. See you on June 15, 2030.'" width="49%" />
</p>

## How it works

1. A visitor fills out the form on the homepage: email, message (up to 2000
   characters), and a reveal date (must be in the future, at most 5 years out).
2. `POST /api/capsules` sanitizes and validates the input, encrypts the message
   with AES-256-GCM, and stores the ciphertext. The plaintext is never returned
   to the browser or logged.
3. A daily Vercel Cron job (`GET /api/cron/unlock`) finds capsules whose
   `reveal_date` has arrived and haven't been delivered yet, decrypts each
   message just long enough to email it, then stamps `delivered_at` so it's
   never sent twice.
4. The homepage shows a running count of capsules still waiting to be opened —
   no message content is ever exposed publicly.
5. Capsule creation is rate-limited to 5 per IP per day, tracked in Postgres so
   the limit holds across serverless invocations.

## Repo structure

```
time_capsule/
├── app/
│   ├── layout.tsx                  Root layout, global metadata
│   ├── page.tsx                    Homepage: form + counter + "Sealed" screen
│   ├── globals.css                 Dark/warm theme, fade-in animation
│   ├── capsule/[token]/page.tsx    One-time "read online" link (from the email)
│   └── api/
│       ├── capsules/route.ts       POST — create a capsule
│       ├── capsules/count/route.ts GET — public undelivered count
│       └── cron/unlock/route.ts    GET — daily unlock job (Vercel Cron)
├── lib/
│   ├── crypto.ts                   AES-256-GCM encrypt/decrypt
│   ├── validation.ts               Reveal-date rules, message sanitizing
│   ├── db.ts                       Postgres queries (via lib/pg.ts)
│   ├── pg.ts                       Tagged-template `sql` helper backed by `pg`
│   ├── rateLimit.ts                Per-IP daily rate limiting
│   ├── email.ts                    Resend email templates + sending
│   └── schema.sql                  Table definitions
├── scripts/
│   └── migrate.mjs                 Runs schema.sql against POSTGRES_URL
├── tests/                          Vitest unit + route tests
├── vercel.json                     Cron schedule
├── .env.example                    Documented environment variables
└── package.json
```

## Data model

`capsules` table:

| column          | type        | notes                                             |
|-----------------|-------------|----------------------------------------------------|
| id              | uuid        | primary key                                        |
| email           | text        | recipient                                          |
| message         | text        | **encrypted** — `iv.authTag.ciphertext`, all base64 |
| reveal_date     | date        | validated: future, ≤ 5 years out                   |
| created_at      | timestamptz | default `now()`                                    |
| delivered_at    | timestamptz | null until the cron job delivers it                |
| delivery_token  | uuid        | powers the "read it online" link in the email      |

`rate_limits` table: `(ip, day)` primary key with a `count`, upserted
atomically on each capsule creation attempt.

## Encryption approach

Messages are encrypted with **AES-256-GCM** before they ever touch the
database:

- `ENCRYPTION_KEY` is a 32-byte (64 hex character) server-side secret, never
  exposed to the client and never committed to the repo.
- Each message gets a fresh random 12-byte IV, so identical messages produce
  different ciphertext every time.
- GCM's authentication tag is stored alongside the ciphertext and verified on
  decrypt — a tampered or corrupted row fails to decrypt instead of silently
  returning garbage.
- Stored format: `base64(iv).base64(authTag).base64(ciphertext)` in the
  `message` column.
- Decryption only ever happens inside the cron job (to email the message) or
  the one-time `/capsule/[token]` read-online page — never in the creation
  path, and the creation API response never echoes the plaintext back.

**Key management**: `ENCRYPTION_KEY` is the only thing standing between the
database and readable messages. Generate it with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Store it only in Vercel's encrypted environment variables (or your local
`.env.local`, which is git-ignored). If it's ever lost, existing capsules
become permanently undecryptable; if it's ever leaked, rotate it and consider
existing capsules compromised.

## Local setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Copy the env template** and fill it in:

   ```bash
   cp .env.example .env.local
   ```

   - `POSTGRES_URL` — connection string from a Vercel Postgres or Neon database,
     or a local Postgres (e.g. `docker run -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16-alpine`)
   - `ENCRYPTION_KEY` — generate with the command above
   - `RESEND_API_KEY` — from [resend.com](https://resend.com)
   - `EMAIL_FROM` — a sender address verified in Resend
   - `CRON_SECRET` — any random string; must match the value set in Vercel
   - `NEXT_PUBLIC_SITE_URL` — `http://localhost:3000` for local dev

3. **Create the tables**

   ```bash
   npm run db:migrate
   ```

4. **Run the app**

   ```bash
   npm run dev
   ```

5. **Trigger the unlock job manually** (instead of waiting for cron):

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/unlock
   ```

## Tests

```bash
npm test
```

Covers:
- rejecting a reveal date in the past
- rejecting a reveal date more than 5 years out
- AES-256-GCM encrypt/decrypt round-trips (and rejects tampered ciphertext)
- HTML-stripping/sanitization on the message field
- the rate limiter allowing 5 requests/IP/day and blocking the 6th
- the `POST /api/capsules` route end-to-end (mocking the DB layer), including
  that the plaintext message is never present in the response

## Deploying to Vercel

1. Push this repo to GitHub (or GitLab/Bitbucket) and import it in the
   [Vercel dashboard](https://vercel.com/new).
2. **Add a Postgres database**: Vercel project → Storage → add a Postgres
   (Neon-backed) integration. This sets `POSTGRES_URL` automatically.
3. **Set environment variables** (Project Settings → Environment Variables),
   matching `.env.example`: `ENCRYPTION_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL` (your production domain).
4. **Run the migration once** against the production database — either run
   `npm run db:migrate` locally with `POSTGRES_URL` pointed at production, or
   run the contents of `lib/schema.sql` in the Vercel/Neon SQL console.
5. **Cron job**: `vercel.json` already declares a daily job at
   `/api/cron/unlock` (08:00 UTC). Vercel picks this up automatically on
   deploy and sends `Authorization: Bearer $CRON_SECRET` on each invocation,
   which the route verifies.
6. Deploy. Confirm the cron job appears under Project Settings → Cron Jobs.

## Notes / things to know before relying on this in production

- Rate limiting and the public counter both hit Postgres directly; at very
  high traffic you'd want a dedicated store (e.g. Upstash Redis), but for a
  small personal project the DB-backed counter is simpler and needs no extra
  service.
- `RESEND_API_KEY`'s sending domain must be verified in Resend or email
  delivery will fail silently for the cron job (check the job's JSON response
  / Vercel function logs — it reports `{ checked, delivered, failed }`).
- The `/capsule/[token]` page only renders a capsule that's already been
  delivered (`delivered_at` set), so a guessed/enumerated token before the
  reveal date returns a 404.

## License

Commercial license — see [LICENSE.md](LICENSE.md). Not for redistribution or resale as source code.
