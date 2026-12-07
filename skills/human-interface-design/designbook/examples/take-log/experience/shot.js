/* Shot Window: review selection, the pending unique line, and recorded takes have different owners. */
(() => {
  'use strict';
  const app = window.TakeLog;
  const {el,button,field,uid} = app;
  const sessions = new Map();
  const types = ['Regular','Pickup','Continue','Wild Track','MOS'];
  const swatches = [['slate','#1b2936'],['red','#a72d29'],['green','#266333'],['blue','#2349a0']];
  let lineClipboard;
  let clockDisplay;
  let clockTimer;
  let current;
  let mountedState;
  let coverageFocusId;
  const project = () => app.getProject();
  const pad = value => String(value).padStart(2,'0');
  const label = row => row?.speaker ? row.speaker + ': ' + row.text : row?.text ?? '—';
  const duration = ms => Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60)+(ms<10000?'.'+Math.floor(ms/100)%10:'');
  const takeLabel = take => 'Take '+pad(take.number);
  const cameraTakeLabel = (take,slate) => takeLabel(take)+(slate?.cameras.length>1?' · Camera '+(cameraOf(slate,take.cameraId)?.label??'—'):'');
  const elapsed = draft => draft.rollingSince === null ? draft.durationMs : draft.durationMs + Math.max(0,performance.now()-draft.rollingSince);
  const getTake = id => app.lookup('takes',id);
  const revOf = (scene, id) => app.revision(scene,id) ?? app.revision(scene);
  const cameraOf = (slate,id) => slate?.cameras.find(row=>row.id===id) ?? slate?.cameras[0];
  const dayOf = slate => app.lookup('days',slate?.dayId);
  const allSlateTakes = slate => project().takes.filter(row=>row.slateId===slate.id);
  const takeEnds = (segments,take) => [segments.find(row=>row.id===take.startId),segments.find(row=>row.id===take.endId)].map(label);
  const titleOf = scene => app.revision(scene)?.segments[0]?.text ?? '—';

  function input(value='',type='text') { const node=el('input');node.type=type;node.value=value;return node; }
  function choice(rows,value) { const node=el('select');for(const [id,label] of rows)node.add(new Option(label,id));node.value=value;return node; }
  function pressed(label,fn,on) { const node=button(label,fn);node.setAttribute('aria-pressed',String(on));return node; }
  function cmd(label,id,fn,disabled=false,className='') { const node=button(label,fn,className);node.id=id;node.disabled=disabled;return node; }
  function group(name,body,actions) { const node=el('section',undefined,'shot-record-group');node.append(el('h2',name),body);if(actions)node.append(actions);return node; }
  function list() { return el('div',undefined,'se-slab shot-list'); }
  function message(list,text) { list.append(el('p',text,'shot-empty')); }
  function rerender(focus) { app.render();if(focus)document.getElementById(focus)?.focus({preventScroll:true}); }
  function localStatus(message) { app.notify(message); }
  function settingType(type) { current.draft.type=type;rerender('shot-type'); }

  function newDraft(slate,scene,revision,cameraId) {
    const {segments}=revision, selectedCamera=cameraOf(slate,cameraId)?.id;
    return { number:Math.max(0,...allSlateTakes(slate).map(row=>row.number))+1, sceneId:scene.id, revisionId:revision.id,
      cameraId:selectedCamera, cameraIds:[selectedCamera], cameraLines:new Map(), startId:segments.find(row=>row.kind!=='scene')?.id??segments[0].id,
      endId:segments.at(-1).id, marks:{}, annotations:{}, note:'', timecode:'', type:slate.type??'Regular',
      rollingSince:null, durationMs:0, recordedId:null, recordedIds:[], undo:[], redo:[], problem:'', color:swatches[3][1] };
  }

  function cameraLine(state,cameraId) {
    const draft=state.draft;
    if(draft.cameraId===cameraId)return draft;
    const saved=draft.cameraLines.get(cameraId);
    if(saved)return saved;
    const {segments}=state.revision;
    return {startId:segments.find(row=>row.kind!=='scene')?.id??segments[0].id,endId:segments.at(-1).id,marks:{},annotations:{},color:swatches[3][1],undo:[],redo:[]};
  }

  function switchCamera(state,cameraId) {
    const draft=state.draft;
    if(draft.cameraId===cameraId)return;
    const next=cameraLine(state,cameraId);
    draft.cameraLines.set(draft.cameraId,{...capture(draft),undo:draft.undo,redo:draft.redo});
    Object.assign(draft,next,{cameraId});
  }

  function armCameras(state) {
    const {slate,draft}=state;
    const armed=new Set(draft.cameraIds), content=el('div',undefined,'se-form');
    content.append(el('p','Choose the cameras that roll together. Each has its own line; Log creates one numbered take with one record per selected camera.'));
    for(const camera of slate.cameras){
      const toggle=input('','checkbox');toggle.checked=armed.has(camera.id);
      toggle.onchange=()=>toggle.checked?armed.add(camera.id):armed.delete(camera.id);content.append(field('Camera '+camera.label,toggle));
    }
    const problem=el('p','','se-alert');problem.setAttribute('role','alert');content.append(problem);
    app.showDialog({title:'Record Cameras · Slate '+slate.label,content,actions:[{label:'Cancel'},{label:'Set Cameras',primary:true,run:()=>{
      if(!armed.size){problem.textContent='Select at least one camera.';return false;}
      draft.cameraIds=[...armed];
      if(!armed.has(draft.cameraId))switchCamera(state,draft.cameraIds[0]);
      rerender('shot-arm-cameras');
    }}]});
  }

  function shotSession(ctx,slate,scene,revision) {
    const key=[project().id,slate.id,scene.id,revision.id].join('/');
    let state=sessions.get(key);
    const entersFromElsewhere=current?.key!==key || current.left;
    if(!state){
      const takes=allSlateTakes(slate).filter(row=>row.sceneId===scene.id&&row.revisionId===revision.id);
      const first=takes.find(row=>row.circle)??takes[0];
      state={ key, slate, scene, revision, reviewId:first?.id??null, draft:newDraft(slate,scene,revision),
        coverage:true, hiddenLines:false, circledOnly:false, drawArmed:false, segmentId:null, scroll:0, railScroll:0, focusId:null, left:false, query:'' };
      sessions.set(key,state);
    }
    if(ctx.takeId && (entersFromElsewhere||state.requestedTakeId!==ctx.takeId))state.reviewId=ctx.takeId;
    state.requestedTakeId=ctx.takeId;
    return state;
  }

  function savePosition(mount,state,leaving=false) {
    if(!state || !mount.querySelector('.shot-shell'))return;
    state.scroll=mount.querySelector('#shot-paper')?.scrollTop??state.scroll;
    state.railScroll=mount.querySelector('.shot-records')?.scrollTop??state.railScroll;
    rememberControl(state,document.activeElement);
    if(leaving)state.left=true;
  }

  function rememberControl(state,control) {
    if(!state || !control?.id || !app.mounts.shot.contains(control))return;
    state.focusId=control.id;
    state.selection=control instanceof HTMLInputElement&&control.type==='text'?[control.selectionStart,control.selectionEnd,control.selectionDirection]:null;
  }

  function render(mount,ctx) {
    const before=current;
    if(!before?.left)savePosition(mount,before);
    const slate=app.lookup('slates',ctx.slateId), scene=app.lookup('scenes',ctx.sceneId);
    if(!slate || !scene){
      const empty=el('section',undefined,'se-slab shot-empty');
      empty.append(el('h2','Shot Window'),el('p','Choose a slate for this scene in Production.'),button('Production',()=>app.openWorkspace('production')));
      mount.replaceChildren(empty);clockDisplay=null;return;
    }
    const revision=revOf(scene,ctx.revisionId);
    const state=shotSession(ctx,slate,scene,revision);
    const restore=state.left || (before!==state);state.left=false;current=state;
    const coverageTarget=coverageFocusId===state.reviewId?getTake(coverageFocusId):null;
    if(coverageTarget){
      state.coverage=true;
      if(!coverageTarget.circle)state.circledOnly=false;
    }
    const draft=state.draft, segments=revision.segments;
    const shell=el('div',undefined,'shot-shell');
    shell.append(entryPanel(state));
    const work=el('div',undefined,'shot-work');
    work.append(recordRail(state),drawRail(state),scriptPage(state,segments));
    shell.append(work,footer(state));mount.replaceChildren(shell);mountedState=state;
    mount.querySelector('#shot-paper').scrollTop=state.scroll;
    const rail=mount.querySelector('.shot-records');rail.scrollTop=state.railScroll;
    const focus=coverageTarget?document.getElementById('coverage-'+coverageTarget.id):state.focusId&&document.getElementById(state.focusId);
    if(coverageTarget&&focus){
      focus.focus({preventScroll:true});
      focus.scrollIntoView({block:'nearest',inline:'nearest'});
    }else if(focus && !focus.disabled && (restore||document.activeElement===document.body)){
      const savedSelection=state.selection;
      focus.focus({preventScroll:true});
      if(savedSelection && focus instanceof HTMLInputElement && focus.type==='text')focus.setSelectionRange(...savedSelection);
    }else if(restore){mount.querySelector('#shot-note')?.focus({preventScroll:true});}
    if(restore&&!coverageTarget)revealActiveTake(rail);
    updateClock(draft);
  }

  function revealActiveTake(rail) {
    const active=rail?.querySelector('.shot-take[aria-pressed="true"]');
    if(!active)return;
    const frame=rail.getBoundingClientRect(), row=active.getBoundingClientRect();
    if(row.top<frame.top)rail.scrollTop-=frame.top-row.top;
    if(row.bottom>frame.bottom)rail.scrollTop+=row.bottom-frame.bottom;
  }

  function entryPanel(state) {
    const {slate,draft}=state, readonly=Boolean(draft.recordedId), running=draft.rollingSince!==null;
    const form=el('form',undefined,'shot-entry');form.autocomplete='off';
    form.onsubmit=event=>{event.preventDefault();commitTake(state);};
    const ident=el('div',undefined,'shot-ident');
    const selectSlate=cmd('Slate','shot-slate',slateChooser);selectSlate.title='Choose or add a slate';
    ident.append(selectSlate,el('strong',slate.label,'shot-led'),el('span','Take'),el('strong',pad(draft.number),'shot-led'));
    const record=el('div',undefined,'shot-entry-fields');
    const note=input(draft.note);note.id='shot-note';note.readOnly=readonly;note.placeholder='Continuity note';note.oninput=()=>draft.note=note.value;
    const clock=el('output',duration(elapsed(draft)),'shot-clock');clock.id='shot-clock';clockDisplay=clock;
    const roll=cmd(running?'Cut':'Roll','shot-roll',()=>{
      if(draft.rollingSince===null){draft.rollingSince=performance.now();localStatus('Rolling locally · no camera feed');}
      else {draft.durationMs=Math.round(elapsed(draft));draft.rollingSince=null;localStatus('Cut · duration recorded in draft');}
      rerender('shot-roll');
    },readonly);
    const reset=cmd('Reset','shot-reset',()=>{draft.durationMs=0;draft.rollingSince=null;localStatus('Draft timer reset');rerender('shot-roll');},readonly||(!running&&!draft.durationMs));
    record.append(field('Note',note),roll,reset,clock);
    const typeRow=el('div',undefined,'shot-entry-types');
    const type=choice(types.map(label=>[label,label]),draft.type);type.id='shot-type';type.disabled=readonly;type.onchange=()=>settingType(type.value);
    typeRow.append(field('Type',type),cmd('New','shot-new',()=>{
      const replace=()=>{state.draft=newDraft(slate,state.scene,state.revision,draft.cameraId);state.draft.cameraIds=draft.cameraIds.slice();state.segmentId=null;state.drawArmed=false;localStatus('New take draft');rerender('shot-note');};
      if(draft.recordedId){replace();return;}
      app.showDialog({title:'New Take',content:el('p','Discard this unlogged draft for the current scene and camera? Recorded coverage and editorial picks are unchanged.'),actions:[{label:'Cancel'},{label:'Discard Draft and Start New',run:replace,primary:true}]});
    }));
    const tools=el('div',undefined,'shot-entry-tools');
    for(const [label,typeName] of [['Take','Regular'],['Pickup','Pickup'],['Continue','Continue']]){
      const b=pressed(label,()=>settingType(typeName),draft.type===typeName);b.disabled=readonly;b.className='se-primary';tools.append(b);
    }
    const actionTools=[['Action Note','Action note'],['Omit Action','Omit action'],['Insert Dialog','Insert dialogue'],['Alternate Dialog','Alternate dialogue'],['Omit Dialog','Omit dialogue']];
    actionTools.forEach(([caption,kind],index)=>{const item=button(caption,()=>annotationDialog(state,kind),index<2?'se-secondary':'shot-red');item.disabled=readonly;item.id='shot-action-'+index;tools.append(item);});
    const submitRow=el('div',undefined,'shot-submit hid-evidence-line');
    const cameras=draft.cameraIds.length>1?slate.cameras.filter(c=>draft.cameraIds.includes(c.id)):slate.cameras;
    const camera=choice(cameras.map(c=>[c.id,'Camera '+c.label]),draft.cameraId);
    camera.id='shot-camera';camera.setAttribute('aria-label','Draft camera');camera.disabled=readonly;camera.onchange=()=>{
      switchCamera(state,camera.value);
      if(draft.cameraIds.length===1)draft.cameraIds=[camera.value];
      rerender('shot-camera');
    };
    const time=input(draft.timecode);time.id='shot-timecode';time.placeholder='HH:MM:SS:FF';time.spellcheck=false;time.readOnly=readonly;time.setAttribute('aria-label','Timecode');time.setAttribute('aria-describedby','shot-timecode-source shot-problem');
    time.className='hid-evidence-value '+(readonly?'hid-evidence-result':'hid-evidence-input');
    if(draft.problem)time.setAttribute('aria-invalid','true');
    time.oninput=()=>{draft.timecode=time.value;draft.problem='';time.removeAttribute('aria-invalid');document.getElementById('shot-problem').textContent='';};
    const submit=el('button',readonly?'Take '+pad(draft.number)+' logged':'Log take '+pad(draft.number),'se-primary');submit.id='shot-log';submit.type='submit';submit.disabled=readonly||running;
    const mode=project().preferences.timecode?.source;
    const source=el('span',(mode==='ltc'||mode==='teradek'?'External offline · manual entry':'Manual timecode')+' · '+(project().preferences.fps??24)+' fps','shot-source');source.id='shot-timecode-source';
    const problem=el('span',draft.problem,'se-alert shot-error');problem.id='shot-problem';problem.setAttribute('role','alert');
    submitRow.append(camera,field('Timecode',time),submit,source,problem);
    if(slate.cameras.length>1)submitRow.insertBefore(cmd('Record Cameras ('+draft.cameraIds.length+')','shot-arm-cameras',()=>armCameras(state),readonly||running),submitRow.children[1]);
    form.append(ident,record,typeRow,tools,submitRow);
    return form;
  }

  function updateClock(draft) {
    clearInterval(clockTimer);
    if(draft.rollingSince!==null)clockTimer=setInterval(()=>{if(clockDisplay?.isConnected)clockDisplay.value=duration(elapsed(draft));},120);
  }

  function commitTake(state) {
    const {draft,slate,scene,revision}=state;
    if(draft.recordedId || draft.rollingSince!==null)return;
    const rate=project().preferences.fps??24;
    const value=draft.timecode.trim();
    const tc=value.match(/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d:(\d\d)$/);
    if(!tc || Number(tc[1])>=rate){
      draft.problem='Enter HH:MM:SS:FF at '+rate+' fps (frames 00–'+pad(rate-1)+').';
      rerender('shot-timecode');return;
    }
    const last=Math.max(0,...allSlateTakes(slate).map(row=>row.number));
    const number=Math.max(last+1,draft.number);
    const recorded=draft.cameraIds.map(cameraId=>{
      const line=cameraLine(state,cameraId);
      return {id:uid('take'),number,slateId:slate.id,cameraId,sceneId:scene.id,revisionId:revision.id,
        startId:line.startId,endId:line.endId,marks:{...line.marks},annotations:structuredClone(line.annotations),note:draft.note.trim(),
        timecode:value,durationMs:draft.durationMs,circle:false,type:draft.type,lineColor:line.color};
    });
    project().takes.push(...recorded);
    draft.number=number;draft.recordedIds=recorded.map(row=>row.id);draft.recordedId=recorded.find(row=>row.cameraId===draft.cameraId).id;
    draft.timecode=value;draft.problem='';state.coverage=true;state.drawArmed=false;
    app.save();localStatus(takeLabel({number})+' logged'+(recorded.length>1?' · '+recorded.length+' camera records':'')+' · review selection unchanged');rerender('shot-timecode');
  }

  function recordRail(state) {
    const {slate,scene,revision,draft}=state;
    const rail=el('aside',undefined,'shot-records');rail.setAttribute('aria-label','Scenes, takes and coverage');
    const scenes=list();
    for(const id of slate.sceneIds){
      const row=app.lookup('scenes',id);
      const item=pressed('',()=>{
        if(row.id===scene.id)breakdownDialog(row);
        else app.openWorkspace('shot',{slateId:slate.id,sceneId:id,takeId:null});
      },row.id===scene.id);
      item.className='shot-list-row';item.id='shot-scene-'+row.id;item.append(el('b','Scene '+row.number),el('span',titleOf(row)));scenes.append(item);
    }
    const sceneActions=el('div',undefined,'shot-rail-actions');
    sceneActions.append(button('Breakdown',()=>breakdownDialog(scene)),button('Add Scene',()=>addSceneDialog(slate)),button('Add Camera',()=>cameraDialog(slate,null,true)));
    const takes=list();
    const rows=allSlateTakes(slate).filter(take=>take.sceneId===scene.id&&(!state.circledOnly || take.circle));
    for(const row of rows)takes.append(takeRow(row,state));
    if(!rows.length)message(takes,state.circledOnly?'No circled takes.':'No take recorded.');
    const alternatives=list();
    const priority=row=>row.id===state.reviewId?0:draft.recordedIds.includes(row.id)?1:2;
    const coverage=coverageTakes(state).sort((a,b)=>priority(a)-priority(b));
    for(const row of coverage){
      const owner=app.lookup('slates',row.slateId), same=owner.id===slate.id;
      const text=takeEnds(revOf(scene,row.revisionId).segments,row);
      const buttonNode=pressed('',()=>{
        coverageFocusId=row.id;
        try{
          if(same&&row.revisionId===revision.id){state.reviewId=row.id;app.render();}
          else app.openWorkspace('shot',{dayId:owner.dayId,sceneId:row.sceneId,slateId:owner.id,takeId:row.id,revisionId:row.revisionId});
        }finally{coverageFocusId=undefined;}
      },row.id===state.reviewId);
      buttonNode.id='coverage-'+row.id;buttonNode.className='shot-list-row';
      buttonNode.append(el('b',owner.label+' · '+cameraTakeLabel(row,owner)),el('span',text[0]+' → '+text[1]));alternatives.append(buttonNode);
    }
    if(!state.coverage)alternatives.hidden=true;
    if(!coverage.length)message(alternatives,'No recorded lines.');
    const coverageActions=el('div',undefined,'shot-rail-actions');
    const selected=getTake(state.reviewId);
    const photo=button('Photos',()=>openTool('photos',{takeId:selected?.id??draft.recordedId,slateId:slate.id}),'shot-photo-button');photo.disabled=!selected&&!draft.recordedId;
    const show=pressed('Coverage',()=>{state.coverage=!state.coverage;rerender('shot-coverage');},state.coverage);show.id='shot-coverage';coverageActions.append(photo,show);
    rail.append(group('Scenes',scenes,sceneActions),group('Takes',takes),group('Coverage',alternatives,coverageActions));
    return rail;
  }

  function takeRow(take,state) {
    const {slate,draft,scene,revision}=state;
    const node=el('div',undefined,'shot-take-wrap hid-evidence-columns hid-evidence-result');
    const review=pressed('',()=>{
      if(take.revisionId!==revision.id)app.openWorkspace('shot',{sceneId:scene.id,slateId:slate.id,takeId:take.id,revisionId:take.revisionId});
      else {state.reviewId=take.id;rerender('review-'+take.id);}
    },take.id===state.reviewId);
    review.id='review-'+take.id;review.className='shot-list-row shot-take';review.setAttribute('aria-label','Review '+cameraTakeLabel(take,slate)+(take.circle?' · Circled':''));
    const title=el('span',undefined,'shot-take-title hid-evidence-line hid-evidence-value');title.append(el('b',takeLabel(take)),el('span',cameraOf(slate,take.cameraId)?.label??'—'),el('time',duration(take.durationMs)));
    const foot=el('span',take.timecode+(draft.recordedIds.includes(take.id)?' · Logged':''),'shot-record-code hid-evidence-value');
    review.append(title,el('span',take.note||slate.setup||take.type),foot);
    const circle=pressed(take.circle?'◉':'○',()=>{take.circle=!take.circle;app.save();localStatus(takeLabel(take)+(take.circle?' circled':' not circled'));rerender(state.circledOnly&&!take.circle?'shot-circle-filter':'circle-'+take.id);},take.circle);
    circle.id='circle-'+take.id;circle.className='shot-circle';circle.setAttribute('aria-label',(take.circle?'Uncircle ':'Circle ')+cameraTakeLabel(take,slate));
    node.append(review,circle);return node;
  }

  function coverageTakes({scene,circledOnly}) { return project().takes.filter(row=>row.sceneId===scene.id&&(!circledOnly||row.circle)); }

  function setDrawArmed(state,armed) {
    state.drawArmed=armed;
    if(armed&&state.hiddenLines){state.hiddenLines=false;rerender();return;}
    document.getElementById('shot-draw').setAttribute('aria-pressed',String(armed));
    document.getElementById('shot-paper').classList.toggle('draw-armed',armed);
    document.getElementById('shot-draw-help').textContent=armed?'Choose a camera tube or script segment. Esc to cancel.':'';
  }

  function drawRail(state) {
    const {draft}=state, frozen=Boolean(draft.recordedId);
    const panel=el('nav',undefined,'shot-draw');panel.setAttribute('aria-label','Draw and review tools');
    const draw=cmd('Draw','shot-draw',()=>setDrawArmed(state,!state.drawArmed),frozen);
    draw.setAttribute('aria-pressed',String(state.drawArmed));
    draw.setAttribute('aria-describedby','shot-draw-help');
    const hides=pressed(state.hiddenLines?'Show All':'Hide All',()=>{
      state.hiddenLines=!state.hiddenLines;
      if(state.hiddenLines)state.drawArmed=false;
      rerender('shot-hide');
    },state.hiddenLines);hides.id='shot-hide';
    const circled=input('','checkbox');circled.id='shot-circle-filter';circled.checked=state.circledOnly;circled.onchange=()=>{state.circledOnly=circled.checked;rerender(circled.id);};
    const colors=el('div',undefined,'shot-colors');colors.append(el('span','Color'));
    for(const [name,hex] of swatches){const b=pressed('',()=>{editLine(state,()=>draft.color=hex,'shot-color-'+name);},draft.color===hex);b.style.setProperty('--swatch',hex);b.id='shot-color-'+name;b.disabled=frozen;b.setAttribute('aria-label','Use '+name+' draft line');colors.append(b);}
    const undo=cmd('Undo','shot-undo',()=>moveHistory(state,false),!draft.undo.length||frozen);
    const redo=cmd('Redo','shot-redo',()=>moveHistory(state,true),!draft.redo.length||frozen);
    const edit=cmd('Edit','shot-edit-line',()=>{
      const selected=state.revision.segments.find(row=>row.id===state.segmentId);
      if(selected)lineDialog(state,selected);else setDrawArmed(state,true);
    },frozen);
    panel.append(draw,hides,field('Circle takes only',circled),colors,undo,redo,edit);
    return panel;
  }

  function lanes(state) {
    const {slate,draft,scene,revision}=state;
    if(state.hiddenLines)return [];
    const rows=[];
    const reviewed=getTake(state.reviewId);
    const recordLane=(take,kind,ink)=>{
      const owner=app.lookup('slates',take.slateId), camera=cameraOf(owner,take.cameraId)?.label??'';
      return {kind,ink,record:take,caption:(owner?.label??'')+' '+pad(take.number)+(owner?.cameras.length>1?' '+camera:''),title:takeLabel(take)+' Camera '+camera+(kind==='review'?' reviewed':''),id:take.id};
    };
    if(reviewed?.sceneId===scene.id&&reviewed?.revisionId===revision.id)rows.push(recordLane(reviewed,'review','#962b25'));
    if(!draft.recordedId){
      for(const cameraId of draft.cameraIds){
        const line=cameraLine(state,cameraId),camera=cameraOf(slate,cameraId)?.label??'';
        rows.push({kind:draft.cameraId===cameraId?'draft':'armed',ink:line.color,record:line,caption:camera,title:'Draft '+pad(draft.number)+' Camera '+camera,id:cameraId});
      }
    }else for(const id of draft.recordedIds)if(id!==reviewed?.id)rows.push(recordLane(getTake(id),'logged','#28613a'));
    if(state.coverage)for(const take of coverageTakes(state).filter(row=>row.revisionId===revision.id&&row.id!==reviewed?.id&&!draft.recordedIds.includes(row.id)))rows.push(recordLane(take,'other',take.lineColor??'#66517e'));
    return rows;
  }

  function svg(tag,attributes) { const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);return node; }
  function paintLine(lane,row,index,segments) {
    const {record}=lane;
    const a=segments.findIndex(item=>item.id===record.startId), b=segments.findIndex(item=>item.id===record.endId);
    const isStart=index===a,isEnd=index===b;
    if(index<a||index>b)return null;
    const mode=record.marks?.[row.id]??'on';
    const top=isStart?7:0,bottom=isEnd?52:60;
    let path='M12 '+top;
    if(mode==='off')for(let y=top+4;y<bottom-2;y+=4)path+='L'+(y%8===0?8:16)+' '+y;
    path+='L12 '+bottom;
    if(mode==='dirty')path+=' M7 26l5-6 5 6-5 6z';
    if(isStart)path+=' M5 11l7-4 7 4';
    if(isEnd)path+=' M6 46l6 6 6-6';
    const node=svg('svg',{viewBox:'0 0 24 60',preserveAspectRatio:'none','aria-hidden':'true'});
    node.append(svg('path',{d:path,fill:'none',stroke:'currentColor','stroke-width':lane.kind==='review'?2:1.4,'vector-effect':'non-scaling-stroke'}));
    return node;
  }

  function scriptPage(state,segments) {
    const page=el('div',undefined,'shot-paper se-slab se-scroll');page.id='shot-paper';page.tabIndex=0;page.setAttribute('aria-label','Lined screenplay');
    page.classList.toggle('draw-armed',state.drawArmed);
    const article=el('article',undefined,'se-paper shot-screenplay');
    const columns=lanes(state);
    article.style.setProperty('--lanes',String(columns.length));
    const header=el('div',undefined,'shot-page-row shot-page-head');
    const caps=el('div',undefined,'shot-tubes');
    for(const lane of columns){
      const cap=el('span',lane.caption,'shot-tube-cap');cap.title=lane.title;cap.setAttribute('aria-label',lane.title);cap.style.color=lane.ink;caps.append(cap);
    }
    header.append(caps,el('span',state.scene.number+'  ·  '+state.revision.label+'  ·  p. '+(state.scene.metadata.page||'—')));
    article.append(header);
    const query=state.query.trim().toLowerCase();
    for(let index=0;index<segments.length;index++){
      const row=segments[index], line=el('div',undefined,'shot-page-row');
      const gutter=el('div',undefined,'shot-tubes');
      for(const lane of columns){
        const lineCell=lane.kind==='draft'?button('',()=>lineDialog(state,row)):el('span');
        lineCell.className='shot-tube '+lane.kind;lineCell.style.color=lane.ink;
        if(lane.kind==='draft'){lineCell.id='shot-tube-'+row.id;lineCell.setAttribute('aria-label','Line '+label(row));}
        else lineCell.setAttribute('aria-hidden','true');
        const graphic=paintLine(lane,row,index,segments);
        if(graphic)lineCell.append(graphic);
        if(!graphic&&lane.kind==='draft')lineCell.classList.add('empty');
        gutter.append(lineCell);
      }
      const text=el('div',undefined,'shot-words '+row.kind+(state.segmentId===row.id?' selected':''));
      if(row.speaker)text.append(el('strong',row.speaker,'shot-speaker'));
      const action=state.draft.recordedId?el(row.kind==='scene'?'h2':'p'):button('',()=>lineDialog(state,row));
      action.className='shot-segment';action.id='shot-segment-'+row.id;
      if(action instanceof HTMLButtonElement)action.setAttribute('aria-label','Edit line: '+label(row));
      const offset=query?row.text.toLowerCase().indexOf(query):-1;
      if(offset>=0)action.append(row.text.slice(0,offset),el('mark',row.text.slice(offset,offset+query.length)),row.text.slice(offset+query.length));else action.textContent=row.text;
      text.append(action);
      const annotation=state.draft.annotations[row.id];
      if(annotation)text.append(el('aside',annotation.kind+(annotation.text?' · '+annotation.text:''),'shot-inline-note'));
      line.append(gutter,text);article.append(line);
    }
    const reviewed=getTake(state.reviewId);
    const rule=el('div',undefined,'shot-paper-key');
    if(reviewed?.revisionId===state.revision.id){const [start,end]=takeEnds(segments,reviewed),owner=app.lookup('slates',reviewed.slateId);rule.append(el('div','Review · '+cameraTakeLabel(reviewed,owner)+(reviewed.circle?' · Circled':'')+' · '+start+' → '+end));}
    const draft=state.draft;
    for(const cameraId of draft.cameraIds){
      const line=cameraLine(state,cameraId), [start,end]=takeEnds(segments,line);
      const cameraMark=draft.cameraIds.length>1?' · Camera '+cameraOf(state.slate,cameraId).label:'';
      rule.append(el('div',(draft.recordedId?'Logged':'Draft')+' · Take '+pad(draft.number)+cameraMark+' · '+start+' → '+end));
    }
    page.append(article,rule);return page;
  }

  function footer(state) {
    const footer=el('div',undefined,'shot-footer');
    const search=input(state.query,'search');search.id='shot-search';search.placeholder='Find in scene';search.setAttribute('aria-label','Find in scene');
    search.onchange=()=>{state.query=search.value;rerender(search.id);app.mounts.shot.querySelector('mark')?.scrollIntoView({block:'nearest'});};
    const review=getTake(state.reviewId);
    const guidance=el('output',state.drawArmed?'Choose a camera tube or script segment. Esc to cancel.':'','shot-draw-help');
    guidance.id='shot-draw-help';guidance.setAttribute('aria-live','polite');
    footer.append(search,guidance,el('output',review?takeLabel(review)+' reviewed'+(review.circle?' · Circled':''):'No take reviewed'));
    return footer;
  }

  function capture(draft) { return {startId:draft.startId,endId:draft.endId,color:draft.color,marks:{...draft.marks},annotations:structuredClone(draft.annotations)}; }
  function editLine(state,change,focus) {
    const draft=state.draft;
    if(draft.recordedId)return false;
    const previous=capture(draft);
    change(draft);
    if(JSON.stringify(previous)!==JSON.stringify(capture(draft))){draft.undo.push(previous);draft.redo.length=0;}
    rerender(focus);
  }

  function moveHistory(state,redo) {
    const draft=state.draft, from=redo?draft.redo:draft.undo, to=redo?draft.undo:draft.redo;
    if(!from.length || draft.recordedId)return;
    to.push(capture(draft));Object.assign(draft,from.pop());rerender(from.length?(redo?'shot-redo':'shot-undo'):'shot-edit-line');
  }

  function lineDialog(state,row) {
    const {draft,revision,scene}=state;
    if(draft.recordedId)return;
    state.segmentId=row.id;
    if(state.drawArmed)setDrawArmed(state,false);
    const paper=document.getElementById('shot-paper');
    paper.querySelector('.shot-words.selected')?.classList.remove('selected');
    document.getElementById('shot-segment-'+row.id)?.closest('.shot-words')?.classList.add('selected');
    const segments=revision.segments, index=segments.indexOf(row), a=segments.findIndex(item=>item.id===draft.startId), b=segments.findIndex(item=>item.id===draft.endId);
    const body=el('div',undefined,'shot-line-menu');
    body.append(el('blockquote',label(row),'se-slab'));
    const grid=el('div',undefined,'shot-line-commands');
    const end=(id,value,caption,disabled)=>{
      const b=button(caption,()=>apply(d=>d[id]=value));b.disabled=disabled;return b;
    };
    const finish=()=>document.getElementById('common-dialog').close();
    const apply=change=>{editLine(state,change);finish();};
    for(const [key,text] of [['on','On Camera │'],['off','Off Camera ⌇'],['dirty','Dirty ◇']]){
      const b=button(text,()=>apply(d=>d.marks[row.id]=key));b.disabled=index<a||index>b;grid.append(b);
    }
    const annotation=button('Continuity Mark',()=>annotationDialog(state,'Continuity mark',row));
    grid.append(annotation,end('startId',row.id,'Take Starts Here ╲',index>b),end('endId',row.id,'Take Ends Here ╱',index<a));
    const clear=button('Clear Segment Mark',()=>apply(d=>{delete d.marks[row.id];delete d.annotations[row.id];}));clear.disabled=!draft.marks[row.id]&&!draft.annotations[row.id];
    const copy=button('Copy',()=>{lineClipboard={projectId:project().id,sceneId:scene.id,revisionId:revision.id,record:capture(draft)};localStatus('Copied line for Scene '+scene.number+' · '+revision.label);finish();});
    const paintCopy=button('Copy Reviewed Line',()=>{
      const review=getTake(state.reviewId);lineClipboard={projectId:project().id,sceneId:scene.id,revisionId:revision.id,record:{startId:review.startId,endId:review.endId,marks:{...review.marks},annotations:structuredClone(review.annotations??{}),color:draft.color}};localStatus('Copied reviewed line · '+takeLabel(review));finish();
    });const reviewed=getTake(state.reviewId);paintCopy.disabled=reviewed?.revisionId!==revision.id||reviewed?.sceneId!==scene.id;
    const paste=button('Paste',()=>apply(d=>Object.assign(d,structuredClone(lineClipboard.record))));
    paste.disabled=lineClipboard?.projectId!==project().id||lineClipboard?.sceneId!==scene.id||lineClipboard?.revisionId!==revision.id;
    grid.append(clear,copy,paintCopy,paste);body.append(grid);
    app.showDialog({title:'Line the Script',content:body,actions:[{label:'Cancel'}],className:'shot-lining-dialog'});
  }

  function annotationDialog(state,kind,preset) {
    const rows=state.revision.segments;
    const allowed=kind.includes('dialogue')?rows.filter(row=>row.kind==='dialogue'):kind==='Omit action'?rows.filter(row=>row.kind==='action'):rows;
    const body=el('div',undefined,'se-form');
    const target=choice(allowed.map(row=>[row.id,label(row)]),(allowed.includes(preset)?preset:allowed.find(row=>row.id===state.segmentId)??allowed[0])?.id);
    const text=el('textarea');text.autofocus=true;
    const populate=()=>text.value=state.draft.annotations[target.value]?.text??'';
    target.onchange=populate;populate();body.append(field('Script segment',target),field('Note',text));
    app.showDialog({title:kind,content:body,actions:[{label:'Cancel'},{label:'Save to Draft',primary:true,run:()=>{
      if(!target.value||(!kind.startsWith('Omit')&&!text.value.trim())){text.focus();return false;}
      state.segmentId=target.value;editLine(state,d=>d.annotations[target.value]={kind,text:text.value.trim()});
    }}]});
  }

  function breakdownDialog(scene) {
    const body=el('div',undefined,'se-slab shot-breakdown');
    const add=(title,value)=>body.append(el('h3',title),el('p',value||'—'));
    add('Scene Chronology',scene.number+' · '+scene.metadata.chronology+' · '+scene.metadata.scriptDate+' '+scene.metadata.scriptTime);
    add('Characters',scene.characters.join(', '));add('Breakdown',scene.metadata.breakdown);add('Continuity',scene.notes.map(row=>row.text).join('\n'));
    app.showDialog({title:'Breakdown',content:body});
  }

  function addSceneDialog(slate) {
    const body=el('div',undefined,'se-form');
    const available=project().scenes.filter(row=>!slate.sceneIds.includes(row.id));
    const choiceNode=choice(available.map(row=>[row.id,row.number+' · '+titleOf(row)]),available[0]?.id);
    if(!available.length){app.showDialog({title:'Add Scene',content:el('p','Every scene is already on this slate. Add or import other scenes from Script.')});return;}
    body.append(field('Scene',choiceNode));
    app.showDialog({title:'Add Scene to '+slate.label,content:body,actions:[{label:'Cancel'},{label:'Add Scene',primary:true,run:()=>{
      slate.sceneIds.push(choiceNode.value);app.save();app.openWorkspace('shot',{slateId:slate.id,sceneId:choiceNode.value,takeId:null});
    }}]});
  }

  function slateChooser() {
    const {slate}=current;
    const body=el('div',undefined,'se-form');
    const actions=list();
    for(const row of project().slates){
      const first=app.lookup('scenes',row.sceneIds[0]);
      const buttonNode=pressed((dayOf(row)?.label??'')+' · '+row.label+' · '+titleOf(first),()=>{
        document.getElementById('common-dialog').close();app.openWorkspace('shot',{slateId:row.id,sceneId:current.scene.id,takeId:null});
      },row===slate);
      buttonNode.className='shot-list-row';actions.append(buttonNode);
    }
    const number=input(slate.label);number.setAttribute('aria-label','Slate number');
    const setup=input(slate.setup??'');
    body.append(actions,field('Slate number',number),field('Setup',setup));
    const save=()=>{
      const value=number.value.trim().toUpperCase();
      if(!value || project().slates.some(row=>row!==slate&&row.dayId===slate.dayId&&row.label===value)){number.setCustomValidity('Choose a unique slate number on this shoot day.');number.reportValidity();return false;}
      slate.label=value;slate.setup=setup.value.trim();app.save();rerender('shot-slate');
    };number.oninput=()=>number.setCustomValidity('');
    app.showDialog({title:'Slates',content:body,actions:[{label:'Cancel'},{label:'New Slate',run:()=>{createSlate();return false;}},{label:'Save Slate Details',run:save,primary:true}]});
  }

  function createSlate() {
    const body=el('div',undefined,'se-form');
    const number=input();number.autofocus=true;
    const day=choice(project().days.map(row=>[row.id,row.label]),current.slate.dayId);
    const scene=choice(project().scenes.map(row=>[row.id,row.number+' · '+titleOf(row)]),current.scene.id);
    const labelInput=input('A');
    body.append(field('Slate number',number),field('Shoot Day',day),field('Scene',scene),field('Camera',labelInput));
    app.showDialog({title:'New Slate',content:body,actions:[{label:'Cancel'},{label:'Create Slate',primary:true,run:()=>{
      const value=number.value.trim().toUpperCase();
      if(!value||!labelInput.value.trim()||project().slates.some(row=>row.dayId===day.value&&row.label===value)){number.setCustomValidity('Enter a unique slate number and a camera label.');number.reportValidity();return false;}
      const camera={id:uid('camera'),label:labelInput.value.trim(),body:'',lens:'',sound:''};
      const slate={id:uid('slate'),label:value,dayId:day.value,sceneIds:[scene.value],cameras:[camera],type:'Regular',setup:''};
      project().slates.push(slate);app.save();app.openWorkspace('shot',{slateId:slate.id,sceneId:scene.value,takeId:null});
    }}]});number.oninput=()=>number.setCustomValidity('');
  }

  function cameraDialog(slate,cameraId,adding=false) {
    const body=el('div',undefined,'se-form');
    const camera=adding?null:cameraOf(slate,cameraId);
    const which=choice(slate.cameras.map(row=>[row.id,'Camera '+row.label]),camera?.id);
    const controls={label:input(camera?.label??''),body:input(camera?.body??''),lens:input(camera?.lens??''),sound:input(camera?.sound??''),roll:input(camera?.roll??'')};
    if(!adding){which.onchange=()=>cameraDialog(slate,which.value);body.append(field('Camera',which));}
    for(const [key,label] of [['label','Body label'],['body','Camera Body'],['lens','Lens'],['roll','Camera Roll'],['sound','Sound Roll']])body.append(field(label,controls[key]));
    controls.label.oninput=()=>controls.label.setCustomValidity('');
    app.showDialog({title:(adding?'Add Camera':'Cam/Sound')+' · '+slate.label,content:body,actions:[{label:'Cancel'},{label:'Save Camera',primary:true,run:()=>{
      const data=Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.value.trim()]));
      if(!data.label || slate.cameras.some(row=>row!==camera&&row.label.toUpperCase()===data.label.toUpperCase())){controls.label.setCustomValidity('Enter a unique camera label for this slate.');controls.label.reportValidity();return false;}
      if(camera)Object.assign(camera,data);else slate.cameras.push({id:uid('camera'),...data});
      app.save();app.render();
    }}]});
  }

  function comparePhotos(firstId,slateId) {
    const records=project().takes;
    const first=getTake(firstId)??records.find(row=>row.slateId===slateId)??records[0];
    const second=records.find(row=>row.id!==first?.id&&row.slateId===first?.slateId)??records.find(row=>row.id!==first?.id)??first;
    const body=el('div',undefined,'shot-photo-comparison');
    const choiceId=[first?.id,second?.id], imageId=[null,null];
    if(!first){app.showDialog({title:'Representative Photos',content:el('p','Record a take before assigning reference stills.')});return;}
    const choices=records.map(row=>{const owner=app.lookup('slates',row.slateId);return [row.id,(owner?.label??'')+' · '+cameraTakeLabel(row,owner)];});
    for(let side=0;side<2;side++){
      const pane=el('section',undefined,'shot-photo-pane');
      const takes=choice(choices,choiceId[side]);const images=el('div',undefined,'se-slab shot-thumbs');
      const preview=el('figure',undefined,'shot-photo-view');const file=input('','file');file.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';
      const status=el('p',undefined,'shot-photo-status');status.setAttribute('role','status');
      const mark=button('Set Representative',()=>{
        for(const row of project().attachments)if(row.takeId===choiceId[side])row.representative=row.id===imageId[side];
        app.save();paint();status.textContent='Representative still saved to this take.';
      });
      function paint(){
        const rows=project().attachments.filter(row=>row.takeId===choiceId[side]);
        const active=rows.find(row=>row.id===imageId[side])??rows.find(row=>row.representative)??rows[0];
        imageId[side]=active?.id??null;mark.disabled=!active||active.representative;
        images.replaceChildren(...rows.map(row=>{
          const pick=pressed('',()=>{imageId[side]=row.id;paint();images.querySelector('#photo-'+side+'-'+row.id)?.focus();},row===active);pick.id='photo-'+side+'-'+row.id;pick.setAttribute('aria-label',row.name+(row.representative?' · Representative':''));const img=el('img');img.alt='';img.src=row.dataUrl;pick.append(img);return pick;
        }));
        preview.replaceChildren();
        if(active){const img=el('img');img.src=active.dataUrl;img.alt=active.name;preview.append(img,el('figcaption',active.name+(active.representative?' · Representative':'')));}
        else preview.append(el('figcaption','No still attached to this take.'));
      }
      takes.onchange=()=>{choiceId[side]=takes.value;imageId[side]=null;paint();};
      file.onchange=()=>{
        const chosen=file.files[0];if(!chosen)return;
        const takeId=choiceId[side];
        if(!/^image\/(?:png|jpeg|webp|gif|avif)$/.test(chosen.type)){status.textContent='Choose a JPEG, PNG, WebP, GIF or AVIF image.';return;}
        const reader=new FileReader();
        reader.onerror=()=>status.textContent='The selected image could not be opened.';
        reader.onload=()=>{
          if(!pane.isConnected)return;
          const id=uid('attachment');project().attachments.push({id,takeId,name:chosen.name,mime:chosen.type,dataUrl:reader.result,representative:false});
          if(takeId===choiceId[side])imageId[side]=id;
          app.save();paint();status.textContent='Local still attached to '+takeLabel(getTake(takeId))+'.';file.value='';
        };reader.readAsDataURL(chosen);
      };
      const controls=el('div',undefined,'shot-photo-controls');controls.append(field('Import Still',file),mark,status);
      pane.append(field(side===0?'Slate / Take A':'Slate / Take B',takes),images,preview,controls);body.append(pane);paint();
    }
    app.showDialog({title:'Representative Photos',content:body,actions:[{label:'Done'}],className:'shot-photo-dialog'});
  }

  function openTool(tool,scope={}) {
    const take=getTake(scope.takeId);
    const active = app.getContext().workspace==='shot'?current:null;
    const slate=app.lookup('slates',scope.slateId??take?.slateId??active?.slate.id);
    if(tool==='photos'){comparePhotos(take?.id,slate?.id);return;}
    if(tool==='camSound'&&slate)cameraDialog(slate,scope.cameraId??take?.cameraId??(active?.slate===slate?active.draft.cameraId:null));
  }

  app.shot={openTool};
  const shotMount=app.mounts.shot;
  for(const name of ['focusin','focusout','input','select'])shotMount.addEventListener(name,event=>rememberControl(mountedState,event.target));
  document.addEventListener('selectionchange',()=>rememberControl(mountedState,document.activeElement));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&app.getContext().workspace==='shot'&&mountedState?.drawArmed&&!document.getElementById('common-dialog').open){
      event.preventDefault();setDrawArmed(mountedState,false);
    }
  });
  app.registerWorkspace('shot',{render,leave(mount){savePosition(mount,current,true);clearInterval(clockTimer);}});
})();
