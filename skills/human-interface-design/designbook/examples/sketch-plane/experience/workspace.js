(() => {
  'use strict';
  const {createSession,layerNames,captureView}=window.SketchDrawings;
  const model=window.SketchModel;
  const byId=id=>document.getElementById(id);
  const ribbon=byId('ribbon'), modelingRibbon=window.SketchModelingRibbon.mount(ribbon);
  const session=createSession(), input=byId('command-input'), dialog=byId('workspace-dialog');
  const getDrawing=()=>session.active;
  const prompt=byId('prompt'), historyLine=byId('history'), suggestions=byId('suggestions');
  const layerSelect=byId('current-layer');
  let noticeTimer, inputCandidate=0, lastDoc=null;
  const names={PRESSPULL:'presspull',EXTRUDE:'extrude',BOX:'box',DIM:'dim',DIMLINEAR:'dim',DIST:'distance',MEASUREGEOM:'distance',PROPERTIES:'properties',PROP:'properties',LAYER:'layers','3DORBIT':'orbit',PAN:'pan','ZOOM E':'extents',UNDO:'undo',U:'undo',REDO:'redo',GRID:'grid',UCSICON:'ucs',OSNAP:'snap',NEW:'new',OPEN:'open',QSAVE:'save',SAVE:'save',SAVEAS:'saveas',CLOSE:'close',DRAWINGRECOVERY:'recover',MODEL:'model',LAYOUT:'layout',PAGESETUP:'pagesetup',PLOT:'plot',PREVIEW:'preview',MVIEW:'viewport'};
  Object.assign(names,{SECTIONPLANE:'section',PLANESURF:'planarsurface',XEDGES:'extractedges',PERSPECTIVE:'perspective',VIEW:'named-view'});
  const numeric = raw => {
    const text=raw.trim().replace(/\s*mm$/i,'').replace(',','.');
    return /^[+-]?(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(text)?Number(text):NaN;
  };
  const viewport=window.SketchViewport.mount({
    getDrawing,getData,onSelect,onPoint,onPlacement,onGesture,onDistancePreview,onDistanceCommit,onVisualStyle,
    onCoordinates:value=>byId('coordinates').textContent=value,
  });
  const paper=window.SketchPaper.mount({element:byId('paper'),getDrawing,onEdit:edit,onNotice:notice,dialog});
  const desk=window.SketchDesk.mount({start:byId('start'),tabs:byId('drawing-tabs'),session,onActivate:activate,onChange:refresh,onNotice:notice,dialog});

  layerSelect.replaceChildren(...layerNames.map(name=>new Option(name,name)));
  layerSelect.onchange=()=>edit('Current layer',data=>{data.layer=layerSelect.value;});
  byId('workspace-picker').onchange=event=>{
    const drawing=getDrawing();
    drawing.view.workspace=event.target.value;
    setRibbon(drawing.view.workspace==='Drafting & Annotation'?'annotate':'home');
    note(`Workspace: ${drawing.view.workspace}`);
    refresh();
  };
  function getData() {
    const drawing=getDrawing();
    const command=drawing.command;
    if (command.phase!=='amount') return drawing.data;
    const value=offsetValue(drawing,command.raw.trim()?numeric(command.raw):command.pointerAmount);
    if (value===null) return drawing.data;
    const data={...drawing.data};
    model.presspull(data,command.operation,value);
    return data;
  }
  function offsetValue(drawing, amount) {
    const {min,max}=model.distanceRange(drawing.data,drawing.command.operation);
    if (!Number.isFinite(amount)||amount<min||amount>max) return null;
    return amount;
  }
  function note(message) {
    const drawing=getDrawing();
    if (!drawing) { notice(message); return; }
    drawing.command.entries.push(message);
    if (drawing.command.entries.length>100) drawing.command.entries.shift();
    historyLine.textContent=message;
  }
  function notice(message) {
    const output=byId('notice');
    clearTimeout(noticeTimer);
    output.hidden=false;
    output.textContent=message;
    noticeTimer=setTimeout(()=>{output.hidden=true;},5500);
  }
  function edit(label, apply) {
    let changed;
    try { changed=session.change(label,apply); }
    catch (error) { note(error.message); return false; }
    refresh();
    return changed;
  }
  function activate() {
    viewport.endGesture();
    refresh();
  }
  function refresh() {
    const drawing=getDrawing();
    desk.render();
    for (const id of ['editor','command','status','ribbon']) byId(id).hidden=!drawing;
    byId('start').hidden=!!drawing;
    const title=byId('window-title');
    title.hidden=!drawing;
    title.textContent=drawing?`${drawing.name}${drawing.dirty?'*':''}`:'';
    for (const button of document.querySelectorAll('.quick-tools [data-action]')) {
      const action=button.dataset.action;
      if (['undo','redo','save','plot'].includes(action)) button.disabled=!drawing||action==='undo'&&!drawing.past.length||action==='redo'&&!drawing.future.length;
    }
    if (!drawing) { lastDoc=null; return; }
    const {view,data,command}=drawing;
    const paperSpace=view.space==='layout';
    byId('stage').hidden=paperSpace;
    byId('paper').hidden=!paperSpace;
    byId('paper-status').hidden=!paperSpace;
    byId('coordinates').hidden=paperSpace;
    byId('workspace-picker').value=view.workspace;
    layerSelect.value=data.layer;
    for (const action of ['model','layout','grid','snap','presspull','extrude','orbit','pan','layers','properties','profile','distance','ucs']) {
      const state={model:!paperSpace,layout:paperSpace,grid:view.grid,snap:view.snap!==false,presspull:command.name==='PRESSPULL',extrude:command.name==='EXTRUDE',orbit:view.gesture==='orbit',pan:view.gesture==='pan',layers:view.palette==='layers',properties:view.palette==='properties',profile:data.layers.PROFILE.visible,distance:view.measure,ucs:view.ucs}[action];
      for (const button of document.querySelectorAll(`[data-action=${action}]`)) button.setAttribute('aria-pressed',!!state);
    }
    ribbon.dataset.workspace=view.workspace;
    modelingRibbon.render(drawing);
    setRibbon(view.ribbon??(paperSpace?'layout':'home'));
    renderCommand();
    palette();
    if (paperSpace) paper.render();
    else viewport.draw(true);
    if (lastDoc!==drawing.id && command.phase!=='idle') input.focus();
    lastDoc=drawing.id;
  }
  function setRibbon(name) {
    const drawing=getDrawing();
    if (!drawing) return;
    drawing.view.ribbon=name;
    for (const button of document.querySelectorAll('[data-ribbon]')) button.setAttribute('aria-pressed',button.dataset.ribbon===name);
    for (const strip of document.querySelectorAll('[data-panel]')) strip.hidden=strip.dataset.panel!==name;
  }
  function renderCommand() {
    const command=getDrawing().command;
    prompt.textContent=command.phase==='idle'?'Command:':command.prompt;
    historyLine.textContent=command.entries.at(-1)??'Command:';
    if (input.value!==command.raw) input.value=command.raw;
    input.placeholder=command.phase==='amount'?'Distance in mm':command.phase==='placement'?'Offset in mm or pick location':'Type a command';
    input.inputMode=['amount','placement'].includes(command.phase)?'decimal':'text';
    byId('cancel-command').hidden=command.phase==='idle';
    if (command.phase==='amount'&&command.raw.trim()) input.setAttribute('aria-invalid',String(offsetValue(getDrawing(),numeric(command.raw))===null));
    else input.removeAttribute('aria-invalid');
    showSuggestions();
  }
  function resetCommand() {
    const command=getDrawing().command;
    for (const key of ['operation','point','dimension','previewPlacement','pointerAmount']) delete command[key];
    Object.assign(command,{name:'',phase:'idle',target:'',raw:'',prompt:'Type a command'});
  }
  function targetMode(name) {
    const command=getDrawing().command;
    resetCommand();
    Object.assign(command,{name,phase:'target',prompt:'Select object or bounded area:'});
    note(`${name}  Select a face or bounded profile.${name==='PRESSPULL'?' Ctrl+click to offset.':''}`);
    refresh();
  }
  function beginAmount(name, target, operation) {
    const {command,view}=getDrawing();
    if (target) view.selection=target;
    Object.assign(command,{name,phase:'amount',operation,target,raw:'',prompt:operation==='offset'?'Specify offset distance:':'Specify extrusion height:'});
    note(`${name}  ${operation==='box'?'Rectangular base · 98 × 74 mm':operation==='create'?'Bounded source profile':operation==='offset'?'Top face · offset adjacent sides':'Top face · extrude with retained shoulders'}`);
    refresh(); input.focus();
  }
  function onSelect(id,offset) {
    const {command,view,data}=getDrawing();
    if (command.phase==='amount') return;
    view.selection=id;
    if (command.phase!=='target') { refresh(); return; }
    if (command.name==='XEDGES') {
      if (!extractFace(drawingFace(getDrawing(),id))) { note('Pick a visible planar face.'); refresh(); }
      return;
    }
    if (!data.solid && id==='profile') {
      if (data.layers.SOLID.locked) { note('Unlock SOLID before creating a solid.'); return; }
      beginAmount(command.name,'profile','create'); return;
    }
    if (id!=='top') { note('Pick the exposed top face. Other faces can be inspected but are not editable in this drawing.'); refresh(); return; }
    if (data.layers.SOLID.locked) { note('SOLID is locked. Unlock it in Layer Properties.'); refresh(); return; }
    beginAmount(command.name,id,offset&&command.name==='PRESSPULL'?'offset':'extrude');
  }
  function onDistancePreview(amount) {
    const {command}=getDrawing();
    if (command.phase!=='amount'||command.raw.trim()||command.pointerAmount===amount) return;
    command.pointerAmount=amount;
    viewport.draw();
  }
  function onDistanceCommit(amount) {
    const {command}=getDrawing();
    if (command.phase==='amount') submitAmount(command.raw.trim()?numeric(command.raw):amount);
  }
  function submitAmount(candidate) {
    const {command}=getDrawing();
    const amount=offsetValue(getDrawing(),candidate??(command.raw.trim()?numeric(command.raw):command.pointerAmount));
    if (amount===null) {
      const {min,max}=model.distanceRange(getDrawing().data,command.operation);
      note(`Enter a distance from ${+min.toFixed(3)} to ${+max.toFixed(3)} mm.`);
      input.setAttribute('aria-invalid','true');
      return;
    }
    const {name,operation}=command;
    session.change(name,data=>model.presspull(data,operation,amount));
    if (operation==='create'||operation==='box') getDrawing().view.selection='top';
    resetCommand();
    if (name==='PRESSPULL') Object.assign(command,{name,phase:'target',prompt:'Select object or bounded area:'});
    note(`${name}  ${amount>=0?'+':''}${amount} mm · Height ${model.rise(getDrawing().data)} mm${name==='PRESSPULL'?'. Enter to end.':''}`);
    refresh(); input.focus();
  }
  const pairs={height:['height-low','height-high'],width:['width-left','width-right'],pitch:['bore-left','bore-right']};
  function startDimension(type, measure=false) {
    const {command,data,view,kind}=getDrawing();
    if (!measure&&data.layers.DIMENSIONS.locked) { note('Unlock DIMENSIONS before adding a dimension.'); return; }
    if (view.space!=='model') { note('Place dimensions on the Model tab; this viewport displays linked model annotations.'); return; }
    if (type&&!data.solid||!type&&kind!=='assembly'&&!data.solid) { note('Create and display model geometry before dimensioning.'); return; }
    resetCommand();
    Object.assign(command,{name:measure?'DIST':'DIMLINEAR',phase:'point1',dimension:type||'',prompt:'Specify first extension line origin:'});
    note(`${command.name}  Pick two matching snap points.`);
    refresh();
    if (view.snap===false) note('Object Snap is off. Turn it on with F3 to select model points.');
  }
  function onPoint(point) {
    const {command,view,data}=getDrawing();
    if (view.snap===false) { note('Object Snap is off. Turn it on with F3.'); return; }
    if (command.phase==='point1') {
      const type=Object.keys(pairs).find(key=>pairs[key].includes(point));
      if (!type || command.dimension&&command.dimension!==type) { note(`Choose a ${command.dimension||'model'} snap point.`); return; }
      Object.assign(command,{point,dimension:type,phase:'point2',prompt:'Specify second extension line origin:'});
    } else if (command.phase==='point2') {
      if (point===command.point||!pairs[command.dimension].includes(point)) { note('Pick the other endpoint of the same feature.'); return; }
      const {value}=model.dimension(data,command.dimension);
      if (command.name==='DIST') {
        const type=command.dimension;
        resetCommand();
        if (type==='height') view.measure=true;
        note(`DIST  ${value} mm`);
      } else {
        Object.assign(command,{phase:'placement',prompt:`Dimension ${value} mm · placement:`});
        note('Pick the dimension line location, or type an offset and press Enter.');
      }
    }
    refresh();
  }
  function onPlacement(placement) {
    const {command}=getDrawing(), type=command.dimension;
    if (command.phase!=='placement'||!type) return;
    if (!Number.isFinite(placement)||Math.abs(placement)>190) { note('Enter a dimension offset between −190 and 190 mm.'); return; }
    session.change('DIMLINEAR',data=>{
      const previous=data.dimensions.find(d=>d.type===type);
      if (previous) previous.placement=placement;
      else data.dimensions.push({type,placement});
    });
    note(`DIMLINEAR  ${model.dimension(getDrawing().data,type).value} mm`);
    resetCommand(); refresh();
  }
  function onGesture(mode) {
    const {view}=getDrawing();
    view.gesture=view.gesture===mode?'':mode;
    if (view.gesture) note(`${mode==='orbit'?'3DORBIT':'PAN'}  Drag in the viewport; Esc to exit.`);
  }
  function cancel() {
    const {view,command}=getDrawing();
    if (command.phase!=='idle') { resetCommand(); note('*Cancel*'); refresh(); input.focus(); }
    else if (view.gesture) { viewport.gesture(''); view.gesture=''; refresh(); }
    else { view.selection=''; refresh(); }
  }
  function restore(forward) {
    const {command}=getDrawing();
    if (!['idle','target'].includes(command.phase)) { note('End the active command before editing drawing history.'); return; }
    const label=session.history(forward);
    if (label) { resetCommand(); note(`${forward?'REDO':'UNDO'}  ${label}`); refresh(); }
  }
  function switchSpace(space) {
    const {view}=getDrawing();
    if (view.space===space) return;
    viewport.endGesture();
    view.space=space;
    view.ribbon=space==='model'?'home':'layout';
    refresh();
  }
  function showHistory() {
    const entries=getDrawing().command.entries;
    dialog.firstElementChild.innerHTML='<div class="dialog-head">AutoCAD Text Window</div><div class="dialog-body"><ol class="history-list"></ol></div><form class="dialog-actions" method="dialog"><button>Close</button></form>';
    const list=dialog.querySelector('.history-list');
    for (const entry of entries) { const item=document.createElement('li');item.textContent=entry;list.append(item); }
    dialog.showModal(); list.scrollTop=list.scrollHeight;
  }
  function palette() {
    const {view,data,kind}=getDrawing(), element=byId('palette');
    element.hidden=!view.palette;
    if (!view.palette) return;
    const wasFocused=element.contains(document.activeElement)?document.activeElement.dataset.focusKey:undefined;
    element.innerHTML=`<header><strong>${view.palette==='layers'?'Layer Properties Manager':'Properties'}</strong><button data-action="closepalette" aria-label="Close palette">×</button></header>`;
    if (view.palette==='layers') {
      const table=document.createElement('table');
      table.innerHTML='<thead><tr><th>Current / Name</th><th>On</th><th>Lock</th></tr></thead><tbody></tbody>';
      for (const [name,layer] of Object.entries(data.layers)) {
        const row=table.tBodies[0].insertRow();
        const current=row.insertCell().appendChild(document.createElement('button'));
        current.textContent=`${data.layer===name?'✓ ':''}${name}`;
        current.dataset.focusKey=`current-${name}`;
        current.onclick=()=>edit('Current layer',draft=>{draft.layer=name;});
        for (const [key,on,off] of [['visible','●','○'],['locked','▣','□']]) {
          const button=row.insertCell().appendChild(document.createElement('button'));
          button.textContent=layer[key]?on:off;
          button.dataset.focusKey=`${key}-${name}`;
          button.setAttribute('aria-label',`${key==='visible'?'Show':'Lock'} ${name}`);
          button.setAttribute('aria-pressed',layer[key]);
          button.onclick=()=>edit('Layer Properties',draft=>{draft.layers[name][key]=!layer[key];});
        }
      }
      element.append(table);
    } else {
      const selection=model.solids(data,kind).find(face=>face.id===view.selection);
      const detail=document.createElement('dl');
      for (const [label,value] of [['Selection',selection?.label??'No selection'],['Layer',selection?.layer??data.layer],['Coordinates','World'],['Units','Millimeters'],['Solid height',data.solid?`${model.rise(data)} mm`:'—']]) {
        const name=document.createElement('dt'), field=document.createElement('dd');
        name.textContent=label; field.textContent=value; detail.append(name,field);
      }
      element.append(detail);
      if (kind==='assembly') {
        const heading=document.createElement('h3'), form=document.createElement('form');
        heading.textContent='Fixture geometry';
        form.innerHTML=`<fieldset><label for="bore-pitch">Bore pitch (mm)<input id="bore-pitch" data-focus-key="bore-pitch" type="number" min="24" max="76" step=".1" required value="${data.pitch}"></label><button type="submit" data-focus-key="apply-pitch">Apply</button></fieldset>`;
        form.querySelector('fieldset').disabled=data.layers.FIXTURE.locked;
        form.onsubmit=event=>{
          event.preventDefault();
          const value=form.querySelector('input').valueAsNumber;
          if (edit('Properties · Bore Pitch',draft=>{draft.pitch=value;})) note(`Fixture bore pitch ${value} mm.`);
        };
        element.append(heading,form);
      }
    }
    if (wasFocused) element.querySelector(`[data-focus-key="${wasFocused}"]`)?.focus();
  }
  function drawingFace(drawing,id) {
    if (id==='planar-surface'&&drawing.data.planarSurface) {
      return {id,label:'Planar surface',vertices:window.SketchGeometry.footprint(0)};
    }
    return model.solids(drawing.data,drawing.kind).find(face=>face.id===id);
  }
  function extractFace(face) {
    if (!face) return false;
    const drawing=getDrawing();
    resetCommand();
    const commit=edit('XEDGES',data=>{
      data.extractedFace=face.id;
      data.extractedVertices=face.vertices;
      if (face.id==='plate') data.extractedContours=model.rings(data,drawing.kind);
      else delete data.extractedContours;
    });
    note(commit?`XEDGES  Copied the ${face.label.toLowerCase()} boundary.`:'Those face edges are already copied.');
    return true;
  }
  function onVisualStyle(name) {
    const {view}=getDrawing();
    view.visualStyle=name;
    if (name==='wire') view.perspective=false;
    modelingRibbon.render(getDrawing());
    viewport.draw();
  }
  function modelCommand(action) {
    const {view,data,command}=getDrawing();
    const edits=['extractedges','clearedges','planarsurface','removesurface','save-view'];
    if (view.space!=='model') { note('Open Model before using this viewport tool.'); return; }
    if (edits.includes(action)&&command.phase!=='idle') { note('Finish or cancel the current command first.'); return; }
    switch (action) {
      case 'section':
        view.sectionZ=Number.isFinite(view.sectionZ)?null:+(model.rise(data)/2).toFixed(3);
        note(view.sectionZ===null?'Live section hidden.':`SECTIONPLANE  Horizontal plane at Z ${view.sectionZ} mm.`);
        refresh();
        break;
      case 'planarsurface':
        if (!data.layers.PROFILE.visible) { note('Show PROFILE before creating a planar surface.'); return; }
        if (edit('PLANESURF',draft=>{draft.planarSurface=true;})) note('PLANESURF  Created a planar surface from the closed source profile.');
        break;
      case 'removesurface':
        if (view.selection==='planar-surface') view.selection='';
        if (edit('Remove planar surface',draft=>{delete draft.planarSurface;})) note('Planar surface removed; source profile and solid are unchanged.');
        break;
      case 'extractedges':
        if (extractFace(drawingFace(getDrawing(),view.selection))) break;
        Object.assign(command,{name:'XEDGES',phase:'target',raw:'',prompt:'Select face to extract edges:'});
        note('XEDGES  Pick a visible planar face.');
        refresh();
        break;
      case 'clearedges':
        if (edit('Remove extracted edges',draft=>{delete draft.extractedFace;delete draft.extractedVertices;delete draft.extractedContours;})) note('Extracted edges removed; source geometry is unchanged.');
        break;
      case 'mesh-edges':
        view.meshEdges=!(view.meshEdges??true);
        refresh();
        break;
      case 'perspective':
        view.perspective=!view.perspective;
        if (view.perspective&&view.visualStyle==='wire') view.visualStyle='realistic';
        note(`PERSPECTIVE  ${view.perspective?'On':'Off'}`);
        refresh();
        break;
      case 'save-view':
      case 'restore-view':
      case 'named-view':
        namedViewDialog(action==='save-view'||action==='named-view'&&!data.namedViews?.length);
        break;
    }
  }
  function namedViewDialog(saving) {
    const {view,data}=getDrawing(), saved=data.namedViews??[];
    if (!saving&&!saved.length) { note('Save a named view first.'); return; }
    const panel=dialog.firstElementChild;
    panel.innerHTML=`<div class="dialog-head" id="named-view-title">${saving?'Save View':'Restore View'}</div>
      <form><div class="dialog-body"><label for="named-view-choice">View name
      ${saving?'<input id="named-view-choice" required maxlength="90" autocomplete="off">':'<select id="named-view-choice"></select>'}
      </label></div><div class="dialog-actions"><button type="submit">${saving?'Save':'Restore'}</button><button type="button" class="named-view-cancel">Cancel</button></div></form>`;
    const field=panel.querySelector('#named-view-choice');
    if (!saving) field.replaceChildren(...saved.map((entry,index)=>new Option(entry.name,index)));
    dialog.setAttribute('aria-labelledby','named-view-title');
    dialog.addEventListener('close',()=>dialog.removeAttribute('aria-labelledby'),{once:true});
    panel.querySelector('.named-view-cancel').onclick=()=>dialog.close();
    panel.querySelector('form').onsubmit=event=>{
      event.preventDefault();
      if (saving) {
        const name=field.value.trim();
        if (!name) { field.setCustomValidity('Enter a name for this view.'); field.reportValidity(); return; }
        if (saved.some(entry=>entry.name.toLocaleLowerCase()===name.toLocaleLowerCase())) {
          field.setCustomValidity('That name is already used in this drawing.'); field.reportValidity(); return;
        }
        const camera={name,...captureView(view)};
        dialog.close();
        if (edit('Save named view',draft=>{(draft.namedViews??=[]).push(camera);} )) note(`Saved view: ${name}`);
      } else {
        const entry=saved[Number(field.value)];
        dialog.close();
        Object.assign(view,captureView(entry));
        note(`Restored view: ${entry.name}`);
        refresh();
      }
    };
    field.oninput=()=>field.setCustomValidity('');
    dialog.showModal();
    field.focus();
  }
  function run(action) {
    if (['new','open','save','saveas','close','recover','about'].includes(action)) { desk.command(action); return; }
    const drawing=getDrawing();
    if (!drawing) return;
    const {view,data,command}=drawing;
    if (['plot','pagesetup','viewport','preview'].includes(action)) { paper.command(action); return; }
    if (['section','planarsurface','removesurface','extractedges','clearedges','mesh-edges','perspective','save-view','restore-view','named-view'].includes(action)) {
      modelCommand(action); return;
    }
    if (['presspull','extrude','box','dim','dimheight','dimwidth','distance'].includes(action)&&command.phase!=='idle') {
      note('Finish or cancel the current command first.'); return;
    }
    if (['presspull','extrude','box'].includes(action)&&view.space!=='model') { note('Open Model before editing the solid.'); return; }
    switch(action) {
      case 'presspull': case 'extrude': targetMode(action.toUpperCase()); break;
      case 'box':
        if (data.solid) note('This drawing already contains its solid. Use PRESSPULL to edit it, or New for another drawing.');
        else if (data.layers.SOLID.locked) note('Unlock SOLID before creating a solid.');
        else beginAmount('BOX','','box');
        break;
      case 'dim': startDimension(''); break;
      case 'dimheight': startDimension('height'); break;
      case 'dimwidth': startDimension('width'); break;
      case 'distance': startDimension('',true); break;
      case 'undo': restore(false); break;
      case 'redo': restore(true); break;
      case 'orbit': case 'pan': if (view.space==='model') { viewport.gesture(action); refresh(); } break;
      case 'extents': if (view.space==='model') viewport.fit(); break;
      case 'cancel': cancel(); break;
      case 'clear': view.selection='';refresh();break;
      case 'select': view.accessPicker=true;refresh();byId('entity-picker').focus();break;
      case 'pick': viewport.pick();break;
      case 'offset': viewport.pick(true);break;
      case 'grid': view.grid=!view.grid;refresh();break;
      case 'snap': view.snap=view.snap===false;refresh();break;
      case 'ucs': view.ucs=!view.ucs;refresh();break;
      case 'layers': case 'properties': view.palette=view.palette===action?'':action;refresh();break;
      case 'closepalette': view.palette='';refresh();break;
      case 'profile': edit('Layer Properties',draft=>{draft.layers.PROFILE.visible=!draft.layers.PROFILE.visible;});break;
      case 'layout': case 'model': switchSpace(action);break;
      case 'history': showHistory();break;
    }
  }
  function commandCandidates() {
    const {phase,raw}=getDrawing().command, value=raw.trim().toUpperCase();
    return phase==='idle'&&value?Object.keys(names).filter(name=>name.startsWith(value)&&name!==value).slice(0,5):[];
  }
  function showSuggestions() {
    const values=document.activeElement===input?commandCandidates():[];
    suggestions.hidden=!values.length;
    suggestions.replaceChildren(...values.map((name,index)=>{
      const button=document.createElement('button');button.type='button';button.textContent=name;button.tabIndex=-1;
      button.setAttribute('aria-pressed',index===inputCandidate);
      button.onpointerdown=event=>event.preventDefault();
      button.onclick=()=>submit(name);return button;
    }));
  }
  function submit(raw) {
    const {command}=getDrawing();
    if (command.phase==='amount') { submitAmount(); return; }
    if (command.phase==='placement') { onPlacement(numeric(raw)); return; }
    if (command.phase==='target'&&!raw.trim()) { resetCommand();note('Command:');refresh();return; }
    if (command.phase!=='idle') { note('Pick the requested object, or press Esc to cancel.'); return; }
    const name=raw.trim().replace(/^[_.]+/,'').toUpperCase();
    const action=names[name]??(!name?command.last:'');
    command.raw='';
    if (action) { command.last=action; note(`Command: ${name||action.toUpperCase()}`);run(action); }
    else if (name) note(`Unknown command: ${name}`);
    renderCommandIfOpen();
  }
  function renderCommandIfOpen() { if (getDrawing()) renderCommand(); }
  byId('command-form').onsubmit=event=>{
    event.preventDefault();
    const candidates=commandCandidates(), raw=input.value;
    submit(names[raw.trim().toUpperCase()]?raw:candidates[inputCandidate]??raw);
  };
  input.oninput=()=>{
    const {command}=getDrawing();
    command.raw=input.value;
    inputCandidate=0;
    if (command.phase==='amount') viewport.draw();
    renderCommand();
  };
  input.onfocus=showSuggestions;
  input.onblur=()=>{suggestions.hidden=true;};
  input.onkeydown=event=>{
    if (event.key===' '&&!input.value&&['idle','target'].includes(getDrawing().command.phase)) { event.preventDefault();submit('');return; }
    const values=commandCandidates();
    if (!values.length||!['ArrowUp','ArrowDown','Tab'].includes(event.key)) return;
    if (event.key==='Tab'&&event.shiftKey) return;
    event.preventDefault();
    if (event.key==='Tab') { input.value=values[inputCandidate];getDrawing().command.raw=input.value;showSuggestions(); }
    else { inputCandidate=(inputCandidate+(event.key==='ArrowDown'?1:values.length-1))%values.length;showSuggestions(); }
  };
  ribbon.addEventListener('input',event=>{
    const field=event.target;
    const key=field.dataset.modelingValue;
    if (!key) return;
    const drawing=getDrawing(), {view}=drawing;
    if (view.space!=='model') { modelingRibbon.render(drawing); note('Open Model before using this viewport tool.'); return; }
    switch(key) {
      case 'section-height': view.sectionZ=+field.valueAsNumber.toFixed(3); break;
      case 'mesh-level': view.meshLevel=field.value==='off'?null:Number(field.value); break;
      case 'light-direction': view.light=field.value; break;
      case 'visual-style': onVisualStyle(field.value); return;
      default: return;
    }
    modelingRibbon.render(drawing);
    viewport.draw();
  });
  ribbon.addEventListener('focusin',event=>{
    const control=event.target;
    const strip=control.closest('.ribbon-tabs,.ribbon-panels');
    if (!strip||strip.scrollWidth<=strip.clientWidth) return;
    requestAnimationFrame(()=>{
      if (document.activeElement!==control) return;
      const item=control.getBoundingClientRect(), lane=strip.getBoundingClientRect();
      if (item.left<lane.left) strip.scrollLeft+=item.left-lane.left-2;
      else if (item.right>lane.right) strip.scrollLeft+=item.right-lane.right+2;
    });
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-action],[data-ribbon]');
    if (!button||button.disabled) return;
    if (button.dataset.ribbon) { setRibbon(button.dataset.ribbon);return; }
    if (button.closest('#app-actions')) {
      byId('app-menu').focus();
      toggleMenu(false);
    }
    run(button.dataset.action);
  });
  function toggleMenu(force) {
    const menu=byId('app-actions');
    const open=force??menu.hidden;
    menu.hidden=!open;byId('app-menu').setAttribute('aria-expanded',open);
    if (open) menu.querySelector('button').focus();
  }
  byId('app-menu').onclick=()=>toggleMenu();
  document.addEventListener('keydown',event=>{
    if (dialog.open||event.defaultPrevented) return;
    const {key}=event, mod=event.ctrlKey||event.metaKey;
    if (key==='Escape'&&!byId('app-actions').hidden) { toggleMenu(false);byId('app-menu').focus();return; }
    if (key==='Escape'&&getDrawing()) { cancel();return; }
    const shortcuts={F2:'history',F3:'snap',F7:'grid'};
    const commands={n:'new',o:'open',s:event.shiftKey?'saveas':'save',p:'plot',z:event.shiftKey?'redo':'undo',y:'redo'};
    const writing=event.target.matches?.('input,textarea') && event.target.value;
    if (mod&&commands[key.toLowerCase()]&&!(writing&&['z','y'].includes(key.toLowerCase()))) { event.preventDefault();run(commands[key.toLowerCase()]);return; }
    if (getDrawing()&&shortcuts[key]) { event.preventDefault();run(shortcuts[key]); }
  });
  document.addEventListener('visibilitychange',()=>{if (document.hidden) viewport.endGesture();});
  refresh();
  window.StudioApp?.connect({id:'sketch-plane',onState:({active,visible})=>{if (!active||!visible) viewport.endGesture();}});
})();
