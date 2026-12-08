# Apticode

> An AI-assisted daily aptitude and problem-solving platform for students building stronger quantitative, reasoning, verbal, technical, and coding skills.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=111827)](https://firebase.google.com/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)

## Overview

Apticode combines the focused challenge loop of coding platforms with daily aptitude practice, real progress tracking, and an AI-ready coaching layer. Learners solve verified questions, review explanations, earn XP, protect their streak, and use attempt history to identify what to improve next.

## Features

| Area | Included capabilities |
| --- | --- |
| Daily challenge | Persistent, date-based five-question sets with Easy → Easy → Medium → Medium → Hard progression |
| Question solver | MCQ, multi-select, numerical, text, true/false, hints, explanations, bookmarks and answer feedback |
| Question bank | Search, topic/category/difficulty filters, tags, acceptance metadata and responsive solver launch |
| Progress | Server-calculated XP, levels, streaks, accuracy, activity heatmap and attempt history |
| Community | Question submission with validation and moderator-review workflow |
| AI Coach | Persisted conversation history with optional provider-backed coaching |
| Security | Firebase token verification, privileged Worker API, private answer keys and Firestore rules |

## Architecture

```text
React + Vite client
    │ Firebase ID token
    ▼
Cloudflare Worker ──────► Optional AI provider
    │                         Optional isolated code executor
    │ service-account OAuth
    ▼
Cloud Firestore + Firebase Authentication
```

The browser never receives question answer keys, accepted answers, hidden test cases, service-account credentials, or AI-provider credentials. The Worker verifies Firebase ID tokens and owns answer validation, XP, streaks, moderation actions, and privileged Firestore writes.

## Technology

- **Frontend:** React, TypeScript, Vite, Framer Motion, Recharts, Zustand
- **Data:** Firebase Authentication, Cloud Firestore, Storage and Analytics
- **Trusted API:** Cloudflare Workers with Firestore REST API
- **Deployment:** Firebase Spark + Cloudflare Workers free tier
- **Optional integrations:** AI provider and isolated coding executor

## Local Setup

### Prerequisites

- Node.js 20+
- Firebase CLI
- Firebase project with Authentication and Firestore enabled
- Cloudflare account only when deploying the Worker

### Install and configure

```bash
npm install
cp .env.example .env
```

Add your Firebase web-app configuration to `.env` from **Firebase Console → Project settings → Your apps**. Keep `VITE_API_BASE_URL=http://127.0.0.1:8787` for local development.

### Run the Worker

```bash
cd worker
npm install
cp .dev.vars.example .dev.vars
npx wrangler dev
```

Add `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` to `worker/.dev.vars`. These are server-only values and must never be committed.

### Run the app

```bash
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

## Firebase Setup

1. Enable Email/Password, Google and GitHub sign-in providers as needed.
2. Create Firestore.
3. Deploy the versioned rules and indexes:

```bash
firebase login
firebase use ai-aptitude-platform-7413c
firebase deploy --only firestore:rules,firestore:indexes
```

Questions are served through the Worker’s sanitized API; public browser reads of raw question documents are deliberately blocked so answer keys and hidden tests remain private.

## First Content Release

After assigning a trusted user an `admin` Firebase custom claim:

1. Call `POST /api/admin/seed` to add Apticode’s verified starter bank.
2. Call `POST /api/daily/generate` to create or reuse the day’s five-question challenge.

Both operations are idempotent. See [worker/README.md](worker/README.md) for the authenticated API surface.

## Deployment

1. Deploy Firestore rules/indexes using Firebase CLI.
2. Authenticate Cloudflare: `cd worker && npx wrangler login`.
3. Add Worker secrets:

```bash
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
```

4. Set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to the final frontend origin.
5. Deploy the Worker with `npx wrangler deploy`.
6. Build the frontend with the deployed Worker URL in `VITE_API_BASE_URL`.
7. Deploy `dist/` to Cloudflare Pages or Firebase Hosting.

The full account-controlled release checklist is in [docs/publish-checklist.md](docs/publish-checklist.md).

## Security Model

- Firebase ID tokens are verified in the Worker against Google public keys.
- Secrets live in Cloudflare Worker secrets, not browser builds or Git.
- XP, rankings, attempts, streaks and answer validation are server-owned.
- Correct answers are rewarded once per user/question.
- Firestore rules limit clients to safe profile and user-owned document changes.
- Coding is never executed in the browser or Worker.

## Coding Execution

The editor and API contract are included, but genuine execution requires a separately hosted isolated runner configured through `CODE_EXECUTOR_URL` and `CODE_EXECUTOR_KEY`. Until then, Apticode returns an explicit configuration error—it never simulates code execution.

## Validation

```bash
# Frontend type-check and production build
npx tsc -p tsconfig.json --pretty false
npm run build

# Worker type-check and package verification
cd worker
npx tsc -p tsconfig.json --pretty false
npx wrangler deploy --dry-run
```

## Repository Structure

```text
src/                     React application, screens, services and solver UI
worker/                  Cloudflare Worker trusted API
functions/               Legacy Firebase Functions reference only; not deployed
docs/                    Architecture, deployment and publication guides
firestore.rules          Firestore client-access security model
firestore.indexes.json   Firestore query indexes
```

## Current Limitations

- AI Coach and AI question generation need an explicitly configured provider.
- Coding execution needs a dedicated isolated execution service.
- Production deployment needs your own Cloudflare account credentials and Worker secrets.

## Contributing

Contributions are welcome. Keep changes typed, responsive, accessible and compatible with the Worker security boundary. Never commit secrets, `.env` files or service-account JSON keys.

## License

No license has been selected yet. Add one before distributing the project or accepting third-party contributions.
