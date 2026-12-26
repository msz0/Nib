(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NibCalendarAlerts = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const REMINDER_GRACE_MS = 120000;

  function dueEvents(events, now, alerted) {
    const due = [];
    for (const event of events) {
      const key = `${event.id || event.title}:${event.t}`;
      if (event.allDay || !Number.isFinite(event.t) || !Number.isFinite(event.end) ||
        event.t > now || event.t <= now - REMINDER_GRACE_MS || event.end <= now ||
        alerted.has(key)) continue;
      alerted.add(key);
      due.push(event);
    }
    return due;
  }

  return { dueEvents };
});
