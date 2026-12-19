import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { publishQuizDraft, type PublishedLesson, type PublishedQuestion, type PublishedQuiz, type PublishedTopic, type QuizDraft, type QuizLocalized, type QuizRelease } from '../../shared/quiz-content';

type DraftState = { draft: QuizDraft | null; draftId: string | null; release: QuizRelease | null; history: QuizRelease[] };
const blank = (): QuizLocalized => ({ en: '', hi: '', hinglish: '' });
const languages = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish' } as const;
type Language = keyof typeof languages;

function Translations({ label, value, update }: { label: string; value: QuizLocalized; update: (value: QuizLocalized) => void }) {
  return <fieldset><legend>{label}</legend>{(Object.keys(languages) as Language[]).map(lang =>
    <label key={lang}>{languages[lang]}<textarea rows={2} value={value[lang]}
      onChange={e => update({ ...value, [lang]: e.target.value })} /></label>)}</fieldset>;
}

function Editor({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export default function QuizWorkspace({ user, onBack }: { user: User; onBack: () => void }) {
  const [state, setState] = useState<DraftState>({ draft: null, draftId: null, release: null, history: [] });
  const [draft, setDraft] = useState<QuizDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState(false);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [review, setReview] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<'questions' | 'topics' | 'lessons'>('questions');
  const [selected, setSelected] = useState('');
  const [preview, setPreview] = useState<Language>('en');
  const [restore, setRestore] = useState('');
  const [published, setPublished] = useState<PublishedQuiz | null>(null);
  const dirty = draft !== state.draft;
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return draft?.questions.filter(q => (!topic || q.topic === topic) && (!difficulty || q.difficulty === difficulty) &&
      (!review || (review === 'archived' ? q.archived : !q.archived && q.review === review)) &&
      (!term || q.id.toLocaleLowerCase().includes(term) || Object.values(q.prompt).some(v => v.toLocaleLowerCase().includes(term)))) ?? [];
  }, [difficulty, draft, query, review, topic]);

  const api = async <T,>(path: string, body: object): Promise<T> => {
    const response = await fetch(`/api/quiz/admin/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error ?? `Quiz admin request failed (${response.status}).`);
    return data;
  };
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setFailure(false);
    setMessage('');
    try { await task(); }
    catch (cause) { setFailure(true); setMessage(cause instanceof Error ? cause.message : 'Quiz request failed.'); }
    finally { setBusy(false); }
  };
  const load = async () => {
    const next = await api<DraftState>('load', {});
    setState(next);
    setDraft(next.draft);
    setLoaded(true);
    if (next.release) {
      const response = await fetch(`/api/quiz/package/${next.release.id}`);
      if (response.ok) setPublished(await response.json() as PublishedQuiz);
      else setPublished(null);
    } else setPublished(null);
  };
  useEffect(() => { void run(load); }, [user.uid]);

  const question = draft?.questions.find(row => row.id === selected);
  const category = draft?.topics.find(row => row.id === selected);
  const lesson = draft?.lessons.find(row => row.id === selected);
  const selectTab = (next: typeof tab) => { setTab(next); setSelected(''); };
  const updateQuestion = (patch: Partial<QuizDraft['questions'][number]>) =>
    setDraft(old => old && { ...old, questions: old.questions.map(row => row.id === selected ? { ...row, ...patch } : row) });
  const updateTopic = (patch: Partial<QuizDraft['topics'][number]>) =>
    setDraft(old => old && { ...old, topics: old.topics.map(row => row.id === selected ? { ...row, ...patch } : row) });
  const updateLesson = (patch: Partial<QuizDraft['lessons'][number]>) =>
    setDraft(old => old && { ...old, lessons: old.lessons.map(row => row.id === selected ? { ...row, ...patch } : row) });

  const assign = (q: PublishedQuestion, lessonId: string) => {
    const destination = draft?.lessons.find(l => l.id === lessonId);
    if (destination && !destination.questionIds.includes(q.id) && destination.questionIds.length >= 5) {
      setFailure(true);
      setMessage('That lesson already has five questions. Unassign a question before adding another.');
      return;
    }
    setDraft(old => {
      if (!old) return old;
      const target = old.lessons.find(l => l.id === lessonId);
      return { ...old, questions: old.questions.map(row => row.id === q.id
        ? { ...row, lesson: target?.id ?? '', topic: target?.topic ?? '' } : row),
        lessons: old.lessons.map(l => {
          if (l.id === target?.id) return l.questionIds.includes(q.id) ? l : { ...l, questionIds: [...l.questionIds, q.id] };
          return l.questionIds.includes(q.id) ? { ...l, questionIds: l.questionIds.filter(id => id !== q.id) } : l;
        }),
      };
    });
  };

  const add = () => {
    if (!draft) return;
    const id = crypto.randomUUID();
    if (tab === 'questions') {
      const row: PublishedQuestion = { id, revision: crypto.randomUUID(), prompt: blank(), explanation: blank(),
        context: blank(), source: blank(), topic: '', lesson: '', difficulty: 'easy', correct: 'a',
        review: 'editorial-pending', options: ['a', 'b', 'c', 'd'].map(option => ({ id: option, label: blank() })) };
      setDraft({ ...draft, questions: [...draft.questions, row] });
    } else if (tab === 'topics') {
      const row: PublishedTopic = { id, title: blank(), count: 0 };
      setDraft({ ...draft, topics: [...draft.topics, row] });
    } else {
      const first = draft.topics.find(t => !t.archived)?.id ?? '';
      const row: PublishedLesson = { id, topic: first, number: 1 + Math.max(0, ...draft.lessons.filter(l => l.topic === first).map(l => l.number)),
        questionIds: [] };
      setDraft({ ...draft, lessons: [...draft.lessons, row] });
    }
    setSelected(id);
  };
  const save = async () => {
    if (!draft) return;
    const next = await api<{ draftId: string }>('save', { draft, expectedDraftId: state.draftId });
    setState({ ...state, draftId: next.draftId, draft });
    setMessage('Draft saved.');
  };
  const publish = async () => {
    if (!draft) return;
    const next = publishQuizDraft(draft, 'preview');
    if (dirty) throw new Error('Save the latest draft before publishing.');
    if (!confirm(`Publish ${next.questions.length} questions in ${next.lessons.length} lessons?`)) return;
    await api('publish', { expectedDraftId: state.draftId, expectedReleaseId: state.release?.id ?? null });
    await load();
    setMessage('Quiz published.');
  };

  return <main className="quiz-workspace"><header><h1>Quiz Management</h1>
    <button onClick={() => { if (!dirty || confirm('Leave with unsaved quiz edits?')) onBack(); }}>Content workspace</button></header>
    <p role={failure ? 'alert' : 'status'}>{message}</p>
    <fieldset disabled={busy} className="quiz-workspace-controls">
      <button onClick={() => { if (!dirty || confirm('Discard unsaved edits and reload?')) void run(load); }}>Reload</button>
      {loaded && !draft && <button onClick={() => void run(async () => {
        const { seedQuiz } = await import('./quiz-seed');
        await api('seed', { draft: seedQuiz(), expectedDraftId: null });
        await load();
        setMessage('The bundled questions were imported into a draft.');
      })}>Import the bundled quiz</button>}
      {draft && <>
        <nav aria-label="Quiz content">{(['questions', 'topics', 'lessons'] as const).map(item =>
          <button key={item} aria-pressed={tab === item} onClick={() => selectTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
          <button onClick={add}>Add {tab.slice(0, -1)}</button>
        </nav>
        <div className={tab === 'questions' ? 'quiz-editor-grid' : undefined}>
        {tab === 'questions' && <Editor title="Questions">
          <label>Search questions or ID<input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
          <label>Topic<select value={topic} onChange={e => { setTopic(e.target.value); setPage(0); }}><option value="">All topics</option>
            {draft.topics.map(t => <option key={t.id} value={t.id}>{t.title.en || t.id}</option>)}</select></label>
          <label>Difficulty<select value={difficulty} onChange={e => { setDifficulty(e.target.value); setPage(0); }}>
            <option value="">All levels</option>{['easy', 'medium', 'advanced'].map(level => <option key={level}>{level}</option>)}</select></label>
          <label>Review<select value={review} onChange={e => { setReview(e.target.value); setPage(0); }}><option value="">All statuses</option>
            <option value="editorial-pending">Awaiting review</option><option value="reviewed">Reviewed</option><option value="archived">Archived</option></select></label>
          <p>{filtered.length} matching questions</p>
          <ul className="quiz-question-list">{filtered.slice(page * 20, page * 20 + 20).map(q => <li key={q.id}>
            <button aria-pressed={selected === q.id} onClick={() => setSelected(q.id)}>{q.prompt.en || 'Untitled question'}{q.archived ? ' (Archived)' : ''}</button>
          </li>)}</ul>
          <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</button>
          <button disabled={(page + 1) * 20 >= filtered.length} onClick={() => setPage(page + 1)}>Next page</button>
        </Editor>}
        {tab === 'questions' && question && <Editor title="Edit question">
          <p>{question.id}</p>
          <label>Lesson<select value={question.lesson} onChange={e => assign(question, e.target.value)}>
            <option value="">Unassigned</option>
            {draft.lessons.map(l => <option key={l.id} value={l.id}>{draft.topics.find(t => t.id === l.topic)?.title.en || l.topic} · {l.number}{l.archived ? ' (Archived)' : ''}</option>)}
          </select></label>
          <label>Difficulty<select value={question.difficulty} onChange={e => updateQuestion({ difficulty: e.target.value as PublishedQuestion['difficulty'] })}>
            {['easy', 'medium', 'advanced'].map(level => <option key={level}>{level}</option>)}</select></label>
          <Translations label="Prompt" value={question.prompt} update={prompt => updateQuestion({ prompt, review: 'editorial-pending' })} />
          {question.options.map((o, index) => <Translations key={o.id} label={`Choice ${index + 1}`} value={o.label}
            update={label => updateQuestion({ options: question.options.map(current => current.id === o.id ? { ...current, label } : current),
              review: 'editorial-pending' })} />)}
          <label>Correct choice<select value={question.correct} onChange={e => updateQuestion({
            correct: e.target.value, revision: crypto.randomUUID(), review: 'editorial-pending',
          })}>{question.options.map((o, index) => <option key={o.id} value={o.id}>{index + 1}. {o.label.en || 'Untitled'}</option>)}</select></label>
          <Translations label="Explanation" value={question.explanation} update={explanation => updateQuestion({ explanation, review: 'editorial-pending' })} />
          <Translations label="Source" value={question.source} update={source => updateQuestion({ source, review: 'editorial-pending' })} />
          <Translations label="Context" value={question.context} update={context => updateQuestion({ context, review: 'editorial-pending' })} />
          <button onClick={() => updateQuestion({ revision: crypto.randomUUID(), review: 'editorial-pending' })}>Mark as a change to the tested fact</button>
          <label><input type="checkbox" checked={question.review === 'reviewed'}
            onChange={e => updateQuestion({ review: e.target.checked ? 'reviewed' : 'editorial-pending' })} /> Editorially reviewed</label>
          <button onClick={() => updateQuestion({ archived: !question.archived })}>{question.archived ? 'Unarchive question' : 'Archive question'}</button>
          <h3>Preview</h3>
          <label>Language<select value={preview} onChange={e => setPreview(e.target.value as Language)}>
            {Object.entries(languages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <article><h4>{question.prompt[preview]}</h4><ol>{question.options.map(o =>
            <li key={o.id}>{o.label[preview]} {o.id === question.correct && <strong>✓</strong>}</li>)}</ol>
            <p>{question.explanation[preview]}</p><p>{question.source[preview]}</p><p>{question.context[preview]}</p></article>
        </Editor>}
        {tab === 'topics' && <Editor title="Topics">
          <ol>{draft.topics.map((t, i) => <li key={t.id}>
            <button aria-pressed={selected === t.id} onClick={() => setSelected(t.id)}>{t.title.en || 'Untitled topic'}{t.archived ? ' (Archived)' : ''}</button>
            <button disabled={i === 0} onClick={() => {
              const topics = [...draft.topics];
              [topics[i - 1], topics[i]] = [topics[i], topics[i - 1]];
              setDraft({ ...draft, topics });
            }}>Move up</button>
          </li>)}</ol>
          {category && <>
            <Translations label="Topic title" value={category.title} update={title => updateTopic({ title })} />
            <button onClick={() => updateTopic({ archived: !category.archived })}>{category.archived ? 'Unarchive topic' : 'Archive topic and its lessons'}</button>
          </>}
        </Editor>}
        {tab === 'lessons' && <Editor title="Lessons">
          <label>Topic filter<select value={topic} onChange={e => setTopic(e.target.value)}><option value="">All topics</option>
            {draft.topics.map(t => <option key={t.id} value={t.id}>{t.title.en || t.id}</option>)}</select></label>
          <ul>{draft.lessons.filter(l => !topic || topic === l.topic).map(l => <li key={l.id}>
            <button aria-pressed={selected === l.id} onClick={() => setSelected(l.id)}>
              {draft.topics.find(t => t.id === l.topic)?.title.en || 'Untitled topic'} · Lesson {l.number} · {l.questionIds.length}/5{l.archived ? ' (Archived)' : ''}
            </button></li>)}</ul>
          {lesson && <>
            <label>Topic<select value={lesson.topic} onChange={e => {
              const next = e.target.value;
              setDraft({ ...draft, lessons: draft.lessons.map(l => l.id === lesson.id ? { ...l, topic: next } : l),
                questions: draft.questions.map(q => q.lesson === lesson.id ? { ...q, topic: next } : q) });
            }}><option value="">Select a topic</option>{draft.topics.map(t => <option key={t.id} value={t.id}>{t.title.en || t.id}</option>)}</select></label>
            <label>Lesson number and order<input type="number" min={1} value={lesson.number} onChange={e => updateLesson({ number: Number(e.target.value) })} /></label>
            <ol>{lesson.questionIds.map((id, i) => {
              const q = draft.questions.find(item => item.id === id);
              return <li key={id}>{q?.prompt.en || id}
                <button disabled={!i} onClick={() => {
                  const questionIds = [...lesson.questionIds];
                  [questionIds[i - 1], questionIds[i]] = [questionIds[i], questionIds[i - 1]];
                  updateLesson({ questionIds });
                }}>Move up</button>
                {q && <button onClick={() => assign(q, '')}>Unassign</button>}
              </li>;
            })}</ol>
            <button onClick={() => updateLesson({ archived: !lesson.archived })}>{lesson.archived ? 'Unarchive lesson' : 'Archive lesson and its questions'}</button>
          </>}
        </Editor>}
        </div>
        <Editor title="Publishing">
          <p>{state.release ? `Live · ${state.release.questions} questions · ${new Date(state.release.publishedAt).toLocaleString()}` : 'No quiz release is live.'}</p>
          {dirty && <p>{draft.questions.filter(q => !state.draft?.questions.some(old => old.id === q.id && old === q)).length} question edits since draft save.</p>}
          <details><summary>Changes from the live quiz</summary>
            <ReleaseDiff draft={draft} published={published} />
          </details>
          <button disabled={!dirty} onClick={() => void run(save)}>Save draft</button>
          <button onClick={() => void run(async () => {
            const next = publishQuizDraft(draft, 'preview');
            setMessage(`Validated ${next.questions.length} questions and ${next.lessons.length} lessons.`);
          })}>Validate draft</button>
          <button disabled={dirty} onClick={() => void run(publish)}>Publish quiz</button>
          <label>Release history<select value={restore} onChange={e => setRestore(e.target.value)}><option value="">Choose a release</option>
            {state.history.map(r => <option key={r.id} value={r.id}>{new Date(r.publishedAt).toLocaleString()} · {r.questions} questions</option>)}</select></label>
          <button disabled={!restore || dirty || restore === state.release?.id} onClick={() => void run(async () => {
            if (!confirm('Restore this published quiz bank?')) return;
            await api('restore', { releaseId: restore, expectedDraftId: state.draftId, expectedReleaseId: state.release?.id ?? null });
            await load();
            setRestore('');
            setMessage('Release restored. The draft is still available.');
          })}>Restore release</button>
        </Editor>
      </>}
    </fieldset>
  </main>;
}

function ReleaseDiff({ draft, published }: { draft: QuizDraft; published: PublishedQuiz | null }) {
  let candidate: PublishedQuiz;
  try { candidate = publishQuizDraft(draft, 'preview'); }
  catch (cause) { return <p>{cause instanceof Error ? cause.message : 'Validate the draft before previewing changes.'}</p>; }
  const sections = (['topics', 'lessons', 'questions'] as const).map(kind => {
    const live = new Map<string, unknown>(published?.[kind].map(item => [item.id, item]));
    const next = new Set(candidate[kind].map(item => item.id));
    const changes = candidate[kind].flatMap(item => {
      const previous = live.get(item.id);
      if (JSON.stringify(previous) === JSON.stringify(item)) return [];
      return [`${previous ? 'Edited' : 'Added'} · ${'prompt' in item ? item.prompt.en : 'title' in item ? item.title.en : item.id}`];
    });
    for (const id of live.keys()) if (!next.has(id)) changes.push(`Removed from play · ${id}`);
    return { kind, changes };
  });
  return <>{sections.map(({ kind, changes }) => <details key={kind}>
    <summary>{kind[0].toUpperCase() + kind.slice(1)} · {changes.length} changes</summary>
    <ul>{changes.map((change, index) => <li key={index}>{change}</li>)}</ul>
  </details>)}</>;
}
