(() => {
  'use strict';
  const {packages, script} = window.SceneProjectData;
  const scripts = new WeakMap();
  const assetViews = new WeakMap();
  const managerViews = new WeakMap();
  const inheritance = script.text.split('\n',1)[0].trim();
  const inputs = {
    speed: {key:'speed', label:'Speed', unit:'m/s', min:.1, max:12},
    player_radius: {key:'playerRadius', label:'Player radius', unit:'m', min:.05, max:1.5},
  };
  const find = (root, selector) => root.querySelector(selector);
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));
  const create = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const pressed = (items, selected) => items.forEach(item => item.setAttribute('aria-pressed', item === selected));
  const resourceIcons = {scene:'◈',package:'↓'};

  function mountManager(root, hooks) {
    let view = managerViews.get(root);
    if (view && root.contains(view.list)) {view.hooks = hooks;view.refresh();return;}
    root.innerHTML = `
      <section class="sr-manager" aria-label="Local project browser">
        <nav class="sr-manager-head" aria-label="Project Manager views"><button type="button" data-manager-tab="projects" aria-pressed="true">▦ Projects</button><button type="button" data-manager-tab="store" aria-pressed="false">↓ Asset Store</button></nav>
        <div class="sr-manager-body" data-manager-panel="projects">
          <div class="sr-controls sr-manager-tools"><label for="sr-project-filter">Filter Projects</label><input type="search" id="sr-project-filter" placeholder="Filter Projects" autocomplete="off"><span>1 bundled project</span></div>
          <div class="sr-manager-main"><div class="sr-projects" aria-label="Projects"><button type="button" class="sr-project-entry" data-project="courtyard" aria-pressed="true"><span class="sr-project-icon" aria-hidden="true">▣</span><span><strong>Courtyard</strong><small>Local study · Compatibility</small><small>res://</small></span></button><p class="sr-empty" data-no-projects hidden>No projects match this filter.</p></div>
          <div class="sr-manager-actions"><button type="button" data-manager-action="edit">↳ Edit</button><button type="button" data-manager-action="run">▶ Run</button></div></div>
        </div>
        <section class="sr-manager-store" data-manager-panel="store" hidden><h2>Asset Store is offline</h2><p>This file opens one bundled project. Use the editor’s AssetLib to review and install the local Course Parts package.</p><button type="button" data-manager-return>Back to Projects</button></section>
        <footer class="sr-resource-status"><span>Offline · Bundled project</span><span>Godot 4.7.2 workspace study</span></footer>
      </section>`;
    const search = find(root, '#sr-project-filter');
    const row = find(root, '[data-project]');
    const preview = document.createElement('section');
    preview.className = 'sr-scene-preview';
    preview.innerHTML = `<header><span></span><select aria-label="Inspect scene node"></select></header>
      <div><canvas tabindex="0"></canvas></div>`;
    row.after(preview);
    const tabs = all(root, '[data-manager-tab]');
    const actions = all(root, '[data-manager-action]');
    view = {hooks, list:row, refresh};
    managerViews.set(root, view);
    function switchTo(which) {
      pressed(tabs, tabs.find(tab => tab.dataset.managerTab === which));
      all(root, '[data-manager-panel]').forEach(panel => {panel.hidden = panel.dataset.managerPanel !== which;});
    }
    tabs.forEach(tab => {tab.onclick = () => switchTo(tab.dataset.managerTab);});
    find(root, '[data-manager-return]').onclick = () => {switchTo('projects'); search.focus();};
    function refresh() {
      find(row,'strong').textContent = view.hooks.title ?? 'Courtyard';
      const match = row.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
      row.hidden = !match;
      preview.hidden = !match;
      actions.forEach(button => {button.disabled = !match;});
      find(root, '[data-no-projects]').hidden = match;
    }
    search.oninput = refresh;
    refresh();
    function activate(action) { if (!row.hidden) view.hooks[action](); }
    actions.forEach(button => {button.onclick = () => activate(button.dataset.managerAction === 'edit' ? 'open' : 'run');});
    row.ondblclick = () => activate('open');
    row.onkeydown = search.onkeydown = event => {
      if (event.key === 'Enter') {event.preventDefault(); activate('open');}
    };
  }

  function parseScript(text) {
    const delta = {};
    let inherits = false;
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].split('#',1)[0].trim();
      if (!line) continue;
      const error = message => ({error:`Line ${i + 1}: ${message}`, line:i});
      if (!inherits) {
        if (line !== inheritance) return error(`Start with ${inheritance}.`);
        inherits = true;
        continue;
      }
      const field = /^@export\s+var\s+(speed|player_radius)\s*:\s*float\s*=\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/.exec(line);
      if (!field) return error('Only the two exported float declarations and comments are supported.');
      const {key,label,unit,min,max} = inputs[field[1]];
      if (key in delta) return error(`${label} appears more than once.`);
      const value = Number(field[2]);
      if (!(value >= min && value <= max)) return error(`${label} must be ${min}–${max} ${unit}.`);
      delta[key] = value;
    }
    if (!inherits) return {error:`Missing ${inheritance}.`,line:0};
    const missing = Object.keys(inputs).find(name => !(inputs[name].key in delta));
    if (missing) return {error:`Add the ${missing} declaration.`,line:lines.length - 1};
    return {delta};
  }

  function codeLines(target, text) {
    const fragment = document.createDocumentFragment();
    for (const line of text.split('\n')) {
      const row = create('div', 'sr-code-line');
      let last = 0;
      for (const match of line.matchAll(/#.*$|@export\b|\b(?:extends|var)\b|\b(?:Marker3D|float)\b|(?<!\w)(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/gi)) {
        const word = match[0];
        const type = word[0] === '#' ? 'comment' : /^(?:@export|extends|var)$/.test(word) ? 'keyword' : /[\d.]/.test(word[0]) ? 'number' : 'type';
        row.append(line.slice(last, match.index), create('span', `sr-token-${type}`, word));
        last = match.index + word.length;
      }
      row.append(line.slice(last) || (line ? '' : '\u00a0'));
      fragment.append(row);
    }
    target.replaceChildren(fragment);
  }

  function mountScript(root, hooks) {
    const committed = hooks.project.scriptText ?? script.text;
    let view = scripts.get(root);
    if (view && root.contains(view.text)) {
      view.hooks = hooks;
      if (view.saved !== committed) {
        const clean = view.text.value === view.saved || view.text.value === committed;
        view.saved = committed;
        if (clean) view.text.value = committed;
      }
      view.paint();
      return;
    }
    root.innerHTML = `
      <section class="sr-script" aria-label="Script workspace">
        <header class="sr-controls sr-script-tools">
          <details><summary>File</summary><div class="sr-mini-menu"><button type="button" data-script-action="save">Save Script <kbd>Ctrl/⌘ S</kbd></button><button type="button" data-script-action="revert">Revert Changes</button></div></details>
          <details><summary>Search</summary><div class="sr-mini-menu"><button type="button" data-script-action="find">Find in Script…</button></div></details>
          <details><summary>Go To</summary><div class="sr-mini-menu"><button type="button" data-script-action="line">Go to Line…</button></div></details>
          <strong data-script-title>player.gd</strong><button type="button" class="sr-save" data-script-save>Save</button>
        </header>
        <div class="sr-script-layout">
          <aside class="sr-script-nav" aria-label="Script files and symbols">
            <input type="search" data-filter-scripts placeholder="Filter Scripts" aria-label="Filter Scripts">
            <div class="sr-script-files"><button type="button" data-script-file aria-pressed="true" title="res://scripts/player.gd">⚙ player.gd</button><p class="sr-empty" data-no-scripts hidden>No matching scripts</p></div>
            <input type="search" data-filter-symbols placeholder="Filter Symbols" aria-label="Filter Symbols"><div data-script-symbols class="sr-script-symbols"></div>
          </aside>
          <div class="sr-code">
            <form class="sr-controls sr-code-search" data-script-search hidden><label for="sr-script-query">Find</label><input id="sr-script-query" type="search" aria-label="Find in script"><button type="submit">Find Next</button><button type="button" data-close-find aria-label="Close find">×</button></form>
            <form class="sr-controls sr-code-search" data-script-goto hidden><label for="sr-script-line">Line</label><input id="sr-script-line" type="number" min="1" step="1" required><button type="submit">Go To</button><button type="button" data-close-goto aria-label="Close go to line">×</button></form>
            <div class="sr-code-frame"><div class="sr-code-gutter" aria-hidden="true"><div data-code-gutter></div></div><div class="sr-code-edit"><div data-code-highlight class="sr-code-highlight" aria-hidden="true"></div><textarea data-script-source spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" wrap="off" aria-label="player.gd source" aria-describedby="sr-script-limits sr-script-feedback"></textarea></div><div data-code-minimap class="sr-code-minimap" aria-hidden="true"></div></div>
          </div>
        </div>
        <footer class="sr-resource-status"><span id="sr-script-feedback" aria-live="polite"></span><span data-script-location>1 : 1</span></footer>
        <p class="sr-limits" id="sr-script-limits">Local script fixture. The next run reads saved <code>speed</code> and <code>player_radius</code>. The browser does not execute GDScript.</p>
      </section>`;
    const text = find(root, '[data-script-source]'), highlight = find(root, '[data-code-highlight]');
    const gutter = find(root, '[data-code-gutter]'), minimap = find(root, '[data-code-minimap]');
    const feedback = find(root, '#sr-script-feedback'), location = find(root, '[data-script-location]');
    const title = find(root, '[data-script-title]'), file = find(root, '[data-script-file]');
    const finder = find(root, '[data-script-search]'), query = find(root, '#sr-script-query');
    const go = find(root, '[data-script-goto]'), lineInput = find(root, '#sr-script-line');
    const saveButton = find(root, '[data-script-save]');
    const symbolFilter = find(root, '[data-filter-symbols]'), symbolList = find(root, '[data-script-symbols]');
    view = {hooks, saved:committed, text, paint};
    scripts.set(root, view);
    text.value = committed;
    let validation = '', errorLine = -1;
    function scroll() {
      gutter.style.transform = `translateY(${-text.scrollTop}px)`;
      highlight.style.transform = `translate(${-text.scrollLeft}px,${-text.scrollTop}px)`;
    }
    function cursor() {
      const lead = text.value.slice(0, text.selectionStart);
      const line = lead.split('\n').length;
      location.textContent = `${line} : ${lead.length - lead.lastIndexOf('\n')}`;
    }
    function jump(start, end = start) {
      text.focus(); text.setSelectionRange(start, end);
      const rank = text.value.slice(0, start).split('\n').length - 1;
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
      if ((rank + 1) * lineHeight + 12 > text.scrollTop + text.clientHeight || rank * lineHeight < text.scrollTop) {
        text.scrollTop = Math.max(0, rank * lineHeight - text.clientHeight / 3);
      }
      scroll(); cursor();
    }
    function symbols() {
      const selected = document.activeElement?.dataset.scriptSymbol;
      const filter = symbolFilter.value.trim().toLowerCase();
      const result = [];
      for (const match of text.value.matchAll(/^\s*@export[ \t]+var[ \t]+([a-z_][\w]*)/gmi)) {
        if (!match[1].toLowerCase().includes(filter)) continue;
        const start = match.index + match[0].lastIndexOf(match[1]);
        const button = create('button', '', match[1]);
        button.type = 'button'; button.dataset.scriptSymbol = match[1];
        button.onclick = () => jump(start, start + match[1].length);
        result.push(button);
      }
      symbolList.replaceChildren(...(result.length ? result : [create('p','sr-empty','No matching symbols')]));
      if (selected) result.find(button => button.dataset.scriptSymbol === selected)?.focus({preventScroll:true});
    }
    function paint() {
      const dirty = text.value !== view.saved;
      title.textContent = `player.gd${dirty ? ' (*)' : ''}`;
      saveButton.disabled = !dirty;
      feedback.textContent = validation || (dirty ? 'Unsaved changes' : 'Saved · res://scripts/player.gd');
      text.setAttribute('aria-invalid', errorLine >= 0);
      codeLines(highlight, text.value); codeLines(minimap, text.value);
      const count = text.value.split('\n').length;
      gutter.replaceChildren(...Array.from({length:count}, (_, index) => create('div', index === errorLine ? 'sr-error-line' : '', index + 1)));
      lineInput.max = count;
      if (errorLine >= 0) highlight.children[errorLine]?.classList.add('sr-error-line');
      symbols(); scroll(); cursor();
    }
    function save() {
      if (text.value === view.saved) return;
      const result = parseScript(text.value);
      if (result.error) {
        validation = result.error; errorLine = result.line;
        view.hooks.report({message:result.error, level:'error', kind:'script_validation'});
        paint();
        jump(text.value.split('\n').slice(0,errorLine).join('\n').length + (errorLine ? 1 : 0));
        return;
      }
      const snapshot = text.value;
      view.hooks.save({scriptText:snapshot, ...result.delta});
      view.saved = snapshot;
      errorLine = -1;
      validation = `Saved for next run · ${result.delta.speed} m/s · radius ${result.delta.playerRadius} m`;
      view.hooks.report({message:`player.gd saved. Next run: speed ${result.delta.speed} m/s, player radius ${result.delta.playerRadius} m.`, level:'info', kind:'script_saved'});
      paint();
    }
    function revert() {text.value = view.saved;validation = 'Reverted unsaved changes';errorLine = -1;paint();text.focus();}
    saveButton.onclick = save;
    file.onclick = () => text.focus();
    find(root, '[data-filter-scripts]').oninput = event => {
      file.hidden = !script.path.includes(event.target.value.trim().toLowerCase());
      find(root, '[data-no-scripts]').hidden = !file.hidden;
    };
    symbolFilter.oninput = symbols;
    text.oninput = () => {validation = '';errorLine = -1;paint();};
    text.onscroll = scroll;
    for (const event of ['click','select','keyup','focus']) text.addEventListener(event,cursor);
    function searchMode(form, field) {finder.hidden = form !== finder;go.hidden = form !== go;field.focus();field.select();}
    const actions = {save,revert,find:()=>searchMode(finder,query),line:()=>searchMode(go,lineInput)};
    all(root, '[data-script-action]').forEach(button => {
      button.onclick = () => {button.closest('details').open = false;actions[button.dataset.scriptAction]();};
    });
    function closeSearch() {finder.hidden = go.hidden = true;text.focus();}
    find(root, '[data-close-find]').onclick = find(root, '[data-close-goto]').onclick = closeSearch;
    finder.onsubmit = event => {
      event.preventDefault();
      if (!query.value) return;
      const source = text.value.toLowerCase(), needle = query.value.toLowerCase();
      let pos = source.indexOf(needle,text.selectionEnd);
      if (pos === -1) pos = source.indexOf(needle);
      if (pos !== -1) {validation = '';feedback.textContent = text.value === view.saved ? 'Saved · res://scripts/player.gd' : 'Unsaved changes';jump(pos,pos+needle.length);}
      else feedback.textContent = 'No matches in player.gd';
    };
    go.onsubmit = event => {event.preventDefault();const index = lineInput.valueAsNumber - 1;closeSearch();jump(text.value.split('\n').slice(0,index).join('\n').length + (index ? 1 : 0));};
    root.onkeydown = event => {
      if (event.isComposing) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && !event.shiftKey) {event.preventDefault();event.stopPropagation();save();}
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {event.preventDefault();event.stopPropagation();actions.find();}
      if (event.key === 'Escape' && (!finder.hidden || !go.hidden)) {event.stopPropagation();closeSearch();}
    };
    paint();
  }

  function mountAssets(root, hooks) {
    let view = assetViews.get(root);
    if (view && root.contains(view.list)) {view.hooks = hooks;view.paint();return;}
    root.innerHTML = `
      <section class="sr-assets" aria-label="Local AssetLib">
        <header class="sr-controls sr-asset-tools"><label for="sr-asset-search">Search</label><input type="search" id="sr-asset-search" placeholder="Search Assets"><select aria-label="Asset category" data-asset-category><option value="">All Categories</option></select><span class="sr-offline">Bundled assets</span></header>
        <div class="sr-asset-content"><div class="sr-asset-list" data-asset-list></div><section class="sr-asset-review" data-asset-review aria-label="Package details" hidden></section></div>
        <footer class="sr-resource-status"><span>Offline catalog · No requests to the Godot Asset Library</span><span data-asset-count></span></footer>
      </section>`;
    const list = find(root, '[data-asset-list]'), details = find(root, '[data-asset-review]');
    const search = find(root, '#sr-asset-search'), category = find(root, '[data-asset-category]');
    for (const value of new Set(packages.map(pkg => pkg.category))) category.append(new Option(value,value));
    const count = find(root, '[data-asset-count]');
    view = {hooks,list,paint}; assetViews.set(root, view);
    let active = null;
    function installed(pkg) {return view.hooks.installed.has(pkg.id);}
    function review(pkg) {
      details.replaceChildren(); details.hidden = !pkg;
      if (!pkg) return;
      const heading = create('h2','',pkg.name), meta = create('p','sr-asset-meta',`${pkg.category} · v${pkg.version} · ${pkg.license}`);
      const description = create('p','',pkg.description);
      const section = create('h3','','Files to install'), contents = create('ul','sr-package-files');
      for (const file of pkg.files) contents.append(create('li','',`${resourceIcons[file.type] ?? '·'} ${file.path}`));
      const actions = create('div','sr-settings-actions');
      const close = create('button','','Back'), install = create('button','sr-primary',installed(pkg) ? 'Installed' : 'Install');
      close.type = install.type = 'button'; install.disabled = installed(pkg); install.dataset.assetInstall = pkg.id;
      close.onclick = () => {active = null;paint();all(list,'button').find(button => button.dataset.package === pkg.id)?.focus();};
      install.onclick = () => {view.hooks.install(pkg);paint();if (root.contains(details)) find(details,'button')?.focus();};
      actions.append(close,install);
      details.append(heading,meta,description,section,contents,create('p','sr-limits',installed(pkg) ? 'Installed files are available in FileSystem and Instantiate Child Scene.' : 'Review the file paths before you add them to the project.'),actions);
    }
    function paint() {
      const needle = search.value.trim().toLowerCase();
      const matches = packages.filter(pkg => (!category.value || category.value === pkg.category) && `${pkg.name} ${pkg.description} ${pkg.files.map(file=>file.name).join(' ')}`.toLowerCase().includes(needle));
      count.textContent = `${matches.length} ${matches.length === 1 ? 'package' : 'packages'}`;
      if (!matches.includes(active)) active = null;
      list.replaceChildren(...matches.map(pkg => {
        const button = create('button','sr-asset-row'); button.type = 'button';button.dataset.package = pkg.id;
        button.setAttribute('aria-pressed',String(active === pkg));
        const mark = create('span','sr-asset-icon',resourceIcons.package);mark.setAttribute('aria-hidden','true');
        const copy = create('span','');
        copy.append(create('strong','',pkg.name),create('small','',`${pkg.category} · v${pkg.version} · ${pkg.license}`),create('small','',pkg.description));
        button.append(mark,copy,create('span','sr-install-state',installed(pkg) ? 'Installed' : 'Details'));
        button.onclick = () => {active = pkg;paint();find(details,'button')?.focus();};
        return button;
      }));
      if (!matches.length) list.append(create('p','sr-empty','No packages match. Clear the search or choose another category.'));
      review(active);
    }
    search.oninput = category.onchange = paint;
    paint();
  }

  function changeDeclaration(text, name, value) {
    const pattern = new RegExp(`(^[ \\t]*@export[ \\t]+var[ \\t]+${name}[ \\t]*:[ \\t]*float[ \\t]*=[ \\t]*)[^#\\s]+`,'m');
    return text.replace(pattern,(_,prefix)=>`${prefix}${value}`);
  }

  function mountSettings(root,{project,save,kind,availableScenes}) {
    const editing = kind === 'editor';
    const layers = editing ? [{name:'Viewport',id:'viewport',group:'3D'}] : [{name:'Config',id:'config',group:'Application'},{name:'Run',id:'run',group:'Application'}, {name:'Player',id:'player',group:'Courtyard'}];
    root.innerHTML = `
      <section class="sr-settings" aria-label="${editing ? 'Editor' : 'Project'} settings fields">
        <nav class="sr-controls sr-settings-tabs" aria-label="Settings pages"><button type="button" data-setting-tab="general" aria-pressed="true">General</button><button type="button" data-setting-tab="secondary" aria-pressed="false">${editing ? 'Shortcuts' : 'Input Map'}</button></nav>
        <div class="sr-controls" data-setting-filters><input type="search" placeholder="Filter Settings" aria-label="Filter Settings" data-setting-search></div>
        <form class="sr-settings-form" data-setting-form><div class="sr-settings-layout"><nav class="sr-settings-tree" aria-label="Settings categories"></nav><div class="sr-settings-fields"></div></div><div class="sr-settings-actions"><output data-setting-status aria-live="polite"></output><button type="submit" class="sr-primary" data-settings-save>Apply</button></div></form>
        <section class="sr-settings-bindings" data-setting-bindings hidden></section>
        <footer class="sr-settings-close"><button type="button" data-settings-close>Close</button></footer>
      </section>`;
    const tree = find(root,'.sr-settings-tree'), fields = find(root,'.sr-settings-fields');
    const tabs = all(root,'[data-setting-tab]'), form = find(root,'[data-setting-form]');
    const search = find(root,'[data-setting-search]'), bindings = find(root,'[data-setting-bindings]');
    const status = find(root,'[data-setting-status]'), apply = find(root,'[data-settings-save]');
    const close = find(root,'[data-settings-close]');
    close.onclick = () => root.closest('dialog').close();
    const base = {};
    const controls = [];
    let active = layers[0].id, group;
    function field(category,key,label,control,caption) {
      const row = create('label','sr-setting-field');
      const name = create('span','',label);
      name.id = `sr-setting-${key}-label`;
      control.name = key;
      control.setAttribute('aria-labelledby',name.id);
      row.append(name,control);
      if (caption) {
        const description = create('small','',caption);
        description.id = `sr-setting-${key}-description`;
        control.setAttribute('aria-describedby',description.id);
        row.append(description);
      }
      fields.append(row);
      controls.push({category,key,row,control,label});
      base[key] = control.type === 'checkbox' ? control.checked : control.value;
    }
    function input(value,type='text') {const el=document.createElement('input');el.type=type;el.value=value;return el;}
    if (editing) {
      const checkbox = input('','checkbox');checkbox.checked = project.grid !== false;
      field('viewport','grid','Show Grid',checkbox,'Toggles the editor viewport grid. This does not change the project or running scene.');
    } else {
      const title = input(project.title);title.required=true;title.maxLength=80;
      field('config','title','Name',title,'The project’s display name.');
      const main = document.createElement('select');
      for (const {id,title:sceneTitle} of availableScenes) main.append(new Option(sceneTitle,id));
      main.value = project.mainScene;
      field('run','mainScene','Main Scene',main,'F5 runs this scene.');
      for (const {key,label,unit,min,max} of Object.values(inputs)) {
        const el=input(project[key],'number');el.min=min;el.max=max;el.step='any';el.required=true;
        field('player',key,`${label} (${unit})`,el,'Shares the saved value with player.gd. Applies on the next run.');
      }
    }
    const elements=layers.map(layer=> {
      if (group!==layer.group) {group=layer.group;tree.append(create('strong','',group));}
      const button=create('button','',layer.name);button.type='button';button.dataset.settingsCategory=layer.id;button.onclick=()=>{active=layer.id;search.value='';filter();};tree.append(button);return button;
    });
    const empty=create('p','sr-empty','No matching settings');fields.append(empty);
    function filter() {
      const text=search.value.trim().toLowerCase();
      for (const entry of controls) entry.row.hidden = text ? !`${entry.label} ${entry.row.textContent} ${layers.find(cat=>cat.id===entry.category).group}`.toLowerCase().includes(text) : entry.category !== active;
      empty.hidden = controls.some(entry=>!entry.row.hidden);
      pressed(elements,text ? null : elements.find(button=>button.dataset.settingsCategory===active));
    }
    function value(el) {return el.type==='checkbox' ? el.checked : el.value;}
    function effects() {apply.disabled=!controls.some(({key,control})=>base[key]!==value(control));}
    form.oninput=()=>{status.textContent='';effects();}; search.oninput=filter;
    form.noValidate=true;
    form.onsubmit=event=> {
      event.preventDefault();
      const delta = {};
      for (const {category,key,control} of controls) {
        if (value(control)===base[key]) continue;
        if (!control.validity.valid || (key==='title' && !control.value.trim())) {
          search.value='';active=category;filter();status.textContent = key === 'title' ? 'Enter a project name.' : `Use a value from ${control.min} to ${control.max}.`;control.focus();return;
        }
        delta[key]=control.type==='number' ? control.valueAsNumber : key==='title' ? control.value.trim() : value(control);
      }
      if (!Object.keys(delta).length) return;
      if ('speed' in delta || 'playerRadius' in delta) {
        let current = project.scriptText ?? script.text;
        for (const [declaration,{key}] of Object.entries(inputs)) if (key in delta) current=changeDeclaration(current,declaration,delta[key]);
        delta.scriptText=current;
      }
      save(delta);
      for (const {key,control} of controls) {if (key==='title') control.value=control.value.trim();base[key]=value(control);}
      status.textContent=editing ? 'Editor settings applied' : 'Project settings applied';effects();
    };
    const keys=editing ? [['Save Scene or Script','Ctrl / ⌘ + S'],['Undo Edit','Ctrl / ⌘ + Z'],['Run Project','F5'],['Run Current Scene','F6'],['Stop','F8'],['Frame Selected','F']] : [['Move forward / back','W / S or ↑ / ↓'],['Move left / right','A / D or ← / →']];
    const keyList=create('dl','');
    for (const [command,key] of keys) keyList.append(create('dt','',command),create('dd','',key));
    bindings.append(keyList,create('p','sr-limits',editing ? 'Shortcuts used by the local editor.' : 'Bindings for the local Courtyard runtime.')); 
    tabs.forEach(button=>{button.onclick=()=>{const general=button.dataset.settingTab==='general';pressed(tabs,button);form.hidden=!general;find(root,'[data-setting-filters]').hidden=!general;bindings.hidden=general;};});
    filter();effects();
  }

  window.SceneResources = Object.freeze({mountManager,mountScript,mountAssets,mountSettings});
})();
