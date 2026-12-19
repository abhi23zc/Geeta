export type QuizLanguage = 'en' | 'hi' | 'hinglish';
export type QuizLocalized = Record<QuizLanguage, string>;
export type QuizDifficulty = 'easy' | 'medium' | 'advanced';
export type PublishedQuestion = {
  id: string;
  revision: string;
  topic: string;
  lesson: string;
  difficulty: QuizDifficulty;
  prompt: QuizLocalized;
  options: { id: string; label: QuizLocalized }[];
  correct: string;
  explanation: QuizLocalized;
  source: QuizLocalized;
  context: QuizLocalized;
  review: 'editorial-pending' | 'reviewed';
  translationUnavailable?: boolean;
};
export type PublishedLesson = { id: string; topic: string; number: number; questionIds: string[] };
export type PublishedTopic = { id: string; title: QuizLocalized; count: number };
export type PublishedQuiz = {
  version: 1;
  revision: string;
  questions: PublishedQuestion[];
  lessons: PublishedLesson[];
  topics: PublishedTopic[];
};
type Archivable<T> = T & { archived?: boolean };
export type QuizDraft = Omit<PublishedQuiz, 'questions' | 'lessons' | 'topics'> & {
  questions: Archivable<PublishedQuestion>[];
  lessons: Archivable<PublishedLesson>[];
  topics: Archivable<PublishedTopic>[];
};
export type QuizRelease = {
  id: string;
  digest: string;
  publishedAt: string;
  actor: string;
  restoredFrom?: string;
  questions: number;
  lessons: number;
};
export const quizId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(value) &&
  !['constructor', 'prototype'].includes(value);

const languages = ['en', 'hi', 'hinglish'] as const;
const difficulties = ['easy', 'medium', 'advanced'];
function localized(value: QuizLocalized, required: boolean) {
  return !!value && languages.every(lang => typeof value[lang] === 'string' &&
    (!required || !!value[lang].trim()) && value[lang].length <= 2000);
}
function copyLocalized(value: QuizLocalized): QuizLocalized {
  return { en: value.en, hi: value.hi, hinglish: value.hinglish };
}
const unique = (ids: string[]) => ids.every(quizId) && new Set(ids).size === ids.length;
const normalize = (value: string) => value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

export function readQuiz(value: unknown, publish = true): PublishedQuiz {
  const bank = value as PublishedQuiz;
  if (bank?.version !== 1 || !quizId(bank.revision) || !Array.isArray(bank.questions) ||
      !Array.isArray(bank.topics) || !Array.isArray(bank.lessons) ||
      bank.questions.length > 5000 || bank.topics.length > 200 || bank.lessons.length > 1000) {
    throw new Error('Invalid quiz bank format or size.');
  }
  if (!unique(bank.questions.map(q => q?.id)) || !unique(bank.topics.map(t => t?.id)) ||
      !unique(bank.lessons.map(l => l?.id)) || bank.topics.some(t => t.id === 'all')) {
    throw new Error('Question, topic and lesson IDs must be valid and unique.');
  }
  for (const t of bank.topics) {
    if (!localized(t.title, publish)) throw new Error(`Invalid topic title: ${t.id}`);
  }
  for (const l of bank.lessons) {
    if (!Number.isSafeInteger(l.number) || l.number < 1 || !Array.isArray(l.questionIds) ||
        l.questionIds.length > 5 || !unique(l.questionIds) || (l.topic !== '' && !quizId(l.topic))) {
      throw new Error(`Invalid lesson: ${l.id}`);
    }
  }
  const prompts = new Set<string>();
  for (const q of bank.questions) {
    if (!quizId(q.revision) || !difficulties.includes(q.difficulty) ||
        !['editorial-pending', 'reviewed'].includes(q.review) ||
        (q.topic !== '' && !quizId(q.topic)) || (q.lesson !== '' && !quizId(q.lesson)) ||
        !Array.isArray(q.options) || q.options.length !== 4 ||
        !unique(q.options.map(o => o?.id)) || !q.options.every(o => o.label) ||
        !q.options.some(o => o.id === q.correct)) throw new Error(`Invalid question: ${q.id}`);
    if (![q.prompt, q.explanation, q.source, q.context, ...q.options.map(o => o.label)].every(text => localized(text, publish))) {
      throw new Error(`Missing or oversized translation: ${q.id}`);
    }
    if (!publish) continue;
    for (const lang of languages) {
      const prompt = `${lang}:${normalize(q.prompt[lang])}`;
      if (prompts.has(prompt) || new Set(q.options.map(o => normalize(o.label[lang]))).size !== 4 ||
          q.options.some(o => !normalize(o.label[lang]))) throw new Error(`Duplicate prompt or choices: ${q.id} (${lang})`);
      prompts.add(prompt);
    }
  }
  if (!publish) return bank;
  const questions = new Map(bank.questions.map(q => [q.id, q]));
  const assignments = new Set<string>();
  const topicIds = new Set(bank.topics.map(t => t.id));
  const lessonNumbers = new Set<string>();
  for (const l of bank.lessons) {
    const slot = `${l.topic}:${l.number}`;
    if (!topicIds.has(l.topic) || lessonNumbers.has(slot) || l.questionIds.length !== 5) {
      throw new Error(`Lesson needs a unique number and five questions: ${l.id}`);
    }
    lessonNumbers.add(slot);
    for (const id of l.questionIds) {
      const q = questions.get(id);
      if (!q || q.lesson !== l.id || q.topic !== l.topic || assignments.has(id)) {
        throw new Error(`Invalid or repeated lesson assignment: ${id}`);
      }
      assignments.add(id);
    }
  }
  if (assignments.size !== questions.size) throw new Error('Every question must belong to exactly one lesson.');
  if (questions.size < 10) throw new Error('Publish at least ten questions for the daily and cooperative rounds.');
  if (bank.topics.some(t => t.count < 1 || t.count !== bank.questions.filter(q => q.topic === t.id).length)) {
    throw new Error('Every published topic must have questions and a matching count.');
  }
  return bank;
}

export function questionMeaning(q: PublishedQuestion) {
  const answer = q.options.find(o => o.id === q.correct)?.label;
  return JSON.stringify([q.correct, ...languages.map(lang => normalize(q.prompt[lang])),
    ...languages.map(lang => answer ? normalize(answer[lang]) : '')]);
}

export function publishQuizDraft(draft: QuizDraft, revision: string): PublishedQuiz {
  readQuiz(draft, false);
  const allTopics = new Set(draft.topics.map(t => t.id));
  const allLessons = new Map(draft.lessons.map(l => [l.id, l]));
  for (const l of draft.lessons) {
    if (!l.archived && !allTopics.has(l.topic)) throw new Error(`Select a topic for lesson: ${l.id}`);
  }
  for (const q of draft.questions) {
    const lesson = allLessons.get(q.lesson);
    if (!q.archived && (!lesson || lesson.topic !== q.topic || !lesson.questionIds.includes(q.id))) {
      throw new Error(`Assign question to a lesson or archive it: ${q.id}`);
    }
  }
  const topics = draft.topics.filter(t => !t.archived).map(t => ({ id: t.id, title: copyLocalized(t.title), count: 0 }));
  const topicIds = new Set(topics.map(t => t.id));
  const lessons = draft.lessons.filter(l => !l.archived && topicIds.has(l.topic))
    .map(l => ({ id: l.id, topic: l.topic, number: l.number, questionIds: [...l.questionIds] }))
    .sort((a, b) => topics.findIndex(t => t.id === a.topic) - topics.findIndex(t => t.id === b.topic) || a.number - b.number);
  const lessonIds = new Set(lessons.map(l => l.id));
  const questions = draft.questions.filter(q => !q.archived && topicIds.has(q.topic) && lessonIds.has(q.lesson))
    .map(q => ({
      id: q.id, revision: q.revision, topic: q.topic, lesson: q.lesson, difficulty: q.difficulty,
      prompt: copyLocalized(q.prompt), options: q.options.map(o => ({ id: o.id, label: copyLocalized(o.label) })),
      correct: q.correct, explanation: copyLocalized(q.explanation), context: copyLocalized(q.context),
      source: copyLocalized(q.source), review: q.review,
    }));
  const activeIds = new Set(questions.map(q => q.id));
  for (const l of lessons) l.questionIds = l.questionIds.filter(id => activeIds.has(id));
  for (const topic of topics) topic.count = questions.filter(q => q.topic === topic.id).length;
  return readQuiz({ version: 1, revision, topics, lessons, questions });
}
