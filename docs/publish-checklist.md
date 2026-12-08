# Apticode publication checklist

## Completed in the repository

- Firebase Authentication client integration
- Strict Firestore rules and required query indexes
- Cloudflare Worker REST API with Firebase ID-token verification
- Server-side scoring, XP, statistics, streak and attempt persistence
- Sanitized public-question API; answer keys and hidden tests stay server-side
- Responsive question solver and verified starter content
- Worker upload dry-run

## Account-controlled release steps

1. Create a least-privilege Firebase service account that can access Firestore.
2. Authenticate Wrangler with the intended Cloudflare account.
3. Set Worker secrets: `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.
4. Set `ALLOWED_ORIGIN` to the final Pages/Firebase Hosting origin and deploy the Worker.
5. Build the frontend with `VITE_API_BASE_URL` set to the deployed Worker HTTPS URL, then deploy `dist/` to Cloudflare Pages or Firebase Hosting.
6. Give a trusted account an `admin` Firebase custom claim, call `POST /api/admin/seed`, then `POST /api/daily/generate`.
7. Complete the signed-in smoke test: browse questions, solve a question, refresh dashboard, inspect the attempt and statistics documents.

## Optional providers

- Add a free-tier AI provider only if AI Coach/daily AI generation is desired.
- Add a dedicated isolated code-execution provider only if coding challenge execution is desired. Never execute submitted code in the Worker or frontend.
