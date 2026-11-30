import { dateWindow } from '../../shared/content';
import { getDailyGitaVerse, localDateKey, type GitaVerse } from './gita-verses';

export function selectDailyPractice(days: Record<string, GitaVerse>, date: string) {
  if (days[date]) return days[date];
  const previous = Object.keys(days).sort().reverse()
    .find(key => key < date && days[key].narration);
  if (previous) return days[previous];

  const [year, month, day] = date.split('-').map(Number);
  return getDailyGitaVerse(new Date(year, month - 1, day, 12));
}

export function dailyShlokaWindow(days: Record<string, GitaVerse>, date: Date) {
  // Include yesterday for a device that crosses back into another time zone.
  const yesterday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);
  return dateWindow(localDateKey(yesterday), 8).map(day => {
    const { narration: _narration, ...practice } = selectDailyPractice(days, day);
    // In Hindi text, a danda can end a sentence without a following space.
    const meaning = practice.meaning.trim();
    const summary = meaning.match(/^.*?(?:[।॥]|[.!?](?=\s|$))/su)?.[0] || meaning;
    return { day, practice, summary };
  });
}
