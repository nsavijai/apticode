import { initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { onUserCreated } from 'firebase-functions/v2/identity';

initializeApp();
const db = getFirestore();
const openAiKey = defineSecret('OPENAI_API_KEY');
const region = 'asia-south1';
type Difficulty = 'easy' | 'medium' | 'hard';
const xpByDifficulty: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 40 };

// Initial user-owned profile and server-owned statistics are established once,
// regardless of whether the account was created through email, Google, or GitHub.
export const initializeUser = onUserCreated({ region }, async (event) => {
  const user = event.data;
  if (!user) return;
  const batch = db.batch();
  batch.set(db.doc(`users/${user.uid}`), { uid: user.uid, name: user.displayName ?? 'Apticode learner', displayName: user.displayName ?? 'Apticode learner', email: user.email ?? null, photoURL: user.photoURL ?? null, role: 'student', xp: 0, level: 1, streak: 0, questionsSolved: 0, lastActive: null, verified: user.emailVerified, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  batch.set(db.doc(`userStatistics/${user.uid}`), { xp: 0, totalSolved: 0, correctCount: 0, accuracy: 0, currentStreak: 0, longestStreak: 0, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  batch.set(db.doc(`streaks/${user.uid}`), { current: 0, longest: 0, activeDates: [], updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await batch.commit();
});

function requireUser(auth: { uid: string; token: Record<string, unknown> } | undefined) {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  return auth;
}
function requireRole(auth: { uid: string; token: Record<string, unknown> } | undefined, roles: string[]) {
  const user = requireUser(auth);
  if (!roles.includes(String(user.token.role ?? 'student'))) throw new HttpsError('permission-denied', 'Insufficient role.');
  return user;
}
function dayKey(date = new Date()) { return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }

export const getDailyChallenge = onCall({ region }, async (request) => {
  requireUser(request.auth);
  const snapshot = await db.doc(`dailyChallenges/${dayKey()}`).get();
  if (!snapshot.exists) throw new HttpsError('not-found', 'Today’s challenge is being prepared.');
  const ids = snapshot.get('questionIds') as string[];
  const docs = await Promise.all(ids.map((id) => db.doc(`questions/${id}`).get()));
  return { id: snapshot.id, questionIds: ids, questions: docs.filter((d) => d.exists).map((d) => {
    const { correctAnswer: _answer, ...safeQuestion } = d.data()!;
    return { id: d.id, ...safeQuestion };
  })};
});

export const submitAttempt = onCall({ region }, async (request) => {
  const user = requireUser(request.auth);
  const { questionId, answer, durationSeconds, dailyChallengeId } = request.data ?? {};
  if (typeof questionId !== 'string' || typeof durationSeconds !== 'number') throw new HttpsError('invalid-argument', 'Invalid attempt payload.');
  const result = await db.runTransaction(async (tx) => {
    const questionRef = db.doc(`questions/${questionId}`);
    const statsRef = db.doc(`userStatistics/${user.uid}`);
    const attemptRef = db.collection('attempts').doc();
    const userRef = db.doc(`users/${user.uid}`);
    const [question, prior, statistics] = await Promise.all([tx.get(questionRef), tx.get(db.collection('attempts').where('uid', '==', user.uid).where('questionId', '==', questionId).limit(1)), tx.get(statsRef)]);
    if (!question.exists || question.get('status') !== 'published') throw new HttpsError('not-found', 'Question unavailable.');
    const correct = JSON.stringify(question.get('correctAnswer')) === JSON.stringify(answer);
    const difficulty = question.get('difficulty') as Difficulty;
    const firstAttempt = prior.empty;
    const xp = correct ? xpByDifficulty[difficulty] + (firstAttempt ? 5 : 0) : 0;
    const nextXp = Number(statistics.get('xp') ?? 0) + xp;
    const nextSolved = Number(statistics.get('totalSolved') ?? 0) + 1;
    const nextCorrect = Number(statistics.get('correctCount') ?? 0) + (correct ? 1 : 0);
    const accuracy = Math.round((nextCorrect / nextSolved) * 100);
    const level = Math.max(1, Math.floor(Math.sqrt(nextXp / 100)) + 1);
    tx.create(attemptRef, { uid: user.uid, questionId, dailyChallengeId: dailyChallengeId ?? null, answer, isCorrect: correct, durationSeconds, xpAwarded: xp, createdAt: FieldValue.serverTimestamp() });
    tx.set(statsRef, { xp: nextXp, level, totalSolved: nextSolved, correctCount: nextCorrect, accuracy, lastActiveDate: dayKey(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(userRef, { xp: nextXp, level, questionsSolved: nextSolved, lastActive: dayKey(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { correct, xpAwarded: xp, explanation: question.get('explanation'), hint: question.get('hint'), level };
  });
  await updateStreakAndAchievements(user.uid);
  return result;
});

async function updateStreakAndAchievements(uid: string) {
  const ref = db.doc(`streaks/${uid}`); const today = dayKey(); const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  await db.runTransaction(async (tx) => {
    const current = await tx.get(ref); const previousDate = current.get('lastActiveDate');
    if (previousDate === today) return;
    const streak = previousDate === yesterday ? Number(current.get('current') ?? 0) + 1 : 1;
    tx.set(ref, { current: streak, longest: Math.max(streak, Number(current.get('longest') ?? 0)), lastActiveDate: today, activeDates: FieldValue.arrayUnion(today), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(db.doc(`users/${uid}`), { streak, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    if (streak === 7 || streak === 30) {
      tx.set(db.doc(`userAchievements/${uid}_${streak}day-streak`), { uid, achievementId: `${streak}day-streak`, earnedAt: FieldValue.serverTimestamp() });
      tx.set(db.collection('notifications').doc(), { uid, type: 'achievement', title: `${streak}-day streak unlocked`, body: 'Your consistency is paying off.', readAt: null, createdAt: FieldValue.serverTimestamp() });
    }
  });
}

export const getLeaderboard = onCall({ region }, async (request) => {
  requireUser(request.auth);
  const limit = Math.min(Math.max(Number(request.data?.limit ?? 50), 1), 100);
  const snapshot = await db.collection('userStatistics').orderBy('xp', 'desc').limit(limit).get();
  const users = await Promise.all(snapshot.docs.map((entry) => db.doc(`users/${entry.id}`).get()));
  return { entries: snapshot.docs.map((entry, index) => ({ rank: index + 1, uid: entry.id, displayName: users[index]?.get('displayName') ?? 'Apticode learner', photoURL: users[index]?.get('photoURL') ?? null, xp: Number(entry.get('xp') ?? 0), accuracy: Number(entry.get('accuracy') ?? 0), questionsSolved: Number(entry.get('totalSolved') ?? 0), streak: Number(users[index]?.get('streak') ?? 0) })) };
});

export const markNotificationRead = onCall({ region }, async (request) => {
  const user = requireUser(request.auth); const notificationId = request.data?.notificationId;
  if (typeof notificationId !== 'string') throw new HttpsError('invalid-argument', 'A notification ID is required.');
  const ref = db.doc(`notifications/${notificationId}`); const notification = await ref.get();
  if (!notification.exists || notification.get('uid') !== user.uid) throw new HttpsError('permission-denied', 'Notification unavailable.');
  await ref.update({ readAt: FieldValue.serverTimestamp() }); return { ok: true };
});

export const coachChat = onCall({ region, secrets: [openAiKey] }, async (request) => {
  const user = requireUser(request.auth); const message = String(request.data?.message ?? '').trim();
  if (!message || message.length > 2_000) throw new HttpsError('invalid-argument', 'Provide a message up to 2,000 characters.');
  const [stats, recentAttempts] = await Promise.all([
    db.doc(`userStatistics/${user.uid}`).get(),
    db.collection('attempts').where('uid', '==', user.uid).orderBy('createdAt', 'desc').limit(10).get(),
  ]);
  const summary = { xp: stats.get('xp') ?? 0, accuracy: stats.get('accuracy') ?? 0, solved: stats.get('totalSolved') ?? 0, recentCorrect: recentAttempts.docs.filter((attempt) => attempt.get('isCorrect')).length };
  const response = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${openAiKey.value()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-4.1-mini', input: [{ role: 'system', content: 'You are Apticode Coach. Give concise, encouraging, practical aptitude-learning guidance. Never invent performance data. Keep answers under 180 words.' }, { role: 'user', content: `Learner stats: ${JSON.stringify(summary)}\nQuestion: ${message}` }] }) });
  if (!response.ok) throw new HttpsError('internal', 'Coach service is unavailable.');
  const payload = await response.json() as { output_text?: string }; const reply = payload.output_text?.trim();
  if (!reply) throw new HttpsError('internal', 'Coach response was empty.');
  const conversation = db.collection('coachConversations').doc(user.uid); const batch = db.batch();
  batch.set(conversation, { uid: user.uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  batch.set(conversation.collection('messages').doc(), { role: 'user', content: message, createdAt: FieldValue.serverTimestamp() });
  batch.set(conversation.collection('messages').doc(), { role: 'assistant', content: reply, createdAt: FieldValue.serverTimestamp() });
  await batch.commit(); return { reply };
});

export const submitQuestion = onCall({ region }, async (request) => {
  const user = requireUser(request.auth); const draft = request.data?.question;
  if (!draft || typeof draft.title !== 'string' || typeof draft.body !== 'string' || !draft.correctAnswer) throw new HttpsError('invalid-argument', 'A complete question is required.');
  const doc = await db.collection('questionSubmissions').add({ submittedBy: user.uid, draftQuestion: draft, moderationStatus: 'processing', createdAt: FieldValue.serverTimestamp() });
  await validateSubmission(doc.id);
  return { submissionId: doc.id };
});

export const reviewSubmission = onCall({ region }, async (request) => {
  const moderator = requireRole(request.auth, ['moderator', 'admin']); const { submissionId, decision, feedback } = request.data ?? {};
  if (!['approved', 'rejected', 'changes_requested'].includes(decision)) throw new HttpsError('invalid-argument', 'Invalid review decision.');
  const ref = db.doc(`questionSubmissions/${submissionId}`); const submission = await ref.get();
  if (!submission.exists) throw new HttpsError('not-found', 'Submission not found.');
  const batch = db.batch(); batch.update(ref, { moderationStatus: decision, feedback: feedback ?? null, moderatorId: moderator.uid, reviewedAt: FieldValue.serverTimestamp() });
  if (decision === 'approved') batch.set(db.collection('questions').doc(), { ...submission.get('draftQuestion'), status: 'published', source: 'community', authorId: submission.get('submittedBy'), createdAt: FieldValue.serverTimestamp() });
  await batch.commit(); return { ok: true };
});

async function validateSubmission(id: string) {
  const ref = db.doc(`questionSubmissions/${id}`); const s = await ref.get(); const q = s.get('draftQuestion');
  const candidates = await db.collection('questions').where('category', '==', q.category).limit(30).get();
  const duplicateCandidates = candidates.docs.filter((d) => String(d.get('title')).toLowerCase() === q.title.toLowerCase()).map((d) => d.id);
  await ref.update({ aiValidation: { status: q.options?.length >= 2 && q.explanation ? 'passed' : 'needs_review', checkedAt: Timestamp.now() }, duplicateCandidates, correctnessCheck: { status: 'needs_moderator_verification' }, moderationStatus: 'pending_moderation' });
}

export const generateDailyChallenge = onCall({ region, secrets: [openAiKey] }, async (request) => {
  requireRole(request.auth, ['admin']); return generateChallenge(dayKey());
});
export const scheduledDailyChallenge = onSchedule({ region, schedule: '0 0 * * *', timeZone: 'Asia/Kolkata', secrets: [openAiKey] }, async () => { await generateChallenge(dayKey()); });

async function generateChallenge(key: string) {
  const existing = await db.doc(`dailyChallenges/${key}`).get(); if (existing.exists) return { status: 'exists', id: key };
  // Call OpenAI from this trusted runtime only. Keep the model response in a strict JSON schema in production.
  const prompt = 'Create 5 original aptitude questions as JSON. Include title, body, type, options, correctAnswer, explanation, hint, category, difficulty. Cover quantitative, logical, verbal, data interpretation, and coding aptitude.';
  const response = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${openAiKey.value()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-4.1-mini', input: prompt, text: { format: { type: 'json_object' } } }) });
  if (!response.ok) throw new HttpsError('internal', 'Question generation provider failed.');
  const payload = await response.json() as { output_text?: string }; const generated = JSON.parse(payload.output_text ?? '{}').questions;
  if (!Array.isArray(generated) || generated.length !== 5) throw new HttpsError('internal', 'Generator returned an invalid challenge.');
  const batch = db.batch(); const refs = generated.map((question: Record<string, unknown>) => { const ref = db.collection('questions').doc(); batch.set(ref, { ...question, status: 'published', source: 'ai', createdAt: FieldValue.serverTimestamp() }); batch.set(db.collection('aiGeneratedQuestions').doc(), { questionId: ref.id, model: 'gpt-4.1-mini', generatedAt: FieldValue.serverTimestamp() }); return ref.id; });
  batch.set(db.doc(`dailyChallenges/${key}`), { questionIds: refs, generatedAt: FieldValue.serverTimestamp(), status: 'published' }); await batch.commit(); return { status: 'created', id: key, questionIds: refs };
}
