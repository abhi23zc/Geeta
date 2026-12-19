import { compileBank, TOPICS, validateBank } from '../../src/features/quiz/bank';

export function seedQuiz() {
  const files = import.meta.glob('../../src/features/quiz/content/*.json', { eager: true, import: 'default' });
  const source = Object.fromEntries(TOPICS.map(t => [
    t.id, files[`../../src/features/quiz/content/${t.id}.json`],
  ])) as Parameters<typeof compileBank>[0];
  const bank = compileBank(source);
  validateBank(bank);
  return bank;
}
