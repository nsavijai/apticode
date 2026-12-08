# Apticode

Premium daily aptitude practice, built with React, TypeScript, Vite, Framer Motion, and a Firebase-ready architecture.

## Run locally

```bash
npm install
npm run dev
```

## Product surfaces included

- Responsive dashboard with streak, XP, progress, rank, heatmap, category performance and achievements
- Interactive daily-challenge modal with answer selection and completion state
- Desktop sidebar, tablet adaptation, and mobile bottom navigation
- Entry points ready for Practice, Leaderboard, Analytics, Question Bank, Community, and AI Coach

## Production architecture

```text
React client → Firebase Auth / Firestore / Storage
                    ↓
        Cloudflare Worker (trusted boundary)
                    ↓
       Firestore REST API / optional AI provider
```

The Worker owns scoring, XP awards, streak writes, moderation mutations, and optional AI calls. Never expose an AI key or service-account private key to the browser.

See [docs/architecture.md](docs/architecture.md) for collection design, APIs, roles, and AI pipeline.

## Run the free backend locally

1. Create a Firebase project, enable Email/Password, Google, and GitHub providers, and create a Firestore database.
2. Copy `.env.example` to `.env` and add the web-app Firebase configuration from Project Settings.
3. Install the Firebase CLI, authenticate, and select the project: `firebase login` then `firebase use --add`.
4. Deploy Firestore rules and indexes: `firebase deploy --only firestore:rules,firestore:indexes`.
5. In `worker`, run `npm install`, copy `.dev.vars.example` to `.dev.vars`, and add a least-privilege Firebase service account's values locally. These are Worker secrets, never Vite variables.
6. Run `npm run dev` in `worker`, then run the Vite app. The supplied `.env` uses `http://127.0.0.1:8787` for development.
7. Deploy the Worker using Cloudflare's free Workers plan only after setting production secrets with `wrangler secret put`; set `VITE_API_BASE_URL` to its HTTPS URL when building the frontend.

The frontend calls authenticated Worker REST endpoints. Answer validation, XP, streaks, roles, moderation decisions, and AI requests remain at the trusted Worker boundary.

For the account-controlled final release sequence, see [docs/publish-checklist.md](docs/publish-checklist.md).
