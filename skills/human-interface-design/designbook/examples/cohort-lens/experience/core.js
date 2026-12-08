(() => {
  'use strict';
  const app = window.CohortLens;
  const fixture = app.fixture;
  const key = 'pearl.cohort-lens.project.v1';
  const seed = { projectId: 'store', viewId: 'all', projects: fixture.projects, drafts: {} };
  let state = structuredClone(seed);
  try {
    const saved = localStorage.getItem(key);
    if (saved) state = JSON.parse(saved);
  } catch {
    // The project still works in this window when local storage is unavailable.
  }

  const scopedRows = new Map();
  function rows() {
    const scope = `${state.projectId}:${state.viewId}`;
    if (!scopedRows.has(scope)) {
      const users = fixture.users.filter(user => user.projectId === state.projectId &&
        (state.viewId !== 'mobile' || user.platform !== 'Web'));
      const ids = new Set(users.map(user => user.id));
      const events = fixture.events.filter(event => ids.has(event.userId));
      scopedRows.set(scope, { users: Object.freeze(users), events: Object.freeze(events) });
    }
    return scopedRows.get(scope);
  }
  function users() { return rows().users; }
  function events() { return rows().events; }
  function project() { return state.projects[state.projectId]; }
  function draft(key) {
    return (state.drafts[state.projectId] ??= {})[key];
  }
  function setDraft(key, value) {
    const drafts = state.drafts[state.projectId] ??= {};
    if (value === undefined) delete drafts[key];
    else drafts[key] = value;
    return save();
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch {
      app.notify('Local storage is unavailable. Changes are kept in this window only.');
      return false;
    }
  }
  function propertyValue(event, property) {
    return event.properties[property];
  }
  function propertyValues(property) {
    return [...new Set(events().map(event => propertyValue(event, property))
      .filter(value => value !== undefined))].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }));
  }
  function text(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  }
  function date(day = 0) {
    return new Date(Date.UTC(2026, 11, 6 - day)).toISOString().slice(0, 10);
  }
  function formatDate(day) {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(date(day)));
  }
  function formatTime(minutes) {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }
  function id(prefix) {
    return `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), part => part.toString(16).padStart(2, '0')).join('')}`;
  }
  function csv(filename, rows) {
    const escaped = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const url = URL.createObjectURL(new Blob([rows.map(row => row.map(escaped).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  Object.assign(app, { state, project, users, events, draft, setDraft, save, propertyValue, propertyValues,
    eventNames: fixture.metadata.eventNames, properties: fixture.metadata.properties, views: {}, text, date, formatDate,
    formatTime, id, csv });
})();
