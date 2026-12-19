import { expect, test } from '@playwright/test';
import { publishQuizDraft, type QuizDraft, type QuizRelease } from '../../shared/quiz-content';

test('imports the bundled quiz, edits a question and publishes its draft', async ({ page }) => {
  let draft: QuizDraft | null = null;
  let release: QuizRelease | null = null;
  let draftId: string | null = null;
  await page.route('**/api/quiz/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/quiz/package/') && draft) {
      return route.fulfill({ json: publishQuizDraft(draft, 'release-1') });
    }
    expect(route.request().headers().authorization).toBe('Bearer test-token');
    const input = route.request().postDataJSON();
    if (path.endsWith('/load')) return route.fulfill({ json: { draft, draftId, release, history: release ? [release] : [] } });
    if (path.endsWith('/seed') || path.endsWith('/save')) {
      expect(input.expectedDraftId).toBe(draftId);
      draft = input.draft as QuizDraft;
      expect(draft.questions).toHaveLength(600);
      expect(draft.lessons).toHaveLength(120);
      draftId = 'draft-' + (draftId ? '2' : '1');
      return route.fulfill({ json: { draftId } });
    }
    if (path.endsWith('/publish') && draft) {
      expect(input.expectedDraftId).toBe(draftId);
      const bank = publishQuizDraft(draft, 'release-1');
      expect(bank.questions[0].explanation.en).toBe('Updated editorial explanation.');
      expect(bank.questions[0].review).toBe('reviewed');
      release = { id: bank.revision, digest: 'checksum', actor: 'test-admin',
        publishedAt: '2026-12-16T12:00:00.000Z', questions: bank.questions.length, lessons: bank.lessons.length };
      return route.fulfill({ json: { release } });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('/tests/quiz-fixture.html');
  await page.getByRole('button', { name: 'Import the bundled quiz' }).click();
  await expect(page.getByRole('status')).toHaveText('The bundled questions were imported into a draft.');
  await page.getByLabel('Search questions or ID').fill('ramayana-001');
  await page.locator('.quiz-question-list').getByRole('button').click();
  const explanation = page.getByRole('group', { name: 'Explanation' }).getByLabel('English');
  await explanation.fill('Updated editorial explanation.');
  await page.getByLabel('Editorially reviewed').check();
  await expect(page.getByRole('button', { name: 'Publish quiz' })).toBeDisabled();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status')).toHaveText('Draft saved.');
  await page.getByRole('button', { name: 'Validate draft' }).click();
  await expect(page.getByRole('status')).toHaveText('Validated 600 questions and 120 lessons.');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Publish quiz' }).click();
  await expect(page.getByRole('status')).toHaveText('Quiz published.');
  await expect(page.getByText('Live · 600 questions', { exact: false })).toBeVisible();
});
