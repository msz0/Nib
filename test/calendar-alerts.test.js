const test = require('node:test');
const assert = require('node:assert/strict');
const { dueEvents } = require('../calendar-alerts');

test('timed event alerts trigger near their start, including delayed calendar refreshes', () => {
  const start = Date.parse('2026-12-27T09:30:00Z');
  const event = { id: 'meeting', t: start, end: start + 60 * 60 * 1000, title: 'Meeting', allDay: false };
  const alerted = new Set();

  assert.deepEqual(dueEvents([event], start - 1, alerted), []);
  assert.deepEqual(dueEvents([event], start + 45_000, alerted), [event]);
  assert.deepEqual(dueEvents([event], start + 45_001, alerted), []);

  const rescheduled = { ...event, t: start + 60_000, end: start + 90_000 };
  assert.deepEqual(dueEvents([rescheduled], start + 60_001, alerted), [rescheduled]);
});

test('all-day and expired events do not produce midnight reminders', () => {
  const midnight = Date.parse('2026-12-27T00:00:00Z');
  const events = [
    { id: 'all-day', t: midnight, end: midnight + 86400000, title: 'Holiday', allDay: true },
    { id: 'expired', t: midnight, end: midnight + 1000, title: 'Old event', allDay: false }
  ];

  assert.deepEqual(dueEvents(events, midnight + 2000, new Set()), []);
});
