# Apticode deployment checklist

## Completed live configuration

- Firestore security rules deployed to `ai-aptitude-platform-7413c`.
- Composite indexes deployed for attempts and filtered question-bank queries.
- Firebase Authentication and Firestore client configuration live in `.env`.

## Free Worker deployment

Firebase Functions are deliberately not configured in `firebase.json`; deploying them would require Blaze. Use the free Cloudflare Worker in `worker/` instead.

```powershell
cd worker
npm install
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler deploy
```

Set `FIREBASE_PROJECT_ID` and `ALLOWED_ORIGIN` in `worker/wrangler.toml` (or environment-specific Wrangler configuration), and set the Worker URL in the frontend's `VITE_API_BASE_URL` before its production build. Optional AI secrets are only needed if an AI provider with a free tier is selected.

## Production verification

1. Register a new email/password user; verify `users/{uid}`, `userStatistics/{uid}`, and `streaks/{uid}` appear after the auth trigger runs.
2. Use the daily challenge; confirm an `attempts` record, XP, accuracy, user level, and streak update.
3. Submit a community question; confirm `questionSubmissions` progresses to `pending_moderation`.
4. Send an AI Coach message; confirm it is stored under `coachConversations/{uid}/messages`.
5. Confirm the Worker leaderboard endpoint returns only safe public ranking fields.

## Collections

`users`, `userStatistics`, `streaks`, `attempts`, `questions`, `dailyChallenges`, `questionSubmissions`, `comments`, `bookmarks`, `notifications`, `coachConversations/{uid}/messages`, `userAchievements`, and `aiGeneratedQuestions`.
