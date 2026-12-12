import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { analyticsScreen } from '../src/analytics/screens.ts';

test('all user-facing Expo routes have stable analytics names', () => {
  const app = new URL('../src/app/', import.meta.url);
  for (const file of readdirSync(app, { recursive: true })) {
    if (!file.endsWith('.tsx') || file.endsWith('_layout.tsx') || file.startsWith('dev/')) continue;
    const route = '/' + file.replace(/\.tsx$/, '').replace(/\[id\]/, 'sample-playlist');
    if (route === '/pro') continue;
    assert.match(analyticsScreen(route, false) ?? '', /^[a-z_]+$/, route);
  }
  assert.equal(analyticsScreen('/', false), analyticsScreen('/index', false));
  assert.equal(analyticsScreen('/playlist/one', false), analyticsScreen('/playlist/two', false));
  assert.equal(analyticsScreen('/pro', false), undefined);
  assert.equal(analyticsScreen('/pro', true), 'pro');
  assert.equal(analyticsScreen('/dev/tree-preview', true), undefined);
});
