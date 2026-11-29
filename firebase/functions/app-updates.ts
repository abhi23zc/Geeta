import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest, type Request } from 'firebase-functions/v2/https';
import type { Response } from 'express';
import { emptyAppUpdate, parseAppUpdate } from '../../shared/app-updates';
class RevisionConflict extends Error {}
export async function appUpdatesHandler(req: Request, res: Response) {
  res.set('Cache-Control', 'no-store');
  try {
    const ref = getFirestore().doc('appUpdates/current');
    if (req.path === '/api/app-updates' && req.method === 'GET') {
      res.json(parseAppUpdate((await ref.get()).data() ?? emptyAppUpdate())); return;
    }
    let actor: string;
    try {
      const user = await getAuth().verifyIdToken((req.headers.authorization ?? '').replace(/^Bearer /, ''), true);
      if (user.admin !== true) throw Error('Forbidden');
      actor = user.uid;
    } catch { res.status(403).json({ error: 'Admin access required' }); return; }
    if (req.path !== '/api/admin/app-updates') { res.status(404).json({ error: 'Unknown endpoint' }); return; }
    if (req.method === 'GET') { res.json(parseAppUpdate((await ref.get()).data() ?? emptyAppUpdate())); return; }
    if (req.method !== 'POST') { res.status(405).json({ error: 'GET or POST required' }); return; }
    if (JSON.stringify(req.body ?? {}).length > 24000) { res.status(413).json({ error: 'Request too large' }); return; }
    const next = parseAppUpdate(req.body);
    const saved = await getFirestore().runTransaction(async tx => {
      const current = parseAppUpdate((await tx.get(ref)).data() ?? emptyAppUpdate());
      if (current.revision !== next.revision) throw new RevisionConflict('Another admin saved first. Reload before publishing.');
      const saved = { ...next, revision: current.revision + 1 };
      tx.set(ref, { ...saved, actor, updatedAt: new Date().toISOString() });
      return saved;
    });
    res.json(saved);
  } catch (e) { res.status(e instanceof RevisionConflict ? 409 : 400).json({ error: e instanceof Error ? e.message : 'Update operation failed' }); }
}
export const appUpdatesApi = onRequest({ region: 'asia-south1', cors: true, maxInstances: 10 }, appUpdatesHandler);
