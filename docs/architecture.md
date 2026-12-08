# Apticode production blueprint

## Route and component structure

```text
src/
  app/              shell, router, providers
  features/
    auth/           login, OAuth callback, password reset
    dashboard/      stats, heatmap, achievements, daily progress
    challenge/      player, timer, answer types, results
    questions/      bank, filters, submission, discussion
    leaderboard/    periods and rank table
    analytics/      trends, weak areas, recommendations
    coach/          chat and practice-set builder
    admin/          moderation, generation, analytics
  services/         firebase client and callable-function clients
  stores/           Zustand session, challenge and UI stores
  components/       reusable primitives
```

## Firestore schema

| Collection | Essential fields |
| --- | --- |
| `users/{uid}` | `displayName, email, photoURL, role, bio, college, skills, createdAt, verified` |
| `userStatistics/{uid}` | `xp, totalSolved, correctCount, accuracy, currentStreak, longestStreak, rank, categoryStats, lastActiveDate` |
| `questions/{id}` | `title, body, type, options, correctAnswer, explanation, hint, category, topic, difficulty, status, authorId, source, qualityScore, createdAt` |
| `dailyChallenges/{yyyy-MM-dd}` | `questionIds, generatedAt, version, status` |
| `attempts/{id}` | `uid, questionId, dailyChallengeId, answer, isCorrect, durationSeconds, xpAwarded, createdAt` |
| `streaks/{uid}` | `current, weekly, monthly, longest, activeDates, milestones` |
| `achievements/{id}` | `key, name, description, rule, icon, xpReward` |
| `userAchievements/{uid}_{achievementId}` | `uid, achievementId, earnedAt` |
| `questionSubmissions/{id}` | `submittedBy, draftQuestion, aiValidation, duplicateCandidates, correctnessCheck, moderationStatus, moderatorId, reviewedAt` |
| `comments/{id}` | `questionId, uid, parentId, body, votes, createdAt, editedAt` |
| `notifications/{id}` | `uid, type, title, body, readAt, payload, createdAt` |
| `leaderboards/{period_key}` | `period, entries, updatedAt` |
| `aiGeneratedQuestions/{id}` | `questionId, promptVersion, model, dedupeHash, validation, generatedAt` |
| `badges/{id}` | `name, description, icon, criteria` |

Use server timestamps; denormalize display name/photo only where it meaningfully reduces reads. Keep correct answers inaccessible in public question reads until an attempt is scored by a callable function.

## Callable API

| Function | Caller | Purpose |
| --- | --- | --- |
| `submitAttempt` | student | validates answer server-side, writes attempt, awards XP and streak progress atomically |
| `getDailyChallenge` | authenticated | returns the day’s five public question payloads |
| `submitQuestion` | student | creates an untrusted community submission and starts validation |
| `reviewSubmission` | moderator/admin | approve, reject, or request changes with audit trail |
| `generateDailyChallenge` | admin/scheduler | produces, validates and publishes fresh questions |
| `coachChat` | student | performance-grounded, rate-limited AI coaching |
| `createPracticeSet` | student | returns tailored question IDs from weak categories |
| `rebuildLeaderboard` | scheduler | aggregates daily/weekly/monthly/all-time ranks |

## AI question engine

1. A scheduled function requests candidate questions constrained by category, difficulty, canonical answer, explanation and hint JSON schema.
2. Parse structured output, validate required fields, and independently recompute numeric or coding test answers where applicable.
3. Generate an embedding for title/body; reject candidates over the semantic-similarity threshold against recent questions.
4. Run a second verifier prompt for ambiguity, answer correctness, accessibility and quality.
5. Persist provenance to `aiGeneratedQuestions`; publish five approved questions transactionally to that date’s challenge.

Community submissions use the same checks but always remain `pending_moderation` until a moderator acts.

## Security and roles

- Firebase Authentication supports email/password, Google and GitHub; require verified email for community submissions.
- Firestore rules permit users to read public questions and only their own profile/statistics/attempts. Attempts, XP, roles, answers, leaderboards and publication state are server-owned.
- Use custom claims for `student`, `moderator`, `admin`; verify claims in every callable function.
- Apply App Check, per-user rate limiting, moderation audit logs, and Storage content-type/size rules.
- Store AI provider credentials only as Cloudflare Worker secrets and invoke them only from the Worker.

## Data and user flow

```text
Sign in → dashboard → fetch today’s challenge → answer → submitAttempt
  → transaction: attempt + statistics + streak + achievements
  → notification / refreshed dashboard / leaderboard aggregation

Community question → AI validation + similarity + answer verifier
  → moderator review → public questions → eligible for practice pool
```
