import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const [projectId, uid] = process.argv.slice(2);
if (!projectId || !uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
  throw new Error('After verifying the deletion request, provide the Firebase project ID and the verified user UID.');
}
const app = initializeApp({ projectId, credential: applicationDefault() });
const auth = getAuth(app);
const db = getFirestore(app);

// Both write paths check this marker, including requests already in flight.
await db.doc(`deletedProgressAccounts/${uid}`).set({ requestedAt: new Date() });
try { await auth.deleteUser(uid); }
catch (cause) { if (cause.code !== 'auth/user-not-found') throw cause; }
await db.recursiveDelete(db.doc(`quizAccounts/${uid}`));
await db.doc(`accountProgress/${uid}`).delete();
console.log('Deleted the verified account and both progress datasets.');
