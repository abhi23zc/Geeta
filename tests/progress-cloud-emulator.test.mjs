import test from 'node:test';

test('two devices reconcile concurrent uploads and a third restores the merged snapshot', { skip: !process.env.FIRESTORE_EMULATOR_HOST }, async () => {
  const { initializeApp, deleteApp } = await import('firebase/app');
  const { connectFirestoreEmulator, getFirestore } = await import('firebase/firestore/lite');
  const { syncAccountProgress } = await import('../src/services/progress-cloud.ts');
  const { applyReceipts, emptyDailyProgress } = await import('../src/features/progress/model.ts');
  const uid = 'concurrent-progress-user';
  const apps = ['first', 'second', 'third'].map(name => initializeApp({ projectId: 'demo-geeta' }, name));
  try {
    const devices = apps.map(app => {
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', 8080, {
        mockUserToken: { sub: uid, firebase: { sign_in_provider: 'google.com' } },
      });
      return db;
    });
    const now = new Date('2026-01-01T02:00:00Z');
    const base = emptyDailyProgress(new Date('2026-01-01T00:00:00Z'), 'UTC');
    const first = applyReceipts(base, [
      { id: 'quiz', kind: 'quiz', completedAt: '2026-01-01T01:00:00Z' },
    ], now);
    const second = applyReceipts(base, [
      { id: 'ritual', kind: 'ritual', startedAt: '2026-01-01T01:00:00Z', breathingAt: '2026-01-01T01:01:00Z', completedAt: '2026-01-01T01:02:00Z' },
    ], now);
    await Promise.all([
      syncAccountProgress(devices[0], uid, first, () => true),
      syncAccountProgress(devices[1], uid, second, () => true),
    ]);
    const restored = await syncAccountProgress(devices[2], uid, base, () => true);
    if (restored.total !== 1 || restored.balance !== 20 || restored.tree.level !== 1) {
      throw new Error('Concurrent progress did not restore with the expected points and tree growth.');
    }
  } finally {
    await Promise.all(apps.map(deleteApp));
  }
});
