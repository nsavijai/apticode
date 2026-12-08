import { GithubAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, githubProvider, googleProvider } from './firebase';

export const observeSession = (callback: (user: User | null) => void) => onAuthStateChanged(auth, (user) => {
  if (user) void createProfile(user).catch(() => undefined);
  callback(user);
});
export const logout = () => signOut(auth);

async function createProfile(user: User, displayName?: string) {
  const profileRef = doc(db, 'users', user.uid);
  if ((await getDoc(profileRef)).exists()) return;
  await setDoc(profileRef, {
    displayName: displayName || user.displayName || 'Apticode learner', email: user.email,
    photoURL: user.photoURL || null, role: 'student', createdAt: serverTimestamp(), verified: user.emailVerified,
  }, { merge: true });
}

export async function register(name: string, email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  await createProfile(credential.user, name);
  await sendEmailVerification(credential.user);
}
export const login = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email);
export async function loginWithProvider(provider: GoogleAuthProvider | GithubAuthProvider) {
  const result = await signInWithPopup(auth, provider); await createProfile(result.user); return result.user;
}
export { googleProvider, githubProvider };
