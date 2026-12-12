import assert from 'node:assert/strict';
import test from 'node:test';
import { widgetNotificationAt, shouldShowWidgetInvitation, widgetReminderAt, widgetSnoozeUntil } from '../src/features/home-widgets/invitation-timing.ts';

test('a widget invitation becomes eligible at exactly 48 hours', () => {
  const started = 100_000;
  const due = started + 48 * 60 * 60 * 1000;
  assert.equal(widgetReminderAt(started), due);
  assert.equal(shouldShowWidgetInvitation({ started }, due - 1), false);
  assert.equal(shouldShowWidgetInvitation({ started }, due), true);
});

test('snoozing defers an eligible invite seven days, and dismissal persists', () => {
  const started = 100_000;
  const due = widgetReminderAt(started);
  const snoozeUntil = widgetSnoozeUntil(due);
  assert.equal(snoozeUntil - due, 7 * 86_400_000);
  assert.equal(shouldShowWidgetInvitation({ started, snoozeUntil }, snoozeUntil - 1), false);
  assert.equal(shouldShowWidgetInvitation({ started, snoozeUntil }, snoozeUntil), true);
  assert.equal(shouldShowWidgetInvitation({ started, dismissed: true }, snoozeUntil), false);
});

test('late permission can schedule one attempt inside the widget eligibility window', () => {
  const start = Date.UTC(2026, 9, 10);
  const eligible = widgetReminderAt(start);
  assert.equal(widgetNotificationAt(start, start), eligible);
  assert.equal(widgetNotificationAt(start, eligible + 86400000), eligible + 86401000);
  assert.equal(widgetNotificationAt(start, eligible + 7 * 86400000), null);
});
