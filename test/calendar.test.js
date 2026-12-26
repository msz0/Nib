const test = require('node:test');
const assert = require('node:assert/strict');
const ICAL = require('ical.js');
const calendar = require('../calendar');
const { __test } = calendar;

const icalTime = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

test('public calendar URLs accept iCloud webcal links and reject non-Apple hosts', () => {
  assert.equal(
    __test.normalizePublicUrl('webcal://p01-caldav.icloud.com/published/2/example'),
    'https://p01-caldav.icloud.com/published/2/example'
  );
  assert.throws(() => __test.normalizePublicUrl('https://calendar.example.com/public.ics'), /public iCloud calendar link/i);
  assert.throws(() => __test.normalizePublicUrl('http://p01-caldav.icloud.com/published/2/example'), /public iCloud calendar link/i);
});

test('upcoming Apple Calendar events are sorted and limited to the next week', () => {
  const now = Date.now();
  const start = new Date(now + 60 * 60 * 1000);
  const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:later
DTSTART:${icalTime(new Date(now + 2 * 864e5))}
DTEND:${icalTime(new Date(now + 2 * 864e5 + 30 * 60 * 1000))}
SUMMARY:Later event
END:VEVENT
BEGIN:VEVENT
UID:soon
DTSTART:${icalTime(start)}
DTEND:${icalTime(new Date(start.getTime() + 30 * 60 * 1000))}
SUMMARY:Soon event
END:VEVENT
BEGIN:VEVENT
UID:old
DTSTART:${icalTime(new Date(now - 2 * 864e5))}
DTEND:${icalTime(new Date(now - 2 * 864e5 + 30 * 60 * 1000))}
SUMMARY:Past event
END:VEVENT
BEGIN:VEVENT
UID:distant
DTSTART:${icalTime(new Date(now + 9 * 864e5))}
DTEND:${icalTime(new Date(now + 9 * 864e5 + 30 * 60 * 1000))}
SUMMARY:Distant event
END:VEVENT
END:VCALENDAR`;
  const parsed = new ICAL.Component(ICAL.parse(ics));
  assert.deepEqual(__test.upcoming(parsed, now).map(event => event.title), ['Soon event', 'Later event']);
});

test('calendar range includes events outside the upcoming week and recurring instances', () => {
  const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:later
DTSTART:20261220T100000Z
DTEND:20261220T110000Z
SUMMARY:Later event
END:VEVENT
BEGIN:VEVENT
UID:weekly
DTSTART:20261201T090000Z
DTEND:20261201T093000Z
RRULE:FREQ=WEEKLY;COUNT=8
SUMMARY:Weekly event
END:VEVENT
END:VCALENDAR`;
  const parsed = new ICAL.Component(ICAL.parse(ics));
  const start = Date.parse('2026-12-15T00:00:00Z');
  const end = Date.parse('2026-12-25T00:00:00Z');
  assert.deepEqual(
    __test.eventsBetween(parsed, start, end).map(event => event.title),
    ['Weekly event', 'Later event', 'Weekly event']
  );
});

test('Apple events use their calendar wall-clock time in Nib', () => {
  const ics = `BEGIN:VCALENDAR
VERSION:2.0
X-WR-TIMEZONE:America/Los_Angeles
BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:STANDARD
DTSTART:19701101T020000
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
TZNAME:EST
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:timed
DTSTART;TZID=America/New_York:20261227T100000
DTEND;TZID=America/New_York:20261227T110000
SUMMARY:Planning
END:VEVENT
BEGIN:VEVENT
UID:utc
DTSTART:20261227T230000Z
DTEND:20261228T000000Z
SUMMARY:Calendar-timezone event
END:VEVENT
BEGIN:VEVENT
UID:all-day
DTSTART;VALUE=DATE:20261227
DTEND;VALUE=DATE:20261228
SUMMARY:Holiday
END:VEVENT
END:VCALENDAR`;
  const parsed = __test.parseCalendar(ics);
  const dayStart = new Date(2026, 11, 27).getTime();
  const events = __test.eventsBetween(parsed, dayStart, new Date(2026, 11, 28).getTime());
  assert.deepEqual(events.map(event => [event.title, event.t, event.allDay]), [
    ['Holiday', dayStart, true],
    ['Planning', new Date(2026, 11, 27, 10).getTime(), false],
    ['Calendar-timezone event', new Date(2026, 11, 27, 15).getTime(), false]
  ]);
  assert.equal(events[1].end, new Date(2026, 11, 27, 11).getTime());
  assert.equal(events[2].end, new Date(2026, 11, 27, 16).getTime());
});

test('recurring Apple events retain their original date and time', () => {
  const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:STANDARD
DTSTART:19701101T020000
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
TZNAME:EST
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:weekly-class
DTSTART;TZID=America/New_York:20261206T100000
DTEND;TZID=America/New_York:20261206T110000
RRULE:FREQ=WEEKLY;COUNT=4
SUMMARY:Class
END:VEVENT
END:VCALENDAR`;
  const parsed = __test.parseCalendar(ics);
  const events = __test.eventsBetween(
    parsed,
    new Date(2026, 11, 1).getTime(),
    new Date(2027, 0, 1).getTime()
  );
  assert.deepEqual(events.map(event => [new Date(event.t).getDay(), new Date(event.t).getHours()]), [
    [0, 10],
    [0, 10],
    [0, 10],
    [0, 10]
  ]);
});

test('calendar snapshots distinguish additions and edits without notifying deletions', () => {
  const before = new Map([
    ['same', { title: 'Planning', signature: 'old' }],
    ['removed', { title: 'Removed event', signature: 'unchanged' }]
  ]);
  const after = new Map([
    ['same', { title: 'Planning', signature: 'new' }],
    ['added', { title: 'New event', signature: 'new' }]
  ]);
  assert.deepEqual(__test.compareSnapshots(null, after), []);
  assert.deepEqual(__test.compareSnapshots(before, after), [
    { type: 'changed', title: 'Planning' },
    { type: 'added', title: 'New event' }
  ]);
});

test('public-link sync uses conditional requests and reports changed events', async () => {
  const originalFetch = global.fetch;
  const start = new Date(Date.now() + 60 * 60 * 1000);
  const eventFeed = title => `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:meeting-1
DTSTART:${icalTime(start)}
DTEND:${icalTime(new Date(start.getTime() + 30 * 60 * 1000))}
SUMMARY:${title}
END:VEVENT
END:VCALENDAR`;
  let revision = 1;
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://p01-caldav.icloud.com/published/2/example');
    assert.equal(options.headers.Authorization, undefined);
    if (revision === 1 && options.headers['If-None-Match'] === '"v1"') return new Response(null, { status: 304 });
    const tag = '"v' + revision + '"';
    return new Response(eventFeed(revision === 1 ? 'Planning' : 'Planning & review'), {
      status: 200,
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', ETag: tag }
    });
  };
  try {
    calendar.configure('webcal://p01-caldav.icloud.com/published/2/example');
    const first = await calendar.sync();
    assert.equal(first.events[0].title, 'Planning');
    assert.deepEqual(first.changes, []);

    const unchanged = await calendar.sync();
    assert.deepEqual(unchanged.changes, []);
    assert.equal(unchanged.events[0].title, 'Planning');

    revision = 2;
    const changed = await calendar.sync();
    assert.equal(changed.events[0].title, 'Planning & review');
    assert.deepEqual(changed.changes, [{ type: 'changed', title: 'Planning & review' }]);
  } finally {
    calendar.disconnect();
    global.fetch = originalFetch;
  }
});

test('calendar sync follows Apple 303 redirects to the published feed', async () => {
  const originalFetch = global.fetch;
  const requests = [];
  try {
    global.fetch = async url => {
      requests.push(url);
      if (requests.length === 1) {
        return new Response(null, {
          status: 303,
          headers: { Location: 'https://calendars.icloud.com/published/2/example.ics' }
        });
      }
      return new Response('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR', { status: 200 });
    };
    calendar.configure('webcal://p01-caldav.icloud.com/published/2/example');
    await calendar.sync();
    assert.deepEqual(requests, [
      'https://p01-caldav.icloud.com/published/2/example',
      'https://calendars.icloud.com/published/2/example.ics'
    ]);
  } finally {
    calendar.disconnect();
    global.fetch = originalFetch;
  }
});

test('calendar sync retries transient 503s and explains persistent Apple unavailability', async () => {
  const originalFetch = global.fetch;
  const url = 'webcal://p01-caldav.icloud.com/published/2/example';
  const feed = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR';
  let attempts = 0;
  try {
    global.fetch = async () => ++attempts === 1
      ? new Response('Service unavailable', { status: 503 })
      : new Response(feed, { status: 200 });
    calendar.configure(url);
    await calendar.sync();
    assert.equal(attempts, 2);

    attempts = 0;
    global.fetch = async () => { attempts++; return new Response('Service unavailable', { status: 503 }); };
    calendar.configure(url);
    await assert.rejects(calendar.sync(), /temporarily unavailable \(HTTP 503\)/);
    assert.equal(attempts, 3);
  } finally {
    calendar.disconnect();
    global.fetch = originalFetch;
  }
});
