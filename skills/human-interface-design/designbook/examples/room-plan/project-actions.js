'use strict';

const RoomProjectActions = (() => {
  const el = (tag, content) => {
    const node = document.createElement(tag);
    if (typeof content === 'string') node.textContent = content;
    else if (content) node.append(...content);
    return node;
  };
  const button = (name, action, type = 'button') => {
    const node = el('button', name);
    node.type = type;
    if (action) node.addEventListener('click', action);
    return node;
  };
  function field(name, caption, control) {
    control.name = name;
    const node = el('label', [caption, control]);
    if (control.type === 'checkbox') { node.className = 'check'; node.prepend(control); }
    return node;
  }
  function group(caption, ...fields) { return el('fieldset', [el('legend', caption), ...fields]); }
  function entry(name, caption, value, options = {}) {
    const input = Object.assign(el('input'), {value}, options);
    return field(name, caption, input);
  }
  function check(name, caption, value) { return entry(name, caption, '', {type: 'checkbox', checked: value}); }
  function number(name, caption, value, min, max, step = 'any') {
    return entry(name, caption, value, {type: 'number', min, max, step, required: true});
  }
  function choose(name, caption, value, options) {
    const select = el('select');
    for (const [key, label] of options) select.add(new Option(label, key, false, key === value));
    return field(name, caption, select);
  }
  const paragraph = message => el('p', message);
  const unitChoices = [['cm','Centimeters'], ['m','Meters'], ['in','Inches']];
  const paperChoices = [['a4','A4'], ['letter','US Letter']];
  const orientationChoices = [['portrait','Portrait'], ['landscape','Landscape']];
  const margins = [['top','Top'], ['right','Right'], ['bottom','Bottom'], ['left','Left']];
  const paperSizes = {a4: [210, 297], letter: [215.9, 279.4]};
  const catalogChoices = [['folders','Category folders'], ['search','Searchable list']];
  function size(page) {
    const [w, h] = paperSizes[page.paper];
    return page.orientation === 'portrait' ? [w,h] : [h,w];
  }
  const dimensions = (cm, unit) => new Intl.NumberFormat('en', {maximumFractionDigits: 2}).format(
    unit === 'm' ? cm / 100 : unit === 'in' ? cm / 2.54 : cm);
  function svgImage(source) {
    const svg = typeof source === 'string' ? new DOMParser().parseFromString(source, 'image/svg+xml').documentElement : source;
    if (!svg || svg.localName !== 'svg') throw new Error('The plan is not available to print.');
    const [, , width, height] = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const xml = new XMLSerializer().serializeToString(svg);
    return {url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`, width, height};
  }
  function printPages(project, preferences, sources) {
    const {name, document: doc, view} = project;
    const setup = doc.pageSetup;
    const [w, h] = size(setup);
    const contentW = w - setup.left - setup.right;
    const contentH = h - setup.top - setup.bottom - 27;
    const pages = [];
    if (setup.furniture) {
      const unit = preferences.unit;
      const levels = new Map(doc.levels.map(level => [level.id, level.name]));
      const pieces = doc.entities.filter(entity => entity.type === 'furniture');
      const rows = Math.max(1, Math.floor((contentH - 12 - 9) / 6.5));
      for (let start = 0; start < Math.max(1, pieces.length); start += rows) {
        const body = el('tbody');
        for (const e of pieces.slice(start, start + rows)) body.append(el('tr',
          [e.name, levels.get(e.levelId), dimensions(e.w, unit), dimensions(e.d, unit), dimensions(e.h, unit), e.visible ? 'Yes' : 'No']
            .map(value => { const cell = el('td', value); cell.title = value; return cell; })));
        const head = el('thead', [el('tr', ['Name','Level',`Width (${unit})`,`Depth (${unit})`,`Height (${unit})`,'Item visible']
          .map(value => Object.assign(el('th', value), {scope:'col'})))]);
        pages.push({label: 'Furniture list',
          scope: 'All project levels, including hidden levels. “Item visible” is the furniture’s own setting, independent of the 3D view.',
          content: pieces.length ? el('table', [head, body]) : paragraph('No furniture in this home.')});
      }
    }
    if (setup.plan) {
      const plan = svgImage(sources.plan?.());
      const image = el('img');
      image.alt = 'Floor plan';
      image.src = plan.url;
      if (setup.scale) {
        if (!(plan.width > 0 && plan.height > 0)) throw new Error('A measured plan is not available for fixed-scale printing.');
        const width = 10 * plan.width / setup.scale;
        const height = 10 * plan.height / setup.scale;
        if (width > contentW || height > contentH) throw new Error(`The plan at 1:${setup.scale} does not fit the selected paper. Choose a smaller scale in Page setup.`);
        Object.assign(image.style, {width: `${width}mm`, height: `${height}mm`});
      } else image.className = 'room-print-fit';
      pages.push({label: `Plan · ${doc.levels.find(level => level.id === view.levelId).name}${setup.scale ? ` · 1:${setup.scale}` : ' · Best fit'}`, content: image});
    }
    if (setup.view) {
      const source = sources.view(project);
      const url = typeof source === 'string' ? source : source?.toDataURL();
      if (!url) throw new Error('The current 3D view is not available to print.');
      const image = Object.assign(el('img'), {src: url, alt: 'Current 3D view', className: 'room-print-fit'});
      const mode = view.camera.mode === 'visit' ? 'Virtual visit' : 'Aerial view';
      pages.push({label: `3D view · ${mode}`,
        scope: `${sources.scope(project)}. Hidden levels and hidden furniture are excluded.`, content: image});
    }
    const vars = {project: name, pages: pages.length};
    const caption = (pattern, page) => pattern.replace(/\{(project|page|pages)\}/g,
      (_, token) => token === 'page' ? page : vars[token]);
    return pages.map(({label, scope, content}, index) => {
      const middle = el('div', [content]);
      middle.className = 'room-print-content';
      const title = el('div', [el('h3', label)]);
      if (scope) {
        const note = paragraph(scope);
        note.className = 'room-print-scope';
        title.append(note);
      }
      const sheet = el('article', [el('header', caption(setup.header, index + 1)), title, middle,
        el('footer', caption(setup.footer, index + 1))]);
      sheet.className = 'room-print-sheet';
      sheet.style.cssText = `--paper-w:${w}mm;--paper-h:${h}mm;--paper-inset:${setup.top}mm ${setup.right}mm ${setup.bottom}mm ${setup.left}mm`;
      return sheet;
    });
  }

  function demoTile({id, name, document: doc}, chosen) {
    const ns = 'http://www.w3.org/2000/svg';
    const shape = (tag, attributes) => {
      const node = document.createElementNS(ns, tag);
      for (const [key,value] of Object.entries(attributes)) node.setAttribute(key, value);
      return node;
    };
    const svg = shape('svg', {viewBox: `-20 -20 ${doc.bounds.w + 40} ${doc.bounds.d + 40}`, 'aria-hidden': 'true'});
    const levelId = doc.levels[0].id;
    for (const e of doc.entities) {
      if (e.levelId !== levelId) continue;
      if (e.type === 'room') svg.append(shape('polygon', {points: e.points.map(pair => pair.join(',')).join(' '), fill: e.color}));
      if (e.type === 'wall') svg.append(shape('line', {x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,stroke:'#4b4542','stroke-width':e.thickness}));
      if (e.type === 'furniture' && e.visible) svg.append(shape('rect', {x:e.x-e.w/2,y:e.y-e.d/2,width:e.w,height:e.d,
        fill:e.color,stroke:'#473931','stroke-width':2.5,rx:4,transform:`rotate(${e.angle*180/Math.PI} ${e.x} ${e.y})`}));
    }
    const radio = Object.assign(el('input'), {type:'radio',name:'demo',value:id,checked:chosen});
    const caption = el('span', doc.levels.length > 1 ? `${name} · ${doc.levels.length} levels` : name);
    return el('label', [radio, svg, caption]);
  }

  const styles = `
    .room-project-dialog form>.content{min-height:0;overflow:auto;display:grid;gap:8px;padding:10px 14px}
    .room-project-dialog .content p{margin:0}
    .room-project-dialog .content fieldset{min-width:0;margin:0;padding:7px 10px;display:grid;gap:6px;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr));border:1px solid #cbd0d5}
    .room-project-dialog .content fieldset label{display:grid;gap:3px;align-content:start}
    .room-project-dialog .content fieldset .check,.room-project-dialog label.check{display:flex;align-items:center;gap:5px}
    .room-project-dialog input:not([type=checkbox]):not([type=radio]),.room-project-dialog select{width:100%;min-height:25px}
    .room-project-dialog footer{gap:6px;flex-wrap:wrap}.room-project-dialog button[type=submit]{background:var(--studio-selection,#dceafc);border-color:#779ccd}
    .room-project-dialog p[role=alert]{color:#992b20}
    .room-project-dialog .room-demos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,125px),1fr));gap:4px;padding:4px;background:white}
    .room-demos label{position:relative;display:grid;justify-items:center;gap:4px;padding:8px 4px;border:1px solid transparent;border-radius:3px;cursor:pointer}
    .room-demos label:has(:checked){background:#1d64be;color:white}
    .room-demos input{position:absolute;inline-size:1px;block-size:1px;opacity:0}.room-demos label:has(:focus-visible){outline:2px solid #185a9e;outline-offset:0}
    .room-demos svg{width:100%;aspect-ratio:1.55;max-height:125px}
    .room-print-sheet{box-sizing:border-box;width:var(--paper-w);height:var(--paper-h);padding:var(--paper-inset);display:grid;
      grid-template-rows:7mm auto minmax(0,1fr) 7mm;color:#161616;background:white;font:10pt system-ui,sans-serif;overflow:hidden}
    .room-print-sheet>header,.room-print-sheet>footer{border:0;padding:0;background:white;color:#4d4d4d;font-size:9pt;overflow:hidden}
    .room-print-sheet>footer{text-align:right;align-content:end}
    .room-print-sheet h3{font-size:13pt;margin:0;overflow:hidden}
    .room-print-sheet>div:not(.room-print-content){min-height:11mm}
    .room-print-sheet .room-print-scope{font-size:9pt;margin:1mm 0 2mm;color:#4d4d4d}
    .room-print-content{min-width:0;min-height:0;overflow:hidden}
    .room-print-content img{display:block;margin:0 auto}
    .room-print-content .room-print-fit{width:100%;height:100%;object-fit:contain;object-position:center top}
    .room-print-content table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9pt}
    .room-print-content th,.room-print-content td{border-bottom:1px solid #b9b9b9;text-align:left;height:6.5mm;padding:0 1.2mm;
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .room-print-content th{white-space:normal;height:9mm;line-height:1.1}
    .room-print-content :is(th,td):first-child{width:28%}.room-print-content :is(th,td):nth-child(2){width:20%}
    .room-print-preview{overflow:auto;max-block-size:50vh;background:#dfe2e7;padding:6px}
    .room-print-preview .room-print-sheet{zoom:.57;margin-inline:auto;box-shadow:0 1px 6px #0004}
    .room-print-output{display:none}
    @media print{
      html,body{margin:0!important;padding:0!important;width:auto!important;height:auto!important;overflow:visible!important;background:white!important}
      body>:not(.room-print-output){display:none!important}
      .room-print-output{display:block!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
      .room-print-sheet{break-after:page}
      .room-print-sheet:last-child{break-after:auto}
    }`;

  function mount({store, register, status, dialogs, printSources = {}}) {
    const dialog = el('dialog');
    dialog.className = 'studio-help room-project-dialog';
    const form = el('form');
    const heading = el('h2');
    heading.id = 'room-project-dialog-heading';
    dialog.setAttribute('aria-labelledby', heading.id);
    const content = el('div');
    content.className = 'content';
    const footer = el('footer');
    const error = el('p');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    form.append(heading, content, footer);
    dialog.append(form);
    dialogs.append(dialog);
    document.head.append(el('style', styles));
    const showError = message => { error.textContent = message; error.hidden = false; };
    const closeDialog = () => dialog.close();
    let apply;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      error.hidden = true;
      const accept = apply;
      if (!accept) return;
      try { await accept(form.elements); }
      catch (failure) { if (dialog.open && accept === apply) showError(failure.message); }
    });
    function show(title, fields, {confirm, submit, extras = [], cancel = 'Cancel'} = {}) {
      heading.textContent = title;
      content.replaceChildren(...fields, error);
      error.hidden = true;
      apply = submit;
      footer.replaceChildren(button(cancel, closeDialog), ...extras);
      if (confirm) footer.append(button(confirm, null, 'submit'));
      if (!dialog.open) dialog.showModal();
    }
    const hasHome = () => store.active() !== null;
    function save(id = store.active()?.id, nameAs) {
      const draft = store.get(id)?.view.draft;
      const file = store.save(id, nameAs);
      if (file) status(`Download requested: ${file}${draft ? ' · Unapplied changes are not in this file.' : ''}`);
      return file;
    }
    function newHome() {
      show('New home', [entry('name','Name','Untitled',{required:true, maxLength:120, autofocus:true})], {
        confirm: 'Create', submit(fields) {
          const name = fields.name.value.trim();
          if (!name) return showError('Enter a name for the new home.');
          closeDialog();
          store.add(name);
          status('New empty home');
        }
      });
    }
    function newFromDemo() {
      const tiles = el('div', store.demos().map((demo, i) => demoTile(demo, i === 0)));
      tiles.className = 'room-demos';
      tiles.setAttribute('role','group');
      tiles.setAttribute('aria-label','Available demo homes');
      const find = button('Find more demos');
      find.disabled = true;
      show('New home from demo', [paragraph('Select a demo and confirm your choice.'), tiles,
        paragraph('Online demos are not available in this local study.')], {
        extras:[find], confirm:'Use selected demo', submit(fields) {
          closeDialog();
          const project = store.addFromDemo(fields.demo.value);
          status(`Created ${project.name} from a demo`);
        }
      });
    }
    function selectProject(id) {
      closeDialog();
      const project = store.open(id);
      if (project) status(`Opened ${project.name}`);
    }
    function openHome() {
      const input = Object.assign(el('input'), {type: 'file', accept: `${RoomProjects.suffix},.json,application/json`});
      show('Open home', [group('Local project', field('projectFile','Room Plan project file',input),
        paragraph('Open a .room-plan.json file saved by this study. Sweet Home 3D .sh3d files are not supported.')),
        group('Sample homes', ...store.demos().map(({id,name}) => button(name, () => selectProject(id))))], {
        confirm: 'Open file', async submit() {
          const file = input.files[0];
          if (!file) return showError('Choose a .room-plan.json file.');
          const action = apply;
          const source = await file.text();
          if (!dialog.open || action !== apply) return;
          const project = store.importArtifact(source);
          closeDialog();
          status(`Opened ${project.name} from ${file.name}`);
        }
      });
    }
    function openRecent() {
      const homes = store.recent();
      show('Open recent home', [choose('home','Project',homes[0].id,
        homes.map(({id,name,dirty}) => [id, `${name}${dirty ? ' — Unsaved changes' : ''}`])),
        paragraph('Recent homes are remembered in this session. Use Open to restore a file from disk.')], {
        confirm: 'Open', submit: fields => selectProject(fields.home.value)
      });
    }
    function nameHome(saveAs) {
      const home = store.active();
      const fields = [entry('name','Name',saveAs ? `${home.name} copy` : home.name,{required:true, maxLength:120, autofocus:true})];
      if (saveAs) fields.push(paragraph('Downloads a .room-plan.json file under the new name. This tab stays open under that name; earlier downloads are unchanged.'));
      show(saveAs ? 'Save home as' : 'Rename home', fields, {confirm: saveAs ? 'Save' : 'Rename', submit(values) {
        const name = values.name.value.trim();
        if (!name) return showError('Enter a project name.');
        if (saveAs) save(home.id, name);
        else store.rename(name);
        closeDialog();
      }});
    }
    function requestClose(id = store.active()?.id) {
      const project = store.get(id);
      if (!project || store.close(id)) return;
      const draft = !!project.view.draft;
      const change = draft ? (project.dirty ? 'It has unsaved changes and an unfinished edit.' : 'It has an unfinished edit.') : 'It has unsaved changes.';
      function finish() { closeDialog(); store.close(id, {discard:true}); }
      show(`Close ${project.name}?`, [paragraph(change), ...(draft ? [paragraph('Apply the edit before saving to include it in the file.')] : [])], {
        extras: [button('Don’t Save', finish)], confirm: draft ? 'Save Committed & Close' : 'Save & Close', submit() {
          if (save(id)) finish();
        }
      });
    }
    function preferences() {
      const defaults = store.preferences();
      const options = [['navigationArrows','Show 3D navigation arrows'], ['editIn3d','Selection and editing in 3D view'],
        ['centerSelectionIn3d','Aerial view centered on selection'], ['magnetism','Magnetism'], ['rulers','Show rulers'], ['grid','Show plan grid']];
      const measurements = [['wallThickness','Wall thickness (cm)',1,100], ['wallHeight','Wall height (cm)',50,1200],
        ['floorThickness','Floor thickness (cm)',1,100]];
      show('Preferences', [group('Units and interaction',choose('unit','Display unit',defaults.unit,unitChoices),
        choose('catalogMode','Furniture catalog view',defaults.catalogMode,catalogChoices),
        ...options.map(([key,label]) => check(key,label,defaults[key]))),
        group('Default dimensions',...measurements.map(([key,label,min,max]) => number(key,label,defaults[key],min,max)))], {
        confirm:'OK', submit(fields) {
          closeDialog();
          store.changePreferences(prefs => {
            prefs.unit = fields.unit.value;
            prefs.catalogMode = fields.catalogMode.value;
            for (const [key] of options) prefs[key] = fields[key].checked;
            for (const [key] of measurements) prefs[key] = fields[key].valueAsNumber;
          });
        }
      });
    }
    function pageSetup() {
      const page = store.active().document.pageSetup;
      const sheets = [['furniture','Furniture list'],['plan','Plan (current level)'],['view','Current 3D view']];
      const scaleType = choose('scaleType','Plan scale',page.scale ? 'fixed' : 'fit',[['fit','Best fit'], ['fixed','Fixed (1:n)']]);
      const denominator = number('denominator','Scale denominator (n)',page.scale || 50,1,2000,1);
      const syncScale = () => { denominator.hidden = denominator.lastChild.disabled = scaleType.lastChild.value !== 'fixed'; };
      scaleType.lastChild.addEventListener('change',syncScale);
      syncScale();
      show('Page setup', [group('Page format', choose('paper','Paper',page.paper,paperChoices),
        choose('orientation','Orientation',page.orientation,orientationChoices)),
        group('Margins (mm)',...margins.map(([key,label]) => number(key,label,page[key],5,45))),
        group('Print',...sheets.map(([key,label]) => check(key,label,page[key])),scaleType,denominator),
        group('Header and footer',entry('header','Header',page.header,{maxLength:120}),entry('footer','Footer',page.footer,{maxLength:120})),
        paragraph('Available fields: {project}, {page}, {pages}.')], {confirm:'OK', submit(fields) {
          if (!sheets.some(([key]) => fields[key].checked)) return showError('Select at least one item to print.');
          closeDialog();
          store.commit('Page setup', doc => {
            const next = doc.pageSetup;
            for (const key of ['paper','orientation','header','footer']) next[key] = fields[key].value;
            for (const [key] of margins) next[key] = fields[key].valueAsNumber;
            for (const [key] of sheets) next[key] = fields[key].checked;
            next.scale = fields.scaleType.value === 'fit' ? 0 : fields.denominator.valueAsNumber;
          });
        }});
    }
    let printOutput;
    function print(pages, page) {
      printOutput?.remove();
      printOutput = el('div', pages.map(sheet => sheet.cloneNode(true)));
      printOutput.className = 'room-print-output';
      const [w,h] = size(page);
      printOutput.prepend(el('style', `@page{size:${w}mm ${h}mm;margin:0}`));
      document.body.append(printOutput);
      const output = printOutput;
      window.addEventListener('afterprint', () => output.remove(), {once:true});
      window.print();
    }
    function printCommand(mode) {
      const project = store.active();
      const setup = project.document.pageSetup;
      let pages;
      try { pages = printPages(project,store.preferences(),printSources); }
      catch (failure) {
        show('Print preview', [paragraph(failure.message)], {cancel:'Close',extras:[button('Page setup…',pageSetup)]});
        return;
      }
      const viewer = el('div');
      viewer.className = 'room-print-preview';
      viewer.tabIndex = 0;
      viewer.setAttribute('aria-label','Page preview');
      const count = paragraph('');
      count.setAttribute('aria-live','polite');
      const previous = button('Previous page', () => change(index - 1));
      const next = button('Next page', () => change(index + 1));
      let index = 0;
      function change(page) {
        index = page;
        viewer.replaceChildren(pages[index]);
        count.textContent = `Page ${index + 1} of ${pages.length}`;
        previous.disabled = index === 0;
        next.disabled = index === pages.length - 1;
      }
      change(0);
      const instructions = mode === 'pdf' ? 'Open the browser’s print dialog and choose Save as PDF. For a fixed scale, use 100% and disable browser headers and footers.' :
        'Paper settings apply to these pages. For a fixed scale, print at 100% and disable browser headers and footers.';
      show(mode === 'pdf' ? 'Print to PDF' : mode === 'print' ? 'Print' : 'Print preview',
        [paragraph(project.name), viewer, count, el('div',[previous,next]), paragraph(instructions)],
        {cancel:'Close', extras:[button('Page setup…',pageSetup),button(mode === 'pdf' ? 'Open print dialog…' : 'Print…', () => print(pages,setup))]});
    }
    register('file.new', newHome);
    register('file.newFromDemo', newFromDemo);
    register('file.open', openHome);
    register('file.recent', openRecent, () => store.recent().length > 0);
    register('file.close', () => requestClose(), hasHome);
    register('file.save', () => save(), hasHome);
    register('file.saveAs', () => nameHome(true), hasHome);
    register('file.rename', () => nameHome(false), hasHome);
    register('file.preferences', preferences);
    register('file.pageSetup', pageSetup, hasHome);
    register('file.printPreview', () => printCommand('preview'), hasHome);
    register('file.print', () => printCommand('print'), hasHome);
    register('file.printPdf', () => printCommand('pdf'), hasHome);
    register('edit.undo', store.undo, store.canUndo);
    register('edit.redo', store.redo, store.canRedo);
    return {requestClose};
  }

  return {mount};
})();
