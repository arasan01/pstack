(() => {
  'use strict';
  const app = window.CohortLens;
  const { text } = app;
  const providers = {
    segment: { title: 'Segment', description: 'Use cohort membership to build audiences across Segment destinations.' },
    webhook: { title: 'Custom Webhook', description: 'Export cohort membership to a destination without a native integration.' },
  };
  const icons = {
    segment: '<path d="M5 6h8m3 0h3M5 12h3m3 0h8M5 18h8m3 0h3"/>',
    webhook: '<path d="M9 7a3 3 0 1 1 5 2l4 7m-6-7-3 7m-1-3a3 3 0 1 0 2 5h5m3-5a3 3 0 1 1-2 5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5"/>',
  };
  const svg = name => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const mark = provider => `<span class="dest-mark" data-provider="${provider}">${svg(provider)}</span>`;
  const utc = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' });
  const stamp = at => `<time datetime="${at}">${utc.format(new Date(at))}</time>`;
  const number = value => value.toLocaleString('en-US');
  const scopeName = scope => scope === 'mobile' ? 'Mobile' : 'All Project Data';
  const syncType = mode => mode === 'recurring' ? 'Recurring' : 'One-time';
  function status(label, reason) {
    const tone = ['Connected', 'Active', 'Completed', 'Success'].includes(label) ? 'positive'
      : ['Paused', 'Unavailable'].includes(label) ? 'attention' : 'neutral';
    return `<span class="dest-status" data-tone="${tone}"${reason ? ` title="${text(reason)}"` : ''}>${label}</span>`;
  }
  const syncSeed = (id, cohortId, paused = false) => ({ id, cohortId, mode: 'recurring', scope: 'all', paused, runs: [] });
  const readOnlyNote = '<p class="dest-banner">Consumer preview · You can inspect syncs and download saved exports.</p>';

  function connections() {
    const project = app.project();
    return project.destinations ??= project.id === 'store' ? [
      { id: 'lifecycle-segment', name: 'Lifecycle audiences', provider: 'segment', match: 'id', connected: true, syncs: [
        syncSeed('lifecycle-recent-buyers', 'recent-buyers'), syncSeed('lifecycle-ios-shoppers', 'mobile-shoppers', true),
      ] },
      { id: 'audience-webhook', name: 'Audience webhook', provider: 'webhook', match: 'id', connected: true, syncs: [] },
    ] : [];
  }

  function eligible(connection, cohortId) {
    const ids = app.members(cohortId);
    if (connection.match === 'id') return ids.map(id => [id, id]);
    const candidates = new Set(ids);
    const matched = [];
    for (const user of app.actorRows()) {
      if (!candidates.has(user.id)) continue;
      const email = app.profileValues(user).Email?.trim();
      if (email) matched.push([user.id, email]);
    }
    return matched;
  }

  function changes(current, previous = [], collect) {
    const prior = new Map(previous);
    let added = 0;
    let unchanged = 0;
    for (const [id, partner] of current) {
      const kept = prior.delete(id);
      if (kept) unchanged++;
      else added++;
      collect?.(id, partner, kept ? 'no-op' : 'add');
    }
    if (collect) for (const [id, partner] of prior) collect(id, partner, 'remove');
    return { total: current.length, added, removed: prior.size, unchanged };
  }

  function startRun(sync, current) {
    sync.runs.push({ id: app.id('run'), at: new Date().toISOString(), members: current });
    app.save();
    app.notify('Local sync completed. Export log updated.');
  }

  function download(sync, index) {
    const run = sync.runs[index];
    const rows = [['distinct_id', 'partner_id', 'operation']];
    changes(run.members, sync.runs[index - 1]?.members, (...row) => rows.push(row));
    app.csv(`${run.id}.csv`, rows);
  }

  function summary({ total, added, removed, unchanged }) {
    return `<dl class="dest-delta"><div><dt>Eligible users</dt><dd>${number(total)}</dd></div><div><dt>Added</dt><dd>${number(added)}</dd></div><div><dt>Removed</dt><dd>${number(removed)}</dd></div><div><dt>No change</dt><dd>${number(unchanged)}</dd></div></dl>`;
  }

  function connectionDialog(list, open, cohortId) {
    app.dialog('Add Destination', `<label>Destination<select name="provider"><option value="segment">Segment</option><option value="webhook">Custom Webhook</option></select></label>
      <label>Connection name<input name="name" required maxlength="64" autocomplete="off"></label>
      <label data-segment-match>Match users by<select name="match"><option value="id">Distinct ID</option><option value="email">Email</option></select></label>
      <p class="dest-form-note">This connection stays in this project. No credentials, endpoint, or external account is used.</p>`, fields => {
      const name = fields.get('name').trim();
      if (!name) return 'Enter a connection name.';
      if (list.some(connection => connection.name.toLowerCase() === name.toLowerCase())) return 'A connection with that name already exists.';
      const provider = fields.get('provider');
      const connection = { id: app.id('destination'), name, provider, match: provider === 'segment' ? fields.get('match') : 'id', connected: true, syncs: [] };
      list.push(connection);
      open(connection.id, cohortId ? { cohortId } : undefined);
      app.notify('Local destination connected.');
    }, 'Connect');
    const dialog = document.getElementById('dialog-fields');
    dialog.querySelector('[name="provider"]').addEventListener('change', event => {
      dialog.querySelector('[data-segment-match]').hidden = event.target.value !== 'segment';
    });
  }

  function addSyncDialog(connection, route, cohorts, open) {
    const options = Object.values(cohorts);
    if (!options.length) return;
    app.dialog('Add Cohort Sync', `<p class="dest-form-note">${text(connection.name)} · ${scopeName(route.scope)}</p>
      <label>Cohort<select name="cohort" required>${options.map(cohort => `<option value="${text(cohort.id)}"${cohort.id === route.params?.cohortId ? ' selected' : ''}>${text(cohort.title)}</option>`).join('')}</select></label>
      <fieldset class="dest-sync-type"><legend>Syncing type</legend>
        <label><input type="radio" name="mode" value="once" checked><span><strong>One-time</strong><small>Export a snapshot of the current members.</small></span></label>
        <label><input type="radio" name="mode" value="recurring"><span><strong>Recurring</strong><small>Keep the sync ready for future runs. Each local run starts manually.</small></span></label>
      </fieldset><div class="dest-preview" data-dest-preview aria-live="polite"></div>`, fields => {
        const cohortId = fields.get('cohort');
        const mode = fields.get('mode');
        if (mode === 'recurring') {
          if (connection.syncs.some(sync => sync.cohortId === cohortId && sync.scope === route.scope && sync.mode === mode)) return 'A recurring sync already exists for this cohort and data view.';
          if (connections().reduce((count, item) => count + item.syncs.filter(sync => sync.mode === 'recurring').length, 0) >= 60) return 'This project has reached the limit of 60 recurring syncs.';
        }
        const sync = { id: app.id('sync'), cohortId, mode, scope: route.scope, paused: false, runs: [] };
        connection.syncs.push(sync);
        startRun(sync, current);
        open(sync.id);
      }, 'Start Sync');
    const fields = document.getElementById('dialog-fields');
    const select = fields.querySelector('[name="cohort"]');
    const preview = fields.querySelector('[data-dest-preview]');
    let current;
    function update() {
      current = eligible(connection, select.value);
      preview.innerHTML = `<h3>Preview first run</h3>${summary(changes(current))}`;
    }
    select.addEventListener('change', update);
    update();
  }

  function connectionSettings(connection, canManage) {
    return `<section class="dest-panel" aria-labelledby="dest-settings-title">
      <header class="dest-panel-head"><h2 id="dest-settings-title">Connection settings</h2><button type="button" data-action="rename" data-focus="dest-rename"${canManage ? '' : ' disabled'}>Edit name</button></header>
      <dl class="dest-properties"><div><dt>Connection name</dt><dd>${text(connection.name)}</dd></div>
      <div><dt>Destination</dt><dd>${providers[connection.provider].title}</dd></div>
      <div><dt>Match users by</dt><dd>${connection.match === 'email' ? 'Email' : 'Distinct ID'}</dd></div>
      <div><dt>Connection status</dt><dd>${connectionStatus(connection)}</dd></div></dl>
      <footer class="dest-panel-head"><p class="muted">Disconnecting stops local runs. The syncs and export logs stay in this project.</p><button type="button" data-action="connection-status" data-focus="dest-connection-status"${canManage ? '' : ' disabled'}>${connection.connected ? 'Disconnect' : 'Reconnect'}</button></footer>
    </section>`;
  }

  function connectionStatus(connection) {
    return connection.connected ? status('Connected', 'Local connection only') : status('Disconnected');
  }

  function syncStatus(connection, sync, cohort) {
    if (sync.mode === 'once' && sync.runs.length) return status('Completed');
    if (!cohort) return status('Unavailable', 'The source cohort no longer exists.');
    if (!connection.connected) return status('Paused', 'The destination is disconnected.');
    return sync.paused ? status('Paused', 'Paused manually.') : status('Active');
  }

  function connectionList(list, cohort, canManage) {
    return `<header class="work-header"><h1>Destinations</h1><button type="button" class="primary" data-action="new" data-focus="dest-new"${canManage ? '' : ' disabled'}>＋ Add Destination</button></header>
      <div class="dest-body">
        ${!canManage ? readOnlyNote : cohort ? `<div class="dest-banner">Choose a destination for <strong>${text(cohort.title)}</strong>.</div>` : '<p class="dest-intro">Manage connections and sync Mixpanel cohorts to the tools you use.</p>'}
        <section class="dest-panel" aria-labelledby="dest-connections-title">
          <header class="dest-panel-head"><h2 id="dest-connections-title">Connections</h2><span class="muted">${number(list.length)} ${list.length === 1 ? 'connection' : 'connections'}</span></header>
          ${list.length ? `<div class="hid-data-scroll dest-table"><table class="hid-data-table" aria-labelledby="dest-connections-title"><thead><tr><th scope="col">Name</th><th scope="col">Destination</th><th scope="col" class="hid-data-number">Syncs</th><th scope="col">Status</th></tr></thead><tbody>
            ${list.map(connection => `<tr><th scope="row"><button type="button" class="dest-link dest-connection-link" data-open="${connection.id}" data-focus="dest-open-${connection.id}">${mark(connection.provider)}${text(connection.name)}</button></th><td>${providers[connection.provider].title}</td><td class="hid-data-number">${number(connection.syncs.length)}</td><td>${connectionStatus(connection)}</td></tr>`).join('')}
          </tbody></table></div>` : `<div class="empty-state">No destinations connected.${canManage ? ' Add a destination to start syncing cohorts.' : ''}</div>`}
        </section>
        <p class="dest-local muted">Local workspace · No data is sent to external destinations.</p>
      </div>`;
  }

  function syncList(connection, cohorts, preset, canManage) {
    return `<section class="dest-panel" aria-labelledby="dest-syncs-title">
      <header class="dest-panel-head"><div><h2 id="dest-syncs-title">Cohort Syncs</h2><p class="muted">${preset ? `Source cohort: ${text(preset.title)}` : `${number(connection.syncs.length)} ${connection.syncs.length === 1 ? 'sync' : 'syncs'}`}</p></div>
        <button type="button" class="primary" data-action="add-sync" data-focus="dest-add-sync"${!canManage || !connection.connected || !Object.keys(cohorts).length ? ' disabled' : ''}>＋ Add Cohort Sync</button></header>
      ${canManage && !connection.connected ? '<p class="dest-inline-note">Reconnect the destination in Settings to add or run a sync.</p>' : ''}
      ${canManage && !Object.keys(cohorts).length ? '<div class="dest-inline-note">Save a cohort before starting a sync. <button type="button" class="dest-link" data-action="cohorts" data-focus="dest-cohorts">Open Cohorts</button></div>' : ''}
      ${connection.syncs.length ? `<div class="hid-data-scroll dest-table dest-table-wide"><table class="hid-data-table" aria-labelledby="dest-syncs-title"><thead><tr><th scope="col">Name</th><th scope="col">Syncing Type</th><th scope="col">Data View</th><th scope="col">Last Export Completed (UTC)</th><th scope="col" class="hid-data-number">User Profiles Exported</th><th scope="col">Status</th></tr></thead><tbody>
        ${connection.syncs.map(sync => {
          const cohort = cohorts[sync.cohortId];
          const last = sync.runs.at(-1);
          return `<tr><th scope="row"><button type="button" class="dest-link" data-open="${sync.id}" data-focus="dest-open-${sync.id}">${text(cohort?.title ?? sync.cohortId)}</button></th><td>${syncType(sync.mode)}</td><td>${scopeName(sync.scope)}</td><td>${last ? stamp(last.at) : '<span class="muted">Not yet run</span>'}</td><td class="hid-data-number">${last ? number(last.members.length) : '—'}</td><td>${syncStatus(connection, sync, cohort)}</td></tr>`;
        }).join('')}
      </tbody></table></div>` : '<div class="empty-state">No cohort syncs for this connection yet.</div>'}
    </section>`;
  }

  function connectionDetail(connection, cohorts, route, canManage) {
    const settings = route.params?.tab === 'settings';
    const provider = providers[connection.provider];
    return `<nav class="dest-crumb" aria-label="Destination breadcrumb"><button type="button" class="dest-link" data-action="list" data-focus="dest-list">Destinations</button>${svg('chevron')}<span aria-current="page">${text(connection.name)}</span></nav>
      <div class="dest-body">
        <header class="dest-object">${mark(connection.provider)}<div><h1>${text(connection.name)}</h1><div class="dest-meta"><span>${provider.title}</span>${connectionStatus(connection)}</div><p class="muted">${provider.description}</p></div></header>
        <nav class="dest-tabs" aria-label="Connection views"><button type="button" data-action="syncs-tab" data-focus="dest-syncs-tab"${settings ? '' : ' aria-current="page"'}>Syncs</button><button type="button" data-action="settings-tab" data-focus="dest-settings-tab"${settings ? ' aria-current="page"' : ''}>Settings</button></nav>
        ${canManage ? '' : readOnlyNote}
        ${settings ? connectionSettings(connection, canManage) : syncList(connection, cohorts, cohorts[route.params?.cohortId], canManage)}
      </div>`;
  }

  function logRows(sync, oldestFirst) {
    return sync.runs.map((_, offset) => {
      const index = oldestFirst ? offset : sync.runs.length - offset - 1;
      const run = sync.runs[index];
      const delta = changes(run.members, sync.runs[index - 1]?.members);
      return `<tr><td>${stamp(run.at)}</td><th scope="row" class="dest-run-id">${run.id}</th><td class="dest-run-summary">${number(delta.total)} total · ${number(delta.added)} added · ${number(delta.removed)} removed · ${number(delta.unchanged)} no-op</td><td><button type="button" class="dest-download" data-download="${index}" aria-label="Download CSV for ${run.id}" data-focus="dest-${run.id}">${svg('download')} Download</button></td><td>${status('Success')}</td></tr>`;
    }).join('');
  }

  function syncDetail(connection, sync, cohort, route, canManage) {
    const last = sync.runs.at(-1);
    const completed = sync.mode === 'once' && last;
    const wrongScope = sync.scope !== route.scope;
    const showPreview = canManage && cohort && !wrongScope && !completed;
    const canRun = showPreview && connection.connected && !sync.paused;
    const canInspect = !wrongScope;
    const oldestFirst = route.params?.oldestFirst === true;
    const title = cohort?.title ?? sync.cohortId;
    return `<nav class="dest-crumb" aria-label="Destination breadcrumb"><button type="button" class="dest-link" data-action="list" data-focus="dest-list">Destinations</button>${svg('chevron')}<button type="button" class="dest-link" data-open="${connection.id}" data-focus="dest-back-connection">${text(connection.name)}</button>${svg('chevron')}<span aria-current="page">${text(title)}</span></nav>
      <div class="dest-body">
        <header class="dest-object dest-object-with-actions">${mark(connection.provider)}<div><h1>${text(title)}</h1><div class="dest-meta"><span>${syncType(sync.mode)}</span><span>${scopeName(sync.scope)}</span>${syncStatus(connection, sync, cohort)}</div></div>
        ${sync.mode === 'recurring' ? `<div class="tool-row dest-object-actions"><button type="button" data-action="pause" data-focus="dest-pause"${!canManage || !connection.connected || !cohort ? ' disabled' : ''}>${sync.paused ? 'Resume Sync' : 'Pause Sync'}</button><button class="primary" type="button" data-action="run" data-focus="dest-run"${canRun ? '' : ' disabled'}>Run Now</button></div>` : ''}</header>
        ${canManage ? '' : readOnlyNote}
        ${!cohort ? '<p class="dest-banner">The source cohort no longer exists. Previous exports are still available.</p>' : ''}
        ${wrongScope ? `<div class="dest-banner">This sync uses <strong>${scopeName(sync.scope)}</strong>. <button type="button" class="dest-link" data-action="scope" data-focus="dest-scope">Switch data view</button> to ${canManage ? 'inspect or run it' : 'view its exported users'}.</div>` : ''}
        ${showPreview ? `<section class="dest-panel dest-audience" aria-labelledby="dest-audience-title"><header class="dest-panel-head"><div><h2 id="dest-audience-title">Next run preview</h2><p class="muted">${sync.paused ? 'Paused manually. Resume to run.' : !connection.connected ? 'Destination disconnected. Reconnect to run.' : 'Based on current cohort membership and the last successful run.'}</p></div><button type="button" class="dest-link" data-action="eligible" data-focus="dest-eligible">View Eligible Users</button></header>${summary(changes(eligible(connection, sync.cohortId), last?.members))}</section>` : ''}
        <section class="dest-panel" aria-labelledby="dest-log-title"><header class="dest-panel-head"><div><h2 id="dest-log-title">Export Log</h2><p class="muted">${number(sync.runs.length)} ${sync.runs.length === 1 ? 'result' : 'results'}</p></div>${last && (completed || !canManage) ? `<button type="button" class="dest-link" data-action="exported-users" data-focus="dest-exported-users"${canInspect ? '' : ' disabled'}>View Exported Users</button>` : ''}</header>
        ${sync.runs.length ? `<div class="hid-data-scroll dest-table dest-table-wide"><table class="hid-data-table" aria-labelledby="dest-log-title"><thead><tr><th scope="col" aria-sort="${oldestFirst ? 'ascending' : 'descending'}"><button type="button" class="dest-sort" data-action="sort" data-focus="dest-sort">Timestamp (UTC) <span aria-hidden="true">${oldestFirst ? '↑' : '↓'}</span></button></th><th scope="col">Run ID</th><th scope="col">Summary</th><th scope="col">Cohort CSV</th><th scope="col">Status</th></tr></thead><tbody>${logRows(sync, oldestFirst)}</tbody></table></div>` : '<div class="empty-state">No exports yet. The first run adds all eligible users to this sync.</div>'}</section>
      </div>`;
  }

  app.views.destinations = (root, route) => {
    const canManage = app.actor?.()?.role !== 'Consumer';
    const list = connections();
    const cohorts = app.project().cohorts;
    const connection = list.find(item => item.id === route.id || item.syncs.some(sync => sync.id === route.id));
    const sync = connection?.syncs.find(item => item.id === route.id);
    const cohort = sync && cohorts[sync.cohortId];
    const open = (id, params) => app.go('destinations', id, params);
    const workspace = document.createElement('section');
    workspace.className = 'destinations-workspace';
    workspace.innerHTML = sync ? syncDetail(connection, sync, cohort, route, canManage) : connection
      ? connectionDetail(connection, cohorts, route, canManage) : connectionList(list, cohorts[route.params?.cohortId], canManage);
    root.append(workspace);

    workspace.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.open) {
        const preset = !connection && cohorts[route.params?.cohortId];
        open(button.dataset.open, preset ? { cohortId: preset.id } : undefined);
        if (canManage && preset) {
          const target = list.find(item => item.id === button.dataset.open);
          if (target.connected) {
            root.querySelector('[data-action="add-sync"]').focus();
            addSyncDialog(target, app.route(), cohorts, open);
          }
        }
        return;
      }
      if (button.dataset.download !== undefined) {
        download(sync, Number(button.dataset.download));
        return;
      }
      switch (button.dataset.action) {
        case 'list': open(null, route.params?.cohortId ? { cohortId: route.params.cohortId } : undefined); break;
        case 'new': connectionDialog(list, open, route.params?.cohortId); break;
        case 'syncs-tab': if (route.params?.tab === 'settings') open(connection.id, { cohortId: route.params.cohortId }); break;
        case 'settings-tab': if (route.params?.tab !== 'settings') open(connection.id, { ...route.params, tab: 'settings' }); break;
        case 'cohorts': app.go('cohorts'); break;
        case 'add-sync': addSyncDialog(connection, route, cohorts, open); break;
        case 'scope': app.switchContext(route.project, sync.scope); break;
        case 'sort':
          route.params = { ...route.params, oldestFirst: !route.params?.oldestFirst };
          app.refresh('dest-sort');
          break;
        case 'rename':
          app.dialog('Edit connection name', `<label>Connection name<input name="name" value="${text(connection.name)}" maxlength="64" required></label>`, fields => {
            const name = fields.get('name').trim();
            if (!name) return 'Enter a connection name.';
            if (list.some(item => item !== connection && item.name.toLowerCase() === name.toLowerCase())) return 'A connection with that name already exists.';
            connection.name = name;
            app.save();
            app.refresh('dest-rename');
          });
          break;
        case 'connection-status': {
          const update = () => {
            connection.connected = !connection.connected;
            app.save();
            app.refresh('dest-connection-status');
            app.notify(connection.connected ? 'Local destination reconnected.' : 'Local destination disconnected.');
          };
          if (connection.connected) app.dialog('Disconnect destination?', `<p class="dest-form-note">${text(connection.name)} will stop accepting local runs. Its syncs and export logs will remain available.</p>`, update, 'Disconnect');
          else update();
          break;
        }
        case 'pause':
          sync.paused = !sync.paused;
          app.save();
          app.refresh('dest-pause');
          app.notify(sync.paused ? 'Sync paused.' : 'Sync resumed. Run it when ready.');
          break;
        case 'run': {
          const current = eligible(connection, sync.cohortId);
          app.dialog('Run Cohort Sync', `<p class="dest-form-note">${text(cohort.title)} → ${text(connection.name)} · ${scopeName(sync.scope)}</p>
            <div class="dest-preview"><h3>Preview next run</h3>${summary(changes(current, sync.runs.at(-1)?.members))}</div>`, () => {
            startRun(sync, current);
            app.refresh('dest-run');
          }, 'Run Sync');
          break;
        }
        case 'eligible':
        case 'exported-users': {
          const saved = button.dataset.action === 'exported-users';
          const ids = (saved ? sync.runs.at(-1).members : eligible(connection, sync.cohortId)).map(([id]) => id);
          app.go('users', null, { ids, title: `${saved ? 'Exported' : 'Eligible'} users · ${cohort?.title ?? sync.cohortId}`, source: 'Destinations' });
          break;
        }
      }
    });
  };
})();
