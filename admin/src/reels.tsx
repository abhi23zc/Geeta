import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  emptyReels,
  reelUrl,
  youtubeVideoId,
  type ReelsCatalog,
  type YouTubeMetadata,
} from "../../shared/reels";
import "./reels.css";

export function ReelsWorkspace({ user }: { user: User }) {
  const [catalog, setCatalog] = useState<ReelsCatalog>(emptyReels),
    [releaseId, setReleaseId] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<Record<string, YouTubeMetadata>>({}),
    [links, setLinks] = useState(""),
    [category, setCategory] = useState("gita");
  const [status, setStatus] = useState("Loading Reels…"),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [dirty, setDirty] = useState(false),
    [review, setReview] = useState(false),
    [preview, setPreview] = useState<string | null>(null);
  const locked = useRef(false),
    dragged = useRef<number | null>(null);
  const api = useCallback(
    async (operation: string, body: unknown = {}) => {
      const response = await fetch(`/api/reels/admin/${operation}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${await user.getIdToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90000),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "Reels operation failed");
      return result;
    },
    [user],
  );
  const load = useCallback(async () => {
    const result = await api("load");
    setCatalog(result.catalog);
    setReleaseId(result.releaseId);
    setMetadata(result.metadata);
    setCategory(result.catalog.categories[0]?.id ?? "");
    setDirty(false);
    setReview(false);
    setReady(true);
    setStatus("Ready. Changes stay in draft until published.");
  }, [api]);
  useEffect(() => {
    void load().catch((e) => setStatus(String(e)));
  }, [load]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function action(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function edit(next: ReelsCatalog) {
    setCatalog(next);
    setDirty(true);
    setReview(false);
  }
  function move(from: number, to: number) {
    if (busy || to < 0 || to >= catalog.reels.length || from === to) return;
    const rows = [...catalog.reels],
      [row] = rows.splice(from, 1);
    rows.splice(to, 0, row);
    edit({ ...catalog, reels: rows });
  }
  async function importLinks(refresh = false) {
    const input = refresh
      ? catalog.reels.map((r) => reelUrl(r.videoId))
      : links.split(/\s+/).filter(Boolean);
    if (!input.length) throw Error("Paste at least one YouTube link");
    if (!refresh && input.length > 100)
      throw Error("Import up to 100 links at a time");
    const collected: YouTubeMetadata[] = [],
      issues: string[] = [];
    for (let start = 0; start < input.length; start += 100) {
      const result = await api("lookup", {
        links: input.slice(start, start + 100),
      });
      collected.push(...result.metadata);
      issues.push(
        ...result.errors.map(
          (e: { videoId: string; error: string }) => `${e.videoId}: ${e.error}`,
        ),
        ...result.invalid.map(
          (e: { link: string; error: string }) => `${e.link}: ${e.error}`,
        ),
      );
    }
    const next = { ...metadata };
    for (const link of input) {
      try {
        delete next[youtubeVideoId(link)];
      } catch {
        /* Reported by API. */
      }
    }
    for (const m of collected) next[m.videoId] = m;
    setMetadata(next);
    if (!refresh) {
      if (!catalog.categories.some((c) => c.id === category))
        throw Error("Choose a category first");
      const existing = new Set(catalog.reels.map((r) => r.videoId)),
        added = collected.filter((m) => !existing.has(m.videoId));
      edit({
        ...catalog,
        reels: [
          ...catalog.reels,
          ...added.map((m) => ({
            id: crypto.randomUUID(),
            videoId: m.videoId,
            categoryId: category,
            visible: true,
            summary: "",
          })),
        ],
      });
      setLinks("");
      setStatus(
        `Added ${added.length}. Skipped ${input.length - added.length - issues.length} duplicate links. ${issues.join(" · ")}`,
      );
    } else
      setStatus(`Refreshed ${collected.length} videos. ${issues.join(" · ")}`);
  }
  return (
    <div className="reels-admin">
      <header>
        <div>
          <h2>Spiritual Reels</h2>
          <p>Curate YouTube Shorts. No video files are uploaded or stored.</p>
        </div>
        <span>
          {catalog.reels.length} reels ·{" "}
          {catalog.reels.filter((r) => r.visible).length} visible
        </span>
      </header>
      <p role="status" aria-live="polite">
        {status}
      </p>
      <nav aria-label="Reels actions">
        <button
          disabled={busy}
          onClick={() => {
            if (!dirty || confirm("Discard unsaved edits and reload?"))
              void action(load);
          }}
        >
          Reload
        </button>
        <button
          disabled={busy || !ready}
          onClick={() =>
            void action(async () => {
              await api("draft", { catalog });
              setDirty(false);
              setStatus("Draft saved. The app has not changed.");
            })
          }
        >
          Save draft
        </button>
        <button
          disabled={busy || !ready || !catalog.reels.length}
          onClick={() => void action(() => importLinks(true))}
        >
          Refresh video details
        </button>
        <button disabled={busy || !ready} onClick={() => setReview(true)}>
          Review & publish
        </button>
      </nav>
      <fieldset disabled={busy || !ready}>
        <legend>Feed settings</legend>
        <label>
          <input
            type="checkbox"
            checked={catalog.enabled}
            onChange={(e) => edit({ ...catalog, enabled: e.target.checked })}
          />{" "}
          Show Reels in the app
        </label>
      </fieldset>
      <fieldset disabled={busy || !ready}>
        <legend>Add one or many links</legend>
        <label>
          YouTube links
          <textarea
            rows={4}
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            placeholder="Paste YouTube Shorts links, one per line (up to 100)"
          />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {catalog.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!links.trim() || !category}
          onClick={() => void action(() => importLinks())}
        >
          Fetch details & add to draft
        </button>
        <p>
          Preview every video to check portrait framing and suitability. YouTube
          can restrict playback by country, age, or embedding permissions.
        </p>
      </fieldset>
      <details>
        <summary>Manage categories</summary>
        <fieldset disabled={busy || !ready}>
          {catalog.categories.map((c) => {
            const updateCategory = (
              patch: Partial<typeof c> & {
                titles?: { en?: string; hi?: string; hinglish?: string };
              },
            ) =>
              edit({
                ...catalog,
                categories: catalog.categories.map((v) =>
                  v.id === c.id ? { ...v, ...patch } : v,
                ),
              });
            return (
              <div className="reels-category" key={c.id}>
                <input
                  aria-label="Category name (English)"
                  placeholder="English"
                  value={c.title}
                  onChange={(e) =>
                    updateCategory({
                      title: e.target.value,
                      titles: { ...c.titles, en: e.target.value },
                    })
                  }
                />
                <input
                  aria-label="Category name (Hindi)"
                  placeholder="Hindi (हिंदी)"
                  value={c.titles?.hi ?? ""}
                  onChange={(e) =>
                    updateCategory({
                      titles: { ...c.titles, en: c.title, hi: e.target.value },
                    })
                  }
                />
                <input
                  aria-label="Category name (Hinglish)"
                  placeholder="Hinglish"
                  value={c.titles?.hinglish ?? ""}
                  onChange={(e) =>
                    updateCategory({
                      titles: {
                        ...c.titles,
                        en: c.title,
                        hinglish: e.target.value,
                      },
                    })
                  }
                />
                <button
                  disabled={catalog.reels.some((r) => r.categoryId === c.id)}
                  onClick={() =>
                    edit({
                      ...catalog,
                      categories: catalog.categories.filter((v) => v.id !== c.id),
                    })
                  }
                >
                  Remove category
                </button>
              </div>
            );
          })}
          <button
            onClick={() => {
              const id = crypto.randomUUID();
              edit({
                ...catalog,
                categories: [
                  ...catalog.categories,
                  {
                    id,
                    title: "New category",
                    titles: { en: "New category", hi: "", hinglish: "" },
                  },
                ],
              });
              if (!category) setCategory(id);
            }}
          >
            Add category
          </button>
        </fieldset>
      </details>
      <ol className="reels-editor-list">
        {catalog.reels.map((r, index) => {
          const m = metadata[r.videoId];
          return (
            <li
              key={r.id}
              draggable={!busy}
              onDragStart={() => {
                dragged.current = index;
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged.current !== null) move(dragged.current, index);
                dragged.current = null;
              }}
            >
              {m && <img src={m.thumbnail} alt="" loading="lazy" />}
              <div>
                <strong>{m?.title ?? r.videoId}</strong>
                <p>
                  {m?.channel ??
                    "Details unavailable — refresh or hide this video"}
                </p>
                <fieldset disabled={busy}>
                  <label>
                    Category
                    <select
                      value={r.categoryId}
                      onChange={(e) =>
                        edit({
                          ...catalog,
                          reels: catalog.reels.map((v) =>
                            v.id === r.id
                              ? { ...v, categoryId: e.target.value }
                              : v,
                          ),
                        })
                      }
                    >
                      {catalog.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Geeta teaching summary (optional)
                    <input
                      maxLength={1000}
                      value={r.summary}
                      onChange={(e) =>
                        edit({
                          ...catalog,
                          reels: catalog.reels.map((v) =>
                            v.id === r.id
                              ? { ...v, summary: e.target.value }
                              : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={r.visible}
                      onChange={(e) =>
                        edit({
                          ...catalog,
                          reels: catalog.reels.map((v) =>
                            v.id === r.id
                              ? { ...v, visible: e.target.checked }
                              : v,
                          ),
                        })
                      }
                    />{" "}
                    Visible
                  </label>
                  <div className="reels-row-actions">
                    <button onClick={() => setPreview(r.videoId)}>
                      Preview
                    </button>
                    <button
                      aria-label={`Move ${m?.title ?? r.videoId} up`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      ↑
                    </button>
                    <button
                      aria-label={`Move ${m?.title ?? r.videoId} down`}
                      disabled={index === catalog.reels.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Remove this reel from the draft?"))
                          edit({
                            ...catalog,
                            reels: catalog.reels.filter((v) => v.id !== r.id),
                          });
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </fieldset>
              </div>
            </li>
          );
        })}
      </ol>
      {preview && (
        <section className="reels-preview">
          <button onClick={() => setPreview(null)}>Close preview</button>
          <iframe
            title="YouTube reel preview"
            src={`https://www.youtube.com/embed/${preview}?playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </section>
      )}
      {review && (
        <section className="reels-review">
          <h3>Publish Reels</h3>
          <p>
            {catalog.enabled
              ? `${catalog.reels.filter((r) => r.visible).length} visible reels will appear in the order above.`
              : "The Reels feed will be hidden."}{" "}
            Music and daily teachings are unaffected.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              void action(async () => {
                const result = await api("publish", {
                  catalog,
                  expectedReleaseId: releaseId,
                });
                setCatalog(result.catalog);
                setReleaseId(result.releaseId);
                setDirty(false);
                setReview(false);
                setStatus(
                  "Reels published. The app receives changes on refresh.",
                );
              })
            }
          >
            Publish now
          </button>
          <button disabled={busy} onClick={() => setReview(false)}>
            Keep editing
          </button>
        </section>
      )}
    </div>
  );
}
