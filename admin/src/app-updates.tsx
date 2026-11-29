import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { emptyAppUpdate, parseAppUpdate, PLAY_URL, type AppUpdate } from '../../shared/app-updates';
export function AppUpdatesWorkspace({ user, onBack }: { user: User; onBack(): void }) {
  const [form, setForm] = useState(emptyAppUpdate), [published, setPublished] = useState<AppUpdate | null>(null);
  const [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false), [status, setStatus] = useState('');
  const locked = useRef(false);
  async function api(value?: AppUpdate) {
    const response = await fetch('/api/admin/app-updates', { method: value ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(value ? { 'Content-Type': 'application/json' } : {}) }, ...(value ? { body: JSON.stringify(parseAppUpdate(value)) } : {}) });
    const body = await response.json(); if (!response.ok) throw Error(body.error ?? 'Update operation failed');
    return parseAppUpdate(body);
  }
  async function action(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    try { await fn(); } catch (e) { setStatus(e instanceof Error ? e.message : String(e)); }
    finally { locked.current = false; setBusy(false); }
  }
  async function load() { const next = await api(); setForm(next); setPublished(next); setDirty(false); setStatus('Current announcement loaded.'); }
  useEffect(() => { void action(load); }, [user.uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave);
  }, [dirty]);
  function edit(patch: Partial<AppUpdate>) { setForm(f => ({ ...f, ...patch })); setDirty(true); }
  async function save(value: AppUpdate) { const next = await api(value); setForm(next); setPublished(next); setDirty(false); setStatus(next.enabled ? 'Announcement published.' : 'Announcement disabled.'); }
  return <>
    <header><h1>App Updates</h1><button disabled={busy} onClick={() => { if (!dirty || confirm('Leave unsaved update edits?')) onBack(); }}>Content workspace</button></header>
    <p role="status">{status}</p>
    <section><h2>Android update announcement</h2>
      <p>Publish the target release to all affected users on Google Play before enabling this announcement. Only app releases containing the update gate can show it.</p>
      <p>One skip per target build. The next fresh launch requires updating. Message edits and disabling/re-enabling do not reset skips.</p>
      <fieldset disabled={busy || !published}>
        <label><input type="checkbox" checked={form.enabled} onChange={e => edit({ enabled: e.target.checked })} /> Enable announcement</label>
        <label>Target Android build number (versionCode)<input type="number" min="1" max="2100000000" step="1" required value={form.targetBuild} onChange={e => edit({ targetBuild: Number(e.target.value) })} /></label>
        <label>Display version<input maxLength={60} value={form.displayVersion} onChange={e => edit({ displayVersion: e.target.value })} /></label>
        <label>Popup title<input maxLength={160} value={form.title} onChange={e => edit({ title: e.target.value })} /></label>
        <label>Message<textarea rows={8} maxLength={4000} value={form.message} onChange={e => edit({ message: e.target.value })} /></label>
        <p>Destination: <a href={PLAY_URL} target="_blank" rel="noreferrer">Aarambh on Google Play</a></p>
        <button className="primary" onClick={() => void action(() => save(form))}>Save / Publish</button>
        <button disabled={!published?.enabled} onClick={() => void action(() => save({ ...published!, enabled: false }))}>Disable announcement now</button>
      </fieldset>
      <button disabled={busy} onClick={() => { if (!dirty || confirm('Reload and discard unsaved update edits?')) void action(load); }}>Reload current announcement</button>
    </section>
    <section aria-label="Popup preview"><h2>Popup preview</h2><div className="app-update-preview">
      <h3>{form.title || 'Popup title'}</h3><p>{form.displayVersion || 'Display version'}</p><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{form.message || 'Your message appears here, exactly as entered.'}</p>
      <p>You can skip this update once. Updating will be required the next time you launch Aarambh.</p>
      <button type="button" tabIndex={-1} aria-disabled="true" className="primary">Update now</button><small>Skip once</small>
      <p>After skipping, the next launch shows the same popup with no Skip or close button.</p>
    </div></section>
  </>;
}
