# Apticode Cloudflare Worker

This Worker replaces Firebase Cloud Functions and works with Firebase Spark because it uses Firebase Auth plus the Firestore REST API.

## Local development

```bash
cd worker
npm install
Copy-Item .dev.vars.example .dev.vars
npx wrangler dev
```

## Deploy without a billing account

Create a Cloudflare account, authenticate with `npx wrangler login`, set the two Firebase service-account secrets, then deploy:

```bash
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler deploy
```

Set `VITE_API_BASE_URL` in the frontend to the Worker URL. Worker code validates Firebase ID tokens locally against Google public keys and uses short-lived OAuth tokens for Firestore REST access. Secrets are never shipped to the browser.

AI is intentionally optional. Set `AI_API_URL` and `AI_API_KEY` only when you have a provider with a free tier you accept; otherwise daily generation and Coach return a clear 503 error.

## API surface

Every endpoint requires a Firebase ID token in `Authorization: Bearer <token>`.

- `POST /api/user/ensure` — backfills a profile and private statistics document.
- `POST /api/admin/seed` — imports the included verified starter bank; admin-only and idempotent.
- `GET /api/daily`, `POST /api/daily/generate` — returns a sanitized five-question set; generation is admin-only.
- `POST /api/attempts/submit` — grades against the protected answer, awards XP once per question, and updates streak/statistics.
- `GET /api/leaderboard`, `GET /api/analytics` — returns safe aggregate data only.
- `POST /api/community/submit`, `POST /api/questions/verify` — submission and moderator review flow.
- `POST /api/coach/chat`, `GET /api/coach/history` — optional AI Coach and persistent per-user history.

Use a Firebase service account with the smallest practical Firestore permissions. Keep its email and private key in Worker secrets; never add either to `.env`, `wrangler.toml`, source, or client builds.

## First production content

After assigning an administrator custom claim, call `POST /api/admin/seed` with that administrator's Firebase ID token. It adds eight verified, answer-keyed starter questions across aptitude, technical, and interview categories. Then call `POST /api/daily/generate` to publish that day's five-question set. Both actions are safe to repeat.

## Coding execution

`POST /api/coding/run` is an integration boundary for a separately hosted, isolated code executor. Set `CODE_EXECUTOR_URL` and `CODE_EXECUTOR_KEY` only for a provider that compiles/runs untrusted code in a sandbox with CPU, memory, and network restrictions. Until then, Run and Submit return a clear configuration error and Apticode does **not** simulate results or execute code in the browser/Worker.
