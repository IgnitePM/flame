/**
 * Firestore access for the digest functions using the regular Firebase
 * *client* SDK (same package the frontend uses) signed in as a dedicated
 * "digest bot" account — instead of firebase-admin + a service account key.
 *
 * Many orgs disable service-account key creation entirely
 * (iam.disableServiceAccountKeyCreation), which blocks the Admin SDK
 * approach no matter who requests the key. Signing in as a normal Firebase
 * Auth user and reading through existing Firestore security rules avoids
 * that restriction completely.
 *
 * Setup (no gcloud/IAM access needed):
 *   1. Firebase Console → Authentication → Sign-in method → enable
 *      Email/Password (if not already).
 *   2. Firebase Console → Authentication → Users → Add user → create an
 *      account (e.g. digest-bot@ignitepm.com) with a strong password.
 *   3. Firebase Console → Firestore Database → admins collection → Add
 *      document, with the document ID set to that email, lowercased, and
 *      fields { email: "<same email>", role: "billing" }. This is what
 *      firestore.rules' isAnyStaff()/isBilling() check for read access.
 *   4. In Netlify env vars, set DIGEST_BOT_EMAIL / DIGEST_BOT_PASSWORD to
 *      that account's credentials, and make sure the existing
 *      VITE_FIREBASE_* variables are scoped to "Functions" too (not just
 *      Builds), since this reuses the same Firebase project config.
 */

import { getApps, initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';

function getFirebaseConfig() {
  const config = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
  };
  if (!config.apiKey || !config.projectId) {
    throw new Error(
      'Missing VITE_FIREBASE_* environment variables in the Functions scope (needed for the digest bot to sign in).',
    );
  }
  return config;
}

let dbPromise = null;

async function signInAndGetDb() {
  const email = process.env.DIGEST_BOT_EMAIL;
  const password = process.env.DIGEST_BOT_PASSWORD;
  if (!email || !password) {
    throw new Error('Missing DIGEST_BOT_EMAIL or DIGEST_BOT_PASSWORD environment variables.');
  }
  const app = getApps()[0] || initializeApp(getFirebaseConfig());
  const auth = getAuth(app);
  await signInWithEmailAndPassword(auth, email, password);
  return getFirestore(app);
}

/**
 * Storage handle signed in as the digest bot (a staff account), so server
 * functions can write under staff-only Storage paths after verifying callers.
 */
export async function getDigestStorage() {
  await getDigestDb();
  const { getStorage } = await import('firebase/storage');
  return getStorage(getApps()[0]);
}

/** Cached across warm invocations of the same function instance. */
export function getDigestDb() {
  if (!dbPromise) dbPromise = signInAndGetDb();
  return dbPromise;
}

/**
 * Fetch a whole collection (optionally filtered) as plain objects with `id`.
 * `where` entries are [field, op, value] triples, same shape used throughout
 * src/App.jsx's onSnapshot/where() calls.
 */
export async function fetchCollection(db, name, { where: whereClauses = [] } = {}) {
  const ref = whereClauses.length
    ? query(collection(db, name), ...whereClauses.map(([field, op, value]) => where(field, op, value)))
    : collection(db, name);
  const snap = await getDocs(ref);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Fetch a single document by full path, e.g. 'settings/notifications'.
 * Includes `id` (same as fetchCollection) so callers never write to
 * `collection/undefined` after hydrating a fresh snapshot.
 */
export async function fetchDoc(db, path) {
  const snap = await getDoc(doc(db, path));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Merge-write a document by full path (e.g. digest cursor). */
export async function mergeDoc(db, path, data) {
  await setDoc(doc(db, path), data, { merge: true });
}

/**
 * Read-modify-write a document inside a Firestore transaction so concurrent
 * MCP writers (e.g. 11 parallel create_todo calls) do not clobber each other.
 * `mutator(currentDoc)` returns a merge patch object (or null to skip write).
 */
export async function mergeDocTransactional(db, path, mutator) {
  const ref = doc(db, path);
  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) {
      throw new Error(`Document not found: ${path}`);
    }
    const current = { id: snap.id, ...snap.data() };
    const patch = await mutator(current);
    if (patch && typeof patch === 'object' && Object.keys(patch).length > 0) {
      transaction.set(ref, patch, { merge: true });
    }
    return { current, patch };
  });
}

/**
 * Create a new document in a collection (auto id).
 * `collectionName` is top-level only (e.g. 'taskLogs', 'expenses').
 * Returns the new document id.
 */
export async function createDoc(db, collectionName, data) {
  const name = String(collectionName || '').trim();
  if (!name || name.includes('/')) {
    throw new Error('createDoc expects a top-level collection name.');
  }
  const ref = await addDoc(collection(db, name), data);
  return ref.id;
}

/** Delete a document by full path. */
export async function removeDoc(db, path) {
  await deleteDoc(doc(db, path));
}
