import { auth } from './firebase';

type ApiOptions = Omit<RequestInit, 'body'> & { body?: unknown };
const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (!baseUrl) throw new Error('The Apticode API is not configured. Set VITE_API_BASE_URL.');
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in is required.');
  const token = await user.getIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  const payload = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? `Request failed (${response.status})`);
  return payload;
}

export type AttemptInput = { questionId: string; answer: unknown; durationSeconds: number; dailyChallengeId?: string };
export type DailyQuestion = { id: string; title: string; body: string; category: string; topic?: string; difficulty: 'easy'|'medium'|'hard'; options?: string[]; type: 'mcq'|'multiple_select'|'numeric'|'text'|'coding'|'true_false'; tags?: string[]; hint?: string; hints?: string[]; constraints?: string[]; examples?: Array<{ input?: string; output?: string; explanation?: string }>; timeLimitMs?: number; memoryLimitMb?: number; acceptanceRate?: number };
export type DailyChallenge = { id?: string; questions: DailyQuestion[]; generatedAt?: string };
export type LeaderboardEntry = { rank: number; uid: string; displayName: string; photoURL: string | null; xp: number; accuracy: number; questionsSolved: number; streak: number };
export type AttemptResult = { correct: boolean; xpAwarded: number; explanation: string | null; hint: string | null; correctAnswer?: unknown; attemptId?: string; alreadyRewarded?: boolean };
export type QuestionBankItem = { id: string; title: string; body: string; category: string; topic?: string; difficulty: 'easy'|'medium'|'hard'; type: 'mcq'|'multiple_select'|'numeric'|'text'|'coding'|'true_false'; options?: string[]; tags?: string[]; hint?: string; hints?: string[]; constraints?: string[]; examples?: Array<{ input?: string; output?: string; explanation?: string }>; timeLimitMs?: number; memoryLimitMb?: number; acceptanceRate?: number; createdAt?: string };
export const ensureUser = () => request<{ ok: true }>('/api/user/ensure', { method: 'POST' });
export const getDailyChallenge = () => request<DailyChallenge>('/api/daily');
export const submitAttempt = (input: AttemptInput) => request<AttemptResult>('/api/attempts/submit', { method: 'POST', body: input });
export const getQuestionBank = (filters: { category?: string; difficulty?: string; topic?: string; search?: string; limit?: number } = {}) => request<{ questions: QuestionBankItem[] }>('/api/questions?' + new URLSearchParams(Object.entries(filters).filter(([, value]) => value && value !== 'all').map(([key, value]) => [key, String(value)])).toString());
export const getQuestion = (questionId: string) => request<{ question: QuestionBankItem }>(`/api/questions/${encodeURIComponent(questionId)}`);
export const runCode = (input: { questionId: string; language: string; code: string }) => request<{ execution: { status?: string; stdout?: string; stderr?: string; testsPassed?: number; testsTotal?: number } }>('/api/coding/run', { method: 'POST', body: input });
export const submitCommunityQuestion = (question: unknown) => request<{ submissionId: string; status: string }>('/api/community/submit', { method: 'POST', body: question });
export const reviewSubmission = (submissionId: string, decision: 'approved' | 'rejected' | 'changes_requested', feedback?: string) => request<{ status: string }>('/api/questions/verify', { method: 'POST', body: { submissionId, decision, feedback } });
export const generateDailyChallenge = () => request<{ questionIds: string[] }>('/api/daily/generate', { method: 'POST' });
export const getLeaderboard = (limit = 50) => request<{ entries: LeaderboardEntry[] }>(`/api/leaderboard?limit=${encodeURIComponent(limit)}`);
export const markNotificationRead = (notificationId: string) => request<{ ok: true }>(`/api/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' });
export const coachChat = (message: string) => request<{ reply: string }>('/api/coach/chat', { method: 'POST', body: { message } });
