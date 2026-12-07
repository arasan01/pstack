(() => {
  'use strict';
  const app = window.CohortLens;
  const text = app.text;
  const flagTypes = ['Feature Gate', 'Experiment', 'Dynamic Config'];
  const profileProperties = { Platform: 'platform', Country: 'country', Plan: 'plan', Browser: 'browser', 'UTM Medium': 'channel' };
  const decisions = { ship: 'Ship variant', none: 'Ship none', defer: 'Defer' };
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const instant = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
  const scopeName = scope => scope === 'mobile' ? 'Mobile Only' : 'All Project Data';
  const canEdit = () => ['Admin', 'Analyst', 'Editor', 'Owner'].includes(app.actor().role);
  const actor = () => app.actor().name ?? 'Local editor';
  const canEditFlag = config => canEdit() && (app.state.viewId !== 'mobile' || config.viewId === 'mobile');
  const values = object => Object.values(object);
  const draftKey = (area, id) => `${app.state.viewId}:${area}:${id ?? 'new'}`;
  const option = (value, selected, label = value) => `<option value="${text(value)}"${value === selected ? ' selected' : ''}>${text(label)}</option>`;
  const options = (items, selected) => items.map(item => option(item, selected)).join('');
  const button = (label, action, key = '', style = '', disabled = false) => `<button type="button" data-action="${action}"${key ? ` data-focus="${text(key)}"` : ''}${style ? ` class="${style}"` : ''}${disabled ? ' disabled' : ''}>${text(label)}</button>`;
  const badge = (label, tone = '') => `<span class="cl-exp-status ${tone}">${text(label)}</span>`;
  const timeLabel = time => time ? `${instant.format(new Date(time))} UTC` : 'Project baseline';
  const percent = rate => rate === null ? '—' : `${number.format(rate * 100)}%`;
  const signed = (value, unit) => value === null ? '—' : `${value > 0 ? '+' : ''}${number.format(value === 0 ? 0 : value)}${unit}`;
  const actionOf = event => event.target.closest('button[data-action]');

  function header(area, title, actions, description = '', inventoryPage = false) {
    return `<header class="cl-exp-header"><div class="cl-exp-heading">${inventoryPage ? '' : button(`‹ ${area}`, 'inventory', '', 'cl-exp-back')}<h1>${text(title)}</h1>${description ? `<p>${text(description)}</p>` : ''}</div><div class="tool-row">${actions}</div></header>`;
  }

  function field(label, key, value, { list, type = 'text', locked = false, hint = '' } = {}) {
    const id = `cl-exp-${key}`;
    const attrs = `id="${id}" name="${key}" data-field="${key}" data-focus="${id}"${locked ? ' disabled' : ''}`;
    return `<label class="cl-exp-field" for="${id}"><span>${text(label)}</span>${list === undefined ?
      type === 'textarea' ? `<textarea ${attrs} rows="3">${text(value)}</textarea>` : `<input ${attrs} type="${type === 'decimal' ? 'text' : type}"${type === 'decimal' ? ' inputmode="decimal"' : ''} value="${text(value)}">`
      : `<select ${attrs}>${list}</select>`}${hint ? `<small>${text(hint)}</small>` : ''}<small data-error="${key}" id="${id}-error" class="cl-exp-error" hidden></small></label>`;
  }

  function showErrors(form, errors, focus = false) {
    for (const output of form.querySelectorAll('[data-error]')) {
      const message = errors[output.dataset.error];
      output.hidden = !message;
      output.textContent = message ?? '';
      const control = form.elements.namedItem(output.dataset.error);
      if (!control) continue;
      if (message) {
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', output.id);
      } else {
        control.removeAttribute('aria-invalid');
        control.removeAttribute('aria-describedby');
      }
    }
    if (focus) {
      const first = form.querySelector('[aria-invalid=true]');
      first?.focus();
      form.querySelector('[data-form-error]').textContent = 'Review the marked fields before saving.';
    } else {
      form.querySelector('[data-form-error]').textContent = '';
    }
  }

  function footer(save, edit = false) {
    return `<footer class="cl-exp-save"><span class="cl-exp-error" data-form-error role="alert"></span><div class="tool-row">${button(edit ? 'Discard changes' : 'Cancel', 'discard', 'cl-exp-discard')}<button class="primary" type="submit" data-focus="cl-exp-save">${save}</button></div></footer>`;
  }

  function activeDecision(experiment) {
    const last = experiment.decisionHistory.at(-1);
    return last?.decision ?? null;
  }

  function experimentRecord(record) {
    if (record.config) return { ...record, config: { title: record.title, ...record.config } };
    return {
      id: record.id, creator: 'Jamie Chen', createdAt: null, decisionHistory: [],
      config: {
        title: record.title, hypothesis: record.hypothesis, flagId: record.flagId,
        exposure: record.exposure, keyProperty: 'Experiment', sourceKey: record.title, variantProperty: 'Variant',
        control: record.control, metric: record.metric, guardrail: 'Checkout Error', start: app.date(record.days - 1), end: app.date(),
        stop: 'sample', target: record.target,
      },
    };
  }

  function newExperiment() {
    return {
      title: '', hypothesis: '', flagId: '', exposure: 'Experiment Started', keyProperty: 'Experiment',
      sourceKey: '', variantProperty: 'Variant', control: '', metric: 'Purchase Completed', guardrail: '',
      start: app.date(29), end: app.date(), stop: 'sample', target: 100,
    };
  }

  function isExposure(event, config) {
    return event.name === config.exposure && event.properties[config.keyProperty] === config.sourceKey;
  }

  function matchesFor(config, source = app.events()) {
    const keys = new Set();
    const variants = new Set();
    for (const event of source) {
      if (event.name !== config.exposure) continue;
      const key = event.properties[config.keyProperty];
      if (typeof key === 'string' && key) keys.add(key);
      if (!config.sourceKey || key !== config.sourceKey) continue;
      const variant = event.properties[config.variantProperty];
      if (typeof variant === 'string' && variant) variants.add(variant);
    }
    return { keys, variants };
  }

  function resultsFor(config, memberIds = null, variants = matchesFor(config).variants) {
    const source = app.events();
    const counts = new Map([...new Set([config.control, ...variants])].filter(Boolean).map(name => [name, { name, exposed: 0, primary: 0, guardrail: 0 }]));
    const byUser = new Map();
    const dateCache = new Map();
    let missingVariant = 0;
    let ambiguous = 0;
    for (let i = 0; i < source.length; i++) {
      const event = source[i];
      if (memberIds && !memberIds.has(event.userId)) continue;
      const exposure = isExposure(event, config);
      const primary = event.name === config.metric;
      const guardrail = event.name === config.guardrail;
      if (!exposure && !primary && !guardrail) continue;
      if (!dateCache.has(event.day)) dateCache.set(event.day, app.date(event.day));
      const day = dateCache.get(event.day);
      if (day < config.start || day > config.end) continue;
      const sequence = (event.time - 1440 * event.day) * source.length + i;
      if (!byUser.has(event.userId)) byUser.set(event.userId, { first: Infinity, variant: null, mixed: false, primary: -Infinity, guardrail: -Infinity });
      const user = byUser.get(event.userId);
      if (exposure) {
        const variant = event.properties[config.variantProperty];
        if (!counts.has(variant)) missingVariant++;
        else {
          if (user.variant !== null && user.variant !== variant) user.mixed = true;
          if (sequence < user.first) { user.first = sequence; user.variant = variant; }
        }
      }
      if (primary) user.primary = Math.max(user.primary, sequence);
      if (guardrail) user.guardrail = Math.max(user.guardrail, sequence);
    }
    let total = 0;
    for (const user of byUser.values()) {
      if (user.mixed) { ambiguous++; continue; }
      if (user.variant === null) continue;
      const row = counts.get(user.variant);
      row.exposed++;
      total++;
      if (user.primary > user.first) row.primary++;
      if (user.guardrail > user.first) row.guardrail++;
    }
    return { rows: [...counts.values()], total, ambiguous, missingVariant };
  }

  function normalizeExperiment(config) {
    return { ...config, title: config.title.trim(), hypothesis: config.hypothesis.trim(), target: Number(config.target) };
  }

  function validateExperiment(config, mapping) {
    const errors = {};
    if (!config.title) errors.title = 'Enter an experiment name.';
    if (!app.eventNames.includes(config.exposure)) errors.exposure = 'Choose an event source.';
    if (!mapping.keys.has(config.sourceKey)) errors.sourceKey = 'Choose an experiment key recorded for this source in the current data view.';
    if (config.keyProperty === config.variantProperty) errors.variantProperty = 'Variant and experiment key must come from different properties.';
    else if (!mapping.variants.size) errors.variantProperty = 'This key has no exposure with a variant in the chosen property.';
    if (!mapping.variants.has(config.control)) errors.control = 'Choose an observed variant as control.';
    if (!app.eventNames.includes(config.metric) || config.metric === config.exposure) errors.metric = 'Choose a metric event other than the exposure.';
    if (config.guardrail && (!app.eventNames.includes(config.guardrail) || [config.exposure, config.metric].includes(config.guardrail))) errors.guardrail = 'Choose a different guardrail event.';
    if (!config.start) errors.start = 'Choose a start date.';
    if (!config.end || config.end < config.start || config.end > app.date()) errors.end = `Choose an end date between the start date and ${app.date()}.`;
    if (!Number.isSafeInteger(config.target) || config.target < 1) errors.target = 'Enter a positive whole number.';
    return errors;
  }

  const listState = new Map();
  const experimentColumns = [['status', 'Status'], ['result', 'Primary results'], ['period', 'Analysis window'], ['creator', 'Creator']];
  const flagColumns = [['type', 'Type'], ['status', 'Status'], ['scope', 'Delivery scope'], ['revision', 'Revision']];

  function inventory(root, area) {
    const isFlag = area === 'flags';
    const label = isFlag ? 'Feature Flags' : 'Experiments';
    const noun = isFlag ? 'feature flag' : 'experiment';
    const records = values(app.project()[area]).map(isFlag ? flagRecord : experimentRecord);
    const key = `${app.state.projectId}:${app.state.viewId}:${area}`;
    const columns = isFlag ? flagColumns : experimentColumns;
    if (!listState.has(key)) listState.set(key, { search: '', status: '', creator: '', columns: columns.map(([id]) => id) });
    const filters = listState.get(key);
    const rows = records.map(record => {
      const { config, id } = record;
      if (isFlag) return { id, name: config.title, key: config.key, type: config.type, status: config.enabled ? 'Enabled' : 'Disabled', scope: scopeName(config.viewId), revision: record.revisions.length };
      const result = resultsFor(config);
      const control = result.rows[0];
      return {
        id, name: config.title, status: activeDecision(record) ? 'Decided' : 'In progress',
        result: control?.exposed ? `${percent(control.primary / control.exposed)} control · ${result.total} exposed` : 'No matching exposures',
        period: `${config.start} – ${config.end}`, creator: record.creator,
      };
    });
    root.innerHTML = `<div class="cl-exp cl-exp-list ${isFlag ? 'cl-exp-flag-list' : ''}">${header(label, label,
      canEdit() ? button(isFlag ? '+ New Feature Flag' : '+ New Experiment', 'create', `${area}-new`, 'primary') : '',
      isFlag ? 'Manage local flag delivery and rollout rules.' : 'Compare observed exposures and record experiment decisions.', true)}
      <section class="cl-exp-inventory" aria-label="${label} inventory"><div class="cl-exp-list-tools">
        <span data-count role="status"></span>
        <label><span class="cl-exp-sr">Status</span><select data-filter="status" data-focus="${area}-status">${option('', filters.status, 'All statuses')}${options(isFlag ? ['Enabled', 'Disabled'] : ['In progress', 'Decided'], filters.status)}</select></label>
        ${isFlag ? '' : `<label><span class="cl-exp-sr">Creator</span><select data-filter="creator" data-focus="${area}-creator">${option('', filters.creator, 'All creators')}${options([...new Set(rows.map(row => row.creator))], filters.creator)}</select></label>`}
        ${isFlag ? '' : `<details class="cl-exp-popover"><summary>Edit columns</summary><div class="cl-exp-menu">${columns.map(([id, title]) => `<label><input type="checkbox" data-column="${id}"${filters.columns.includes(id) ? ' checked' : ''}> ${title}</label>`).join('')}</div></details>`}
        <label class="cl-exp-search"><span class="cl-exp-sr">Search ${label.toLowerCase()}</span><input type="search" data-filter="search" data-focus="${area}-search" placeholder="Search ${label.toLowerCase()}" value="${text(filters.search)}"></label>
      </div><div class="hid-data-scroll" tabindex="0" aria-label="${label} table" data-inventory></div></section></div>`;
    const list = root.querySelector('[data-inventory]');
    function renderRows() {
      const search = filters.search.trim().toLowerCase();
      const shown = rows.filter(row => `${row.name} ${row.key ?? ''}`.toLowerCase().includes(search) &&
        (!filters.status || row.status === filters.status) && (!filters.creator || row.creator === filters.creator));
      root.querySelector('[data-count]').textContent = `${shown.length} result${shown.length === 1 ? '' : 's'}`;
      const visible = columns.filter(([id]) => filters.columns.includes(id));
      list.innerHTML = `<table class="cl-exp-inventory-table hid-data-table"><thead><tr><th scope="col">Name${isFlag ? ' / Key' : ''}</th>${visible.map(([, title]) => `<th scope="col">${title}</th>`).join('')}</tr></thead>
        <tbody>${shown.map(row => `<tr><th scope="row"><button class="cl-exp-record" type="button" data-action="open" data-id="${text(row.id)}" data-focus="${area}-${text(row.id)}"><span class="cl-exp-object" aria-hidden="true">${isFlag ? '⚑' : '◫'}</span><span>${text(row.name)}${isFlag ? `<code>${text(row.key)}</code>` : ''}</span></button></th>${visible.map(([id]) => `<td>${id === 'status' ? badge(row.status, ['Enabled', 'In progress'].includes(row.status) ? 'active' : '') : text(row[id])}</td>`).join('')}</tr>`).join('') || `<tr><td class="empty-state" colspan="${visible.length + 1}">${rows.length ? 'No records match these filters.' : `No ${noun}s in this project yet.`}</td></tr>`}</tbody></table>`;
    }
    const page = root.firstElementChild;
    page.addEventListener('input', event => {
      const field = event.target.dataset.filter;
      const column = event.target.dataset.column;
      if (field) filters[field] = event.target.value;
      else if (column) filters.columns = columns.map(([id]) => id).filter(id => id === column ? event.target.checked : filters.columns.includes(id));
      else return;
      renderRows();
    });
    page.addEventListener('click', event => {
      const action = actionOf(event);
      if (action?.dataset.action === 'open') app.go(area, action.dataset.id, { fromInventory: true });
      if (action?.dataset.action === 'create') app.go(area, null, { create: true });
    });
    page.addEventListener('keydown', closeMenuOnEscape);
    renderRows();
  }

  function resultTable(config, result, filters) {
    const [control, ...treatments] = result.rows;
    if (!control || !result.total) return '<p class="empty-state">No qualifying exposure in this window and audience. Review the source or change the audience.</p>';
    if (!treatments.length) return `<p class="empty-state">Only ${text(control.name)} is present: ${control.primary} / ${control.exposed} users triggered ${text(config.metric)}. A treatment is needed for lift.</p>`;
    const variants = treatments.filter(row => !filters.variant || row.name === filters.variant);
    const search = filters.metric.trim().toLowerCase();
    const rows = [['primary', config.metric, 'Primary'], ['guardrail', config.guardrail, 'Guardrail']]
      .filter(([, metric]) => metric && metric.toLowerCase().includes(search));
    if (!rows.length) return '<p class="empty-state">No metrics match this search.</p>';
    return `<div class="cl-exp-result-table hid-data-scroll" tabindex="0" aria-label="Results comparison"><table class="hid-data-table"><thead><tr><th scope="col">Metric / Variant</th><th scope="col" class="hid-data-number">Lift</th><th scope="col" class="hid-data-number">Control</th><th scope="col" class="hid-data-number">Treatment</th><th scope="col">Difference</th></tr></thead><tbody>
      ${rows.flatMap(([field, metric, type]) => variants.map(variant => {
        const base = control.exposed ? control[field] / control.exposed : null;
        const rate = variant.exposed ? variant[field] / variant.exposed : null;
        const diff = base !== null && rate !== null ? rate - base : null;
        const lift = base && rate !== null ? (rate - base) / base : null;
        const width = diff === null ? 0 : Math.abs(diff) * 50;
        return `<tr><th scope="row"><small>${type}</small><strong>${text(metric)}</strong><span>${text(variant.name)}</span></th><td class="hid-data-number"><strong>${signed(lift === null ? null : lift * 100, '%')}</strong></td><td class="hid-data-number"><strong>${percent(base)}</strong><small>${control[field]} / ${control.exposed}</small></td><td class="hid-data-number"><strong>${percent(rate)}</strong><small>${variant[field]} / ${variant.exposed}</small></td><td><span class="cl-exp-difference">${signed(diff === null ? null : diff * 100, ' pp')}</span><div class="cl-exp-zero" aria-hidden="true"><span style="--left:${diff < 0 ? 50 - width : 50}%;--width:${width}%"></span></div></td></tr>`;
      })).join('')}
    </tbody></table></div><p class="cl-exp-footnote">Rates show unique users who triggered the metric after exposure. Difference in percentage points (pp); relative lift is unavailable at a zero control rate. No statistical significance is inferred.</p>`;
  }

  function exposureHealth(config, result) {
    const days = Math.round((Date.parse(config.end) - Date.parse(config.start)) / 86400000) + 1;
    const isSample = config.stop === 'sample';
    const measured = isSample ? result.total : days;
    const ready = measured >= config.target;
    return `<div class="cl-exp-health-head"><strong>${result.total} exposed</strong><span>${config.target ? `${ready ? 'Target reached' : 'Below target'} · ${isSample ? `${measured} / ${config.target} users` : `${measured} / ${config.target} days`}` : 'No target entered'}</span></div>
      ${config.target > 0 ? `<progress value="${Math.min(config.target, Math.max(0, measured))}" max="${config.target}" aria-label="${isSample ? 'Exposure sample progress' : 'Analysis duration progress'}"></progress>` : ''}
      <ul class="cl-exp-variants">${result.rows.map((row, index) => `<li><i aria-hidden="true" class="${index ? 'treatment' : ''}"></i><span>${text(row.name)}</span><strong>${row.exposed}</strong></li>`).join('')}</ul>
      <small>${result.ambiguous} users with multiple variants excluded · ${result.missingVariant} exposure events without a variant</small>`;
  }

  function decisionSummary(decision) {
    return `${decisions[decision.disposition]}${decision.variant ? `: ${decision.variant}` : ''}`;
  }

  function decisionLog(experiment) {
    const history = experiment.decisionHistory;
    if (!history.length) return '';
    return `<details class="cl-exp-history"><summary>Decision history (${history.length})</summary><ol>${history.slice().reverse().map(entry => `<li><div><strong>${text(entry.decision ? `${entry.action}: ${decisionSummary(entry.decision)}` : entry.action)}</strong><small>${text(entry.actor)} · ${text(timeLabel(entry.at))}</small>${entry.decision?.note ? `<p>${text(entry.decision.note)}</p>` : ''}</div></li>`).join('')}</ol></details>`;
  }

  function chooseDecision(experiment, result, cohortId) {
    if (!canEdit()) return;
    const config = experiment.config;
    const previous = activeDecision(experiment);
    const variants = result.rows.filter(row => row.name !== config.control && row.exposed);
    const audience = app.project().cohorts[cohortId]?.title ?? 'All users in this data view';
    const scope = scopeName(app.state.viewId);
    const suggested = !variants.length && previous?.disposition === 'ship' ? 'defer' : previous?.disposition ?? (variants.length ? 'ship' : 'defer');
    app.dialog(previous ? 'Edit decision' : 'Make decision', `
      <p class="cl-exp-dialog-note">${text(config.start)} to ${text(config.end)} · ${text(scope)} · ${text(audience)} · ${result.total} exposed users</p>
      <label>Decision<select name="disposition">${Object.entries(decisions).map(([id, label]) => `<option value="${id}"${id === suggested ? ' selected' : ''}${id === 'ship' && !variants.length ? ' disabled' : ''}>${label}</option>`).join('')}</select></label>
      <label>Variant<select name="variant">${variants.length ? variants.map(row => option(row.name, previous?.variant ?? '', `${row.name} (${row.exposed} exposed)`)).join('') : option('', '', 'No exposed treatment')}</select></label>
      <label>Decision note<textarea name="note" rows="3" placeholder="What did you learn?">${text(previous?.note)}</textarea></label>
      <small>This records an analysis decision only. Feature Flag delivery will not change.</small>`, (fields, form) => {
      if (!canEdit()) return 'Your current role cannot record decisions.';
      const disposition = fields.get('disposition');
      if (!Object.hasOwn(decisions, disposition)) return 'Choose a decision.';
      const variant = disposition === 'ship' ? fields.get('variant') : '';
      if (disposition === 'ship' && !variants.some(row => row.name === variant)) { form.elements.variant.focus(); return 'Choose an exposed treatment to ship.'; }
      const decision = { disposition, variant, note: fields.get('note').trim(), start: config.start, end: config.end, scope, audience, exposed: result.total };
      saveDecision(experiment, previous ? 'Edited decision' : 'Recorded decision', decision);
    }, 'Record decision');
    const fields = document.querySelector('#dialog-fields');
    const disposition = fields.querySelector('[name="disposition"]');
    const variant = fields.querySelector('[name="variant"]');
    const syncVariant = () => { variant.closest('label').hidden = disposition.value !== 'ship'; variant.disabled = disposition.value !== 'ship'; };
    disposition.addEventListener('change', syncVariant);
    syncVariant();
  }

  function saveDecision(experiment, action, decision) {
    const entry = { action, decision, actor: actor(), at: new Date().toISOString() };
    storeExperiment({ ...experiment, decisionHistory: [...experiment.decisionHistory, entry] });
    app.notify(`${action}. Feature Flag delivery did not change.`);
    app.save();
    app.refresh('experiment-decision');
  }

  function storeExperiment(experiment) {
    const { title, ...config } = experiment.config;
    app.project().experiments[experiment.id] = { ...experiment, title, config };
  }

  const resultFilters = new Map();
  function experimentDetail(root, experiment) {
    const config = experiment.config;
    const savedDecision = activeDecision(experiment);
    const flag = app.project().flags[config.flagId];
    const key = draftKey('experiment', experiment.id);
    const audienceKey = `${app.state.projectId}:${key}`;
    const cohorts = app.project().cohorts;
    if (!resultFilters.has(audienceKey)) resultFilters.set(audienceKey, { cohortId: '', variant: '', metric: '' });
    const filters = resultFilters.get(audienceKey);
    const cohortId = Object.hasOwn(cohorts, filters.cohortId) ? filters.cohortId : '';
    const result = resultsFor(config, cohortId ? new Set(app.members(cohortId)) : null);
    const treatments = result.rows.slice(1).map(row => row.name);
    if (!treatments.includes(filters.variant)) filters.variant = '';
    const decisionButton = canEdit() ? savedDecision ? `<details class="cl-exp-popover"><summary data-focus="experiment-decision">Change decision</summary><div class="cl-exp-menu">${button('Edit decision', 'decision')}${button('Undo decision', 'undo-decision')}</div></details>` : button('Make decision', 'decision', 'experiment-decision', 'primary') : '';
    root.innerHTML = `<div class="cl-exp">${header('Experiments', config.title, `${badge(savedDecision ? 'Decided' : 'In progress', savedDecision ? '' : 'active')}${canEdit() ? button('Edit configuration', 'edit', 'experiment-edit') : ''}${decisionButton}`)}
      <div class="cl-exp-detail">
        <div class="cl-exp-analysis">
          ${savedDecision ? `<section class="cl-exp-banner"><div><small>Recorded decision</small><h2>${text(decisionSummary(savedDecision))}</h2>${savedDecision.note ? `<p>${text(savedDecision.note)}</p>` : ''}<small>${text(savedDecision.start)} – ${text(savedDecision.end)} · ${text(savedDecision.scope)} · ${text(savedDecision.audience)} · ${savedDecision.exposed} exposed</small></div></section>` : ''}
          <div class="cl-exp-evidence"><section><h2>Hypothesis</h2><p>${text(config.hypothesis || 'No hypothesis recorded.')}</p></section><section><h2>Exposure health</h2>${exposureHealth(config, result)}</section></div>
          <section class="cl-exp-results"><header><h2>Results</h2><label>Audience <select data-audience data-focus="experiment-audience">${option('', cohortId, 'All scoped users')}${values(cohorts).map(cohort => option(cohort.id, cohortId, cohort.title)).join('')}</select></label></header>
          <div class="cl-exp-result-tools"><label><span class="cl-exp-sr">Treatment variants</span><select data-result-filter="variant" data-focus="experiment-variants">${option('', filters.variant, 'All treatments')}${options(treatments, filters.variant)}</select></label>
          <label><span class="cl-exp-sr">Search metrics</span><input type="search" placeholder="Search metrics" data-result-filter="metric" data-focus="experiment-metrics" value="${text(filters.metric)}"></label></div>
          <div data-results>${resultTable(config, result, filters)}</div></section>${decisionLog(experiment)}
        </div><aside class="cl-exp-details"><h2>Details</h2><dl>
        <dt>Exposure source</dt><dd>${text(config.exposure)}</dd><dt>Experiment key</dt><dd>${text(config.sourceKey)}</dd><dt>Variant property</dt><dd>${text(config.variantProperty)}</dd>
        <dt>Control</dt><dd>${text(config.control)}</dd><dt>Analysis window (UTC)</dt><dd>${config.start}<br>${config.end}</dd><dt>Data view</dt><dd>${text(scopeName(app.state.viewId))}</dd>
        <dt>Linked Feature Flag</dt><dd>${flag ? button(flagRecord(flag).config.title, 'flag', 'experiment-flag', 'cl-exp-link') : 'None'}</dd></dl></aside>
      </div></div>`;
    const page = root.firstElementChild;
    page.addEventListener('change', event => {
      if (!event.target.hasAttribute('data-audience')) return;
      filters.cohortId = event.target.value;
      app.refresh('experiment-audience');
    });
    page.addEventListener('input', event => {
      const filter = event.target.dataset.resultFilter;
      if (!filter) return;
      filters[filter] = event.target.value;
      page.querySelector('[data-results]').innerHTML = resultTable(config, result, filters);
    });
    page.addEventListener('keydown', closeMenuOnEscape);
    page.addEventListener('click', event => {
      switch (actionOf(event)?.dataset.action) {
        case 'inventory': leaveDetail('experiments'); break;
        case 'edit': app.setDraft(key, structuredClone(config)); app.refresh('cl-exp-title'); break;
        case 'flag': app.go('flags', flag.id); break;
        case 'decision': chooseDecision(experiment, result, cohortId); break;
        case 'undo-decision':
          if (!canEdit() || !savedDecision) return;
          app.dialog('Undo decision', '<p class="cl-exp-dialog-note">Reopen the analysis and keep the original decision in history. This does not change the linked flag.</p>', () => {
            if (!canEdit()) return 'Your current role cannot undo decisions.';
            saveDecision(experiment, 'Undid decision', null);
          }, 'Undo decision');
          break;
      }
    });
  }

  function closeMenuOnEscape(event) {
    const menu = event.target.closest('.cl-exp-popover[open]');
    if (menu && event.key === 'Escape') { event.stopPropagation(); menu.open = false; menu.querySelector('summary').focus(); }
  }

  function leaveDetail(area) {
    if (app.route().params?.fromInventory && history.state?.previous) app.back();
    else app.go(area);
  }

  function experimentEditor(root, record) {
    const key = draftKey('experiment', record?.id);
    const draft = app.draft(key) ?? newExperiment();
    const flagOptions = option('', draft.flagId, 'No linked flag') + values(app.project().flags).map(flag => option(flag.id, draft.flagId, flagRecord(flag).config.title)).join('');
    const metricOptions = (value, empty) => option('', value, empty) + options(app.eventNames, value);
    root.innerHTML = `<div class="cl-exp">${header('Experiments', record ? 'Edit experiment configuration' : 'New Experiment', '', 'Save the analysis definition before recording a decision.')}
      <form class="cl-exp-editor" novalidate><div class="cl-exp-editor-grid"><div class="cl-exp-settings">
      <section><h2>Experiment</h2>${field('Experiment name', 'title', draft.title)}${field('Hypothesis', 'hypothesis', draft.hypothesis, { type: 'textarea' })}${field('Linked Feature Flag', 'flagId', draft.flagId, { list: flagOptions })}</section>
      <section><h2>Exposure and control</h2>${field('Exposure event', 'exposure', draft.exposure, { list: options(app.eventNames, draft.exposure) })}
      <div class="cl-exp-pair">${field('Experiment key property', 'keyProperty', draft.keyProperty, { list: options(app.properties, draft.keyProperty) })}${field('Experiment key', 'sourceKey', draft.sourceKey, { list: '' })}</div>
      <div class="cl-exp-pair">${field('Variant property', 'variantProperty', draft.variantProperty, { list: options(app.properties, draft.variantProperty) })}${field('Control variant', 'control', draft.control, { list: '' })}</div></section>
      <section><h2>Results and readiness</h2>${field('Primary metric', 'metric', draft.metric, { list: metricOptions(draft.metric, 'Choose an event') })}${field('Guardrail metric', 'guardrail', draft.guardrail, { list: metricOptions(draft.guardrail, 'No guardrail') })}
      <div class="cl-exp-pair">${field('Start date (UTC)', 'start', draft.start, { type: 'date' })}${field('End date (UTC)', 'end', draft.end, { type: 'date' })}</div>
      <div class="cl-exp-pair">${field('Readiness condition', 'stop', draft.stop, { list: option('sample', draft.stop, 'Target sample') + option('duration', draft.stop, 'Minimum duration') })}${field('Target', 'target', draft.target, { type: 'decimal' })}</div></section>
      </div><aside class="cl-exp-preview"><h2>Draft preview</h2><p class="muted">Only saved configuration changes official results.</p><div data-preview></div></aside></div>${footer('Save configuration', Boolean(record))}</form></div>`;
    const page = root.firstElementChild;
    const form = page.querySelector('form');
    let mapping;
    let showValidation = false;
    function refreshPreview(change) {
      if (!mapping || ['exposure', 'keyProperty', 'sourceKey', 'variantProperty'].includes(change)) {
        mapping = matchesFor(draft);
        const keySelect = form.elements.sourceKey;
        if (draft.sourceKey && !mapping.keys.has(draft.sourceKey)) draft.sourceKey = '';
        keySelect.innerHTML = option('', draft.sourceKey, 'Choose a recorded key') + options([...mapping.keys], draft.sourceKey);
        if (draft.control && !mapping.variants.has(draft.control)) draft.control = '';
        form.elements.control.innerHTML = option('', draft.control, 'Choose control') + options([...mapping.variants], draft.control);
      }
      form.querySelector('label[for="cl-exp-target"] > span').textContent = draft.stop === 'sample' ? 'Target exposed users' : 'Minimum days';
      const config = normalizeExperiment(draft);
      const errors = validateExperiment(config, mapping);
      if (showValidation) showErrors(form, errors);
      const target = form.querySelector('[data-preview]');
      if (['exposure', 'sourceKey', 'variantProperty', 'control', 'metric', 'guardrail', 'start', 'end'].some(field => errors[field])) {
        target.innerHTML = '<p class="empty-state">Choose a recorded exposure, control and valid date window to preview results.</p>';
        return;
      }
      const result = resultsFor(config, null, mapping.variants);
      const metricRows = [['primary', config.metric], ['guardrail', config.guardrail]].filter(([, name]) => name);
      target.innerHTML = `${exposureHealth({ ...config, target: errors.target ? 0 : config.target }, result)}
        <div class="cl-exp-draft-metrics">${metricRows.map(([metric, name]) => `<section><h3>${text(name)}</h3>
        <dl>${result.rows.map(row => `<div><dt>${text(row.name)}</dt><dd>${row[metric]} / ${row.exposed} · ${percent(row.exposed ? row[metric] / row.exposed : null)}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;
    }
    refreshPreview();
    form.addEventListener('input', event => {
      const name = event.target.dataset.field;
      if (!name) return;
      draft[name] = event.target.value;
      if (name !== 'title' && name !== 'hypothesis' && name !== 'flagId') refreshPreview(name);
      else if (showValidation) showErrors(form, validateExperiment(normalizeExperiment(draft), mapping));
      app.setDraft(key, draft);
    });
    page.addEventListener('click', event => {
      switch (actionOf(event)?.dataset.action) {
        case 'inventory': app.go('experiments'); break;
        case 'discard': app.setDraft(key, undefined); if (record) app.refresh('experiment-edit'); else app.back(); break;
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!canEdit()) { app.notify('Your current role cannot save experiments.'); return; }
      const config = normalizeExperiment(draft);
      const errors = validateExperiment(config, mapping);
      if (Object.keys(errors).length) { showValidation = true; showErrors(form, errors, true); return; }
      const changed = !record || JSON.stringify(config) !== JSON.stringify(record.config);
      const reopens = changed && record && activeDecision(record);
      function save() {
        if (!canEdit()) return 'Your current role cannot save experiments.';
        const id = record?.id ?? app.id('experiment');
        const at = new Date().toISOString();
        const decisionHistory = record?.decisionHistory ?? [];
        storeExperiment({ id, config, createdAt: record?.createdAt ?? (record ? null : at), creator: record?.creator ?? actor(),
          decisionHistory: reopens ? [...decisionHistory, { action: 'Configuration changed · reopened analysis', decision: null, actor: actor(), at }] : decisionHistory });
        app.notify(reopens ? 'Configuration saved and analysis reopened. Flag delivery did not change.' : 'Experiment configuration saved.');
        app.setDraft(key, undefined);
        if (record) app.refresh('experiment-edit'); else app.go('experiments', id);
      }
      if (reopens) app.dialog('Reopen decided analysis?', '<p class="cl-exp-dialog-note">Saving a changed definition reopens this analysis. The prior decision stays in history and the linked flag is untouched. Cancel keeps your draft.</p>', save, 'Save and reopen');
      else save();
    });
  }

  function flagRecord(record) {
    if (record.revisions) return { ...record, config: record.revisions.at(-1).after };
    const variants = record.variants.map((variant, index) => ({ id: `variant-${index + 1}`, name: variant.name, valueType: 'boolean', value: index ? 'true' : 'false' }));
    const config = { title: record.title, key: record.key, type: record.type, assignment: record.assignment,
      viewId: 'all', enabled: record.enabled, variants,
      groups: [{ id: 'default', title: 'Default group', cohortId: record.cohortId, property: '', value: '', rollout: record.rollout,
        splits: Object.fromEntries(variants.map((variant, index) => [variant.id, record.variants[index].split])) }],
    };
    return { id: record.id, config, everEnabled: record.enabled, revisions: [{ by: 'Project fixture', at: null, action: 'Initial configuration', before: null, after: config }] };
  }

  function newFlag(viewId) {
    return {
      title: '', key: '', type: 'Feature Gate', assignment: 'distinct_id', viewId, enabled: false,
      variants: [{ id: 'off', name: 'Off', valueType: 'boolean', value: 'false' }, { id: 'on', name: 'On', valueType: 'boolean', value: 'true' }],
      groups: [{ id: 'default', title: 'Default group', cohortId: '', property: '', value: '', rollout: 100, splits: { off: 0, on: 100 } }],
    };
  }

  function normalizeFlag(draft) {
    const asNumber = value => String(value ?? '').trim() === '' ? NaN : Number(value);
    return { ...draft, title: draft.title.trim(), key: draft.key.trim(),
      variants: draft.variants.map(item => ({ ...item, name: item.name.trim(), value: item.valueType === 'string' ? item.value : item.value.trim() })),
      groups: draft.groups.map(group => ({ ...group, title: group.title.trim(), rollout: asNumber(group.rollout),
        splits: Object.fromEntries(draft.variants.map(variant => [variant.id, asNumber(group.splits[variant.id])])) })),
    };
  }

  function fieldKey(item, field) { return `${item.id}-${field}`; }
  function splitKey(group, variant) { return `${group.id}-split-${variant.id}`; }
  const validPercent = value => Number.isFinite(value) && value >= 0 && value <= 100;
  function validateFlag(config, record) {
    const errors = {};
    if (!config.title) errors.title = 'Enter a flag name.';
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(config.key)) errors.key = 'Use lowercase letters, numbers, hyphens or underscores.';
    else if (values(app.project().flags).some(flag => flag.id !== record?.id && flagRecord(flag).config.key === config.key)) errors.key = 'A flag already uses this key in the project.';
    const variantNames = new Set();
    for (const variant of config.variants) {
      const name = variant.name.toLowerCase();
      if (!name || variantNames.has(name)) errors[fieldKey(variant, 'name')] = 'Enter a unique variant name.';
      variantNames.add(name);
      const valueKey = fieldKey(variant, 'value');
      if (config.type === 'Experiment') continue;
      if (variant.valueType === 'boolean' && !['true', 'false'].includes(variant.value)) errors[valueKey] = 'Use true or false.';
      if (variant.valueType === 'json') {
        try { JSON.parse(variant.value); } catch { errors[valueKey] = 'Enter valid JSON.'; }
      }
    }
    const cohorts = app.project().cohorts;
    for (const group of config.groups) {
      if (!group.title) errors[fieldKey(group, 'title')] = 'Enter a group name.';
      if (group.cohortId && !Object.hasOwn(cohorts, group.cohortId)) errors[fieldKey(group, 'cohortId')] = 'Choose an available project cohort.';
      if (group.property && !group.value) errors[fieldKey(group, 'value')] = 'Choose a value for this property.';
      if (!validPercent(group.rollout)) errors[fieldKey(group, 'rollout')] = 'Enter a rollout from 0 to 100.';
      let total = 0;
      let valid = true;
      for (const variant of config.variants) {
        const split = group.splits[variant.id];
        if (!validPercent(split)) { errors[splitKey(group, variant)] = 'Enter a split from 0 to 100.'; valid = false; }
        total += split;
      }
      if (valid && Math.abs(total - 100) > 1e-8) errors[splitKey(group, config.variants[0])] = `Splits total ${number.format(total)}%; they must add to 100%.`;
    }
    return errors;
  }

  function bucket(flag, subject, lane) {
    const seed = `${app.state.projectId}\u0000${flag.key}\u0000${lane}\u0000${subject}`;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x7feb352d);
    hash ^= hash >>> 15;
    hash = Math.imul(hash, 0x846ca68b);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296 * 100;
  }

  function scopedFlagUsers(config) {
    const people = app.users();
    return config.viewId === 'mobile' && app.state.viewId !== 'mobile' ? people.filter(user => user.platform !== 'Web') : people;
  }

  function evaluateFlag(config, people, memberships) {
    const assignments = new Map();
    const groups = new Map(config.groups.map(group => [group.id, { matched: 0, assigned: 0 }]));
    const counts = new Map(config.variants.map(variant => [variant.id, 0]));
    for (const user of people) {
      const group = config.groups.find(rule => (!rule.cohortId || memberships.get(rule.cohortId).has(user.id)) &&
        (!rule.property || user[profileProperties[rule.property]] === rule.value));
      const groupTotal = group ? groups.get(group.id) : null;
      if (groupTotal) groupTotal.matched++;
      const subject = config.assignment === 'email' ? user.email : user.id;
      const match = { group, variant: null, reason: 'No matching rollout group' };
      assignments.set(user.id, match);
      if (!config.enabled) { match.reason = 'Flag is disabled'; continue; }
      if (!group) continue;
      if (bucket(config, subject, 'rollout') >= group.rollout) { match.reason = 'Outside the group’s rollout percentage'; continue; }
      const point = bucket(config, subject, 'variant');
      let boundary = 0;
      for (const variant of config.variants) {
        boundary += group.splits[variant.id];
        if (point >= boundary) continue;
        match.variant = variant;
        match.reason = 'Assigned within rollout';
        counts.set(variant.id, counts.get(variant.id) + 1);
        groupTotal.assigned++;
        break;
      }
    }
    let assigned = 0;
    let eligible = 0;
    for (const group of groups.values()) { assigned += group.assigned; eligible += group.matched; }
    return { assignments, counts, groups, assigned, eligible, total: people.length };
  }

  function deliveryEvaluation(config) {
    const memberships = new Map();
    for (const group of config.groups) {
      if (group.cohortId && !memberships.has(group.cohortId)) memberships.set(group.cohortId, new Set(app.members(group.cohortId)));
    }
    return evaluateFlag(config, scopedFlagUsers(config), memberships);
  }

  function assignmentHtml(config, evaluation, sample) {
    if (!evaluation) return '<p class="cl-exp-preview-empty">Review the configuration before previewing assignments.</p>';
    const { counts, assignments, total, eligible, assigned } = evaluation;
    const delivery = assignments.get(sample);
    const variant = delivery?.variant;
    return `<dl class="cl-exp-counts"><div><dt>In scope</dt><dd>${total}</dd></div><div><dt>Eligible</dt><dd>${eligible}</dd></div><div><dt>Assigned</dt><dd>${assigned}</dd></div><div><dt>Fallback</dt><dd>${total - assigned}</dd></div></dl>
      <ul class="cl-exp-variants">${config.variants.map((item, index) => `<li><i aria-hidden="true" class="${index ? 'treatment' : ''}"></i><span>${text(item.name)}</span><strong>${counts.get(item.id)}</strong></li>`).join('')}</ul>
      <p class="cl-exp-assignment"><strong>${text(variant ? variant.name : 'Fallback · not assigned')}</strong><small>${text(delivery?.reason ?? 'User is outside the current delivery scope')}${delivery?.group ? ` · ${text(delivery.group.title)}` : ''}</small>${variant && config.type !== 'Experiment' ? `<code>${text(variant.value)}</code>` : ''}</p>`;
  }

  function changedFields(before, after) {
    if (!before) return ['Initial configuration'];
    const labels = { title: 'Name', key: 'Flag key', type: 'Type', assignment: 'Assignment key', viewId: 'Delivery scope', enabled: 'Enabled state', variants: 'Variants', groups: 'Rollout groups' };
    return Object.keys(labels).filter(field => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map(field => labels[field]);
  }

  function saveFlag(record, config, restoration) {
    const id = record?.id ?? app.id('flag');
    const revisions = record?.revisions ?? [];
    const entry = { by: actor(), at: new Date().toISOString(), action: restoration ? `Restored revision ${restoration}` : record ? 'Saved flag' : 'Created flag', before: record?.config ?? null, after: config };
    app.project().flags[id] = { id, title: config.title, key: config.key, everEnabled: Boolean(record?.everEnabled || config.enabled), revisions: [...revisions, entry] };
    app.notify(`${entry.action}. Experiment exposures and decisions did not change.`);
    if (!restoration) app.setDraft(draftKey('flag', record?.id), undefined);
    else app.save();
    if (restoration) expandedHistory.add(sampleKey(id));
    if (record) app.refresh(restoration ? 'flag-history' : 'flag-edit'); else app.go('flags', id);
  }

  const previewUsers = new Map();
  const expandedHistory = new Set();
  function sampleKey(id) { return `${app.state.projectId}:${draftKey('flag-preview', id)}`; }
  function sampleControl(sample) {
    const people = app.users();
    return `<label class="cl-exp-field"><span>Preview as user</span><select data-user data-focus="flag-preview-user">${people.length ? people.map(user => option(user.id, sample, `${user.name} · ${user.id}`)).join('') : option('', '', 'No users in this data view')}</select></label>`;
  }

  function flagHistory(record) {
    return `<details class="cl-exp-history" data-history><summary data-focus="flag-history">Revision history (${record.revisions.length})</summary><ol>${record.revisions.map((entry, index) => `<li><div><strong>Revision ${index + 1} · ${text(entry.action)}</strong><small>${text(entry.by)} · ${text(timeLabel(entry.at))}</small><span class="muted">${text(changedFields(entry.before, entry.after).join(', ') || 'No configuration difference')}</span></div><div class="tool-row">${button('View revision', `revision-${index}`, `flag-revision-${index}`)}${index === record.revisions.length - 1 ? badge('Current') : ''}</div></li>`).reverse().join('')}</ol></details>`;
  }

  function flagDetail(root, record) {
    const config = record.config;
    const linked = values(app.project().experiments).map(experimentRecord).filter(experiment => experiment.config.flagId === record.id);
    const current = deliveryEvaluation(config);
    const key = sampleKey(record.id);
    let sample = previewUsers.get(key) ?? app.users()[0]?.id ?? '';
    const edit = canEditFlag(config) ? button('Edit flag', 'edit', 'flag-edit', 'primary') :
      canEdit() ? '<small>Switch to All Project Data to edit this flag.</small>' : '';
    root.innerHTML = `<div class="cl-exp">${header('Feature Flags', config.title, `${badge(config.enabled ? 'Enabled' : 'Disabled', config.enabled ? 'active' : '')}${edit}`)}
      <div class="cl-exp-detail cl-flag-detail"><div class="cl-exp-analysis"><section class="cl-exp-flag-identity"><dl><div><dt>Flag key</dt><dd><code>${text(config.key)}</code></dd></div><div><dt>Type</dt><dd>${text(config.type)}</dd></div><div><dt>Assignment key</dt><dd><code>${text(config.assignment)}</code>${record.everEnabled ? ' · locked' : ''}</dd></div><div><dt>Delivery scope</dt><dd>${text(scopeName(config.viewId))}</dd></div></dl></section>
      <section class="cl-exp-rollout"><header><h2>Rollout groups</h2><small>First matching group applies.</small></header><ol>${config.groups.map(group => {
        const stats = current.groups.get(group.id);
        const cohort = app.project().cohorts[group.cohortId];
        return `<li><div class="cl-exp-group-body"><div class="cl-exp-group-title"><h3>${text(group.title)}</h3><span>${number.format(group.rollout)}% rollout</span></div><p>${text(cohort?.title ?? (group.cohortId ? 'Unavailable cohort' : 'All users in scope'))}${group.property ? ` · ${text(group.property)} = ${text(group.value)}` : ''}</p><div class="cl-exp-split-bar" aria-hidden="true">${config.variants.map((item, index) => `<span class="${index ? 'treatment' : ''}" style="width:${group.splits[item.id]}%"></span>`).join('')}</div><ul class="cl-exp-inline">${config.variants.map(item => `<li>${text(item.name)} ${number.format(group.splits[item.id])}%</li>`).join('')}</ul><small>${stats.matched} eligible · ${stats.assigned} assigned in the current data view</small></div></li>`;
      }).join('')}</ol></section>${flagHistory(record)}
      </div><aside class="cl-exp-preview cl-flag-preview"><h2>Delivery preview</h2><p class="muted">Applied revision ${record.revisions.length} · ${text(scopeName(app.state.viewId))}</p>${sampleControl(sample)}<div data-current>${assignmentHtml(config, current, sample)}</div><small>These assignments do not write exposure events.</small>
      ${linked.length ? `<div class="cl-exp-link-box"><h3>Linked experiments</h3>${linked.map(experiment => button(experiment.config.title, `experiment-${experiment.id}`, `flag-experiment-${experiment.id}`, 'cl-exp-link')).join('')}</div>` : ''}</aside></div></div>`;
    const page = root.firstElementChild;
    const history = page.querySelector('[data-history]');
    history.open = expandedHistory.has(key);
    history.addEventListener('toggle', () => {
      if (!history.isConnected) return;
      if (history.open) expandedHistory.add(key);
      else expandedHistory.delete(key);
    });
    page.addEventListener('change', event => {
      if (!event.target.hasAttribute('data-user')) return;
      sample = event.target.value;
      previewUsers.set(key, sample);
      page.querySelector('[data-current]').innerHTML = assignmentHtml(config, current, sample);
    });
    page.addEventListener('click', event => {
      const action = actionOf(event)?.dataset.action;
      if (action === 'inventory') leaveDetail('flags');
      if (action === 'edit' && canEditFlag(config)) { app.setDraft(draftKey('flag', record.id), structuredClone(config)); app.refresh('cl-exp-title'); }
      if (action?.startsWith('experiment-')) app.go('experiments', action.slice('experiment-'.length));
      if (action?.startsWith('revision-')) viewRevision(record, Number(action.slice('revision-'.length)), sample);
    });
  }

  function viewRevision(record, index, sample) {
    const entry = record.revisions[index];
    const current = index === record.revisions.length - 1;
    const applied = record.config;
    const restore = { ...entry.after, key: applied.key, assignment: record.everEnabled ? applied.assignment : entry.after.assignment };
    const mayRestore = canEditFlag(applied) && canEditFlag(restore) && !current;
    const errors = validateFlag(restore, record);
    const valid = !Object.keys(errors).length;
    const title = `Revision ${index + 1} · ${current ? 'Current' : 'Restore preview'}`;
    const difference = changedFields(applied, restore);
    app.dialog(title, `<div class="cl-exp-revision-preview"><p class="cl-exp-dialog-note">${text(entry.action)} · ${text(entry.by)} · ${text(timeLabel(entry.at))}</p>
      <p><strong>${text(restore.title)}</strong> · <code>${text(restore.key)}</code><br>${text(restore.type)} · ${restore.enabled ? 'Enabled' : 'Disabled'} · ${text(scopeName(restore.viewId))} · ${text(restore.assignment)}</p>
      ${difference.length ? `<p>Would change: ${text(difference.join(', '))}</p>` : ''}${restore.assignment !== entry.after.assignment ? '<p>The current assignment key is locked and will be retained.</p>' : ''}
      <ol>${restore.groups.map(group => `<li><strong>${text(group.title)}</strong> · ${number.format(group.rollout)}% rollout · ${text(app.project().cohorts[group.cohortId]?.title ?? (group.cohortId ? 'Unavailable cohort' : 'All users'))}${group.property ? ` · ${text(group.property)} = ${text(group.value)}` : ''}<br>${restore.variants.map(variant => `${text(variant.name)} ${number.format(group.splits[variant.id])}%${restore.type === 'Experiment' ? '' : ` (${text(variant.value)})`}`).join(' · ')}</li>`).join('')}</ol>
      ${assignmentHtml(restore, valid ? deliveryEvaluation(restore) : null, sample)}${valid ? '' : `<p class="cl-exp-error">${text(Object.values(errors).join(' '))}</p>`}
      <small>Preview uses current membership, not historical assignments. Restoring creates another revision.</small></div>`, () => {
      if (!mayRestore) return;
      if (!canEditFlag(record.config) || !canEditFlag(restore)) return 'Your current role or data view cannot restore this revision.';
      if (!valid) return 'This revision cannot be restored in the current scope.';
      saveFlag(record, restore, index + 1);
    }, mayRestore ? 'Restore revision' : 'Done');
  }

  function variantFields(config, variant, index, count) {
    const value = config.type === 'Experiment' ? '' : field(`${variant.name || 'Variant'} value`, fieldKey(variant, 'value'), variant.value,
      variant.valueType === 'boolean' ? { list: options(['false', 'true'], variant.value) } : variant.valueType === 'json' ? { type: 'textarea' } : {});
    return `<fieldset class="cl-exp-variant-editor"><legend>Variant ${index + 1}</legend><div class="cl-exp-pair">${field('Variant name', fieldKey(variant, 'name'), variant.name)}
      ${config.type === 'Dynamic Config' ? field('Value type', fieldKey(variant, 'valueType'), variant.valueType, { list: options(['string', 'json', 'boolean'], variant.valueType) }) : ''}${value}</div>
      ${count > 2 ? button(`Remove variant ${index + 1}`, `remove-variant-${variant.id}`, `flag-remove-${variant.id}`, 'cl-exp-link') : ''}</fieldset>`;
  }

  function groupFields(config, group, index) {
    const people = scopedFlagUsers(config);
    const payload = group.property ? [...new Set(people.map(person => person[profileProperties[group.property]]))].sort() : [];
    const cohorts = app.project().cohorts;
    const cohortOptions = option('', group.cohortId, 'All users in scope') + values(cohorts).map(cohort => option(cohort.id, group.cohortId, cohort.title)).join('') +
      (group.cohortId && !Object.hasOwn(cohorts, group.cohortId) ? option(group.cohortId, group.cohortId, 'Unavailable cohort') : '');
    const propertyOptions = option('', group.value, 'Choose a value') + options(payload, group.value) +
      (group.value && !payload.includes(group.value) ? option(group.value, group.value, `${group.value} (no current matches)`) : '');
    return `<fieldset class="cl-exp-group-editor"><legend>Group ${index + 1}</legend><div class="tool-row cl-exp-order">
      ${button('Move up', `up-${group.id}`, `flag-up-${group.id}`, '', index === 0)}${button('Move down', `down-${group.id}`, `flag-down-${group.id}`, '', index + 1 === config.groups.length)}
      ${button('Remove group', `remove-group-${group.id}`, `flag-remove-${group.id}`)}</div>
      ${field('Group name', fieldKey(group, 'title'), group.title)}${field('Eligible cohort', fieldKey(group, 'cohortId'), group.cohortId, { list: cohortOptions })}
      <div class="cl-exp-pair">${field('Profile property', fieldKey(group, 'property'), group.property, { list: option('', group.property, 'No property filter') + options(Object.keys(profileProperties), group.property) })}
      ${group.property ? field('Property value', fieldKey(group, 'value'), group.value, { list: propertyOptions }) : ''}</div>
      ${field('Rollout %', fieldKey(group, 'rollout'), group.rollout, { type: 'decimal', hint: 'Share of eligible users in this group assigned to a variant.' })}
      <h3>Variant split</h3><div class="cl-exp-splits">${config.variants.map((variant, index) => field(`${variant.name || `Variant ${index + 1}`} %`, splitKey(group, variant), group.splits[variant.id], { type: 'decimal' })).join('')}</div>
      <p class="cl-exp-group-counts" data-group-preview="${group.id}"></p></fieldset>`;
  }

  function flagEditor(root, record, focus = '') {
    const key = draftKey('flag', record?.id);
    const draft = app.draft(key) ?? newFlag(app.state.viewId);
    const current = record ? deliveryEvaluation(record.config) : null;
    const sampleId = sampleKey(record?.id);
    let sample = previewUsers.get(sampleId) ?? app.users()[0]?.id ?? '';
    let validation = false;
    root.innerHTML = `<div class="cl-exp">${header('Feature Flags', record ? 'Edit feature flag' : 'New Feature Flag', '', 'Review delivery before applying changes to the local flag.')}
      <form class="cl-exp-editor" novalidate><div class="cl-exp-editor-grid"><div class="cl-exp-settings"><section><h2>Flag identity</h2>
      ${field('Flag name', 'title', draft.title)}<div class="cl-exp-pair">${field('Flag key', 'key', draft.key, { locked: Boolean(record), hint: record ? 'Key is stable after creation.' : 'Used when evaluating assignments.' })}${field('Flag type', 'type', draft.type, { list: options(flagTypes, draft.type) })}</div>
      <div class="cl-exp-pair">${field('Variant assignment key', 'assignment', draft.assignment, { list: options(['distinct_id', 'email'], draft.assignment), locked: Boolean(record?.everEnabled), hint: record?.everEnabled ? 'Locked since the first enable.' : 'Locks on first enable.' })}
      ${field('Delivery scope', 'viewId', draft.viewId, { list: option('all', draft.viewId, 'All Project Data') + option('mobile', draft.viewId, 'Mobile'), locked: app.state.viewId === 'mobile', hint: app.state.viewId === 'mobile' ? 'Switch to All Project Data to change delivery scope.' : '' })}</div>
      <label class="cl-exp-enable"><input type="checkbox" data-field="enabled" data-focus="flag-enabled"${draft.enabled ? ' checked' : ''}> Enable flag</label><small>Disabled users receive fallback, not a control assignment.</small></section>
      <section><h2>Variants</h2><div data-variants></div>${button('+ Add variant', 'add-variant', 'flag-add-variant')}</section>
      <section><h2>Rollout groups</h2><p class="muted">Groups are tried in order. The first matching group determines rollout and split; unassigned users get fallback.</p><div data-groups></div>${button('+ Add rollout group', 'add-group', 'flag-add-group')}</section>
      </div><aside class="cl-exp-preview cl-flag-preview"><h2>Delivery preview</h2><p class="muted">${text(scopeName(app.state.viewId))} · sample fixture users</p>${sampleControl(sample)}<section data-applied></section><section data-proposed></section><p class="cl-exp-footnote">Previewing a proposal never records an exposure.</p></aside></div>${footer('Save flag', Boolean(record))}</form></div>`;
    const page = root.firstElementChild;
    const form = page.querySelector('form');
    function redraw(focusKey = '') {
      form.querySelector('[data-variants]').innerHTML = draft.variants.map((variant, index) => variantFields(draft, variant, index, draft.variants.length)).join('');
      form.querySelector('[data-groups]').innerHTML = draft.groups.map((group, index) => groupFields(draft, group, index)).join('');
      if (focusKey) form.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
    }
    function refreshPreview() {
      const config = normalizeFlag(draft);
      const errors = validateFlag(config, record);
      const deliveryErrors = Object.keys(errors).filter(name => name !== 'title' && name !== 'key');
      const proposed = deliveryErrors.length || errors.key && Boolean(config.key) ? null : deliveryEvaluation(config);
      if (current) form.querySelector('[data-applied]').innerHTML = `<h3>Applied · revision ${record.revisions.length}</h3>${assignmentHtml(record.config, current, sample)}`;
      form.querySelector('[data-proposed]').innerHTML = `<h3>Proposed · unsaved</h3>${!config.key && !deliveryErrors.length ? '<p class="cl-exp-preview-empty">Enter a flag key to preview stable assignments.</p>' : assignmentHtml(config, proposed, sample)}`;
      for (const target of form.querySelectorAll('[data-group-preview]')) {
        const id = target.dataset.groupPreview;
        const before = current?.groups.get(id);
        const after = config.key ? proposed?.groups.get(id) : null;
        target.textContent = `${before ? `Applied: ${before.matched} eligible · ${before.assigned} assigned. ` : ''}${after ? `Proposed: ${after.matched} eligible · ${after.assigned} assigned.` : 'No proposed count yet.'}`;
      }
      if (validation) showErrors(form, errors);
      return { config, errors };
    }
    function persist() { app.setDraft(key, draft); refreshPreview(); }
    redraw(focus);
    refreshPreview();
    form.addEventListener('input', event => {
      const control = event.target;
      if (control.hasAttribute('data-user')) { sample = control.value; previewUsers.set(sampleId, sample); refreshPreview(); return; }
      const name = control.dataset.field;
      if (!name) return;
      const value = control.type === 'checkbox' ? control.checked : control.value;
      if (Object.hasOwn(draft, name)) {
        draft[name] = value;
        if (name === 'type' && value === 'Feature Gate') {
          for (const [index, variant] of draft.variants.entries()) { variant.valueType = 'boolean'; variant.value = index ? 'true' : 'false'; }
        }
        if (name === 'type' || name === 'viewId') redraw();
      } else {
        let matched = false;
        for (const variant of draft.variants) {
          const prefix = `${variant.id}-`;
          if (!name.startsWith(prefix)) continue;
          const field = name.slice(prefix.length);
          variant[field] = value;
          if (field === 'valueType') {
            if (value === 'boolean' && !['true', 'false'].includes(variant.value)) variant.value = 'false';
            redraw(control.dataset.focus);
          } else if (field === 'name') {
            const label = value || `Variant ${draft.variants.indexOf(variant) + 1}`;
            for (const group of draft.groups) form.elements[splitKey(group, variant)].closest('label').firstElementChild.textContent = `${label} %`;
            const payload = form.elements[fieldKey(variant, 'value')];
            if (payload) payload.closest('label').firstElementChild.textContent = `${label} value`;
          }
          matched = true;
          break;
        }
        if (!matched) for (const group of draft.groups) {
          const prefix = `${group.id}-`;
          if (!name.startsWith(prefix)) continue;
          const field = name.slice(prefix.length);
          if (field.startsWith('split-')) group.splits[field.slice(6)] = value;
          else group[field] = value;
          if (field === 'property') { group.value = ''; redraw(control.dataset.focus); }
          break;
        }
      }
      persist();
    });
    page.addEventListener('click', event => {
      const action = actionOf(event)?.dataset.action;
      if (!action) return;
      if (action === 'inventory') { app.go('flags'); return; }
      if (action === 'discard') { app.setDraft(key, undefined); if (record) app.refresh('flag-edit'); else app.back(); return; }
      let target;
      if (action === 'add-variant') {
        const id = app.id('variant');
        draft.variants.push({ id, name: '', valueType: draft.type === 'Dynamic Config' ? 'string' : 'boolean', value: draft.type === 'Dynamic Config' ? '' : 'false' });
        for (const group of draft.groups) group.splits[id] = 0;
        target = `cl-exp-${id}-name`;
      } else if (action === 'add-group') {
        const id = app.id('group');
        const group = { id, title: '', cohortId: '', property: '', value: '', rollout: 100,
          splits: Object.fromEntries(draft.variants.map((item, index) => [item.id, index ? 0 : 100])) };
        draft.groups.push(group);
        target = `cl-exp-${id}-title`;
      } else if (action.startsWith('remove-variant-')) {
        const id = action.slice('remove-variant-'.length);
        draft.variants = draft.variants.filter(variant => variant.id !== id);
        for (const group of draft.groups) delete group.splits[id];
        target = 'flag-add-variant';
      } else {
        const match = /^(up|down|remove-group)-(.+)$/.exec(action);
        if (!match) return;
        const [, operation, id] = match;
        const index = draft.groups.findIndex(group => group.id === id);
        const [group] = draft.groups.splice(index, 1);
        if (operation === 'remove-group') target = 'flag-add-group';
        else {
          draft.groups.splice(index + (operation === 'up' ? -1 : 1), 0, group);
          target = `cl-exp-${id}-title`;
        }
      }
      redraw(target);
      persist();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!canEdit()) { app.notify('Your current role cannot save flags.'); return; }
      const { config, errors } = refreshPreview();
      if (!canEditFlag(config) || (record && !canEditFlag(record.config))) { app.notify('Switch to All Project Data to save this flag.'); return; }
      if (Object.keys(errors).length) { validation = true; showErrors(form, errors, true); return; }
      if (record && !changedFields(record.config, config).length) {
        app.setDraft(key, undefined);
        app.refresh('flag-edit');
        return;
      }
      saveFlag(record, config);
    });
  }

  app.views.experiments = (root, route) => {
    const record = app.project().experiments[route.id];
    if (record) {
      const experiment = experimentRecord(record);
      if (canEdit() && app.draft(draftKey('experiment', record.id))) experimentEditor(root, experiment);
      else experimentDetail(root, experiment);
    } else if (route.params?.create && canEdit()) experimentEditor(root);
    else inventory(root, 'experiments');
  };
  app.views.flags = (root, route) => {
    const record = app.project().flags[route.id];
    if (record) {
      const flag = flagRecord(record);
      if (canEditFlag(flag.config) && app.draft(draftKey('flag', record.id))) flagEditor(root, flag);
      else flagDetail(root, flag);
    } else if (route.params?.create && canEdit()) flagEditor(root);
    else inventory(root, 'flags');
  };
})();