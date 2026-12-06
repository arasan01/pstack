(() => {
  'use strict';
  const CellBook = window.CellBook;
  const model = CellBook.model;
  const $ = id => document.getElementById(id);
  const elements = Object.fromEntries(['files','worksheet','sidebar','panel','ribbon'].map(id => [id,$(id)]));
  const state = {bookId:null, tab:'Home', fileView:'Home', contextTab:null, commandSearch:''};
  const tabs = {Home:'H',Insert:'N',Draw:'J', 'Page Layout':'P',Formulas:'M',Data:'A',Review:'R',View:'W',Help:'Y'};
  const tabByBook = new Map(), contextByBook = new Map();
  const contextNames=name=>name==='Chart Design' ? [name,'Format'] : name==='PivotTable Analyze' ? [name,'Design'] : name ? [name] : [];
  let collapsed=false, keyTips=0, keyPrefix='';
  let tipTargets=new Map();
  const div = (className, text) => { const e=document.createElement('div'); e.className=className; if (text != null) e.textContent=text; return e; };
  function button(label, action, {icon,big,title,disabled,pressed,className,short,key}={}) {
    const b=document.createElement('button'); b.type='button'; b.className=`ribbon-button${big?' big':''}${className?` ${className}`:''}`;
    if (icon) {
      const visual=div('ribbon-icon'); visual.setAttribute('aria-hidden','true');
      if (typeof icon === 'string') visual.textContent=icon; else visual.append(icon);
      b.setAttribute('aria-label',label);
      b.append(visual);
    }
    if (short !== undefined) { b.setAttribute('aria-label',label); if (short) b.append(short); }
    else b.append(label);
    if (key) b.dataset.key=key;
    if (title || short !== undefined) b.title=title ?? label;
    if (pressed !== undefined) b.setAttribute('aria-pressed',String(Boolean(pressed)));
    b.disabled=Boolean(disabled); b.addEventListener('click',action); return b;
  }
  function group(name, children) {
    const el=div('ribbon-group'), items=div('ribbon-items');
    const append = (dest, child) => {
      if (!child) return;
      if (Array.isArray(child)) { const column=div('ribbon-col'); child.forEach(el => append(column,el)); dest.append(column); }
      else dest.append(child);
    };
    (Array.isArray(children) ? children : [children]).forEach(child => append(items,child));
    el.append(items,div('ribbon-group-name',name)); return el;
  }
  function say(message) { $('announcement').textContent=message; }
  function refresh() {
    const book=model.book();
    const changedBook = (book?.id ?? null) !== state.bookId;
    if (changedBook) {
      if (state.bookId) { tabByBook.set(state.bookId,state.tab); contextByBook.set(state.bookId,state.contextTab); }
      state.bookId=book?.id ?? null;
      state.tab=tabByBook.get(state.bookId) ?? 'Home';
      state.contextTab=contextByBook.get(state.bookId) ?? null;
    }
    const files=state.fileView != null || !book;
    $('workbook-chrome').hidden=files;
    elements.files.hidden=!files;
    $('studio-work').hidden=files;
    if (files) { documents.render(); return; }
    const title=$('workbook-title');
    title.textContent=book.title + (book.version === book.savedVersion ? '' : ' •') + ' ▾';
    title.title=book.title;
    title.setAttribute('aria-label',`${book.title}${book.version === book.savedVersion ? '' : ', unsaved changes'} — Switch Windows`);
    worksheet.render();
    analysis.render?.();
    refreshRibbon();
    if (changedBook) worksheet.restore?.();
  }
  function refreshRibbon() {
    if (state.fileView != null || !model.book()) return;
    const tabList=$('tabs'), oldLeft=tabList.scrollLeft, oldRibbonLeft=elements.ribbon.scrollLeft;
    const active=document.activeElement;
    const activeTab=active?.dataset.ribbonTab;
    const oldLabel=elements.ribbon.contains(active) ? commandName(active) : null;
    const names=Object.keys(tabs);
    names.push(...contextNames(state.contextTab));
    if (!names.includes(state.tab)) state.tab='Home';
    tabList.replaceChildren(...names.map((name,i) => {
      const b=button(name,() => tab(name),{className:tabs[name] ? '' : 'context',key:tabs[name]});
      b.classList.remove('ribbon-button');
      b.id=`tab${i}`;
      b.dataset.ribbonTab=name; b.setAttribute('role','tab');
      b.setAttribute('aria-controls','ribbon'); b.tabIndex=name===state.tab?0:-1;
      b.setAttribute('aria-selected',String(name===state.tab));
      b.addEventListener('keydown',e=>{
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next=e.key==='Home'?0:e.key==='End'?names.length-1:(i+names.length+(e.key==='ArrowLeft'?-1:1))%names.length;
        tab(names[next],true);
      });
      return b;
    }));
    const selected=tabList.querySelector('[aria-selected="true"]');
    elements.ribbon.setAttribute('aria-labelledby',selected.id);
    const content=(state.tab==='Home'||state.tab==='Formulas' ? worksheet : analysis).ribbon(state.tab);
    elements.ribbon.replaceChildren(...(Array.isArray(content) ? content : content ? [content] : []));
    tabList.scrollLeft=oldLeft;
    elements.ribbon.scrollLeft=oldRibbonLeft;
    updateTabScroll();
    if (activeTab === state.tab) selected.focus({preventScroll:true});
    else if (oldLabel) {
      const controls=[...elements.ribbon.querySelectorAll('button:not(:disabled),select:not(:disabled)')];
      const replacement=controls.find(control=>commandName(control)===oldLabel);
      if (replacement) replacement.focus({preventScroll:true});
      else if (state.tab==='Formulas' && (oldLabel==='Remove Arrows' || oldLabel==='Remove Arrows Options')) {
        // After the last arrow is removed, return to Trace Precedents to repeat the audit.
        // Excel's reference shows how to clear arrows, but does not show where keyboard focus goes.
        controls.find(control=>commandName(control)==='Trace Precedents')?.focus();
      }
    }
    keyTipBadges();
  }
  function tab(name, focus=false) {
    state.tab=name;
    if (collapsed) setRibbon(false);
    refreshRibbon();
    elements.ribbon.scrollLeft=0;
    const selected=$('tabs').querySelector('[aria-selected="true"]');
    selected?.scrollIntoView({block:'nearest',inline:'nearest'});
    if (focus) selected?.focus({preventScroll:true});
  }
  function view(name) {
    const prior=state.fileView;
    state.fileView=name;
    toggleWorkbookMenu(false);
    hideSearch();
    refresh();
    if (name == null && prior != null) worksheet.restore?.();
  }
  function context(name) {
    if (state.contextTab===name) return;
    state.contextTab=name;
    if (state.tab && !tabs[state.tab] && !contextNames(name).includes(state.tab)) state.tab='Home';
    refreshRibbon();
  }
  function setRibbon(next) {
    collapsed=next;
    elements.ribbon.hidden=collapsed;
    $('workbook-chrome').classList.toggle('collapsed',collapsed);
    $('ribbon-toggle').textContent=collapsed?'⌄':'⌃';
    $('ribbon-toggle').setAttribute('aria-label',collapsed?'Expand ribbon':'Collapse ribbon');
    $('ribbon-toggle').setAttribute('aria-expanded',String(!collapsed));
  }
  function toggleWorkbookMenu(open) {
    const menu=$('workbook-menu'); menu.hidden=!open;
    $('workbook-title').setAttribute('aria-expanded',String(open));
    if (!open) return;
    const input=document.createElement('input'); input.type='search'; input.placeholder='Find an open workbook';
    input.setAttribute('aria-label','Find an open workbook');
    const list=div('workbook-menu-list');
    list.setAttribute('role','menu');
    const render=()=>{
      const query=input.value.trim().toLowerCase();
      const data=model.books().filter(b=>b.title.toLowerCase().includes(query)).map(b => [
        b.title,() => { model.open(b.id); view(null); worksheet.restore?.(); }, b===model.book(),
      ]);
      data.push(['Open…',() => view('Open'),false]);
      list.replaceChildren(...data.map(([label,action,current]) => {
        const b=button(label,action); b.setAttribute('role','menuitem');
        if (current) b.setAttribute('aria-current','true');
        return b;
      }));
    };
    input.addEventListener('input',render);
    input.addEventListener('keydown',e=>{ if (e.key==='Enter') { e.preventDefault(); list.querySelector('button')?.click(); } });
    menu.replaceChildren(input,list);
    render();
    input.focus();
  }
  function history(dir) {
    if (model.sheet()?.draft) { say('Finish the cell edit before changing workbook history.'); return; }
    const label = model[dir]();
    if (label) { refresh(); worksheet.restore?.(); say(`${dir==='undo'?'Undid':'Redid'} ${label}`); }
    else say(dir==='undo'?'Nothing to undo':'Nothing to redo');
  }
  function currentSave() {
    return documents.save();
  }
  function hideSearch() { $('commands').hidden=true; $('command-search').setAttribute('aria-expanded','false'); }
  const commandName = b => (b.getAttribute('aria-label') ?? b.textContent).trim();
  const crossTab = {
    'Trace Precedents':'Formulas','Trace Dependents':'Formulas','Remove Arrows':'Formulas',
    'Data Validation':'Data','Filter':'Data','Sort':'Data','Freeze Panes':'View','Zoom':'View',
    'PivotTable':'Insert','Table':'Insert','Recommended Charts':'Insert','New Comment':'Review',
    'Orientation':'Page Layout','Find & Select':'Home','Format Cells':'Home',
  };
  function runRibbonCommand(name,ribbonTab) {
    tab(ribbonTab,true);
    const controls=[...elements.ribbon.querySelectorAll('button:not(:disabled)')];
    const target=controls.find(control=>commandName(control)===name) ?? controls.find(control=>commandName(control).startsWith(name));
    if (target) target.click();
    else say(`${ribbonTab} ribbon is open. Commands apply to the current worksheet selection.`);
  }
  function search() {
    const text=$('command-search').value.trim().toLowerCase();
    state.commandSearch=text;
    const items=new Map(Object.keys(tabs).map(name => [`${name} tab`,() => tab(name,true)]));
    for (const [name,ribbonTab] of Object.entries(crossTab)) items.set(name,()=>runRibbonCommand(name,ribbonTab));
    for (const b of elements.ribbon.querySelectorAll('button:not(:disabled)')) {
      const name=commandName(b);
      if (name) items.set(name,() => b.click());
    }
    for (const [label,run] of [['Save',currentSave],['Open a workbook',()=>view('Open')],['Print preview',()=>view('Print')]]) items.set(label,run);
    if (text && analysis.helpSearch) items.set(`Get help on ${text}`,()=>analysis.helpSearch(text));
    const matches=[...items].filter(([name])=>name.toLowerCase().includes(text)).slice(0,10);
    const target=$('commands');
    target.replaceChildren(...matches.map(([label,action]) => button(label,() => { hideSearch(); action(); })));
    if (!matches.length) { const empty=document.createElement('p'); empty.textContent='No matching commands'; target.append(empty); }
    target.hidden=false; $('command-search').setAttribute('aria-expanded','true');
  }
  const homeKeys={
    Paste:'V',Cut:'X',Copy:'C','Format Painter':'FP',Font:'FF','Font Size':'FS',Bold:'1',Italic:'2',Underline:'3',
    Borders:'B','Fill Color':'H','Font Color':'FC','Wrap Text':'W','Merge & Center':'M','Number Format':'N',
    'Conditional Formatting':'L','Format as Table':'T','Cell Styles':'J',Insert:'I',Delete:'D',Format:'O',
    AutoSum:'U',Fill:'FI',Clear:'E','Sort & Filter':'S','Find & Select':'FD',
  };
  const formulaKeys={'Trace Precedents':'P','Trace Dependents':'D','Remove Arrows':'AA','Show Formulas':'H','Error Checking':'K','Evaluate Formula':'V','Watch Window':'W'};
  const tipLayer=div('keytip-layer');
  tipLayer.setAttribute('aria-hidden','true');
  $('workbook-chrome').append(tipLayer);
  function keyTipBadges() {
    tipLayer.replaceChildren();
    tipTargets=new Map();
    if (!keyTips || state.fileView) return;
    if (keyTips===1) {
      tipTargets.set('F',$('file-button'));
      for (const trigger of document.querySelectorAll('#tabs [data-key]')) tipTargets.set(trigger.dataset.key,trigger);
    } else {
      const native=state.tab==='Home' ? homeKeys : state.tab==='Formulas' ? formulaKeys : {};
      let next=1;
      for (const trigger of elements.ribbon.querySelectorAll('button:not(:disabled),select:not(:disabled)')) {
        if (!trigger.getClientRects().length) continue;
        const name=trigger.getAttribute('aria-label') ?? trigger.title ?? trigger.textContent.trim();
        const code=native[name] ?? `Z${String(next++).padStart(2,'0')}`;
        tipTargets.set(code,trigger);
      }
    }
    const chrome=$('workbook-chrome').getBoundingClientRect();
    for (const [code,trigger] of tipTargets) {
      if (!code.startsWith(keyPrefix)) continue;
      const rect=trigger.getBoundingClientRect();
      const clip=trigger.closest('#tabs,#ribbon')?.getBoundingClientRect() ?? chrome;
      const mid=rect.left+rect.width/2;
      if (mid<clip.left || mid>clip.right) continue;
      const badge=div('keytip',code);
      badge.style.left=`${mid-chrome.left}px`;
      badge.style.top=`${rect.bottom-chrome.top-10}px`;
      tipLayer.append(badge);
    }
  }
  function setKeyTips(stage) {
    keyTips=stage;
    keyPrefix='';
    keyTipBadges();
  }
  function useKeyTip(key) {
    if (keyTips===1) {
      const target=tipTargets.get(key.toUpperCase());
      if (!target) { setKeyTips(0); return false; }
      if (key==='f') { setKeyTips(0); view('Home'); }
      else { keyTips=2; keyPrefix=''; tab(target.dataset.ribbonTab,true); }
      return true;
    }
    keyPrefix+=key.toUpperCase();
    const target=tipTargets.get(keyPrefix);
    if (target) {
      setKeyTips(0);
      target.focus();
      if (target.tagName!=='SELECT') target.click();
      else if (window.parent===window) target.showPicker?.();
    } else if ([...tipTargets.keys()].some(code=>code.startsWith(keyPrefix))) keyTipBadges();
    else setKeyTips(2);
    return true;
  }
  const api={elements,state,model,root:document.body,button,group,say,refresh,ribbon:refreshRibbon,view,tab,context,quickSave:currentSave,switchWindow:()=>toggleWorkbookMenu(true)};
  const documents=CellBook.documents(api), worksheet=CellBook.worksheet(api), analysis=CellBook.analysis(api);
  Object.assign(api,{filesUI:documents,sheetUI:worksheet,analysisUI:analysis});
  function toolbarIcon(shape) {
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 20 20');
    svg.setAttribute('width','17'); svg.setAttribute('height','17');
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',shape); path.setAttribute('fill','none'); path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width','1.25'); path.setAttribute('stroke-linecap','round'); path.setAttribute('stroke-linejoin','round');
    svg.append(path);
    return svg;
  }
  $('quick-access').append(
    button('Save',currentSave,{short:'',icon:toolbarIcon('M3 3h11l3 3v11H3zM6 3v5h7V3M6 17v-6h8v6'),title:'Save (Ctrl+S)'}),
    button('Undo',()=>history('undo'),{short:'',icon:toolbarIcon('M8 4 4 8l4 4M4 8h7a4 4 0 1 1 0 8'),title:'Undo (Ctrl+Z)'}),
    button('Redo',()=>history('redo'),{short:'',icon:toolbarIcon('m12 4 4 4-4 4m4-4H9a4 4 0 1 0 0 8'),title:'Redo (Ctrl+Y)'}),
  );
  $('collaboration').append(button('Comments',()=>{ analysis.comments?.(); },{className:'comment-button'}),button('Share',()=>view('Share'),{className:'share'}));
  $('file-button').addEventListener('click',()=>view('Home'));
  $('workbook-title').addEventListener('click',()=>toggleWorkbookMenu($('workbook-menu').hidden));
  $('ribbon-toggle').addEventListener('click',()=>setRibbon(!collapsed));
  $('command-search').addEventListener('input',search);
  const ribbonTabs=$('tabs'), previousTabs=$('previous-tabs'), nextTabs=$('next-tabs');
  function updateTabScroll() {
    const fullWidth=ribbonTabs.clientWidth + (previousTabs.hidden ? 0 : previousTabs.offsetWidth+nextTabs.offsetWidth+8);
    const overflow=ribbonTabs.scrollWidth>fullWidth+1;
    previousTabs.hidden=nextTabs.hidden=!overflow;
    previousTabs.disabled=ribbonTabs.scrollLeft<=1;
    nextTabs.disabled=ribbonTabs.scrollLeft+ribbonTabs.clientWidth>=ribbonTabs.scrollWidth-1;
  }
  const shiftTabs=direction=>ribbonTabs.scrollBy({left:direction*Math.max(70,Math.round(ribbonTabs.clientWidth*0.65)),behavior:'instant'});
  previousTabs.addEventListener('click',()=>shiftTabs(-1));
  nextTabs.addEventListener('click',()=>shiftTabs(1));
  ribbonTabs.addEventListener('scroll',()=>{updateTabScroll();if(keyTips)keyTipBadges();},{passive:true});
  elements.ribbon.addEventListener('scroll',()=>{if(keyTips)keyTipBadges();},{passive:true});
  const tabSizing=new ResizeObserver(()=>{updateTabScroll();if(keyTips)keyTipBadges();});
  tabSizing.observe($('tabs-bar'));
  $('command-search').addEventListener('focus',search);
  $('command-search-wrap').addEventListener('keydown',e=>{
    if (e.key==='Escape') { e.stopPropagation(); hideSearch(); worksheet.restore?.(); }
    else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      const entries=[...$('commands').querySelectorAll('button')];
      if (!entries.length || $('commands').hidden) return;
      e.preventDefault(); const i=entries.indexOf(document.activeElement);
      entries[(i<0?(e.key==='ArrowDown'?0:entries.length-1):(i+entries.length+(e.key==='ArrowDown'?1:-1))%entries.length)].focus();
    } else if (e.key==='Enter' && e.target===$('command-search')) { e.preventDefault(); $('commands').querySelector('button')?.click(); }
  });
  document.addEventListener('pointerdown',e=>{
    if (keyTips) setKeyTips(0);
    if (!e.target.closest('#command-search-wrap')) hideSearch();
    if (!e.target.closest('#workbook-menu,#workbook-title')) toggleWorkbookMenu(false);
  });
  $('workbook-menu').addEventListener('keydown',e=>{
    if (e.key==='Escape') { e.stopPropagation(); toggleWorkbookMenu(false); $('workbook-title').focus(); }
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {
      const entries=[...$('workbook-menu').querySelectorAll('button')]; e.preventDefault();
      const from=entries.indexOf(e.target);
      entries[from<0?(e.key==='ArrowDown'?0:entries.length-1):(from+entries.length+(e.key==='ArrowDown'?1:-1))%entries.length]?.focus();
    }
  });
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing) return;
    const key=e.key.toLowerCase(), ctrl=e.ctrlKey||e.metaKey;
    if (document.querySelector('dialog[open]')) {
      if (ctrl && ['n','o','s','p','w','tab'].includes(key)) e.preventDefault();
      return;
    }
    if (key==='alt' && !ctrl && !e.repeat && !state.fileView) { setKeyTips(keyTips ? 0 : 1); return; }
    if (key==='escape' && keyTips) { e.preventDefault(); setKeyTips(keyTips===2 ? 1 : 0); return; }
    if (e.altKey && key==='q' && !state.fileView) { e.preventDefault(); setKeyTips(0); $('command-search').focus(); $('command-search').select(); return; }
    if (e.altKey && key==='f') { e.preventDefault(); setKeyTips(0); view('Home'); return; }
    if (keyTips && !ctrl && /^[a-z0-9]$/i.test(key) && useKeyTip(key)) { e.preventDefault(); return; }
    if (key==='tab' && keyTips) setKeyTips(0);
    if (ctrl && ['n','o','s','p','w'].includes(key)) {
      e.preventDefault();
      if (key==='n') { model.create(); view(null); }
      else if (key==='s') e.shiftKey ? documents.saveAs() : currentSave();
      else if (key==='w' && model.book()) documents.close?.();
      else if (key==='o' || key==='p') view(key==='o'?'Open':'Print');
      return;
    }
    if (ctrl && key==='f1' && !state.fileView) { e.preventDefault(); setRibbon(!collapsed); return; }
    if (ctrl && key==='tab' && !state.fileView && model.books().length > 1) {
      e.preventDefault();
      const list=model.books(); model.open(list[(list.findIndex(b=>b===model.book())+list.length+(e.shiftKey?-1:1))%list.length].id); view(null); return;
    }
    if (state.fileView) {
      if (documents.key?.(e)) return;
      if (key==='escape' && model.book() && !elements.panel.querySelector('[open]')) { e.preventDefault(); view(null); }
      return;
    }
    if (analysis.key?.(e) || worksheet.key?.(e)) return;
    if (ctrl && (key==='z'||key==='y') && !e.target.closest('input,textarea,[contenteditable]')) { e.preventDefault(); history(key==='y'||e.shiftKey?'redo':'undo'); }
  });
  setRibbon(false);
  refresh();
  if (window.parent===window || location.protocol!=='file:') return;
  const params=new URLSearchParams(location.search);
  if (params.get('studio')!=='1' || !params.get('instance')) return;

  const bridge=document.createElement('script');
  bridge.src='../../studio/app-bridge.js';
  bridge.addEventListener('load',()=>{
    window.StudioApp?.connect({id:'cell-book',onState({active,visible}) {
      document.body.classList.toggle('studio-inactive',!active);
      document.body.classList.toggle('studio-hidden',!visible);
      if (!active) { hideSearch(); toggleWorkbookMenu(false); setKeyTips(0); }
    }});
  },{once:true});
  document.head.append(bridge);
})();
