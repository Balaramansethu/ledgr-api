# Ledgr API

Express + Mongoose (MongoDB Atlas) backend for **Ledgr**, a private expense
tracker. Multi-user (JWT httpOnly-cookie auth), with all the ported business
logic (monthly summaries, daily split-subtraction, insights, idempotent
recurring auto-log), receipt uploads, Web Push reminders, and CSV/JSON
export + backup import.

Pairs with the frontend repo **ledgr-frontend**.

## Shared code

Domain logic shared with the frontend lives in `./shared` (the `@ledgr/shared`
package) and is wired in as a local `file:` dependency, so this repo is fully
self-contained. Keep `./shared` in sync with the frontend copy when it changes.

## Setup

```bash
npm install
cp .env.example .env   # fill MONGODB_URI + JWT_SECRET (minimum)
```

Generate VAPID keys for push reminders (optional):

```bash
npx web-push generate-vapid-keys   # paste into .env
```

## Run

```bash
npm run dev      # tsx watch, http://localhost:4000
npm start        # production (tsx)
```

A local Mongo works too: `docker run -p 27017:27017 mongo:8` then set
`MONGODB_URI=mongodb://127.0.0.1:27017/ledgr`.

## Test / typecheck

```bash
npm test              # vitest + supertest + in-memory Mongo:
                      # auth, per-user isolation, recurring idempotency,
                      # budget replace, backup round-trip, shared units (19 tests)
npm run typecheck
```

## Key env vars

| Var | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas / local connection string |
| `JWT_SECRET` | session signing secret |
| `CORS_ORIGIN` | allowed browser origin(s), e.g. the frontend URL |
| `COOKIE_SECURE` | `true` in production (HTTPS-only cookie) |
| `BUCKET_*` | AWS S3 receipt storage: `BUCKET_NAME` / `BUCKET_REGION` / `BUCKET_ACCESS_KEY` / `BUCKET_SECRET_KEY` (optional) |
| `VAPID_*` | Web Push reminders (optional) |
| `ENABLE_CRON` | in-process recurring + reminder scheduler |

## Deploy

Render / Railway / Fly, or the included `Dockerfile`. Set `COOKIE_SECURE=true`
and `CORS_ORIGIN=https://your-frontend-domain`. The API exposes everything under
`/api/*` on port 4000.
