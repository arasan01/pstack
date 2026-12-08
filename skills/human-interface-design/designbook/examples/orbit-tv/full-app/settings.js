(() => {
  'use strict';

  const orbit = window.Orbit;
  const {shell, home, model, commands, host} = orbit;
  const {apps, inputs, films, providers, prefs} = model;
  const notifications = new Map([
    ['folio', ['Folio', 'The Estuary album is available offline.']],
    ['bracken', ['Bracken', 'New films are available in the local catalogue.']],
  ]);
  const sectionName = id => prefs.categories.find(category => category.id === id)?.title;
  const appName = id => prefs.appLabels[id] ?? apps[id].title;
  const inputName = id => prefs.inputLabels[id] ?? inputs[id].title;
  const targetName = id => apps[id] ? appName(id) : inputName(id);
  const isAppCategory = ({kind}) => ['tv', 'mobile', 'custom'].includes(kind);
  const key = (id) => `settings:${id}`;
  const symbols = {
    apps: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
    inputs: 'M12 3h10v18H12v-2h8V5h-8zm1 4 5 5-5 5-1.4-1.4 2.6-2.6H2v-2h12.2l-2.6-2.6z',
    channels: 'M2 4h20v16H2zm2 2v12h16V6zm5 2 7 4-7 4z',
    rows: 'M3 4h3v3H3zm5 0h13v3H8zM3 10h3v3H3zm5 0h13v3H8zm-5 6h3v3H3zm5 0h13v3H8z',
    gear: 'm10 2-.5 2.5L7.7 5.6 5.3 4.8 3 7l.8 2.5L2 11v3l2.5.8 1 1.8-.6 2.4 2.2 1.7 2.4-.9L11 22h3l.8-2.4 1.7-1 2.5.7 1.8-2.1-.8-2.6 1.9-1.6v-3l-2.4-.8-1-1.7.7-2.4L17.1 3l-2.5.8L13 2zm2 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
    play: 'M7 3l15 9-15 9z',
    edit: 'm3 17 12-12 4 4L7 21H3zm14-14 1-1 4 4-1 1z',
    photo: 'M3 4h18v16H3zm2 2v12l5-5 3 3 3-5 3 7V6zm8 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    lock: 'M6 9V7a6 6 0 0 1 12 0v2h3v13H3V9zm2 0h8V7a4 4 0 0 0-8 0zm3 5v4h2v-4z',
    move: 'm12 1 5 5h-4v5h5V7l5 5-5 5v-4h-5v5h4l-5 5-5-5h4v-5H6v4l-5-5 5-5v4h5V6H7z',
    check: 'm2 12 2-2 5 5L20 4l2 2L9 19z',
    plus: 'M11 3h2v8h8v2h-8v8h-2v-8H3v-2h8z',
    close: 'm5 3 7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z',
    bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2Zm6-6v-5a6 6 0 0 0-5-5.9V3h-2v2.1A6 6 0 0 0 6 11v5l-2 2h16l-2-2Z',
  };
  function node(tag, className, text) {
    const result = document.createElement(tag);
    result.className = className;
    if (text !== undefined) result.textContent = text;
    return result;
  }
  function mark(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',symbols[id]);
    path.setAttribute('fill-rule','evenodd');
    svg.append(path);
    return svg;
  }
  function row(id, title, action, {icon, value, checked, disabled} = {}) {
    const control = node('button','projectivy-menu-row');
    control.type = 'button';
    control.dataset.focusKey = key(id);
    control.disabled = Boolean(disabled);
    if (icon) control.append(mark(icon));
    const label = node('span','projectivy-menu-label');
    label.append(node('span','',title));
    if (value !== undefined) label.append(node('small','',String(value)));
    control.append(label);
    if (checked !== undefined) {
      control.setAttribute('role','switch');
      control.setAttribute('aria-checked',String(checked));
      const switchMark = node('span','projectivy-switch');
      switchMark.setAttribute('aria-hidden','true');
      control.append(switchMark);
    }
    control.addEventListener('click', () => {
      shell.focus(control);
      action();
    });
    return control;
  }
  function drawer(title, icon, origin, render, options = {}) {
    const root = node('section','projectivy-settings');
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-label',title);
    if (!options.noWrap) root.dataset.wrapVertical = '';
    const panel = node('div','projectivy-panel');
    const header = node('h1','projectivy-heading');
    const heading = node('span','',title);
    header.append(mark(icon),heading);
    const body = node('div','projectivy-menu');
    body.addEventListener('focusin', event => event.target.scrollIntoView({block:'nearest',inline:'nearest'}));
    panel.append(header,body);
    root.append(panel);
    const view = {
      setTitle(title) { heading.textContent = title; root.setAttribute('aria-label',title); },
      refresh(nextKey) {
        const current = nextKey ? key(nextKey) : shell.keyOf(document.activeElement);
        const y = body.scrollTop;
        body.replaceChildren(...render(view));
        body.scrollTop = y;
        if (shell.activeLayer()?.root === root) shell.refreshFocus(current);
      },
    };
    view.refresh();
    shell.push({root,kind:'settings',originKey:origin,initialKey:options.initial && key(options.initial),onHold:options.onHold,onMove:options.onMove});
    return view;
  }
  function changed(...views) {
    model.save();
    home.render();
    for (const view of views) view?.refresh();
  }
  function notice(text) { return node('p','projectivy-copy',text); }
  function choose(title, icon, choices, selection, apply) {
    drawer(title,icon,undefined,() => choices.map(([id,label]) => row(`choose-${id}`,label, () => {
      apply(id);
      shell.back();
    },{icon:id === selection ? 'check' : icon})),{initial:`choose-${selection}`});
  }
  function editText(title, original, saveValue, {pin = false, submit = 'Save', note = '', origin} = {}) {
    const initial = pin ? '' : original;
    let text = initial;
    const output = node('output','projectivy-edit-value');
    output.setAttribute('aria-label',pin ? 'PIN digits entered' : 'Current draft');
    output.setAttribute('aria-live','polite');
    const feedback = node('p','projectivy-edit-error');
    feedback.setAttribute('role','status');
    const max = pin ? 4 : 28;
    const draw = () => {
      output.textContent = pin ? ('●'.repeat(text.length) + '○'.repeat(max-text.length)) : text || 'Enter a name';
      feedback.textContent = '';
    };
    const keyboard = node('div',`projectivy-keyboard${pin ? ' projectivy-pin' : ''}`);
    const type = character => {
      if (text.length >= max || (character === ' ' && !text)) return;
      text += !pin && /[a-z]/.test(character) && (!text || text.endsWith(' ')) ? character.toUpperCase() : character;
      draw();
    };
    const characters = pin ? '1234567890' : 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (const digit of characters) keyboard.append(row(`type-${digit}`,digit.toUpperCase(),() => type(digit)));
    if (!pin) keyboard.append(row('space','Space',() => type(' ')));
    keyboard.append(row('erase','Delete',() => { text = text.slice(0,-1); draw(); }),row('clear','Clear',() => { text = ''; draw(); }));
    draw();
    drawer(title,pin ? 'lock' : 'edit',origin,() => [
      ...(note ? [notice(note)] : []),output,keyboard,feedback,
      row('save-text',submit,() => {
        const value = text.trim();
        if (!value || (pin && value.length !== max)) {
          feedback.textContent = pin ? 'Enter all four digits.' : 'Enter a name before saving.';
          return;
        }
        const error = saveValue(value);
        if (error) {
          if (pin) { text = ''; draw(); }
          feedback.textContent = error;
        }
      },{icon:'check'}),
      row('cancel-text','Cancel',() => shell.back(),{icon:'close'}),
    ],{initial:`type-${characters[0]}`,noWrap:true});
  }
  function rename(title, value, assign, ...views) {
    editText(title,value,next => { assign(next); changed(...views); shell.back(); });
  }
  function openSettings(origin) {
    drawer('Settings','gear',origin,() => [
      row('all-apps','All apps',allApps,{icon:'apps'}),
      row('categories','Edit categories',editCategories,{icon:'rows'}),
      row('channels','Edit channels',() => editChannels(),{icon:'channels'}),
      row('launcher','Projectivy Launcher settings',launcherSettings,{icon:'gear'}),
      row('inputs','Inputs',() => openInputs(),{icon:'inputs'}),
      row('display-profiles','Display Profiles',displayProfiles,{icon:'photo'}),
    ]);
  }
  function displayProfiles() {
    drawer('Display Profiles','photo',undefined,() => [
      notice('Calibration patterns are rendered by this browser study. Device display profiles and HDR settings are not available here.'),
      row('grayscale-pattern','Grayscale',() => calibration(0),{icon:'photo',value:'Inspect steps near black and white'}),
      row('overscan-pattern','Overscan',() => calibration(1),{icon:'photo',value:'Check the edges of the 16:9 canvas'}),
    ]);
  }
  function calibration(initial) {
    const root = node('section','projectivy-calibration');
    const pattern = node('div','projectivy-calibration-pattern');
    const title = node('h1','');
    const header = node('div','projectivy-calibration-info');
    const titles = ['Grayscale','Overscan'];
    let index = initial;
    const toggle = row('pattern-next','',() => show(1),{icon:'photo'});
    header.append(title,node('p','','Local pattern · ← / → to switch · Back to exit'),toggle);
    root.append(pattern,header);
    function show(change) {
      index = (index + change + titles.length)%titles.length;
      title.textContent = titles[index];
      root.setAttribute('aria-label',`${titles[index]} calibration pattern`);
      toggle.querySelector('.projectivy-menu-label > span').textContent = `Show ${titles[1-index]}`;
      pattern.replaceChildren(index === 0 ? grayscale() : overscan());
    }
    show(0);
    shell.push({root,kind:'calibration',initialKey:key('pattern-next'),onMove(direction) {
      if (direction !== 'left' && direction !== 'right') return false;
      show(direction === 'left' ? -1 : 1);
      return true;
    }});
  }
  function grayscale() {
    const chart = node('div','projectivy-gray');
    const bands = [
      ['Grayscale levels',[0,32,64,96,128,160,192,224,255]],
      ['Near black',[0,4,8,12,16,20,24,28,32]],
      ['Near white',[223,227,231,235,239,243,247,251,255]],
    ];
    for (const [name,values] of bands) {
      const strip = node('div','projectivy-gray-band');
      strip.setAttribute('aria-label',name);
      for (const value of values) {
        const swatch = node('span','projectivy-gray-swatch',String(value));
        swatch.style.backgroundColor = `rgb(${value} ${value} ${value})`;
        swatch.style.color = value > 130 ? '#111' : '#fff';
        strip.append(swatch);
      }
      chart.append(strip);
    }
    return chart;
  }
  function overscan() {
    const chart = node('div','projectivy-overscan');
    for (const [horizontal,vertical,label] of [[0,0,'0%'],[32,18,'2.5%'],[64,36,'5%'],[128,72,'10%']]) {
      const frame = node('div','projectivy-edge');
      frame.style.inset = `${vertical}px ${horizontal}px`;
      for (const corner of ['tl','tr','bl','br']) frame.append(node('span',`projectivy-edge-label ${corner}`,label));
      chart.append(frame);
    }
    chart.append(node('span','projectivy-crosshair','+'));
    return chart;
  }
  function launcherSettings() {
    const title = 'Projectivy Launcher settings';
    const root = node('section','projectivy-launcher-settings');
    root.setAttribute('aria-label',title);
    root.dataset.wrapVertical = '';
    const info = node('div','projectivy-launcher-intro');
    const copy = node('div','projectivy-launcher-description');
    copy.append(node('span','','Settings'),node('h1','',title),node('p','','Configure the launcher, inputs and remote shortcuts for this study.'));
    info.append(mark('gear'),copy);
    const options = node('div','projectivy-launcher-options');
    const entries = [
      ['general','General','gear',general],
      ['appearance','Appearance','photo',() => commands.openAppearance(shell.keyOf(document.activeElement))],
      ['input','Input','inputs',() => openInputs()],
      ['power','Power','play',power],
      ['parental','Parental Control','lock',parentalControls],
      ['remote','Remote Control','move',remoteControl],
      ['accessibility','Accessibility service','gear',accessibility],
    ];
    for (const [id,label,icon,action] of entries) options.append(row(id,label,action,{icon}));
    root.append(info,options);
    shell.push({root,kind:'settings',initialKey:key('general')});
  }
  function allApps() {
    const all = Object.keys(apps);
    const list = drawer('All apps','apps',undefined,() => all.map(id => row(`all-app-${id}`,appName(id),() => commands.openApp(id),{icon:'apps'})),{
      onHold(focusKey) {
        const id = focusKey?.slice(key('all-app-').length);
        if (!apps[id]) return false;
        appOptions(id,undefined,list);
        return true;
      },
    });
  }
  function editCategories() {
    drawer('Edit categories','rows',undefined,view => [
      ...prefs.categories.filter(category => !prefs.channels[category.id]).map(category => row(`category-${category.id}`,category.title,() => categoryOptions(category,undefined,view),{
        icon:'rows',value:category.id === prefs.defaultCategory ? 'Default category' : category.visible ? undefined : 'Hidden',
      })),
      row('new-category','Add category',() => editText('New category','',title => {
        if (prefs.categories.some(category => category.title.toLowerCase() === title.toLowerCase())) return 'That category already exists.';
        const id = `custom-${Date.now().toString(36)}`;
        const category = {id,kind:'custom',title,visible:true,grid:false,sliding:false,showTitle:true,icon:'apps',size:'medium',sort:'custom',itemIds:[]};
        prefs.categories.push(category);
        changed(view);
        shell.back();
        view.refresh(`category-${id}`);
        categoryOptions(category,undefined,view);
      }),{icon:'plus'}),
    ]);
  }
  function categoryOptions(category, origin, list) {
    const refresh = (view) => changed(view,list);
    drawer(category.title,'rows',origin,view => {
      const toggle = (id,title,property,icon) => row(id,title,() => { category[property] = !category[property]; refresh(view); },{checked:Boolean(category[property]),icon});
      const title = row('category-title','Title',() => rename('Category title',category.title,value => { category.title = value; view.setTitle(value); },view,list),{icon:'edit',value:category.title});
      const icon = row('category-icon','Change icon',() => choose('Category icon','apps', [['apps','Apps'],['tv','TV'],['mobile','Mobile'],['play','Play'],['photo','Photo'],['music','Music'],['inputs','Inputs'],['none','None']],category.icon,value => {
        category.icon = value; refresh(view);
      }),{icon:'photo'});
      return [title,icon,
        ...(!prefs.channels[category.id] ? [toggle('category-visible','Visible','visible','check')] : []),
        toggle('category-grid','Grid','grid','apps'),
        category.grid
          ? row('category-cards-per-row','Cards per row',() => choose('Cards per row','apps',[['auto','Auto'],[1,'1'],[2,'2'],[3,'3']],category.cardsPerRow ?? 'auto',value => {
            category.cardsPerRow = value === 'auto' ? undefined : value;
            refresh(view);
          }),{icon:'apps',value:category.cardsPerRow ?? 'Auto'})
          : toggle('category-sliding','Sliding row','sliding','move'),
        toggle('category-show-title','Show title','showTitle','rows'),
        row('category-size','Size',() => choose('Size','apps',[['small','Small'],['medium','Medium'],['large','Large']],category.size,size => { category.size = size; refresh(view); }),{icon:'apps',value:category.size}),
        ...(isAppCategory(category) ? [row('category-sort','Sort',() => choose('Sort','rows',[['custom','Custom'],['name','Name']],category.sort,sort => { category.sort = sort; refresh(view); }),{icon:'rows',value:category.sort === 'name' ? 'Name' : 'Custom'})] : []),
        row('category-order','Move category',() => moveCategory(category,view,list),{icon:'move'}),
        row('category-default','Set as default category',() => { prefs.defaultCategory = category.id; refresh(view); },{icon:'check',value:category.id === prefs.defaultCategory ? 'Default category' : undefined}),
        ...(isAppCategory(category) ? [row('category-manage','Manage apps',() => manageApps(category),{icon:'apps'})] : []),
        ...(category.kind === 'custom' ? [row('category-delete','Remove category',() => drawer('Remove category','close',undefined,() => [
          notice(`${category.title} will be removed from Home. Its apps will not be removed.`),
          row('confirm-delete','Remove category',() => {
            prefs.categories.splice(prefs.categories.indexOf(category),1);
            if (prefs.hiddenCards) delete prefs.hiddenCards[category.id];
            if (prefs.defaultCategory === category.id) prefs.defaultCategory = 'tv';
            changed(list); shell.back(); shell.back();
          },{icon:'close'}),row('cancel-delete','Cancel',() => shell.back()),
        ],{initial:'cancel-delete'}),{icon:'close'})] : []),
      ];
    });
  }
  function moveCategory(category, editor, list) {
    drawer('Move category','move',undefined,view => {
      const index = prefs.categories.indexOf(category);
      const move = by => {
        prefs.categories.splice(index,1);
        prefs.categories.splice(index+by,0,category);
        changed(view,editor,list);
      };
      return [notice(`${category.title} · ${index+1} of ${prefs.categories.length}`),
        row('category-earlier','Move up',() => move(-1),{icon:'move',disabled:index === 0}),
        row('category-later','Move down',() => move(1),{icon:'move',disabled:index === prefs.categories.length-1})];
    });
  }
  function hiddenIn(category,id) {
    return prefs.hiddenCards?.[category.id]?.includes(id) ?? false;
  }
  function setHidden(category,id,hidden) {
    const records = prefs.hiddenCards ??= {};
    const existing = records[category.id] ?? [];
    if (hidden) {
      if (!existing.includes(id)) records[category.id] = [...existing,id];
    } else if (existing.includes(id)) {
      const rest = existing.filter(entry => entry !== id);
      if (rest.length) records[category.id] = rest;
      else delete records[category.id];
    }
  }
  function removePlacement(category,id) {
    const at = category.itemIds.indexOf(id);
    if (at >= 0) category.itemIds.splice(at,1);
    setHidden(category,id,false);
  }
  function manageApps(category,origin) {
    if (category.kind !== 'custom') {
      drawer(`Manage apps · ${category.title}`,'apps',origin,view => [
        notice('These apps belong to this stock category. To change which apps appear together, create a custom category.'),
        ...Object.keys(apps).filter(id => apps[id].kind === category.kind).map(id => row(`stock-${id}`,appName(id),() => appOptions(id,undefined,view),{icon:'apps',value:'Original category'})),
      ]);
      return;
    }
    drawer(`Manage apps · ${category.title}`,'apps',origin,view => Object.keys(apps).map(id => row(`manage-${id}`,appName(id),() => {
      if (category.itemIds.includes(id)) removePlacement(category,id);
      else category.itemIds.push(id);
      changed(view);
    },{icon:'apps',checked:category.itemIds.includes(id)})));
  }
  function appOptions(id,origin,list) {
    const related = Object.values(providers).filter(provider => provider.appId === id);
    const category = prefs.categories.find(category => category.id === origin?.shelfId);
    drawer(appName(id),'apps',origin,view => [
      row('app-open','Open',() => commands.openApp(id),{icon:'play'}),
      ...(category && isAppCategory(category) && category.itemIds.filter(id => !hiddenIn(category,id)).length > 1 && category.sort !== 'name'
        ? [row('app-move','Reorder',() => home.reorder(origin),{icon:'move'})] : []),
      ...(category && isAppCategory(category) ? [row('app-hide','Hide',() => {
        setHidden(category,id,true);
        changed();
        shell.back();
      },{icon:'close'})] : []),
      row('app-add','Add to…',() => placeApp(id,category,false),{icon:'plus'}),
      ...(category && isAppCategory(category)
        ? [row('app-relocate','Move to…',() => placeApp(id,category,true),{icon:'move'})] : []),
      ...(prefs.categories.some(shelf => hiddenIn(shelf,id))
        ? [row('app-show','Show in…',() => showPlacements(id,view),{icon:'check'})] : []),
      ...(related.length ? [row('app-channels','Channels',() => editChannels(id),{icon:'channels'})] : []),
      row('app-label','Rename',() => rename('App label',appName(id),value => { prefs.appLabels[id] = value; view.setTitle(value); },view,list),{icon:'edit',value:appName(id)}),
      row('app-lock','Require local PIN',() => toggleLock(id,view),{icon:'lock',checked:isLocked(id)}),
    ]);
  }
  function placeApp(id,from,moving) {
    const title = moving ? 'Move to…' : 'Add to…';
    drawer(title,moving ? 'move' : 'plus',undefined,() => {
      const destinations = prefs.categories.filter(category => category.kind === 'custom' && category !== from
        && (moving || !category.itemIds.includes(id) || hiddenIn(category,id)));
      if (!destinations.length) return [notice('No available custom category. Use Edit categories to create one.')];
      return destinations.map(category => row(`place-${category.id}`,category.title,() => {
        if (!category.itemIds.includes(id)) category.itemIds.push(id);
        setHidden(category,id,false);
        if (moving) {
          if (from.kind === 'custom') removePlacement(from,id);
          else setHidden(from,id,true);
        }
        changed();
        shell.back();
        if (moving) shell.back();
      },{icon:moving ? 'move' : 'plus'}));
    });
  }
  function showPlacements(id,context) {
    drawer('Show in…','check',undefined,view => {
      const placements = prefs.categories.filter(category => hiddenIn(category,id));
      return placements.length ? placements.map(category => row(`unhide-${category.id}`,category.title,() => {
        setHidden(category,id,false);
        changed(context);
        if (placements.length === 1) shell.back();
        else view.refresh();
      },{icon:'check'})) : [notice('No hidden placements')];
    });
  }
  function editChannels(appId) {
    const list = appId ? prefs.categories.filter(c => c.kind === 'provider' && providers[c.id]?.appId === appId)
      : prefs.categories.filter(c => ['provider','watch-next'].includes(c.kind));
    drawer(appId ? `${appName(appId)} channels` : 'Edit channels','channels',undefined,view => list.map(({id,title}) => row(`channel-${id}`,title,() => channelOptions(id,view),{
      icon:'channels',value:prefs.channels[id]?.visible === false ? 'Hidden' : undefined,
    })));
  }
  function channelOptions(id,list) {
    const config = prefs.channels[id];
    const watch = id === 'watch-next';
    drawer(sectionName(id),'channels',undefined,view => [
      row('channel-visible','Visible',() => { config.visible = config.visible === false; changed(view,list); },{icon:'check',checked:config.visible !== false}),
      row('channel-layout','Row layout',() => categoryOptions(prefs.categories.find(category => category.id === id),undefined,list),{icon:'rows'}),
      ...(watch ? [...new Set(Object.values(providers).map(provider => provider.appId))].map(appId => row(
        `watch-limit-${appId}`,appName(appId),() => {
          const maximum = Math.max(...Object.values(providers).filter(provider => provider.appId === appId).map(provider => provider.filmIds.length));
          const limits = [['all','All'],...Array.from({length:maximum},(_,i) => [i+1,String(i+1)])];
          choose('Programs per app','rows',limits,prefs.watchNextPerApp[appId] ?? 'all',next => {
            if (next === 'all') delete prefs.watchNextPerApp[appId];
            else prefs.watchNextPerApp[appId] = next;
            changed(view,list);
          });
        },{icon:'rows',value:`Programs per app: ${prefs.watchNextPerApp[appId] ?? 'All'}`},
      )) : [row('channel-limit','Programs per channel',() => {
        const maximum = providers[id].filmIds.length;
        choose('Programs per channel','rows',Array.from({length:maximum},(_,i) => [i+1,String(i+1)]),config.limit,next => {
          config.limit = next;
          changed(view,list);
        });
      },{icon:'rows',value:config.limit})]),
    ]);
  }
  function programOptions(origin) {
    const film = films[origin.itemId];
    const provider = providers[origin.providerId];
    drawer(film.title,'channels',origin,() => {
      const figure = node('figure','projectivy-program');
      const img = node('img','');
      img.src = film.art; img.alt = '';
      figure.append(img);
      const description = film.description ?? film.synopsis;
      if (description) figure.append(node('figcaption','',description));
      const resume = origin.kind === 'resume';
      return [figure, ...(provider ? [notice(provider.title ?? appName(provider.appId))] : []),
        row('program-open',resume ? 'Resume' : 'Play',() => {
          if (resume) commands.resumeFilm(origin.itemId, undefined, {play: true});
          else commands.openProgram(origin.itemId,origin.providerId);
        },{icon:'play'})];
    });
  }
  function openContext(origin) {
    const category = prefs.categories.find(item => item.id === origin.shelfId);
    switch (origin.kind) {
      case 'category': return categoryOptions(category,origin);
      case 'manage': return manageApps(category,origin);
      case 'app': return appOptions(origin.itemId,origin);
      case 'input': return inputOptions(origin.itemId,origin);
      case 'program': case 'resume': return programOptions(origin);
      case 'now-playing': return commands.openNowPlayingContext(origin);
    }
  }
  function openNotifications(origin) {
    function dismiss(id,view) {
      notifications.delete(id);
      home.render();
      view.refresh();
    }
    const view = drawer('Notifications','bell',origin,current => [
      ...[...notifications].map(([id,[title,message]]) => {
        const item = row(`notice-${id}`,title,() => dismiss(id,current),{icon:'bell',value:message});
        item.setAttribute('aria-label',`Dismiss ${title}: ${message}`);
        return item;
      }),
      ...(notifications.size ? [row('clear-notices','Clear all',() => { notifications.clear(); home.render(); current.refresh(); },{icon:'close'})]
        : [notice('No notifications')]),
    ],{onMove(direction) {
      if (!['left','right'].includes(direction)) return false;
      const focusKey = shell.keyOf(document.activeElement);
      if (!focusKey?.startsWith(key('notice-'))) return false;
      dismiss(focusKey.slice(key('notice-').length),view);
      return true;
    }});
  }
  function openInputs(origin) {
    const list = drawer('Inputs','inputs',origin,() => Object.entries(inputs).map(([id,input]) => row(`input-${id}`,inputName(id),() => openInput(id),{
      icon:'inputs',value:input.connected ? 'Connected' : 'No signal',
    })),{onHold(focusKey) {
      const id = focusKey?.slice(key('input-').length);
      if (!inputs[id]) return false;
      inputOptions(id,undefined,list);
      return true;
    }});
  }
  function inputOptions(id,origin,list) {
    drawer(inputName(id),'inputs',origin,view => [
      row('open-input','Switch input',() => openInput(id),{icon:'inputs'}),
      row('input-label','Rename input',() => rename('Input name',inputName(id),value => { prefs.inputLabels[id] = value; view.setTitle(value); },view,list),{icon:'edit',value:inputName(id)}),
      row('input-lock','Require local PIN',() => toggleLock(id,view),{icon:'lock',checked:isLocked(id)}),
    ]);
  }
  function openInput(id,origin) {
    return withTargetAccess(id,origin,() => {
      const input = inputs[id];
      const root = node('section','projectivy-input-scene');
      root.setAttribute('aria-label',inputName(id));
      const title = node('h1','projectivy-input-name',inputName(id));
      let video;
      if (input.connected) {
        video = node('video','projectivy-input-video');
        video.src = films[input.filmId].src;
        video.muted = true; video.autoplay = !host.embedded; video.playsInline = true; video.loop = true;
        root.append(video,node('p','projectivy-input-source','Local signal fixture'));
        video.addEventListener('error',() => root.append(node('p','projectivy-no-signal','Local signal unavailable')));
      } else root.append(node('p','projectivy-no-signal','No signal'));
      root.append(title);
      let initialKey;
      if (host.embedded) {
        const control = (id, label, action) => {
          const button = node('button', `app-button projectivy-input-${id}`, label);
          button.type = 'button';
          button.dataset.focusKey = key(`input-${id}`);
          button.addEventListener('click', () => { shell.focus(button); action(); });
          root.append(button);
          return button;
        };
        const back = control('back', '‹ Back', shell.back);
        initialKey = shell.keyOf(back);
        if (video) {
          const toggle = control('play', 'Play', () => {
            if (!host.canPlay()) return;
            if (video.paused) video.play().catch(() => update());
            else video.pause();
          });
          function update() { toggle.textContent = video.paused ? 'Play' : 'Pause'; }
          video.addEventListener('play', update);
          video.addEventListener('pause', update);
          initialKey = shell.keyOf(toggle);
        }
      }
      const pause = () => video?.pause();
      shell.push({root,kind:'input',originKey:origin,initialKey,onClose:pause,onHostSuspend:pause});
    });
  }
  const isLocked = id => prefs.access.lockedTargets.includes(id);
  function toggleLock(id,view) {
    const targets = prefs.access.lockedTargets;
    if (isLocked(id)) targets.splice(targets.indexOf(id),1);
    else targets.push(id);
    changed(view);
  }
  function withTargetAccess(id,origin,launch) {
    if (!isLocked(id)) return launch();
    editText(`Unlock ${targetName(id)}`,'',entered => {
      if (entered !== prefs.access.pin) return 'Incorrect PIN. Try again.';
      shell.back(); launch();
    },{pin:true,submit:'Unlock',note:'This PIN only protects local launcher items.',origin});
  }
  function parentalControls() {
    drawer('Parental Control','lock',undefined,view => [
      notice('Local access only. The initial exercise PIN is 1234; this does not change Android parental controls.'),
      row('change-pin','Change PIN',() => editText('Change local PIN','',entered => {
        prefs.access.pin = entered; changed(view); shell.back();
      },{pin:true}),{icon:'edit'}),
      ...[...Object.keys(apps),...Object.keys(inputs)].map(id => row(`lock-${id}`,targetName(id),() => toggleLock(id,view),{icon:'lock',checked:isLocked(id)})),
    ]);
  }
  function wakeLabel({kind,id}) { return kind === 'home' ? 'Home' : targetName(id); }
  function general() {
    drawer('General','gear',undefined,view => [
      row('default-category','Default category',() => {
        choose('Default category','rows',prefs.categories.map(category => [category.id,category.title]),prefs.defaultCategory,id => {
          prefs.defaultCategory = id;
          changed(view);
        });
      },{icon:'rows',value:sectionName(prefs.defaultCategory)}),
      notice('Home opens at the configured category. If that category is hidden or empty, the first available category is used.'),
      notice('Default Android launcher: this browser study cannot change the device launcher.'),
    ]);
  }
  function power() {
    drawer('Power','play',undefined,view => [
      row('wake-target','Upon resuming from standby',() => {
        const targets = [{kind:'home'},...Object.keys(apps).map(id => ({kind:'app',id})),...Object.keys(inputs).map(id => ({kind:'input',id}))];
        const selected = targets.findIndex(({kind,id}) => kind === prefs.wakeTarget.kind && id === prefs.wakeTarget.id);
        choose('Local wake target','play',targets.map((target,i) => [i,wakeLabel(target)]),selected,index => { prefs.wakeTarget = targets[index]; changed(view); });
      },{icon:'play',value:wakeLabel(prefs.wakeTarget)}),
      row('wake-now','Simulate wake',wake,{icon:'play',value:'Run the configured target in this study'}),
    ]);
  }
  const shortcuts = [['inputs','Open inputs'],['settings','Open settings'],['wake','Simulate wake']];
  function accessibility() {
    drawer('Accessibility service','gear',undefined,() => [
      notice('This browser study cannot request or enable Android accessibility permissions. Its remote shortcuts work only while the study has focus.'),
      row('accessible-remote','Remote Control',remoteControl,{icon:'inputs'}),
    ]);
  }
  function remoteControl() {
    drawer('Remote Control','inputs',undefined,view => [
      row('remote-action','Remote shortcut · F2',() => choose('Remote shortcut · F2','inputs',shortcuts,prefs.remote.action,value => {
        prefs.remote.action = value; changed(view);
      }),{icon:'inputs',value:shortcuts.find(([id]) => id === prefs.remote.action)?.[1]}),
    ]);
  }
  function wake() {
    shell.home();
    const {kind,id} = prefs.wakeTarget;
    if (kind === 'app') commands.openApp(id);
    else if (kind === 'input') openInput(id);
    else home.reset();
  }
  function remoteShortcut() {
    if (prefs.remote.action === 'wake') return wake();
    if (prefs.remote.action === 'settings') return openSettings();
    return openInputs();
  }
  Object.assign(commands,{openSettings,openNotifications,openContext,openInput,openInputs,notificationCount:() => notifications.size,remoteShortcut,withTargetAccess});
})();
