/**
 * Customer accounts — same Firebase Auth project, same Firestore `users/{uid}`
 * document shape, roles and flows as the live invenlogic.com.
 * Loaded lazily only on login / signup / password / dashboard pages.
 */
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, setPersistence,
  browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, signOut,
  sendPasswordResetEmail, verifyPasswordResetCode, confirmPasswordReset,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword,
} from 'firebase/auth';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, runTransaction, serverTimestamp,
  collection, query, where, orderBy, getDocs,
} from 'firebase/firestore/lite';
import { app } from './firebase-app.js';
import { LANG } from './i18n.js';

export const auth = getAuth(app);
const db = getFirestore(app);
const OWNER_EMAIL = 'admin@invenlogic.com';
const isOwnerEmail = (e) => (e || '').trim().toLowerCase() === OWNER_EMAIL;

export const ROLE_PERMISSIONS = {
  owner: ['read', 'update', 'assign', 'delete', 'export', 'manage_users', 'read:careers', 'update:careers'],
  admin: ['read', 'update', 'assign', 'export', 'read:careers', 'update:careers'],
  manager: ['read', 'update:notes'],
  hr: ['read:careers', 'update:careers'],
  user: [],
};
export const isStaffRole = (r) => r !== 'user';
export const can = (role, perm) => ROLE_PERMISSIONS[role]?.includes(perm) ?? false;

const tsToIso = (v) => (v?.toDate ? v.toDate().toISOString() : v);
const normalize = (d) => (d ? { ...d, createdAt: tsToIso(d.createdAt), lastLoginAt: tsToIso(d.lastLoginAt) } : d);

/* ---------- account flows ---------- */
export async function signUp({ email, password, fullName, companyName, mobile, state }) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;
  await setDoc(doc(db, 'users', uid), {
    uid, name: fullName, company: companyName, email, mobile, state,
    role: 'user', active: true, photoURL: cred.user.photoURL ?? null,
    createdAt: serverTimestamp(), lastLoginAt: serverTimestamp(),
  });
  rememberSession({ name: fullName, email });
  return cred.user;
}

export async function signIn(email, password, remember) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  return signInWithEmailAndPassword(auth, email, password);
}

export async function getOrCreateUserProfile(user) {
  const ref = doc(db, 'users', user.uid);
  let existed = false;
  const profile = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) { existed = true; return snap.data(); }
    const base = {
      uid: user.uid, name: user.displayName ?? '', company: '', email: user.email ?? '', mobile: user.phoneNumber ?? '',
      state: '', role: isOwnerEmail(user.email) ? 'owner' : 'user', active: true, photoURL: user.photoURL ?? null,
    };
    tx.set(ref, { ...base, createdAt: serverTimestamp(), lastLoginAt: serverTimestamp() });
    return { ...base, createdAt: new Date().toISOString() };
  });
  if (existed) { try { await updateDoc(ref, { lastLoginAt: serverTimestamp(), photoURL: user.photoURL ?? profile.photoURL ?? null }); } catch (e) { /* non-fatal */ } }
  rememberSession({ name: profile.name, email: profile.email, role: profile.role });
  return normalize(profile);
}

export const getUserProfile = async (uid) => { const s = await getDoc(doc(db, 'users', uid)); return s.exists() ? normalize(s.data()) : null; };

export function requestPasswordReset(email, lang = LANG) {
  const base = location.origin.includes('localhost') ? 'https://invenlogic.com' : location.origin;
  return sendPasswordResetEmail(auth, email, { url: `${base}${lang === 'en' ? '/en' : ''}/reset-password`, handleCodeInApp: true });
}
export const verifyResetCode = (code) => verifyPasswordResetCode(auth, code);
export const confirmReset = (code, pw) => confirmPasswordReset(auth, code, pw);

export async function signOutUser() { forgetSession(); await signOut(auth); }

/** Resolve the signed-in user once (null when signed out). */
export function currentUser() {
  return new Promise((resolve) => { const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); }); });
}

/* ---------- profile ---------- */
export const saveProfile = (uid, data) => updateDoc(doc(db, 'users', uid), data);

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export async function uploadProfilePhoto(uid, file) {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Only JPEG, PNG or WebP images are allowed.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB.');
  const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
  const r = ref(getStorage(app), `profile-photos/${uid}/${Date.now()}-${file.name}`);
  await uploadBytes(r, file);
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, 'users', uid), { photoURL: url });
  return url;
}

export async function changePassword(user, current, next) {
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  await updatePassword(user, next);
}

/* ---------- notifications (same query as the live site) ---------- */
export async function listNotifications(uid) {
  const snap = await getDocs(query(collection(db, 'notifications'), where('toUid', '==', uid), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ ...d.data(), notificationId: d.id, createdAt: tsToIso(d.data().createdAt) }));
}

/* ---------- lightweight session hint for the header (no Firebase on public pages) ---------- */
const HINT = 'il-session';
export function rememberSession(v) { try { localStorage.setItem(HINT, JSON.stringify({ name: v.name || '', email: v.email || '', role: v.role || 'user' })); } catch (e) { /* ignore */ } }
export function forgetSession() { try { localStorage.removeItem(HINT); } catch (e) { /* ignore */ } }

/* ---------- error messages (same mapping as the live site) ---------- */
const ERR = {
  'auth/invalid-credential': 'invalidCredential', 'auth/user-not-found': 'userNotFound', 'auth/wrong-password': 'wrongPassword',
  'auth/email-already-in-use': 'emailAlreadyInUse', 'auth/weak-password': 'weakPassword', 'auth/too-many-requests': 'tooManyRequests',
  'auth/network-request-failed': 'networkRequestFailed', 'auth/invalid-email': 'invalidEmail', 'auth/requires-recent-login': 'requiresRecentLogin',
  'auth/user-disabled': 'userDisabled', 'auth/missing-password': 'invalidCredential', 'auth/invalid-action-code': 'invalidResetLink', 'auth/expired-action-code': 'invalidResetLink',
};
const MSG = {
  en: {
    invalidCredential: 'Incorrect email or password. Please try again.', userNotFound: 'No account found with that email.', wrongPassword: 'Incorrect password.',
    emailAlreadyInUse: 'An account already exists with this email. Try logging in instead.', weakPassword: 'Password must be at least 8 characters.',
    tooManyRequests: 'Too many attempts. Please wait a few minutes and try again.', networkRequestFailed: 'Network error — check your connection and try again.',
    invalidEmail: 'Please enter a valid email address.', requiresRecentLogin: 'Please log out and log back in, then try again.',
    userDisabled: 'This account has been disabled. Contact support for help.', invalidResetLink: 'This reset link is invalid or has expired. Request a new one.',
    generic: 'Something went wrong. Please try again, or email us directly.',
  },
  hi: {
    invalidCredential: 'ईमेल या पासवर्ड गलत है। कृपया फिर कोशिश करें।', userNotFound: 'इस ईमेल से कोई खाता नहीं मिला।', wrongPassword: 'पासवर्ड गलत है',
    emailAlreadyInUse: 'इस ईमेल से पहले से एक खाता मौजूद है। इसके बजाय लॉग इन करने की कोशिश करें।', weakPassword: 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    tooManyRequests: 'बहुत ज़्यादा कोशिशें हो गईं। कृपया कुछ मिनट रुकें और फिर कोशिश करें।', networkRequestFailed: 'नेटवर्क में समस्या — अपना कनेक्शन जांचें और फिर कोशिश करें।',
    invalidEmail: 'कृपया एक मान्य ईमेल पता दर्ज करें।', requiresRecentLogin: 'कृपया लॉग आउट करके फिर से लॉग इन करें, फिर कोशिश करें।',
    userDisabled: 'यह खाता निष्क्रिय कर दिया गया है। सहायता के लिए सपोर्ट से संपर्क करें।', invalidResetLink: 'यह रीसेट लिंक अमान्य है या समय-सीमा समाप्त हो चुकी है। नया लिंक मंगवाएं।',
    generic: 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें, या सीधे हमें ईमेल करें।',
  },
};
export function authError(err) {
  const key = ERR[err?.code] || (err?.message && !err.code ? null : 'generic');
  if (!key) return err.message; // our own validation messages (already localized by caller)
  return MSG[LANG][key] || MSG.en[key];
}
