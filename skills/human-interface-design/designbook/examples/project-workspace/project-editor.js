(() => {
  const configs = ['Debug', 'Release'];
  const scopes = ['project', 'app', 'tests'];
  const panes = ['General', 'Signing & Capabilities', 'Build Settings', 'Build Phases'];
  const deploy = 'IPHONEOS_DEPLOYMENT_TARGET';
  const bundle = 'PRODUCT_BUNDLE_IDENTIFIER';
  const testHost = 'TEST_HOST';
  const harborHost = '$(BUILT_PRODUCTS_DIR)/Harbor.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/Harbor';
  const boolean = ['YES', 'NO'];
  const versions = ['17.0', '18.0', '26.0', '27.0'];
  const settings = [
    { group: 'Deployment', label: 'iOS Deployment Target', key: deploy, options: versions, basic: true, default: '17.0' },
    { group: 'Packaging', label: 'Product Bundle Identifier', key: bundle, targets: ['app', 'tests'], basic: true },
    { group: 'Packaging', label: 'Marketing Version', key: 'MARKETING_VERSION', targets: ['app'], basic: true, default: '1.4.0' },
    { group: 'Packaging', label: 'Current Project Version', key: 'CURRENT_PROJECT_VERSION', targets: ['app'], basic: true, default: '128' },
    { group: 'Packaging', label: 'Targeted Device Family', key: 'TARGETED_DEVICE_FAMILY', targets: ['app'], options: ['1,2', '1', '2'], default: '1,2' },
    { group: 'Swift Compiler – Language', label: 'Swift Language Version', key: 'SWIFT_VERSION', options: ['5.0', '6.0'], basic: true, default: '6.0' },
    { group: 'Swift Compiler – Code Generation', label: 'Optimization Level', key: 'SWIFT_OPTIMIZATION_LEVEL', options: ['-Onone', '-O', '-Osize'], basic: true, default: config => config === 'Debug' ? '-Onone' : '-O' },
    { group: 'Build Options', label: 'Enable Testability', key: 'ENABLE_TESTABILITY', options: boolean, default: config => config === 'Debug' ? 'YES' : 'NO' },
    { group: 'Build Options', label: 'Build Active Architecture Only', key: 'ONLY_ACTIVE_ARCH', options: boolean, default: config => config === 'Debug' ? 'YES' : 'NO' },
    { group: 'Testing', label: 'Test Host', key: testHost, targets: ['tests'], basic: true },
    { group: 'Testing', label: 'Bundle Loader', key: 'BUNDLE_LOADER', targets: ['tests'], default: '$(TEST_HOST)', readonly: true }
  ];
  const settingIndex = Object.fromEntries(settings.map(setting => [setting.key, setting]));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const icon = name => `<svg class="pe-icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const defaultSection = scope => scope === 'project' ? 'Info' : 'General';
  const title = (project, scope) => scope === 'project' ? project.files.project.name : project.targets[scope].name;
  const mappedFile = (state, project, scope, config) => state.mapping?.[scope]?.[config] ?? (config === 'Release' ? project.targets[scope]?.config : '') ?? '';
  let nextEditorId = 0;

  function configValues(text) {
    const values = Object.create(null);
    for (const line of String(text ?? '').split('\n')) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(?:\/\/.*)?$/.exec(line);
      if (match) values[match[1]] = match[2];
    }
    return values;
  }

  function model({ targetState: state, project = window.HarborProject, readDocument }) {
    const parsed = new Map();
    const load = id => {
      if (!id) return {};
      if (!parsed.has(id)) parsed.set(id, configValues(readDocument?.(id) ?? project.files[id].text));
      return parsed.get(id);
    };
    const source = (scope, config, key) => {
      const file = mappedFile(state, project, scope, config);
      return [
        { name: `${title(project, scope)} ${scope === 'project' ? 'project' : 'target'}`, value: state.overrides?.[scope]?.[config]?.[key] },
        { name: project.files[file]?.name, file, value: load(file)[key] }
      ];
    };
    const levels = (scope, config, key) => {
      const item = settingIndex[key];
      const fallback = key === bundle ? project.targets[scope]?.bundle : key === testHost ? harborHost : typeof item.default === 'function' ? item.default(config) : item.default;
      return [
        ...source(scope, config, key),
        ...(scope !== 'project' && !item.targets ? source('project', config, key) : []),
        { name: item.targets ? 'Target template' : 'iOS Default', value: fallback }
      ].filter(layer => layer.value !== undefined);
    };
    const resolved = (scope, config, key) => levels(scope, config, key)[0];
    const inspect = config => {
      const appDeployment = resolved('app', config, deploy).value;
      const testDeployment = resolved('tests', config, deploy).value;
      const host = resolved('tests', config, testHost).value;
      const appVersion = appDeployment.split('.').map(Number);
      const testVersion = testDeployment.split('.').map(Number);
      const difference = [0, 1, 2].map(i => (testVersion[i] ?? 0) - (appVersion[i] ?? 0)).find(Boolean) ?? 0;
      const valid = /^\d+(\.\d+){1,2}$/.test(appDeployment) && /^\d+(\.\d+){1,2}$/.test(testDeployment);
      return {
        appDeployment, testDeployment, testHost: host === harborHost ? 'app' : '',
        testDependency: state.testDependency ?? true,
        compatible: valid && difference <= 0
      };
    };
    return { levels, resolved, inspect };
  }

  function render(container, options) {
    const { openDocument, targetState: state, project = window.HarborProject, onChange } = options;
    const { files, targets } = project;
    state.target ??= 'app';
    state.section ??= defaultSection(state.target);
    state.configuration ??= 'Release';
    state.selectedPanes ??= {};
    state.overrides ??= {};
    state.mapping ??= {};
    state.membership ??= {};
    state.signing ??= {};
    state.fields ??= {};
    state.disclosure ??= {};
    state.scroll ??= {};
    state.settingsView ??= 'Combined';
    state.settingsScope ??= 'Basic';
    state.query ??= { targets: '', settings: '', phases: '' };
    let data;

    const id = `project-config-${++nextEditorId}`;
    container.innerHTML = `<div class="pe-layout">
      <div class="pe-bar">
        <button type="button" data-action="sidebar" class="pe-sidebar-toggle" title="Show or hide targets" aria-label="Show or hide targets" aria-controls="${id}-sidebar">${icon('pane')}</button>
        <label class="pe-compact-target"><span class="pe-sr">Project or target</span><select data-change="target"></select></label>
        <div class="pe-panes" role="tablist" aria-label="Project editor sections"></div>
      </div>
      <aside class="pe-sidebar" id="${id}-sidebar" aria-label="Project and targets">
        <div class="pe-targets"></div>
        <label class="pe-target-filter">${icon('find')}<input type="search" data-query="targets" aria-label="Filter targets" placeholder="Filter" autocomplete="off"></label>
      </aside>
      <div class="pe-main" role="tabpanel" id="${id}-panel" aria-labelledby="${id}-active-pane" tabindex="0"></div>
      <span class="pe-sr" role="status"></span>
    </div>`;
    const root = container.firstElementChild;
    const sidebarButton = root.querySelector('.pe-sidebar-toggle');
    const targetPicker = root.querySelector('.pe-compact-target select');
    const tablist = root.querySelector('.pe-panes');
    const contents = root.querySelector('.pe-main');
    const status = root.querySelector('[role="status"]');
    const scrollKey = () => `${state.target}:${state.section}`;
    root.querySelector('[data-query="targets"]').value = state.query.targets;

    const current = key => data.resolved(state.target, state.configuration, key).value;
    const ui = scope => state.fields[scope] ?? {};
    const signing = () => state.signing[state.target] ?? {};
    const memberOf = (file, scope) => (state.membership[file.id] ?? (file.target ? [file.target] : [])).includes(scope);
    const candidates = kind => Object.values(files).filter(file => file.kind === kind);
    const notify = () => {
      for (const editor of document.querySelectorAll('.pe-layout')) {
        if (editor !== root) editor.dispatchEvent(new CustomEvent('project-settings-changed', { detail: state }));
      }
      onChange?.();
    };
    const announce = text => { status.textContent = text; notify(); };
    const refresh = () => { data = model(options); };
    const control = (caption, inner) => `<div class="pe-field"><div class="pe-field-label">${caption}</div><div class="pe-field-value">${inner}</div></div>`;
    const select = (name, change, value, choices, attrs = '') => `<select aria-label="${escape(name)}" data-change="${change}" ${attrs}>${choices.map(([id, label]) => `<option value="${escape(id)}"${id === value ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select>`;
    const text = (name, change, key, value, pattern = '', hint = '') => `<input type="text" aria-label="${escape(name)}" data-change="${change}" data-key="${key}" value="${escape(value)}" ${pattern ? `required pattern="${escape(pattern)}"` : ''} spellcheck="false" autocomplete="off"><span class="pe-field-error" hidden>${escape(hint)}</span>`;
    const check = (label, change, checked, key = '') => `<label class="pe-check"><input type="checkbox" data-change="${change}" data-key="${key}" ${checked ? 'checked' : ''}>${label}</label>`;
    const action = (label, type, value = '', attrs = '') => `<button type="button" data-action="${type}" data-value="${escape(value)}" ${attrs}>${label}</button>`;
    const doc = (id, label = files[id].name) => action(`${icon(files[id].kind)}<span>${escape(label)}</span>`, 'open', id, `class="pe-document" title="Open ${escape(files[id].name)} in a new tab"`);
    const fold = (name, content, defaultOpen = true, id = name) => {
      const key = `${scrollKey()}:${id}`;
      return `<details class="pe-group" data-fold="${escape(key)}" ${(state.disclosure[key] ?? defaultOpen) ? 'open' : ''}><summary>${escape(name)}</summary><div class="pe-group-body">${content}</div></details>`;
    };
    const table = (columns, rows, classes = '') => `<div class="pe-table-wrap ${classes}"><table class="pe-table" role="table"><thead role="rowgroup"><tr role="row">${columns.map(column => `<th scope="col" role="columnheader">${column}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table></div>`;
    const row = (label, ...values) => `<tr role="row"><th scope="row" role="rowheader">${label}</th>${values.map(val => `<td role="cell">${val}</td>`).join('')}</tr>`;
    const muted = text => `<span class="pe-muted">${escape(text)}</span>`;
    const configPicker = () => select('Build configuration', 'configuration', state.configuration, configs.map(config => [config, config]));
    const mapChoices = [['', 'None'], ...candidates('config').map(file => [file.id, file.name])];
    const phaseSearch = () => `<label class="pe-search">${icon('find')}<input type="search" data-query="phases" aria-label="Filter build phases" placeholder="Filter" value="${escape(state.query.phases)}" autocomplete="off"></label>`;

    function targetList() {
      const query = state.query.targets.trim().toLowerCase();
      const labels = { project: 'Project', app: targets.app.kind, tests: targets.tests.kind };
      const matches = scope => `${title(project, scope)} ${labels[scope]}`.toLowerCase().includes(query);
      const entry = scope => action(`${icon(scope === 'tests' ? 'test' : scope)}<span>${escape(title(project, scope))}</span>`, 'target', scope, `class="pe-target" aria-label="${escape(title(project, scope))} ${labels[scope]}"${state.target === scope ? ' aria-current="true"' : ''}`);
      root.querySelector('.pe-targets').innerHTML = `${matches('project') ? `<div class="pe-target-group"><h2>Project</h2>${entry('project')}</div>` : ''}${scopes.slice(1).some(matches) ? `<div class="pe-target-group"><h2>Targets</h2>${scopes.slice(1).filter(matches).map(entry).join('')}</div>` : ''}${scopes.some(matches) ? '' : '<p class="pe-empty">No matching targets.</p>'}`;
      targetPicker.innerHTML = scopes.map(scope => `<option value="${scope}" ${scope === state.target ? 'selected' : ''}>${escape(title(project, scope))} (${labels[scope]})</option>`).join('');
    }

    function configurationRows(config) {
      return scopes.map(scope => {
        const file = mappedFile(state, project, scope, config);
        return row(`${icon(scope === 'tests' ? 'test' : scope)} ${escape(title(project, scope))}${scope === 'project' ? ` ${muted('Project')}` : ''}`, `<div class="pe-inline">${select(`${title(project, scope)} ${scope === 'project' ? 'project' : 'target'} ${config} base configuration`, 'mapping', file, mapChoices, `data-config="${config}" data-scope="${scope}"`)}${file ? doc(file, 'Open') : ''}</div>`);
      });
    }

    function projectInfo() {
      const projectFields = ui('project');
      return fold('Deployment Target', control('iOS Deployment Target', `<div class="pe-inline">${settingSelect(settingIndex[deploy])}${configPicker()}</div>`)) +
        fold('Configurations', configs.map(config => {
          const key = `${scrollKey()}:${config}`;
          const expanded = state.disclosure[key] ?? config === state.configuration;
          return `<details class="pe-config" data-fold="${key}" ${expanded ? 'open' : ''}><summary>${config}<span>${scopes.filter(scope => mappedFile(state, project, scope, config)).length} files assigned</span></summary>${table(['Name', 'Based on Configuration File'], configurationRows(config))}</details>`;
        }).join('') +
          `<div class="pe-cli">${control('Command-Line Builds', select('Default configuration for command-line builds', 'field', projectFields.commandLine ?? 'Release', configs.map(config => [config, config]), 'data-key="commandLine"'))}${check('Parallelize build for command-line builds', 'field', projectFields.parallel ?? true, 'parallel')}</div>`);
    }

    function settingSelect(setting) {
      const key = setting.key;
      const override = state.overrides[state.target]?.[state.configuration]?.[key];
      const inherited = data.levels(state.target, state.configuration, key).find((_, i) => override === undefined || i > 0)?.value;
      const values = setting.options.map(value => [value, value]);
      if (override && !setting.options.includes(override)) values.unshift([override, override]);
      return select(setting.label, 'override', override ?? '', [['', `Inherited${inherited ? ` (${inherited})` : ''}`], ...values], `data-key="${key}"`);
    }

    function notice() {
      const config = state.configuration;
      const check = data.inspect(config);
      if (!check.testHost) return `<div class="pe-notice" role="status"><span class="pe-notice-icon" aria-hidden="true"></span><div><strong>No Harbor test host · ${config}</strong><p>Choose Harbor as the host application to run these as hosted tests.</p></div>${state.section === 'General' ? '' : action('Show Host', 'pane', 'General', 'class="pe-small"')}</div>`;
      if (!check.compatible) return `<div class="pe-notice" role="status"><span class="pe-notice-icon" aria-hidden="true"></span><div><strong>Deployment settings differ · ${config}</strong><p>Harbor targets iOS ${escape(check.appDeployment)}, but HarborTests requires ${escape(check.testDeployment)}. A host running its oldest supported iOS cannot load this test bundle.</p></div>${state.section === 'Build Settings' && state.settingsView === 'Levels' ? '' : action('Show Levels', 'reconcile', '', 'class="pe-small"')}</div>`;
      if (!check.testDependency) return `<div class="pe-notice" role="status"><span class="pe-notice-icon" aria-hidden="true"></span><div><strong>No explicit build dependency</strong><p>The test host is Harbor. Add it to Target Dependencies to require the app to build first.</p></div>${state.section === 'Build Phases' ? '' : action('Show Build Phases', 'pane', 'Build Phases', 'class="pe-small"')}</div>`;
      return `<div class="pe-notice is-clear" role="status"><span class="pe-notice-icon" aria-hidden="true"></span><div><strong>Host and tests compatible · ${config}</strong><p>Harbor targets iOS ${escape(check.appDeployment)} and builds before HarborTests, which requires ${escape(check.testDeployment)}.</p></div></div>`;
    }

    function hostPicker() {
      const host = current(testHost);
      const choices = [['none', 'None'], ['app', 'Harbor']];
      if (host && host !== harborHost) choices.push(['custom', `${host} (Configuration file)`]);
      return select('Host Application', 'host', !host ? 'none' : host === harborHost ? 'app' : 'custom', choices);
    }

    function general() {
      const app = state.target === 'app';
      const family = app ? current('TARGETED_DEVICE_FAMILY').split(',') : [];
      const identity = control('Bundle Identifier', settingText(settingIndex[bundle])) + control('Product', `${escape(title(project, state.target))}.${app ? 'app' : 'xctest'}`);
      return (app ? fold('Supported Destinations', table(['Destination', 'SDK'], [['1', 'iPhone'], ['2', 'iPad']].filter(([id]) => family.includes(id)).map(([id, name]) => row(`<span class="pe-device" aria-hidden="true" data-device="${id}"></span>${name}`, muted('iOS')))) + control('Device Family', settingSelect(settingIndex.TARGETED_DEVICE_FAMILY))) : fold('Testing', control('Host Application', hostPicker()) + control('Test Product', muted('Hosted Unit Testing Bundle')) + notice())) +
        fold('Minimum Deployments', control('iOS', `<div class="pe-inline">${settingSelect(settingIndex[deploy])}${configPicker()}</div>`)) +
        fold('Identity', (app ? control('App Category', select('App Category', 'field', ui('app').category ?? 'Travel', [['Travel', 'Travel'], ['Navigation', 'Navigation'], ['Lifestyle', 'Lifestyle'], ['None', 'None']], 'data-key="category"')) + control('Display Name', text('Display Name', 'field', 'display', ui('app').display ?? 'Harbor')) : '') + identity + (app ? control('Version', settingText(settingIndex.MARKETING_VERSION)) + control('Build', settingText(settingIndex.CURRENT_PROJECT_VERSION)) : '')) +
        (app ? fold('App Icons and Launch Screen', control('App Icons Source', doc('assets', 'AppIcon'))) : '');
    }

    function settingText(setting) {
      if (setting.key === bundle) return text(setting.label, 'override-text', setting.key, current(setting.key), '[A-Za-z0-9]+(?:[.\\-][A-Za-z0-9]+)*', 'Enter a bundle ID with letters, numbers, dots or hyphens.');
      return text(setting.label, 'override-text', setting.key, current(setting.key), '[0-9]+(?:[.][0-9]+){0,2}', 'Enter one to three numeric components separated by dots.');
    }

    function signingPane() {
      const profile = signing();
      const automatic = profile.automatic ?? true;
      const team = profile.team ?? '';
      const app = state.target === 'app';
      const capabilities = profile.capabilities ?? [];
      const options = ['Associated Domains', 'Background Modes'];
      const details = {
        'Associated Domains': () => control('Domain', text('Associated Domains', 'sign', 'associatedDomain', profile.associatedDomain ?? 'applinks:harbor.example', 'applinks:[A-Za-z0-9.\\-]+', 'Use an applinks: domain.')),
        'Background Modes': () => check('Background fetch', 'sign', profile.fetch ?? true, 'fetch') + check('Background processing', 'sign', profile.processing ?? false, 'processing')
      };
      return `<div class="pe-subbar"><span>Signing for</span>${configPicker()}</div>${fold('Signing', check('Automatically manage signing', 'sign', automatic, 'automatic') +
        control('Team', select('Team', 'sign', team, [['', 'None'], ['local', 'Harbor Studio (Local)']], 'data-key="team"')) +
        control('Bundle Identifier', settingText(settingIndex[bundle])) +
        (!automatic ? control('Provisioning Profile', select('Provisioning Profile', 'sign', profile.profile ?? '', [['', 'None'], ['development', 'Harbor Development (Local)']], 'data-key="profile"')) : '') +
        `<div class="pe-sign-status">${muted(!team ? 'Select a team for this target.' : automatic ? 'Apple Development · local signing settings' : profile.profile ? 'Harbor Development · local profile selected' : 'Select a provisioning profile for manual signing.')}</div>`, true)}${app ? fold('Capabilities',
          `<div class="pe-local-note">Edit entitlement settings for this project. Apple Developer accounts and provisioning are not connected.</div>${options.filter(option => !capabilities.includes(option)).length ? choose('Add Capability', 'capability', options.filter(option => !capabilities.includes(option)).map(option => [option, option])) : ''}${capabilities.map(capability => `<div class="pe-capability"><div class="pe-inline"><strong>${escape(capability)}</strong>${action('−', 'remove-capability', capability, `class="pe-icon-button" aria-label="Remove ${escape(capability)}"`)}</div>${details[capability]()}</div>`).join('')}`) : fold('Capabilities', `<p class="pe-local-note">This unit testing bundle does not declare app entitlements. ${action('Show Harbor Signing', 'app-signing', '', 'class="pe-link"')}</p>`)}`;
    }

    function buildFilters() {
      const segmented = (values, kind, current) => `<div class="pe-segment" role="group" aria-label="${kind === 'settings-view' ? 'Build setting view' : 'Build setting scope'}">${values.map(value => action(value, kind, value, `aria-pressed="${value === current}"`)).join('')}</div>`;
      return `<div class="pe-subbar">${segmented(['Basic', 'Customized', 'All'], 'settings-scope', state.settingsScope)}${segmented(['Combined', 'Levels'], 'settings-view', state.settingsView)}${configPicker()}<label class="pe-search">${icon('find')}<input type="search" data-query="settings" aria-label="Filter build settings" placeholder="Search" value="${escape(state.query.settings)}" autocomplete="off"></label></div>`;
    }

    function settingLevels(scope, config, key) {
      const format = value => escape(key === testHost && value === harborHost ? 'Harbor.app' : value || 'None');
      return data.levels(scope, config, key).map((layer, index) =>
        `<div class="pe-setting-level"><span class="${index === 0 ? 'pe-resolved' : 'pe-muted'}">${format(layer.value)}</span>${layer.file ? doc(layer.file) : muted(layer.name)}</div>`
      ).join('');
    }

    function settingRows() {
      const matched = new Map();
      const query = state.query.settings.trim().toLowerCase();
      const scope = state.target;
      const config = state.configuration;
      const sourceFile = mappedFile(state, project, scope, config);
      const isLevels = state.settingsView === 'Levels';
      const compactCaption = text => `<span class="pe-compact-column" aria-hidden="true">${text}</span>`;
      for (const setting of settings) {
        const { group, key, label } = setting;
        if (setting.targets && !setting.targets.includes(scope)) continue;
        const level = data.resolved(scope, config, key);
        if (state.settingsScope === 'Basic' && !setting.basic && !query) continue;
        if (state.settingsScope === 'Customized' && ['iOS Default', 'Target template'].includes(level.name)) continue;
        if (query && !`${label} ${key} ${level.value}`.toLowerCase().includes(query)) continue;
        if (!matched.has(group)) matched.set(group, []);
        const value = key === testHost ? hostPicker() : setting.options ? settingSelect(setting) : setting.readonly ? muted(level.value) : settingText(setting);
        const override = state.overrides[scope]?.[config]?.[key];
        const editable = `<div class="pe-setting-value">${value}${override !== undefined && !setting.options ? action('↶', 'reset', key, `class="pe-icon-button" aria-label="Reset ${escape(label)}"`) : ''}</div>`;
        const labelCell = `<span title="${key}">${label}</span><small>${key}</small>`;
        matched.get(group).push(isLevels
          ? row(labelCell, `${compactCaption('Resolved')}<div class="pe-levels">${settingLevels(scope, config, key)}</div>`, compactCaption('Override') + editable)
          : row(labelCell, editable));
      }
      const columns = isLevels ? ['Setting', 'Resolved and Inherited', `${escape(title(project, scope))} Override`] : ['Setting', escape(title(project, scope))];
      const tables = Array.from(matched, ([group, rows]) => fold(group, table(columns, rows, isLevels ? 'pe-settings-table pe-stacked-levels' : 'pe-settings-table'))).join('');
      const host = isLevels && scope === 'tests' && matched.has('Deployment') ? fold('Host Deployment', table(['Host Application', 'Resolved and Inherited'], [row('Harbor', settingLevels('app', config, deploy))])) : '';
      return `<div class="pe-context"><span>${escape(config)} · ${scope === 'project' ? 'Project' : escape(title(project, scope))}</span>${sourceFile ? doc(sourceFile) : muted('No base configuration')}${action('Configurations', 'configurations', '', 'class="pe-link"')}</div>${scope === 'tests' ? notice() : ''}${host}${tables || '<p class="pe-empty">No matching build settings.</p>'}`;
    }

    function choose(label, change, values, attrs = '') {
      return select(label, change, '', [['', `+ ${label}`], ...values], attrs);
    }

    function buildPhaseRows() {
      const scope = state.target;
      const query = state.query.phases.trim().toLowerCase();
      const hostedTests = scope === 'tests';
      const dependency = data.inspect(state.configuration).testDependency;
      const matches = value => value.toLowerCase().includes(query);
      const filePhase = (label, kind) => {
        const own = candidates(kind).filter(file => memberOf(file, scope));
        const visible = own.filter(file => matches(`${label} ${file.name} ${file.groups.join('/')}`));
        if (query && !matches(label) && !visible.length) return '';
        const rows = visible.map(file => row(doc(file.id), muted(file.groups.join('/')), action('−', 'remove-file', file.id, `class="pe-icon-button" aria-label="Remove ${escape(file.name)} from ${escape(label)}"`)));
        const eligible = candidates(kind).filter(file => !memberOf(file, scope) && (kind !== 'swift' || scope === 'tests' || file.target !== 'tests') && (kind !== 'swift' || scope === 'app' || file.id !== 'app'));
        return fold(`${label} (${own.length} ${own.length === 1 ? 'item' : 'items'})`, table(['Name', 'Group', '<span class="pe-sr">Membership</span>'], rows) + (!rows.length ? `<p class="pe-local-note">${own.length ? 'No matching files.' : 'No files in this phase.'}</p>` : '') + (eligible.length ? `<div class="pe-phase-footer">${choose(kind === 'swift' ? 'Add Source' : 'Add Resource', 'member', eligible.map(file => [file.id, file.name]), `data-key="${kind}"`)}</div>` : ''), true, label);
      };
      const dependencies = !query || matches('Target Dependencies Harbor') ? fold(`Target Dependencies (${hostedTests && dependency ? '1 item' : '0 items'})`,
        hostedTests && dependency ? table(['Name', 'Filters', '<span class="pe-sr">Dependency</span>'], [row(action(`${icon('app')} Harbor`, 'target', 'app', 'class="pe-link"'), muted('Always Used'), action('−', 'remove-dependency', '', 'class="pe-icon-button" aria-label="Remove Harbor dependency"'))]) :
          `<p class="pe-local-note">${hostedTests ? 'No explicit dependency. Add Harbor to require the host app to build first.' : 'Harbor has no target dependencies.'}</p>${hostedTests ? `<div class="pe-phase-footer">${choose('Add Dependency', 'dependency', [['app', 'Harbor (Application)']])}</div>` : ''}`, true, 'Target Dependencies') : '';
      const linking = matches('Link Binary With Libraries XCTest.framework SwiftUI.framework') ? fold(`Link Binary With Libraries (${hostedTests ? '1 item' : '0 items'})`, hostedTests ? table(['Name', 'Status'], [row('XCTest.framework', muted('Required'))]) : '<p class="pe-local-note">SwiftUI and system libraries are linked by their imports.</p>', false) : '';
      const sections = dependencies + filePhase('Compile Sources', 'swift') + linking + filePhase('Copy Bundle Resources', 'assets');
      return `${!query && hostedTests ? notice() : ''}${sections || '<p class="pe-empty">No matching build phases.</p>'}`;
    }

    function paint() {
      refresh();
      targetList();
      const available = state.target === 'project' ? ['Info', 'Build Settings'] : panes;
      tablist.innerHTML = available.map(name => {
        const active = state.section === name;
        return action(name, 'pane', name, `role="tab" aria-controls="${id}-panel" aria-selected="${active}" tabindex="${active ? '0' : '-1'}"${active ? ` id="${id}-active-pane"` : ''}`);
      }).join('');
      tablist.querySelector('[aria-selected="true"]').scrollIntoView({ inline: 'nearest', block: 'nearest' });
      root.classList.toggle('pe-hide-sidebar', Boolean(state.sidebarHidden));
      sidebarButton.setAttribute('aria-expanded', String(!state.sidebarHidden));
      contents.innerHTML = ({ Info: projectInfo, General: general, 'Signing & Capabilities': signingPane, 'Build Settings': () => `${buildFilters()}<div data-results="settings" class="pe-content">${settingRows()}</div>`, 'Build Phases': () => `<div class="pe-subbar pe-phasebar">${phaseSearch()}</div><div data-results="phases" class="pe-content">${buildPhaseRows()}</div>` })[state.section]();
      contents.scrollTop = state.scroll[scrollKey()] ?? 0;
    }

    function restore(selector) { (root.querySelector(selector) ?? contents).focus({ preventScroll: true }); }
    function go(scope, section) {
      state.scroll[scrollKey()] = contents.scrollTop;
      state.selectedPanes[state.target] = state.section;
      state.target = scope;
      state.section = section ?? state.selectedPanes[scope] ?? defaultSection(scope);
      paint();
      notify();
    }

    function putOverride(key, value) {
      const byTarget = state.overrides[state.target] ??= {};
      const byConfig = byTarget[state.configuration] ??= {};
      if (value === undefined) delete byConfig[key];
      else byConfig[key] = value;
    }

    function setMember(id, add) {
      const file = files[id];
      const previous = state.membership[id] ?? (file.target ? [file.target] : []);
      state.membership[id] = add ? [...new Set([...previous, state.target])] : previous.filter(scope => scope !== state.target);
    }

    const click = event => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const { action: name, value } = button.dataset;
      if (name === 'open') {
        state.scroll[scrollKey()] = contents.scrollTop;
        openDocument(value, { newTab: true });
        return;
      }
      if (name === 'sidebar') {
        state.sidebarHidden = !state.sidebarHidden;
        root.classList.toggle('pe-hide-sidebar', state.sidebarHidden);
        sidebarButton.setAttribute('aria-expanded', String(!state.sidebarHidden));
        return;
      }
      if (name === 'target') {
        go(value);
        restore(`[data-action="target"][data-value="${value}"]`);
        return;
      }
      if (name === 'pane' || name === 'reconcile' || name === 'configurations' || name === 'app-signing') {
        const fromTab = button.getAttribute('role') === 'tab';
        if (name === 'reconcile') {
          state.settingsView = 'Levels';
          state.settingsScope = 'All';
          state.query.settings = deploy;
        }
        if (name === 'configurations') go('project', 'Info');
        else if (name === 'app-signing') go('app', 'Signing & Capabilities');
        else go(state.target, name === 'reconcile' ? 'Build Settings' : value);
        restore(fromTab ? '[aria-selected="true"]' : '.pe-main');
        return;
      }
      state.scroll[scrollKey()] = contents.scrollTop;
      if (name === 'settings-scope') state.settingsScope = value;
      if (name === 'settings-view') state.settingsView = value;
      if (name === 'reset') putOverride(value, undefined);
      if (name === 'remove-file') setMember(value, false);
      if (name === 'remove-dependency') state.testDependency = false;
      if (name === 'remove-capability') signing().capabilities = signing().capabilities.filter(item => item !== value);
      paint();
      const replacement = Array.from(root.querySelectorAll(`[data-action="${name}"]`)).find(item => item.dataset.value === value);
      if (replacement) replacement.focus({ preventScroll: true });
      else restore(({ reset: `[data-change][data-key="${value}"]`, 'remove-file': `[data-change="member"][data-key="${files[value]?.kind}"]`, 'remove-dependency': '[data-change="dependency"]', 'remove-capability': '[data-change="capability"]' })[name] ?? '.pe-main');
      announce(({ reset: 'Setting reset to inherited value.', 'remove-file': `${files[value]?.name} removed from this target.`, 'remove-dependency': 'Harbor dependency removed.', 'remove-capability': `${value} removed.` })[name] ?? 'Build settings view updated.');
    };

    function change(event) {
      const element = event.target;
      const { change: kind, key, scope, config } = element.dataset;
      if (!kind) return;
      const value = element.type === 'checkbox' ? element.checked : element.value;
      if (!element.validity.valid) {
        element.setAttribute('aria-invalid', 'true');
        element.nextElementSibling.hidden = false;
        announce(element.nextElementSibling.textContent);
        return;
      }
      element.removeAttribute('aria-invalid');
      if (element.type === 'text') element.nextElementSibling.hidden = true;
      if (kind === 'target') {
        go(value);
        restore('.pe-compact-target select');
        return;
      }
      if (kind === 'configuration') state.configuration = value;
      if (kind === 'mapping') (state.mapping[scope] ??= {})[config] = value;
      if (kind === 'override' || kind === 'override-text') putOverride(key, kind === 'override' && !value ? undefined : value);
      if (kind === 'field') (state.fields[state.target] ??= {})[key] = value;
      if (kind === 'sign') (state.signing[state.target] ??= {})[key] = value;
      if (kind === 'host') putOverride(testHost, value === 'custom' ? undefined : value === 'app' ? harborHost : '');
      if (kind === 'member' && value) setMember(value, true);
      if (kind === 'dependency' && value === 'app') state.testDependency = true;
      if (kind === 'capability' && value) {
        const profile = state.signing[state.target] ??= {};
        profile.capabilities = [...(profile.capabilities ?? []), value];
      }
      if (element.type === 'text') {
        if (kind === 'override-text') {
          refresh();
          const levels = element.closest('tr')?.querySelector('.pe-levels');
          if (levels) levels.innerHTML = settingLevels(state.target, state.configuration, key);
          const rowValue = element.closest('.pe-setting-value');
          if (rowValue && !rowValue.querySelector('[data-action="reset"]')) rowValue.insertAdjacentHTML('beforeend', action('↶', 'reset', key, `class="pe-icon-button" aria-label="Reset ${escape(element.getAttribute('aria-label'))}"`));
        }
      } else {
        state.scroll[scrollKey()] = contents.scrollTop;
        paint();
        const next = Array.from(root.querySelectorAll(`[data-change="${kind}"]`)).find(item => item.dataset.key === key && item.dataset.config === config && item.dataset.scope === scope);
        (next ?? contents).focus({ preventScroll: true });
      }
      announce(({ member: `${files[value]?.name} added to ${title(project, state.target)}.`, dependency: 'Harbor now builds before HarborTests.', configuration: `${value} configuration selected.`, mapping: `${config} base configuration: ${files[value]?.name ?? 'None'}.` })[kind] ?? 'Setting updated.');
    }

    root.addEventListener('click', click);
    root.addEventListener('change', change);
    root.addEventListener('project-settings-changed', event => {
      if (event.detail === state) paint();
    });
    root.addEventListener('input', event => {
      const { query } = event.target.dataset;
      if (!query) return;
      state.query[query] = event.target.value;
      if (query === 'targets') targetList();
      else root.querySelector(`[data-results="${query}"]`).innerHTML = query === 'settings' ? settingRows() : buildPhaseRows();
    });
    root.addEventListener('toggle', event => {
      const key = event.target.dataset.fold;
      if (key) state.disclosure[key] = event.target.open;
    }, true);
    contents.addEventListener('scroll', () => { state.scroll[scrollKey()] = contents.scrollTop; });
    root.addEventListener('keydown', event => {
      const { target, key } = event;
      if (target.getAttribute('role') === 'tab' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) {
        const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
        const offset = key === 'ArrowLeft' ? -1 : 1;
        const index = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (tabs.indexOf(target) + tabs.length + offset) % tabs.length;
        event.preventDefault();
        tabs[index].click();
      } else if (target.matches('input[type="text"][data-change]')) {
        if (key === 'Enter') {
          event.preventDefault();
          target.blur();
          target.focus({ preventScroll: true });
        }
        if (key === 'Escape') {
          const { change, key: field } = target.dataset;
          const value = change === 'override-text' ? current(field) : change === 'sign' ? signing()[field] : ui(state.target)[field];
          target.value = value ?? target.defaultValue;
          target.removeAttribute('aria-invalid');
          target.nextElementSibling.hidden = true;
          event.stopPropagation();
        }
      }
    });
    paint();
  }

  window.ProjectEditor = { render, inspect: (options, configuration) => model(options).inspect(configuration) };
})();
