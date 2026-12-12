import { dayKey, emptyDailyProgress, parseDailyProgress, recordProgressActivity, settle, shiftDay } from './model.ts';
import type { DailyProgress, PointsEntry, ProgressDay } from './model.ts';

const emptyDay = { quiz: false, ritual: false, rewarded: false };

function contains(target: DailyProgress, source: DailyProgress) {
  if (target.createdAt !== source.createdAt || target.timezone !== source.timezone ||
      target.policyChangedAt !== source.policyChangedAt || target.lastObserved < source.lastObserved) return false;
  return Object.entries(source.days).every(([date, day]) =>
    Object.entries(day).every(([key, value]) => !value || target.days[date]?.[key as keyof ProgressDay])) &&
    source.ledger.every((entry, index) => JSON.stringify(entry) === JSON.stringify(target.ledger[index])) &&
    (target.ledger.length > 0 || source.preActivation.every(receipt =>
      target.preActivation.some(candidate => candidate.id === receipt.id)));
}

export function hasProgress(value: DailyProgress) {
  return Object.keys(value.days).length > 0 || value.ledger.length > 0 || value.preActivation.length > 0;
}

/** The first argument supplies the account's calendar once it has activity. */
function startOfDate(date: string, timezone: string): number {
  const utc = Date.parse(`${date}T00:00:00Z`);
  let before = utc - 86_400_000;
  let after = utc + 86_400_000;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (dayKey(new Date(middle), timezone) < date) before = middle;
    else after = middle;
  }
  return after;
}

export function mergeProgressSnapshots(account: DailyProgress, incoming: DailyProgress): DailyProgress {
  if (!hasProgress(incoming)) return hasProgress(account) || account.lastObserved >= incoming.lastObserved ? account : incoming;
  if (!hasProgress(account)) return incoming;
  if (contains(account, incoming)) return account;
  if (contains(incoming, account)) return incoming;

  const { timezone } = account;
  const createdAt = [account.createdAt, incoming.createdAt].sort()[0];
  const entries = [...account.ledger, ...incoming.ledger];
  const legacy = entries.filter(entry => entry.kind === 'daily' || entry.kind === 'missed' && entry.rule === 'legacy');
  const migrated = [account, incoming].filter(profile => profile.ledger.some(entry =>
    entry.kind === 'daily' || entry.kind === 'missed' && entry.rule === 'legacy' ||
    entry.kind === 'milestone' && entry.cycle === undefined));
  // Legacy rewards stay under their original combined-goal policy. The
  // cutover day supports both award formats, just like the saved model.
  const policyDate = legacy.reduce((date, entry) => {
    const boundary = entry.kind === 'missed' ? shiftDay(entry.to, 1) : entry.to;
    return boundary > date ? boundary : date;
  }, [dayKey(new Date(createdAt), timezone), ...migrated.map(profile =>
    dayKey(new Date(profile.policyChangedAt), profile.timezone))].sort().at(-1)!);
  const treeStart = migrated.map(profile => profile.tree.policyStarted).sort().at(-1);
  const dates = [...new Set([...Object.keys(account.days), ...Object.keys(incoming.days)])].sort();
  const legacyThrough = legacy.length ? shiftDay(policyDate, -1) : null;
  const lastObserved = [account.lastObserved, incoming.lastObserved, dates.at(-1)!].sort().at(-1)!;
  const earned = new Set(entries.map(entry => entry.id));
  const legacyMilestones = new Map<number, PointsEntry>();
  for (const entry of entries) {
    if (entry.kind !== 'milestone' || entry.cycle !== undefined || !entry.milestone) continue;
    const prior = legacyMilestones.get(entry.milestone);
    if (!prior || entry.from < prior.from) legacyMilestones.set(entry.milestone, entry);
  }

  let next = emptyDailyProgress(new Date(createdAt), timezone);
  next.lastObserved = [next.lastObserved, dates[0]].sort()[0];
  next.tree.started = next.lastObserved;
  next.tree.policyStarted = next.lastObserved;
  next.policyChangedAt = new Date(Math.max(startOfDate(policyDate, timezone), Date.parse(createdAt))).toISOString();

  let openedTree = !treeStart;
  const openTree = () => {
    if (openedTree || !treeStart) return;
    next = settle(next, treeStart, legacyThrough);
    const level = Math.min(30, next.current);
    next = {
      ...next,
      current: level,
      tree: {
        cycle: 1, level, started: treeStart, completed: level === 30 ? treeStart : null,
        bonuses: [...next.milestones], completedCount: level === 30 ? 1 : 0,
        revision: 0, transition: null, policyStarted: treeStart,
      },
    };
    openedTree = true;
  };
  for (const date of dates) {
    if (treeStart && date >= treeStart) openTree();
    const left = account.days[date] ?? emptyDay;
    const right = incoming.days[date] ?? emptyDay;
    const quiz = left.quiz || right.quiz;
    const ritual = left.ritual || right.ritual;
    const combinedAward = earned.has(`daily:${date}`);
    const splitAward = date < policyDate && quiz && ritual && !combinedAward;
    next = settle(next, date, legacyThrough);
    if (combinedAward) {
      next.ledger.push({ id: `daily:${date}`, kind: 'daily', from: date, to: date, amount: 20, days: 1 });
      next.balance += 20;
    }
    if (quiz) next = recordProgressActivity(next, date, 'quiz', !combinedAward && (date > policyDate || splitAward || earned.has(`quiz:${date}`)), 0, openedTree);
    if (ritual) next = recordProgressActivity(next, date, 'ritual', !combinedAward && (date > policyDate || splitAward || earned.has(`ritual:${date}`)), 0, openedTree);
    if (left.jaapBonus || right.jaapBonus) next = recordProgressActivity(next, date, 'jaap', true);
    else if (left.jaap || right.jaap) next = recordProgressActivity(next, date, 'jaap-active', false);
    for (const [milestone, amount] of [[7, 40], [30, 100]]) {
      const previous = legacyMilestones.get(milestone);
      if (next.milestones.includes(milestone) || (previous?.from !== date && (openedTree || next.current < milestone))) continue;
      const entry: PointsEntry = { id: `milestone:${milestone}`, kind: 'milestone', from: date, to: date, amount, days: 1, milestone };
      next = {
        ...next,
        balance: next.balance + entry.amount,
        ledger: [...next.ledger, entry],
        milestones: [...next.milestones, milestone],
        tree: next.tree.cycle === 1 ? { ...next.tree, bonuses: [...next.tree.bonuses, milestone] } : next.tree,
      };
    }
  }
  openTree();
  next = settle(next, lastObserved, legacyThrough);
  if (!next.activated && !next.ledger.length) {
    next.preActivation = [...new Map([...account.preActivation, ...incoming.preActivation].map(receipt => [receipt.id, receipt])).values()];
  }
  const validated = parseDailyProgress(JSON.stringify(next), new Date(), timezone);
  if (validated.version !== 4) throw new Error('Invalid progress merge version');
  return validated;
}
