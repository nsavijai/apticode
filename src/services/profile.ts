import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, type Timestamp, type Unsubscribe } from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import { db } from './firebase';

export type UserProfile = { displayName?: string; bio?: string; college?: string; skills?: string[]; photoURL?: string | null; role?: 'student'|'moderator'|'admin' };
export type UserStatistics = { xp?: number; totalSolved?: number; correctCount?: number; accuracy?: number; currentStreak?: number; longestStreak?: number; rank?: number };
export type Attempt = { id: string; questionId: string; isCorrect: boolean; xpAwarded: number; durationSeconds: number; createdAt?: Timestamp };
export type CoachMessage = { id: string; role: 'user'|'assistant'; content: string; createdAt?: Timestamp };

export function observeProfile(uid: string, onValue: (profile: UserProfile) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(doc(db, 'users', uid), (snapshot) => onValue((snapshot.data() ?? {}) as UserProfile), () => onError?.());
}
export function observeStatistics(uid: string, onValue: (statistics: UserStatistics) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(doc(db, 'userStatistics', uid), (snapshot) => onValue((snapshot.data() ?? {}) as UserStatistics), () => onError?.());
}
export async function saveProfile(user: User, profile: UserProfile) {
  if (profile.displayName && profile.displayName !== user.displayName) await updateProfile(user, { displayName: profile.displayName });
  await setDoc(doc(db, 'users', user.uid), { ...profile, updatedAt: serverTimestamp() }, { merge: true });
}
export function observeAttempts(uid: string, onValue: (attempts: Attempt[]) => void, onError?: () => void): Unsubscribe {
  const attemptQuery = query(collection(db, 'attempts'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(attemptQuery, (snapshot) => onValue(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Attempt)), () => onError?.());
}
export function observeCoachMessages(uid: string, onValue: (messages: CoachMessage[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(query(collection(db, 'coachConversations', uid, 'messages'), orderBy('createdAt', 'asc'), limit(100)), (snapshot) => onValue(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as CoachMessage)), () => onError?.());
}
