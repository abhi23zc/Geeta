import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { getBlob, getMetadata, ref, uploadBytesResumable, type FirebaseStorage, type UploadTask } from 'firebase/storage';
import { parseMusicReleaseV2, MUSIC_THEMES, localized, mediaUsage, missingTranslations, type Localized, type MusicDestination, type MusicImage, type MusicReleaseV2, type MusicSection } from '../../shared/music-presentation';
import { MUSIC_MAX_BYTES, parseMusicAsset, type MusicAsset } from '../../shared/music';
import { musicFolderDraft, readMusicFolder } from './music-folder-import';
import { categoryUsage, changeSummary, DraftQueue, editorSeed, moveItem, newSection, removeImage, removeCatalogItem } from './music-editor-model';
import { MusicPreview } from './music-preview';
import './music.css';

type Page = MusicReleaseV2;
type Edit = (change: (page: Page) => Page) => void;
const uid = () => crypto.randomUUID();
const clone = <T,>(value: T): T => structuredClone(value);
const clean = (value: unknown) => JSON.parse(JSON.stringify(value));
const optional = (text: string) => text.trim() ? text : undefined;
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <label className="music-toggle"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} />{label}</label>; }
function TextField({ label, value, change, multiline = false }: { label: string; value: string; change: (value: string) => void; multiline?: boolean }) { return <label>{label}{multiline ? <textarea rows={3} value={value} onChange={e => change(e.target.value)} /> : <input value={value} onChange={e => change(e.target.value)} />}</label>; }
function CopyField({ label, value, change, language }: { label: string; value: Localized; change: (value: Localized) => void; language: 'en' | 'hi' }) { return <TextField label={`${label}${language === 'hi' ? ' · Hindi (optional)' : ' · English'}`} value={value[language] ?? ''} change={text => change({ ...value, [language]: text })} />; }
function ThemeField({ value, change, label = 'Appearance' }: { value: string; change: (value: typeof MUSIC_THEMES[number]) => void; label?: string }) { return <label>{label}<select value={value} onChange={e => change(e.target.value as typeof MUSIC_THEMES[number])}>{MUSIC_THEMES.map(theme => <option key={theme} value={theme}>{({ gita: 'Sacred amber / book', mantra: 'Warm saffron / sparkle', raga: 'Rose / music', flute: 'Forest / flute', pranayama: 'Ocean / breath', soundscape: 'Golden / sun' })[theme]}</option>)}</select></label>; }
function ImagePicker({ page, value, change }: { page: Page; value?: string; change: (id?: string) => void }) { const selected = page.media.find(m => m.id === value); return <label>Artwork<select value={value ?? ''} onChange={e => change(e.target.value || undefined)}><option value="">Use generated artwork</option>{page.media.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>{selected && <img className="music-thumb" src={selected.thumbnail} alt={selected.alt.en} />}</label>; }
function DestinationPicker({ page, value, change, featured = false }: { page: Page; value: MusicDestination; change: (v: MusicDestination) => void; featured?: boolean }) {
  const values = value.type === 'track' ? page.tracks.map(t => ({ id: t.id, title: t.metadata.en.title })) : value.type === 'playlist' ? page.playlists.map(p => ({ id: p.id, title: p.metadata.en.title })) : page.categories.filter(c => !c.archived).map(c => ({ id: c.id, title: c.name.en }));
  return <fieldset><legend>Button destination</legend><label>Open<select value={value.type} onChange={e => { const type = e.target.value as MusicDestination['type']; if (type === 'library') change({ type }); else { const id = type === 'track' ? page.tracks[0]?.id : type === 'playlist' ? page.playlists[0]?.id : page.categories.find(c => !c.archived)?.id; change({ type, id: id ?? '' }); } }}>{!featured && <option value="library">Music Library</option>}<option value="track">A recording</option><option value="playlist">A playlist</option>{!featured && <option value="category">A category</option>}</select></label>{value.type !== 'library' && <label>Choose content<select value={value.id} onChange={e => change({ ...value, id: e.target.value })}><option value="">Choose…</option>{values.map(v => <option key={v.id} value={v.id}>{v.title}</option>)}</select></label>}{(value.type === 'track' || value.type === 'playlist') && <Toggle label="Start playback when the button is pressed" value={value.play ?? false} onChange={play => change({ ...value, play })} />}</fieldset>;
}
function OrderedPicker({ label, options, values, change }: { label: string; options: { id: string; title: string }[]; values: string[]; change: (v: string[]) => void }) {
  const [query, setQuery] = useState('');
  return <fieldset><legend>{label}</legend><input aria-label={`Search ${label}`} placeholder="Find content…" value={query} onChange={e => setQuery(e.target.value)} /><div className="music-choice-list">{options.filter(o => o.title.toLowerCase().includes(query.toLowerCase())).map(o => <Toggle key={o.id} label={o.title} value={values.includes(o.id)} onChange={checked => change(checked ? [...values, o.id] : values.filter(id => id !== o.id))} />)}</div>{values.map((id, i) => <div className="music-order" key={`${id}-${i}`}><span>{i + 1}. {options.find(o => o.id === id)?.title ?? 'Missing content'}</span><button type="button" aria-label={`Move ${options.find(o => o.id === id)?.title ?? 'item'} up`} disabled={!i} onClick={() => change(moveItem(values, i, i - 1))}>↑</button><button type="button" aria-label="Move item down" disabled={i === values.length - 1} onClick={() => change(moveItem(values, i, i + 1))}>↓</button></div>)}</fieldset>;
}
function SectionEditor({ page, section, edit, language }: { page: Page; section: MusicSection; edit: Edit; language: 'en' | 'hi' }) {
  const patch = (value: Partial<MusicSection>) => edit(p => ({ ...p, presentation: { ...p.presentation, sections: p.presentation.sections.map(s => s.id === section.id ? { ...s, ...value } as MusicSection : s) } }));
  const options = section.type === 'categories' ? page.categories.filter(c => !c.archived).map(c => ({ id: c.id, title: c.name.en })) : section.type === 'playlists' ? page.playlists.map(p => ({ id: p.id, title: p.metadata.en.title })) : page.tracks.map(t => ({ id: t.id, title: `${t.metadata.en.title}${t.availability === 'comingSoon' ? ' · Coming soon' : ''}` }));
  return <><Toggle label="Show this section" value={section.visible} onChange={visible => patch({ visible })} /><CopyField label="Section heading" value={section.title} language={language} change={title => patch({ title })} /><CopyField label="Description" value={section.subtitle} language={language} change={subtitle => patch({ subtitle })} /><ThemeField value={section.theme} change={theme => patch({ theme })} />
    {'target' in section ? <>{section.type === 'featured' && <p className="music-hint">When a listener has played music before, the app automatically shows their last played song (“Continue Listening”). This featured selection is shown as the fallback for brand-new listeners.</p>}<DestinationPicker featured={section.type === 'featured'} page={page} value={section.target} change={target => patch({ target })} /><CopyField label="Button label" value={section.button} language={language} change={button => patch({ button })} /><ImagePicker page={page} value={section.imageId} change={imageId => patch({ imageId })} /></> : <>
      <label>Layout<select value={section.layout} onChange={e => patch({ layout: e.target.value as MusicSection['layout'] })}>{(section.type === 'categories' ? ['chips', 'cards'] : ['list', 'cards']).map(layout => <option key={layout} value={layout}>{layout === 'chips' ? 'Category chips' : layout === 'cards' ? 'Horizontal cards' : 'Compact list'}</option>)}</select></label>
      {section.type === 'tracks' && <label>Automatically include a category<select value={section.categoryId ?? ''} onChange={e => patch({ categoryId: e.target.value || undefined, ids: [] })}><option value="">All recordings / manual selection</option>{page.categories.filter(c => !c.archived).map(c => <option key={c.id} value={c.id}>{c.name.en}</option>)}</select></label>}
      {!(section.type === 'tracks' && section.categoryId) && <><p className="music-hint">Leave the selection empty to automatically include all eligible content.</p><OrderedPicker label="Selected content" options={options} values={section.ids} change={ids => patch({ ids })} /></>}
    </>}</>;
}

export function MusicWorkspace({ user, storage }: { user: User; storage: FirebaseStorage }) {
  const [page, setPage] = useState<Page>(editorSeed), [loaded, setLoaded] = useState(false), [status, setStatus] = useState('Loading music studio…'), [busy, setBusy] = useState(false);
  const [area, setArea] = useState<'library' | 'home' | 'categories' | 'tracks' | 'playlists' | 'media'>('library');
  const [language, setLanguage] = useState<'en' | 'hi'>('en'), [small, setSmall] = useState(true), [selected, setSelected] = useState('');
  const [release, setRelease] = useState<string | null>(null), [published, setPublished] = useState<Page | null>(null), [history, setHistory] = useState<{ id: string; publishedAt: string; actor: string }[]>([]);
  const [review, setReview] = useState(false), [recovered, setRecovered] = useState<Page | null>(null), [imageFiles, setImageFiles] = useState<MusicImage[]>([]);
  const [reframeId, setReframeId] = useState<string | null>(null);
  const [audioPreview, setAudioPreview] = useState('');
  const [folder, setFolder] = useState<File[]>([]);
  const [folderRights, setFolderRights] = useState(false), [excludePlaceholder, setExcludePlaceholder] = useState(false);
  const [folderStatus, setFolderStatus] = useState('');
  const [upload, setUpload] = useState<File | null>(null), [focalX, setFocalX] = useState(50), [focalY, setFocalY] = useState(50), [uploadPreview, setUploadPreview] = useState('');
  const restoringFrom = useRef<string | null>(null);
  const task = useRef<UploadTask | null>(null), drag = useRef<number | null>(null), alive = useRef(true), editVersion = useRef(0), baseRef = useRef<string | null>(null);
  const folderTasks = useRef(new Set<UploadTask>());
  const [draftQueue] = useState(() => new DraftQueue());
  const draftKey = `music-studio-v2:${user.uid}`;
  const api = useCallback(async (path: string, body: unknown) => { const response = await fetch(`/api/music/admin/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const value = await response.json(); if (!response.ok) throw Error(response.status === 409 ? 'Another publication was made. Your draft is safe. Reload the server version to compare before publishing again.' : value.error ?? 'Music operation failed'); return value; }, [user]);
  const edit: Edit = change => { editVersion.current++; setPage(p => change(clone(p))); setReview(false); };
  const load = useCallback(async () => {
    const data = await api('load', {});
    if (!alive.current) return;
    const next = data.draft ?? data.release ?? editorSeed();
    const normalized = next.schemaVersion === 1 ? parseMusicReleaseV2(next) : next as Page;
    setPage(normalized); setPublished(data.release ? parseMusicReleaseV2(data.release) : null); setRelease(data.releaseId); baseRef.current = data.releaseId; setHistory(data.releases); setImageFiles(data.media ?? []); setLoaded(true); setReview(false);
    try { const local = JSON.parse(localStorage.getItem(draftKey) ?? 'null'); if (local?.page?.schemaVersion === 2 && local.savedAt > Date.parse(data.draftUpdatedAt ?? '1970-01-01') && JSON.stringify(local.page) !== JSON.stringify(normalized)) setRecovered(local.page); } catch { /* Keep server draft when local recovery is unreadable. */ }
    setStatus('Ready to edit. Changes are drafts until you publish.');
  }, [api, draftKey]);
  useEffect(() => { alive.current = true; void load().catch(error => { if (alive.current) setStatus(`Could not load studio: ${String(error)}. Reload to retry.`); }); return () => { alive.current = false; task.current?.cancel(); folderTasks.current.forEach(upload => upload.cancel()); }; }, [load]);
  useEffect(() => {
    if (!loaded || !editVersion.current) return;
    const version = editVersion.current;
    try { localStorage.setItem(draftKey, JSON.stringify({ page: clean(page), savedAt: Date.now(), baseReleaseId: baseRef.current })); } catch { setStatus('Local draft storage is full. Keep this page open until the server draft is saved.'); }
    const timer = setTimeout(() => { if (version !== editVersion.current) return; setStatus('Saving draft…'); void draftQueue.enqueue(async () => { if (version !== editVersion.current) return; await api('draft', { catalog: clean(page), editorVersion: 2 }); }).then(() => { if (alive.current && version === editVersion.current) setStatus('Draft saved'); }).catch(error => { if (alive.current) setStatus(`Server save failed; your local draft is retained. ${String(error)}`); }); }, 900);
    return () => clearTimeout(timer);
  }, [page, loaded, draftKey, api, draftQueue]);
  useEffect(() => { if (!upload) { setUploadPreview(''); return; } const url = URL.createObjectURL(upload); setUploadPreview(url); return () => URL.revokeObjectURL(url); }, [upload]);
  async function action(work: () => Promise<void>) { if (busy) return; setBusy(true); try { await work(); } catch (error) { setStatus(String(error)); } finally { if (alive.current) setBusy(false); } }
  const changePage = <K extends keyof Page>(key: K, value: Page[K]) => edit(p => ({ ...p, [key]: value }));
  const textProps = { language };
  const section = page.presentation.sections.find(s => s.id === selected);
  const category = page.categories.find(c => c.id === selected);
  const track = page.tracks.find(t => t.id === selected);
  const playlist = page.playlists.find(p => p.id === selected);
  const patchCategory = (patch: Partial<NonNullable<typeof category>>) => edit(p => ({ ...p, categories: p.categories.map(c => c.id === selected ? { ...c, ...patch } : c) }));
  const patchTrack = (patch: Partial<NonNullable<typeof track>>) => edit(p => ({ ...p, tracks: p.tracks.map(t => t.id === selected ? { ...t, ...patch } : t) }));
  const patchPlaylist = (patch: Partial<NonNullable<typeof playlist>>) => edit(p => ({ ...p, playlists: p.playlists.map(t => t.id === selected ? { ...t, ...patch } : t) }));
  function metadataField(kind: 'track' | 'playlist', key: 'title' | 'subtitle' | 'artist' | 'album', value: string) {
    const item = kind === 'track' ? track : playlist; if (!item) return;
    const metadata = { ...item.metadata, [language]: { ...(item.metadata[language] ?? { title: '' }), [key]: key === 'title' ? value : optional(value) } };
    const unavailableTranslations: ('hi')[] = metadata.hi?.title.trim() ? [] : ['hi'];
    if (!metadata.hi?.title.trim()) delete metadata.hi;
    if (kind === 'track') patchTrack({ metadata, unavailableTranslations }); else patchPlaylist({ metadata });
  }
  async function previewAudio(path: string) {
    try { const blob = await getBlob(ref(storage, path), MUSIC_MAX_BYTES); setAudioPreview(URL.createObjectURL(blob)); setStatus('Recording preview ready.'); }
    catch { setStatus('Your recording is saved. The preview could not be loaded; try Preview again or play it after publishing. You do not need to upload it again.'); }
  }
  useEffect(() => () => { if (audioPreview) URL.revokeObjectURL(audioPreview); }, [audioPreview]);
  useEffect(() => { storage.maxOperationRetryTime = 15000; }, [storage]);
  async function uploadAudio(file: File) {
    const targetId = track?.id;
    if (!track || !file.size || file.size > MUSIC_MAX_BYTES || !/\.(mp3|m4a)$/i.test(file.name)) throw Error('Choose an MP3 or M4A up to 200 MB');
    const path = `music/uploads/${user.uid}/${uid()}.${file.name.toLowerCase().endsWith('.mp3') ? 'mp3' : 'm4a'}`;
    task.current = uploadBytesResumable(ref(storage, path), file, { contentType: file.name.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4' });
    await new Promise<void>((resolve, reject) => task.current!.on('state_changed', snapshot => setStatus(`Uploading recording: ${Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100)}%`), reject, resolve));
    setStatus('Checking recording duration and audio…'); const asset = await api('validate-asset', { path });
    edit(p => ({ ...p, tracks: p.tracks.map(t => t.id === targetId ? { ...t, asset, bundledId: undefined, availability: 'available', revision: uid() } : t) })); setAudioPreview(URL.createObjectURL(file)); setStatus('Recording uploaded and verified. Preview is ready. Review your draft before publishing.');
  }
  async function importFolder() {
    if (!folder.length || !folderRights) return;
    setFolderStatus('Reading the manifest and checking local audio…');
    const recordings = await readMusicFolder(folder);
    const assets = new Map<string, MusicAsset>(page.tracks.flatMap(track => track.asset ? [[track.asset.sha256, track.asset]] : []));
    const pending = recordings.filter(recording => !assets.has(recording.sha));
    const catalog = () => musicFolderDraft(page, published, recordings, assets, excludePlaceholder);
    catalog();
    await draftQueue.flush();
    let expected = parseMusicReleaseV2(page);
    const checkDraft = async () => {
      const latest = await api('load', {});
      if (latest.releaseId !== release || JSON.stringify(parseMusicReleaseV2(latest.draft ?? latest.release ?? editorSeed())) !== JSON.stringify(expected))
        throw Error('The server draft changed. Reload the studio before resuming this folder import.');
    };
    const saveBatch = async () => {
      const next = catalog();
      await draftQueue.enqueue(async () => {
        await checkDraft();
        await api('draft', { catalog: next, editorVersion: 2 });
      });
      expected = next;
      if (alive.current) { setPage(next); setReview(false); }
    };
    await checkDraft();
    editVersion.current = 0;
    for (let i = 0; i < pending.length; i += 4) {
      if (!alive.current) return;
      const completed = recordings.length - pending.length + i;
      setFolderStatus(`${completed} of ${recordings.length} verified. Uploading the next batch…`);
      const batch = await Promise.allSettled(pending.slice(i, i + 4).map(async recording => {
        const path = `music/uploads/${user.uid}/bulk-${recording.sha}.mp3`;
        const target = ref(storage, path);
        try { await getMetadata(target); }
        catch (error) {
          if ((error as { code?: string }).code !== 'storage/object-not-found') throw error;
          const upload = uploadBytesResumable(target, recording.file, { contentType: 'audio/mpeg' });
          folderTasks.current.add(upload);
          try { await upload; } finally { folderTasks.current.delete(upload); }
        }
        const asset = parseMusicAsset(await api('validate-asset', { path }));
        if (asset.sha256 !== recording.sha) throw Error('The verified audio does not match ' + recording.title);
        assets.set(recording.sha, asset);
      }));
      if (!alive.current) return;
      await saveBatch();
      const failure = batch.find(result => result.status === 'rejected');
      if (failure?.status === 'rejected') {
        setFolderStatus('Verified recordings were saved. Select Import folder again to resume.');
        throw failure.reason;
      }
    }
    if (!pending.length) await saveBatch();
    setFolderStatus(`All ${recordings.length} recordings are verified and saved in the draft.`);
    setStatus('Folder import complete. Review the draft before publishing.');
    setReview(true);
  }
  async function uploadImage() {
    if (!upload || (!reframeId && upload.size > 10 * 1024 * 1024) || !['image/jpeg', 'image/png', 'image/webp'].includes(upload.type)) throw Error('Choose a JPEG, PNG or WebP image up to 10 MB');
    if (reframeId) { const image: MusicImage = await api('recrop-image', { imageId: reframeId, crop: { x: focalX, y: focalY } }); edit(p => ({ ...p, media: [...p.media, image] })); setImageFiles(images => [image, ...images]); setUpload(null); setReframeId(null); setStatus('New crop saved. Choose it for any card; other placements keep their existing artwork.'); return; }
    const ext = upload.type === 'image/jpeg' ? 'jpg' : upload.type === 'image/png' ? 'png' : 'webp';
    const path = `music/image-uploads/${user.uid}/${uid()}.${ext}`;
    task.current = uploadBytesResumable(ref(storage, path), upload, { contentType: upload.type });
    await new Promise<void>((resolve, reject) => task.current!.on('state_changed', s => setStatus(`Uploading artwork: ${Math.round(s.bytesTransferred / s.totalBytes * 100)}%`), reject, resolve));
    const image: MusicImage = await api('validate-image', { path, name: upload.name.slice(0, 200), crop: { x: focalX, y: focalY } });
    edit(p => ({ ...p, media: [...p.media, image] })); setImageFiles(images => [image, ...images]); setUpload(null); setStatus('Artwork added. Choose it from any artwork picker.');
  }
  let issue = ''; try { parseMusicReleaseV2(clean(page)); } catch (error) { const message = String(error).replace(/^Error: /, ''); issue = message === 'Invalid music text' ? 'Fill in the recording and playlist titles. Leave optional fields empty or enter meaningful text.' : message === 'Invalid identifier' ? 'Choose content for each button and assign every recording to a category.' : message; }
  const setAreaAndClear = (next: typeof area) => { setArea(next); setSelected(''); };
  return <div className="music-studio">
    <div className="music-toolbar"><div><h2>Music Studio</h2><p>Design your Library and Home music card. No code needed.</p></div><button disabled={busy} onClick={() => { if (editVersion.current && !confirm('Reload the server draft? Your latest local edits remain recoverable.')) return; void action(load); }}>Reload server version</button><button className="primary" disabled={busy || !loaded || !!issue} onClick={() => setReview(true)}>Review & publish</button></div>
    <p role="status" aria-live="polite">{status}</p>{issue && <p className="notice" role="alert">Before publishing: {issue}</p>}
    {recovered && <div className="notice">A newer local draft is available. <button onClick={() => { const value = recovered; edit(() => value); setRecovered(null); setStatus('Local draft recovered. Review it against the published version before publishing.'); }}>Recover local edits</button><button onClick={() => { setRecovered(null); localStorage.removeItem(draftKey); }}>Keep server draft</button></div>}
    <nav aria-label="Music studio areas">{(['library', 'home', 'categories', 'tracks', 'playlists', 'media'] as const).map(item => <button key={item} aria-pressed={area === item} onClick={() => setAreaAndClear(item)}>{({ library: 'Library page', home: 'Home card', categories: 'Categories', tracks: 'Recordings', playlists: 'Playlists', media: 'Artwork library' })[item]}</button>)}</nav>
    <div className="music-toolbar"><div role="group" aria-label="Editing language"><button aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button><button aria-pressed={language === 'hi'} onClick={() => setLanguage('hi')}>हिन्दी</button></div><p className="music-hint">{missingTranslations(page)} optional Hindi translations remaining. English is used when Hindi is missing.</p></div>
    <fieldset disabled={busy || !loaded} className="music-workspace"><div className="music-editor">
    {area === 'library' && <>
      <details open={!selected}><summary>Header, search and navigation</summary><section>
        <Toggle label="Enable music playback and downloads" value={page.enabled} onChange={enabled => changePage('enabled', enabled)} />
        <Toggle label="Show page header" value={page.presentation.header.visible} onChange={visible => edit(p => { p.presentation.header.visible = visible; return p; })} />
        <CopyField {...textProps} label="Page title" value={page.presentation.header.title} change={title => edit(p => { p.presentation.header.title = title; return p; })} /><CopyField {...textProps} label="Header subtitle" value={page.presentation.header.subtitle} change={subtitle => edit(p => { p.presentation.header.subtitle = subtitle; return p; })} /><ThemeField label="Header icon" value={page.presentation.header.icon} change={icon => edit(p => { p.presentation.header.icon = icon; return p; })} />
        <Toggle label="Show search" value={page.presentation.search.visible} onChange={visible => edit(p => { p.presentation.search.visible = visible; return p; })} /><CopyField {...textProps} label="Search hint" value={page.presentation.search.placeholder} change={placeholder => edit(p => { p.presentation.search.placeholder = placeholder; return p; })} />
        {(['explore', 'favorites', 'recent'] as const).map(key => <CopyField key={key} {...textProps} label={`${key} tab label`} value={page.presentation.tabs[key]} change={v => edit(p => { p.presentation.tabs[key] = v; return p; })} />)}
        <Toggle label="Show Favorites tab" value={page.presentation.tabs.showFavorites} onChange={v => edit(p => { p.presentation.tabs.showFavorites = v; return p; })} /><Toggle label="Show Recent tab" value={page.presentation.tabs.showRecent} onChange={v => edit(p => { p.presentation.tabs.showRecent = v; return p; })} />
        {(['all', 'favorites', 'recent', 'empty'] as const).map(key => <CopyField key={key} {...textProps} label={`${key} results heading`} value={page.presentation.results[key]} change={v => edit(p => { p.presentation.results[key] = v; return p; })} />)}
      </section></details>
      <section><h3>Page sections</h3><p className="music-hint">Drag to arrange, or use the arrow buttons. Select a section to edit it.</p>{page.presentation.sections.map((s, i) => <div className="music-order" key={s.id} draggable onDragStart={() => { drag.current = i; }} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (drag.current !== null) edit(p => { p.presentation.sections = moveItem(p.presentation.sections, drag.current!, i); return p; }); drag.current = null; }}><button aria-pressed={s.id === selected} onClick={() => setSelected(s.id)}>{s.visible ? '●' : '○'} {s.title.en || s.type}</button><button aria-label="Move section up" disabled={!i} onClick={() => edit(p => { p.presentation.sections = moveItem(p.presentation.sections, i, i - 1); return p; })}>↑</button><button aria-label="Move section down" disabled={i === page.presentation.sections.length - 1} onClick={() => edit(p => { p.presentation.sections = moveItem(p.presentation.sections, i, i + 1); return p; })}>↓</button><button onClick={() => edit(p => { p.presentation.sections.splice(i + 1, 0, { ...clone(s), id: uid() }); return p; })}>Duplicate</button><button onClick={() => { if (confirm('Remove this section? Its recordings and playlists will be kept.')) edit(p => { p.presentation.sections = p.presentation.sections.filter(v => v.id !== s.id); return p; }); }}>Remove</button></div>)}
      <label>Add a section<select aria-label="Add a section" value="" onChange={e => { const id = uid(), type = e.target.value as MusicSection['type']; if (!type) return; edit(p => { const created = newSection(type, id); if (created.type === 'featured') created.target = { type: 'track', id: p.tracks.find(t => t.availability === 'available')?.id ?? p.tracks[0]?.id ?? '', play: true }; p.presentation.sections.push(created); return p; }); setSelected(id); }}><option value="">Choose section type…</option><option value="featured">Featured track or playlist</option><option value="categories">Category navigation</option><option value="playlists">Playlist collection</option><option value="tracks">Recording collection</option><option value="banner">Image and text banner</option></select></label></section>
      {section && <section><h3>Edit {section.type} section</h3><SectionEditor page={page} section={section} edit={edit} language={language} /></section>}
    </>}
    {area === 'home' && <section><h3>Main Home screen music card</h3><Toggle label="Show music card on Home" value={page.presentation.home.visible} onChange={visible => edit(p => { p.presentation.home.visible = visible; return p; })} />{(['eyebrow', 'title', 'subtitle', 'button'] as const).map(key => <CopyField key={key} {...textProps} label={key} value={page.presentation.home[key]} change={v => edit(p => { p.presentation.home[key] = v; return p; })} />)}<ThemeField value={page.presentation.home.theme} change={theme => edit(p => { p.presentation.home.theme = theme; return p; })} /><ImagePicker page={page} value={page.presentation.home.imageId} change={imageId => edit(p => { p.presentation.home.imageId = imageId; return p; })} /><DestinationPicker page={page} value={page.presentation.home.target} change={target => edit(p => { p.presentation.home.target = target; return p; })} /></section>}
    {area === 'categories' && <section><h3>Categories</h3>{page.categories.map((c, i) => <div className="music-order" key={c.id}><button onClick={() => setSelected(c.id)} aria-pressed={selected === c.id}>{c.name.en}{c.archived ? ' · Archived' : c.visible ? '' : ' · Hidden'}</button><button aria-label="Move category up" disabled={!i} onClick={() => changePage('categories', moveItem(page.categories, i, i - 1))}>↑</button><button aria-label="Move category down" disabled={i === page.categories.length - 1} onClick={() => changePage('categories', moveItem(page.categories, i, i + 1))}>↓</button></div>)}<button onClick={() => { const id = uid(); edit(p => { p.categories.push({ id, name: { en: 'New category' }, description: { en: '' }, visible: true, archived: false, theme: 'gita', icon: 'gita' }); return p; }); setSelected(id); }}>+ Add category</button>
    {category && <><CopyField {...textProps} label="Category name" value={category.name} change={name => patchCategory({ name })} /><CopyField {...textProps} label="Description" value={category.description} change={description => patchCategory({ description })} /><ThemeField value={category.theme} change={theme => patchCategory({ theme })} /><ThemeField label="Icon" value={category.icon} change={icon => patchCategory({ icon })} /><ImagePicker page={page} value={category.imageId} change={imageId => patchCategory({ imageId })} /><Toggle label="Show in category navigation" value={category.visible} onChange={visible => patchCategory({ visible })} /><p>Used by: {categoryUsage(page, category.id).join(', ') || 'Nothing yet'}</p><button onClick={() => { const usage = categoryUsage(page, category.id); if (usage.length && !category.archived) { setStatus(`Reassign or remove these references first: ${usage.join(', ')}`); return; } patchCategory({ archived: !category.archived, visible: category.archived }); }}>{category.archived ? 'Restore category' : 'Archive category'}</button><h4>Assign recordings</h4><p className="music-hint">Select recordings below to move them into this category. Use each recording’s category picker to move it elsewhere.</p>{!category.archived && page.tracks.map(t => <Toggle key={t.id} label={t.metadata.en.title} value={t.category === category.id} onChange={checked => { if (checked) edit(p => { p.tracks = p.tracks.map(v => v.id === t.id ? { ...v, category: category.id } : v); return p; }); else setStatus('Choose another category in the recording editor before removing this assignment.'); }} />)}</>}
    </section>}
    {area === 'tracks' && <section><h3>Recordings</h3>
    <details><summary>Import Aarambh music folder</summary>
      <label>Choose Aarambh library folder<input aria-label="Choose Aarambh library folder" type="file" {...{ webkitdirectory: '' }} onChange={e => setFolder(Array.from(e.target.files ?? []))} /></label>
      <Toggle label="I confirm we have publishing rights for the recordings in this folder" value={folderRights} onChange={setFolderRights} />
      <Toggle label="Exclude unpublished blank New recording entries" value={excludePlaceholder} onChange={setExcludePlaceholder} />
      <button disabled={!folder.length || !folderRights || !!recovered} onClick={() => void action(importFolder)}>Import folder</button>
      <p role="status">{folderStatus}</p>
    </details>
    <select aria-label="Choose a recording" value={track?.id ?? ''} onChange={e => setSelected(e.target.value)}><option value="">Choose recording…</option>{page.tracks.map(t => <option key={t.id} value={t.id}>{t.metadata.en.title} · {t.availability === 'available' ? 'Available' : 'Coming soon'}</option>)}</select><button onClick={() => { const id = uid(); edit(p => { p.tracks.push({ id, revision: uid(), category: p.categories.find(c => !c.archived)?.id ?? '', availability: 'comingSoon', metadata: { en: { title: 'New recording' } }, unavailableTranslations: ['hi'], tags: [] }); return p; }); setSelected(id); }}>+ Add recording</button>
    {track && <><TextField label="Title" value={track.metadata[language]?.title ?? ''} change={v => metadataField('track', 'title', v)} /><TextField label="Subtitle" value={track.metadata[language]?.subtitle ?? ''} change={v => metadataField('track', 'subtitle', v)} /><label>Category<select value={track.category} onChange={e => patchTrack({ category: e.target.value })}>{page.categories.filter(c => !c.archived).map(c => <option key={c.id} value={c.id}>{c.name.en}</option>)}</select></label><ImagePicker page={page} value={track.imageId} change={imageId => patchTrack({ imageId, artworkUrl: undefined })} /><TextField label="Search tags (comma separated)" value={track.tags.join(', ')} change={v => patchTrack({ tags: v.split(',').map(s => s.trim()).filter(Boolean) })} />
      <TextField label="Recording credits / owner" value={track.credits ?? ''} change={credits => patchTrack({ credits: optional(credits) })} /><Toggle label="I confirm we have the rights to publish this recording" value={track.rightsConfirmed ?? false} onChange={rightsConfirmed => patchTrack({ rightsConfirmed })} />
      <label>Upload matching audio · MP3 / M4A, up to 200 MB and 3 hours<input type="file" accept=".mp3,.m4a" disabled={!track.credits?.trim() || !track.rightsConfirmed} onChange={e => { const file = e.target.files?.[0]; if (file) void action(() => uploadAudio(file)); e.target.value = ''; }} /></label>
      {track.availability === 'available' && <><TextField label="Artist" value={track.metadata[language]?.artist ?? ''} change={v => metadataField('track', 'artist', v)} /><TextField label="Album" value={track.metadata[language]?.album ?? ''} change={v => metadataField('track', 'album', v)} /><p>{track.asset ? `${(track.asset.durationMs / 60000).toFixed(2)} minutes · verified recording` : 'Bundled Gita recording'}</p>{track.asset && <button onClick={() => void action(() => previewAudio(`music/validated/${track.asset!.id}.audio`))}>Preview verified recording</button>}{audioPreview && <audio controls src={audioPreview} />}<button onClick={() => patchTrack({ availability: 'comingSoon', bundledId: undefined, asset: undefined, lyrics: undefined, credits: undefined, rightsConfirmed: undefined, metadata: { en: { title: track.metadata.en.title, subtitle: track.metadata.en.subtitle }, ...(track.metadata.hi ? { hi: { title: track.metadata.hi.title, subtitle: track.metadata.hi.subtitle } } : {}) } })}>Mark Coming soon</button>
      <h4>Timed lyrics</h4>{track.lyrics?.map((line, i) => <fieldset key={i}><legend>Line {i + 1}</legend>{(['startMs', 'endMs'] as const).map(key => <label key={key}>{key === 'startMs' ? 'Starts at (seconds)' : 'Ends at (seconds)'}<input type="number" step="0.1" min="0" value={line[key] / 1000} onChange={e => patchTrack({ lyrics: track.lyrics!.map((l, index) => index === i ? { ...l, [key]: Math.round(Number(e.target.value) * 1000) } : l) })} /></label>)}{(['sanskrit', 'transliteration', 'translation'] as const).map(key => <TextField key={key} label={key} value={line[key] ?? ''} change={v => patchTrack({ lyrics: track.lyrics!.map((l, index) => index === i ? { ...l, [key]: optional(v) } : l) })} multiline />)}<button onClick={() => patchTrack({ lyrics: track.lyrics!.filter((_, index) => index !== i) })}>Remove line</button></fieldset>)}<button onClick={() => { const start = track.lyrics?.at(-1)?.endMs ?? 0; patchTrack({ lyrics: [...track.lyrics ?? [], { startMs: start, endMs: start + 1000 }] }); }}>+ Add timed line</button></>}
      <div className="music-order"><button onClick={() => { const i = page.tracks.findIndex(t => t.id === track.id); changePage('tracks', moveItem(page.tracks, i, i - 1)); }}>Move recording up</button><button onClick={() => { const i = page.tracks.findIndex(t => t.id === track.id); changePage('tracks', moveItem(page.tracks, i, i + 1)); }}>Move recording down</button></div>
      <button onClick={() => { if (confirm('Remove this recording and its playlist/section references? Featured cards for it will be removed; Home links will open the Library. Published versions are kept.')) edit(p => removeCatalogItem(p, 'track', track.id)); }}>Remove recording</button>
    </>}
    </section>}
    {area === 'playlists' && <section><h3>Playlists</h3><select aria-label="Choose playlist" value={playlist?.id ?? ''} onChange={e => setSelected(e.target.value)}><option value="">Choose playlist…</option>{page.playlists.map(p => <option key={p.id} value={p.id}>{p.metadata.en.title}</option>)}</select><button onClick={() => { const id = uid(); edit(p => { p.playlists.push({ id, metadata: { en: { title: 'New playlist' } }, description: { en: '' }, trackIds: [] }); return p; }); setSelected(id); }}>+ Add playlist</button>{playlist && <><TextField label="Title" value={playlist.metadata[language]?.title ?? ''} change={v => metadataField('playlist', 'title', v)} /><TextField label="Subtitle" value={playlist.metadata[language]?.subtitle ?? ''} change={v => metadataField('playlist', 'subtitle', v)} /><CopyField {...textProps} label="Description" value={playlist.description ?? { en: '' }} change={description => patchPlaylist({ description })} /><ImagePicker page={page} value={playlist.imageId} change={imageId => patchPlaylist({ imageId })} /><OrderedPicker label="Playlist recordings" options={page.tracks.map(t => ({ id: t.id, title: `${t.metadata.en.title}${t.availability === 'comingSoon' ? ' · Coming soon' : ''}` }))} values={playlist.trackIds} change={trackIds => patchPlaylist({ trackIds })} /><div className="music-order"><button onClick={() => { const i = page.playlists.findIndex(p => p.id === playlist.id); changePage('playlists', moveItem(page.playlists, i, i - 1)); }}>Move playlist up</button><button onClick={() => { const i = page.playlists.findIndex(p => p.id === playlist.id); changePage('playlists', moveItem(page.playlists, i, i + 1)); }}>Move playlist down</button></div><button onClick={() => { if (confirm('Remove this playlist and its section references? Recordings are kept; featured cards for it are removed and Home links open the Library.')) edit(p => removeCatalogItem(p, 'playlist', playlist.id)); }}>Remove playlist</button></>}</section>}
    {area === 'media' && <section><h3>Artwork library</h3><p>Upload JPEG, PNG or WebP artwork up to 10 MB. Use the focal point to position the square and banner crops.</p><input aria-label="Choose artwork file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { setReframeId(null); setUpload(e.target.files?.[0] ?? null); setFocalX(50); setFocalY(50); e.target.value = ''; }} />{uploadPreview && <><div className="music-crop-previews"><img src={uploadPreview} style={{ objectPosition: `${focalX}% ${focalY}%` }} alt="Square crop preview" /><img src={uploadPreview} style={{ objectPosition: `${focalX}% ${focalY}%` }} alt="Banner crop preview" /></div><label>Horizontal focal point<input type="range" min="0" max="100" value={focalX} onChange={e => setFocalX(Number(e.target.value))} /></label><label>Vertical focal point<input type="range" min="0" max="100" value={focalY} onChange={e => setFocalY(Number(e.target.value))} /></label><button onClick={() => void action(uploadImage)}>Upload and prepare artwork</button></>}
      <div className="music-media-grid">{[...page.media, ...imageFiles.filter(m => !page.media.some(v => v.id === m.id))].map(image => { const included = page.media.some(m => m.id === image.id); return <article key={image.id}><img src={image.thumbnail} alt={localized(image.alt, language)} /><strong>{image.name}</strong>{included && <TextField label="Artwork name" value={image.name} change={name => edit(p => { p.media = p.media.map(m => m.id === image.id ? { ...m, name } : m); return p; })} />}<button onClick={() => void action(async () => { const blob = await getBlob(ref(storage, `music/images/${image.id}/original.webp`)); setUpload(new File([blob], image.name + '.webp', { type: 'image/webp' })); setReframeId(image.id); setFocalX(50); setFocalY(50); })}>Create another crop</button>{included ? <><CopyField {...textProps} label="Image description for accessibility" value={image.alt} change={alt => edit(p => { p.media = p.media.map(m => m.id === image.id ? { ...m, alt } : m); return p; })} /><p>Used by: {mediaUsage(page, image.id).join(', ') || 'Not currently used'}</p><button onClick={() => { try { const next = removeImage(page, image.id); edit(() => next); } catch (error) { setStatus(String(error)); } }}>Remove from draft library</button></> : <button onClick={() => edit(p => { p.media.push(image); return p; })}>Reuse artwork</button>}</article>; })}</div>
    </section>}
    </div><aside className="music-preview-panel"><div className="music-toolbar"><h3>Live preview</h3><button onClick={() => setSmall(!small)}>{small ? 'Show large phone' : 'Show small phone'}</button></div><MusicPreview page={page} language={language} small={small} home={area === 'home'} /><p className="music-hint">Preview uses your draft. Final spacing follows the phone’s text and accessibility settings.</p></aside></fieldset>
    {busy && <button onClick={() => task.current?.cancel()}>Cancel upload</button>}
    {review && <section role="region" aria-label="Publication review"><h3>Review publication</h3><ul>{changeSummary(published, page).map(change => <li key={change}>{change}</li>)}</ul><p>{page.tracks.length} recordings · {page.playlists.length} playlists · {page.presentation.sections.filter(s => s.visible).length} visible sections. {missingTranslations(page)} Hindi translations use English fallback.</p><button className="primary" disabled={busy || !!issue} onClick={() => void action(async () => { await draftQueue.flush(); const data = await api('publish', { catalog: clean(page), expectedReleaseId: release, restoredFrom: restoringFrom.current }); restoringFrom.current = null; editVersion.current = 0; try { localStorage.removeItem(draftKey); } catch { /* Server publication remains successful when local storage is unavailable. */ } await load(); setStatus(`Published successfully. Refresh the app Library to see your changes.`); setRelease(data.releaseId); })}>Publish music page</button><button onClick={() => setReview(false)}>Keep editing</button></section>}
    <details><summary>Published versions and restoration</summary>{history.map(item => <div key={item.id} className="music-order"><span>{new Date(item.publishedAt).toLocaleString()} · {item.actor}</span><button disabled={busy} onClick={() => void action(async () => { const result = await api('preview-release', { releaseId: item.id }); edit(() => parseMusicReleaseV2(result)); restoringFrom.current = item.id; setReview(true); setStatus('Earlier version loaded as a draft. Review the preview, then publish to restore it.'); })}>Preview and restore</button></div>)}</details>
  </div>;
}
