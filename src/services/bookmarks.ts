import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';

export function observeBookmarks(uid: string, onValue: (ids: Set<string>) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(query(collection(db, 'bookmarks'), where('uid', '==', uid)), (snapshot) => onValue(new Set(snapshot.docs.map((item) => String(item.get('questionId'))))), () => onError?.());
}
export async function toggleBookmark(uid: string, questionId: string, saved: boolean) {
  const ref = doc(db, 'bookmarks', `${uid}_${questionId}`);
  if (saved) await deleteDoc(ref); else await setDoc(ref, { uid, questionId, createdAt: serverTimestamp() });
}
