import {
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { SignupInput } from './validation';

export function getAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Wrong email or password.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Sign in instead.';
    case 'auth/weak-password':
      return 'Password must have at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a moment and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was closed.';
    case 'auth/popup-blocked':
      return 'The browser blocked the Google popup. Allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.';
    case 'auth/user-disabled':
      return 'This account is disabled. Contact the transport office.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'Your account is not allowed to do this action.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed.';
  }
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export async function resetPasswordForEmail(email: string) {
  const clean = email.trim().toLowerCase();
  if (typeof window === 'undefined') {
    return sendPasswordResetEmail(auth, clean);
  }
  return sendPasswordResetEmail(auth, clean, {
    url: `${window.location.origin}/login`,
  });
}

export async function registerStudentWithEmail(input: SignupInput) {
  const email = input.email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, email, input.password);

  await setDoc(doc(db, 'profiles', cred.user.uid), {
    full_name: input.full_name.trim(),
    email,
    role: 'student',
    enrollment_no: input.enrollment_no.trim(),
    department: input.department?.trim() || null,
    phone: input.phone?.trim() || null,
    avatar_url: null,
    is_active: true,
    created_at: serverTimestamp(),
  });

  try {
    await sendVerificationEmailToCurrentUser();
  } catch (err) {
    console.warn('Could not send verification email during sign up:', err);
  }
  return cred;
}

export async function sendVerificationEmailToCurrentUser() {
  const current = auth.currentUser;
  if (!current) throw new Error('Please sign in first.');
  try {
    await sendEmailVerification(current);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'auth/too-many-requests') {
      throw new Error('Too many emails sent. Wait a moment and try again.');
    }
    throw error;
  }
}

export async function refreshCurrentUser(): Promise<User | null> {
  const current = auth.currentUser;
  if (!current) return null;
  await current.reload();
  await current.getIdToken(true);
  return auth.currentUser;
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  const email = (result.user.email || '').toLowerCase();
  const userRef = doc(db, 'profiles', result.user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      full_name: result.user.displayName || 'PU Student',
      email,
      role: 'student',
      enrollment_no: null,
      department: null,
      phone: null,
      avatar_url: result.user.photoURL || null,
      is_active: true,
      created_at: serverTimestamp(),
    });
  }
  return result;
}

export async function logOut() {
  return signOut(auth);
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
