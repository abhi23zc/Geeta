import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

test('only the Google account owner writes progress, and administrators can read it', async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-geeta',
    firestore: { rules: await readFile('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  try {
    const google = { firebase: { sign_in_provider: 'google.com' } };
    const owner = env.authenticatedContext('progress-owner', google).firestore();
    const other = env.authenticatedContext('progress-other', google).firestore();
    const anonymous = env.authenticatedContext('progress-owner', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
    const admin = env.authenticatedContext('progress-admin', { admin: true }).firestore();
    const progress = db => doc(db, 'accountProgress/progress-owner');
    const snapshot = {
      schemaVersion: 1, snapshot: '{}', balance: 0, currentStreak: 0, bestStreak: 0,
      completedDays: 0, treeLevel: 0, updatedAt: serverTimestamp(),
    };
    await assertSucceeds(setDoc(progress(owner), snapshot));
    await assertSucceeds(getDoc(progress(owner)));
    await assertSucceeds(getDocs(collection(admin, 'accountProgress')));
    await assertFails(getDocs(collection(owner, 'accountProgress')));
    await assertFails(getDoc(progress(other)));
    await assertFails(getDoc(progress(anonymous)));
    await assertFails(setDoc(progress(other), snapshot));
    await assertFails(setDoc(progress(admin), snapshot));
    await assertFails(setDoc(progress(owner), { ...snapshot, email: 'extra data' }));
    await assertFails(setDoc(progress(owner), { ...snapshot, treeLevel: 31 }));
  } finally {
    await env.cleanup();
  }
});

