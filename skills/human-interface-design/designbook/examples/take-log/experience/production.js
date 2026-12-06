/* Day and unit records are authored here; take coverage is opened in Shot, not edited in Production. */
(() => {
  'use strict';
  const app=window.TakeLog;
  const {el,button,field,uid}=app;
  const project=()=>app.getProject();
  const panels=['Slates','Scenes','Setups','Wild Tracks','Weather','On Set Notes','Editor Notes','Prod Notes','Time'];
  const uiByProject=new Map();
  const takeLabel=take=>'Take '+String(take.number).padStart(2,'0');
  const duration=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
  function shotTime(rows, takeOf = row => row) {
    const longestBySlate = new Map();
    let total = 0;
    for (const row of rows) {
      const {slateId, number, durationMs} = takeOf(row);
      let byNumber = longestBySlate.get(slateId);
      if (!byNumber) longestBySlate.set(slateId, byNumber = new Map());
      const previous = byNumber.get(number) ?? 0;
      if (durationMs > previous) {
        byNumber.set(number, durationMs);
        total += durationMs - previous;
      }
    }
    return total;
  }
  const title=scene=>app.revision(scene)?.segments[0]?.text??'—';
  const unitName=id=>app.lookup('units',id)?.name??'Unassigned';
  const state=()=>{
    const id=project().id;
    if(!uiByProject.has(id))uiByProject.set(id,{tab:'Slates',rowId:null,sceneFilter:'',listScroll:new Map()});
    return uiByProject.get(id);
  };
  function input(value='',type='text'){const node=el('input');node.type=type;node.value=value;return node;}
  function textarea(value=''){const node=el('textarea');node.value=value;return node;}
  function select(choices,value){const node=el('select');for(const [id,label] of choices)node.add(new Option(label,id));node.value=value;return node;}
  function pressed(name,action,on){const node=button(name,action);node.setAttribute('aria-pressed',String(on));return node;}
  function opening(label,key,run){const node=button(label,run);node.id=key;return node;}
  function setError(node,message){node.setCustomValidity(message);node.reportValidity();node.focus();return false;}
  function restartValidation(...nodes){for(const node of nodes)node.oninput=()=>node.setCustomValidity('');}
  function save(focus){app.save();app.render();if(focus)document.getElementById(focus)?.focus({preventScroll:true});}
  const daySlates=day=>project().slates.filter(row=>row.dayId===day.id);
  const dayTakes=day=>{
    const relevant=new Set(daySlates(day).map(row=>row.id));
    return project().takes.filter(row=>relevant.has(row.slateId));
  };
  const getDay=ctx=>app.lookup('days',ctx.dayId)??project().days.at(-1);
  function goDay(day){
    const first=daySlates(day)[0];
    state().rowId=null;state().sceneFilter='';
    app.openWorkspace('production',{dayId:day.id,sceneId:first?.sceneIds[0]??app.getContext().sceneId,slateId:first?.id??null,takeId:null});
    document.getElementById('prod-'+day.id)?.focus({preventScroll:true});
  }

  function dayDialog(day){
    const p=project(), ctx=app.getContext(), content=el('div',undefined,'se-form');
    const sample=p.days.at(-1);
    const label=input(day?.label??('Day '+(p.days.length?Math.max(p.days.length,...p.days.map(row=>Number(row.label.match(/\d+/)?.[0]??0)))+1:1)));label.autofocus=true;
    const date=input(day?.date??sample?.date??'','date');
    const unit=select(p.units.map(row=>[row.id,row.name]),day?.unit??getDay(ctx)?.unit??p.units[0]?.id);
    const reportGroup=select([['','No report group'],...p.reportGroups.map(row=>[row.id,row.title])],day?.reportGroupId??'');
    content.append(field('Day',label),field('Date',date),field('Unit',unit),field('Report group',reportGroup));
    restartValidation(label,date);
    app.showDialog({title:day?'Shoot Day Details':'Add Shoot Day',content,actions:[{label:'Cancel'},{label:day?'Save Shoot Day':'Add Shoot Day',primary:true,run:()=>{
      if(!label.value.trim())return setError(label,'Enter the shoot day label.');
      if(!date.value)return setError(date,'Choose the shoot date.');
      const draft={label:label.value.trim(),date:date.value,unit:unit.value,reportGroupId:reportGroup.value};
      const record=day??{id:uid('day'),timings:{},notes:[],credits:[],weather:'',wildTracks:[]};
      Object.assign(record,draft);if(!day)p.days.push(record);
      app.save();goDay(record);
    }}]});
  }

  function unitPicker(day){
    const rows=el('div',undefined,'se-slab prod-menu-list');
    let selected=day.unit;
    const paint=()=>rows.replaceChildren(...project().units.map(row=>pressed(row.name,()=>{selected=row.id;paint();rows.querySelector('[aria-pressed="true"]').focus();},row.id===selected)));
    paint();
    app.showDialog({title:'Unit · '+day.label,content:rows,actions:[{label:'Cancel'},{label:'Set Unit',primary:true,run:()=>{day.unit=selected;save('prod-unit');}}]});
  }

  function manageUnits(){
    const p=project(), content=el('div',undefined,'se-form'), rows=el('div',undefined,'se-slab prod-menu-list');
    for(const row of p.units){const crew=p.participants.filter(person=>person.unitId===row.id);rows.append(button(row.name+(crew.length?' · '+crew.map(person=>person.name).join(', '):''),()=>editUnit(row)));}
    content.append(rows);app.showDialog({title:'Units',content,actions:[{label:'Done'},{label:'Add Unit',primary:true,run:()=>{editUnit();return false;}}]});
  }

  function editUnit(unit){
    const p=project(), content=el('div',undefined,'se-form');
    const name=input(unit?.name);name.autofocus=true;
    const has=new Set(p.participants.filter(row=>row.unitId===unit?.id).map(row=>row.id));
    const list=el('div',undefined,'se-slab prod-menu-list');
    for(const person of p.participants){
      const box=input('','checkbox');box.checked=has.has(person.id);box.onchange=()=>box.checked?has.add(person.id):has.delete(person.id);
      list.append(field(person.name+' · '+person.title,box));
    }
    if(!p.participants.length)list.append(el('p','Add a participant in Crew / Participants.','prod-empty'));
    content.append(field('Unit name',name),el('h3','Continuity Department'),list);
    restartValidation(name);
    app.showDialog({title:unit?'Edit Unit':'Add Unit',content,actions:[{label:'Cancel'},{label:'Save Unit',primary:true,run:()=>{
      const value=name.value.trim();
      if(!value||p.units.some(row=>row!==unit&&row.name.toLowerCase()===value.toLowerCase()))return setError(name,'Choose a unique unit name.');
      const record=unit??{id:uid('unit')};record.name=record.label=value;if(!unit)p.units.push(record);
      for(const person of p.participants){if(has.has(person.id))person.unitId=record.id;else if(person.unitId===record.id)person.unitId='';}
      save('prod-units');
    }}]});
  }

  function manageParticipants(){
    const list=el('div',undefined,'se-slab prod-menu-list');
    for(const item of project().participants)list.append(button(item.name+' · '+item.title+' · '+unitName(item.unitId),()=>editParticipant(item)));
    if(!list.childElementCount)list.append(el('p','No participants.','prod-empty'));
    app.showDialog({title:'Crew / Participants',content:list,actions:[{label:'Done'},{label:'Add Participant',primary:true,run:()=>{editParticipant();return false;}}]});
  }

  function editParticipant(item){
    const p=project(), content=el('div',undefined,'se-form');
    const name=input(item?.name);name.autofocus=true;
    const title=input(item?.title??'Script Supervisor');
    const unit=select([['','Unassigned'],...p.units.map(row=>[row.id,row.name])],item?.unitId??'');
    const email=input(item?.email??'','email');email.placeholder='Optional; not used to send';
    content.append(field('Name',name),field('Title',title),field('Unit',unit),field('Email',email));restartValidation(name,title);
    app.showDialog({title:item?'Edit Participant':'New Participant',content,actions:[{label:'Cancel'},{label:'Save Participant',primary:true,run:()=>{
      if(!name.value.trim())return setError(name,'Enter a name.');
      if(!title.value.trim())return setError(title,'Enter a credit or crew title.');
      if(!email.reportValidity())return false;
      const person=item??{id:uid('participant')};Object.assign(person,{name:name.value.trim(),title:title.value.trim(),unitId:unit.value,email:email.value.trim()});
      if(!item)p.participants.push(person);save('prod-participants');
    }}]});
  }

  function header(day){
    const row=el('div',undefined,'prod-heading');
    const label=input(day.label);label.id='prod-day-name';
    label.onchange=()=>{if(label.value.trim())day.label=label.value.trim();save(label.id);};
    const date=input(day.date,'date');date.id='prod-date';date.onchange=()=>{if(date.value)day.date=date.value;save(date.id);};
    const saved=opening('Saved Reports','prod-saved',()=>app.reports.saved({dayId:day.id}));
    row.append(field('Day',label),field('Date',date),opening('Unit','prod-unit',()=>unitPicker(day)),el('span',unitName(day.unit),'prod-unit-value'),saved);
    return row;
  }

  function dayRail(day){
    const p=project(), aside=el('aside',undefined,'prod-day-rail');aside.setAttribute('aria-label','Shoot days');
    const list=el('div',undefined,'se-slab se-scroll prod-day-list');
    const groups=new Map();
    for(const row of p.days){const group=row.reportGroupId??'';if(!groups.has(group))groups.set(group,[]);groups.get(group).push(row);}
    for(const [id,days] of groups){
      list.append(el('h2',p.reportGroups.find(row=>row.id===id)?.title??'Shoot Days'));
      for(const row of days){
        const b=pressed('',()=>goDay(row),row===day);b.id='prod-'+row.id;b.dataset.workspaceFocus='';
        const top=el('span',undefined,'prod-day-date');top.append(el('b',row.label),el('time',row.date));b.append(top,el('span','Unit: '+unitName(row.unit)));list.append(b);
      }
    }
    if(!p.days.length)list.append(el('p','No shoot days yet.','prod-empty'));
    const actions=el('div',undefined,'prod-day-controls');
    const i=p.days.indexOf(day);
    const prev=button('Up',()=>goDay(p.days[i-1]));prev.disabled=i<=0;
    const next=button('Dn',()=>goDay(p.days[i+1]));next.disabled=i<0||i===p.days.length-1;
    const add=opening('Add Shoot Day','prod-add-day',()=>dayDialog());add.dataset.workspaceFocus='';
    actions.append(prev,next,add);aside.append(list,actions);return aside;
  }

  function selectSlateRow(slate,take){state().rowId=take?.id??slate.id;}
  function openShot(slate,take,sceneId=take?.sceneId??slate.sceneIds[0]){
    selectSlateRow(slate,take);
    app.openWorkspace('shot',{dayId:slate.dayId,slateId:slate.id,sceneId,takeId:take?.id??null,revisionId:take?.revisionId});
  }

  function slateCard(slate,take){
    const camera=slate.cameras.find(row=>row.id===take?.cameraId)??slate.cameras[0];
    const scene=app.lookup('scenes',take?.sceneId??slate.sceneIds[0]);
    const rev=app.revision(scene,take?.revisionId);
    const row=el('article',undefined,'se-slab prod-slate-row');
    if(state().rowId===(take?.id??slate.id))row.classList.add('prod-highlight');
    const stamp=el('div',undefined,'prod-stamp');stamp.append(el('strong',slate.label),el('span','Scene '+(scene?.number??'—')));
    const identity=el('div',undefined,'prod-identity');identity.append(el('strong',camera?.label??'—'),el('span',take?takeLabel(take):'No takes'));
    const detail=el('div',undefined,'prod-slate-detail');
    detail.append(el('strong',slate.setup||slate.type),el('span',take?.note||title(scene)),el('small','Body: '+(camera?.body||'—')+'    CR: '+(camera?.roll||'—')+'    SR: '+(camera?.sound||'—')+'    Lens: '+(camera?.lens||'—')));
    if(take){
      const start=rev?.segments.find(row=>row.id===take.startId),end=rev?.segments.find(row=>row.id===take.endId);
      const endpoint=row=>row?.speaker?row.speaker+': '+row.text:row?.text??'—';
      detail.append(el('small',(take.circle?'◉ Circled · ':'')+duration(take.durationMs)+' · '+take.timecode+' · '+(rev?.label??'')),el('small','Start: '+endpoint(start)+'   End: '+endpoint(end),'prod-endpoints'));
    }
    const actions=el('div',undefined,'prod-slate-actions');
    const go=opening('View Shot','prod-view-'+(take?.id??slate.id),()=>openShot(slate,take));
    go.setAttribute('aria-label','View Shot '+slate.label+(take?' '+takeLabel(take)+(slate.cameras.length>1?' Camera '+camera.label:''):''));
    const photo=button('Photos',()=>{selectSlateRow(slate,take);app.shot.openTool('photos',{slateId:slate.id,takeId:take.id});});photo.disabled=!take;
    actions.append(go,photo);
    row.append(stamp,identity,detail,actions);return row;
  }

  function addSlate(day){
    const p=project(), body=el('div',undefined,'se-form');
    if(!p.scenes.length){body.append(el('p','Import or add a script scene before creating a slate.'));app.showDialog({title:'Add Slate',content:body,actions:[{label:'Cancel'},{label:'Go to Script',run:()=>app.openWorkspace('script')}]});return;}
    const name=input();name.autofocus=true;
    const scene=select(p.scenes.map(row=>[row.id,row.number+' · '+title(row)]),app.getContext().sceneId??p.scenes[0].id);
    const setup=input(), camera=input('A');body.append(field('Slate',name),field('Scene',scene),field('Setup',setup),field('Camera label',camera));restartValidation(name,camera);
    app.showDialog({title:'Add Slate · '+day.label,content:body,actions:[{label:'Cancel'},{label:'Open Shot',primary:true,run:()=>{
      const label=name.value.trim().toUpperCase();
      if(!label||daySlates(day).some(row=>row.label===label))return setError(name,'Enter a unique slate number for this day.');
      if(!camera.value.trim())return setError(camera,'Enter a camera identity.');
      const slate={id:uid('slate'),label,dayId:day.id,sceneIds:[scene.value],cameras:[{id:uid('camera'),label:camera.value.trim(),body:'',lens:'',sound:''}],setup:setup.value.trim(),type:'Regular'};
      p.slates.push(slate);app.save();openShot(slate);
    }}]});
  }

  function creditDialog(day,scene){
    const rev=app.revision(scene), entry=scene.credits.find(row=>row.dayId===day.id&&row.revisionId===rev.id);
    const body=el('div',undefined,'se-form');
    const eighths=input(entry?.eighths??0,'number');eighths.min='0';eighths.max=String(scene.metadata.eighths);eighths.required=true;eighths.autofocus=true;
    body.append(field('Credit (eighths)',eighths));
    app.showDialog({title:'Credit Scene '+scene.number+' · '+day.label,content:body,actions:[{label:'Cancel'},{label:'Set Credit',primary:true,run:()=>{
      if(!eighths.reportValidity())return false;
      if(entry)entry.eighths=eighths.valueAsNumber;else scene.credits.push({dayId:day.id,revisionId:rev.id,eighths:eighths.valueAsNumber});
      save();
    }}]});
  }

  function sceneCards(day,filter){
    const slates=daySlates(day), takes=dayTakes(day);
    const dayIds=new Set(slates.flatMap(row=>row.sceneIds));
    const rows=project().scenes.filter(scene=>(dayIds.has(scene.id)||scene.credits.some(row=>row.dayId===day.id))&&(!filter||scene.id===filter));
    return rows.map(scene=>{
      const row=el('article',undefined,'se-slab prod-edit-card');
      const credits=scene.credits.filter(item=>item.dayId===day.id);
      const local=takes.filter(item=>item.sceneId===scene.id);
      const body=el('div');body.append(el('strong','Scene '+scene.number+' · '+title(scene)),el('p','Credited: '+credits.reduce((sum,item)=>sum+item.eighths,0)+'/8 · Recorded: '+local.length+' · Circled: '+local.filter(item=>item.circle).length));
      const table=el('div',undefined,'prod-row-actions');table.append(button('Credit',()=>creditDialog(day,scene)));
      const shot=slates.find(item=>item.sceneIds.includes(scene.id));
      if(shot){const reviewed=local.find(take=>take.slateId===shot.id&&take.circle)??local.find(take=>take.slateId===shot.id);table.append(button('View Shot',()=>openShot(shot,reviewed,scene.id)));}
      table.append(button('Scene Reports',()=>app.reports.open({source:'script',sceneId:scene.id,dayId:day.id,episodeId:scene.episode,dayScoped:true})));
      row.append(body,table);return row;
    });
  }

  function setupCards(day){
    return daySlates(day).map(slate=>{
      const row=el('article',undefined,'se-slab prod-edit-card'), body=el('div');body.append(el('strong',slate.label),el('p',slate.setup||'No setup note'));
      const actions=el('div',undefined,'prod-row-actions');
      actions.append(button('Edit Setup',()=>{
        const control=input(slate.setup);control.autofocus=true;app.showDialog({title:'Setup · '+slate.label,content:field('Description',control),actions:[{label:'Cancel'},{label:'Save Setup',primary:true,run:()=>{slate.setup=control.value.trim();save();}}]});
      }),button('Cam/Sound',()=>app.shot.openTool('camSound',{slateId:slate.id})));
      row.append(body,actions);return row;
    });
  }

  function collectionPanel(day,kind){
    const key=kind==='Wild Tracks'?'wildTracks':'notes';
    const rows=(day[key]??[]).filter(row=>key==='wildTracks'||row.kind===kind);
    return rows.map(row=>{
      const card=el('article',undefined,'se-slab prod-edit-card');const body=el('div');
      const related=app.lookup('scenes',row.sceneId);
      body.append(el('strong',row.label||kind+(related?' · Scene '+related.number:'')),el('p',row.text));
      if(row.timecode)body.append(el('small',row.timecode));
      card.append(body,button('Edit',()=>collectionDialog(day,kind,row)));return card;
    });
  }

  function collectionDialog(day,kind,row){
    const wild=kind==='Wild Tracks',body=el('div',undefined,'se-form');
    const scene=select([['','Whole day'],...project().scenes.map(s=>[s.id,s.number+' · '+title(s)])],row?.sceneId??'');
    const label=input(row?.label??'');const text=textarea(row?.text??'');text.autofocus=true;
    const timecode=input(row?.timecode??'');timecode.placeholder='HH:MM:SS:FF';
    if(wild)body.append(field('Track label',label),field('Timecode',timecode));
    body.append(field('Scope',scene),field(wild?'Description':'Note',text));restartValidation(text);
    app.showDialog({title:(row?'Edit ':'Add ')+kind+' · '+day.label,content:body,actions:[{label:'Cancel'},{label:'Save',primary:true,run:()=>{
      if(!text.value.trim())return setError(text,'Enter the note or track description.');
      const record=row??{id:uid(wild?'track':'note'),kind};Object.assign(record,{sceneId:scene.value||null,text:text.value.trim(),label:label.value.trim(),timecode:timecode.value.trim()});
      if(!row){const key=wild?'wildTracks':'notes';(day[key]??=[]).push(record);}
      save();
    }}]});
  }

  function timeOrWeather(day,isTime){
    const card=el('div',undefined,'se-slab prod-form-card');
    const form=el('form',undefined,'se-form');
    const fields=isTime?Object.fromEntries([['call','Call'],['firstShot','First Shot'],['mealOut','Meal Out'],['mealIn','Meal In'],['wrap','Wrap']].map(([key,title])=>{
      const item=input(day.timings[key]??'','time');form.append(field(title,item));return [key,item];
    })):null;
    const conditions=isTime?null:textarea(day.weather??'');if(conditions)form.append(field('Weather / Conditions',conditions));
    const apply=el('button','Save '+(isTime?'Times':'Weather'),'se-primary');apply.id=isTime?'prod-save-time':'prod-save-weather';
    form.onsubmit=event=>{event.preventDefault();if(fields)for(const [key,node] of Object.entries(fields))day.timings[key]=node.value;else day.weather=conditions.value.trim();app.notify((isTime?'Times':'Weather')+' saved · '+day.label);save(apply.id);};
    form.append(apply);card.append(form);return card;
  }

  function reportFooter(day, tab, slates, takes){
    const bar=el('div',undefined,'prod-result-bar');
    const credits=project().scenes.reduce((sum,scene)=>sum+scene.credits.filter(row=>row.dayId===day.id).reduce((n,row)=>n+row.eighths,0),0);
    const totals=el('div',undefined,'prod-totals');
    totals.append(el('span','Slates: '+slates.length),el('span','Clips: '+takes.length),el('span','Credited: '+credits+'/8'),el('span','Shot time: '+duration(shotTime(takes))));bar.append(totals);
    if(tab==='Slates')bar.append(button('Add Slate',()=>addSlate(day)));
    if(['Wild Tracks','On Set Notes','Editor Notes','Prod Notes'].includes(tab))bar.append(button(tab==='Wild Tracks'?'Add Wild Track':'Add Note',()=>collectionDialog(day,tab)));
    return bar;
  }

  function panelContents(day,ui,slates,takes){
    switch(ui.tab){
      case 'Slates':return slates.flatMap(slate=>{const rows=takes.filter(take=>take.slateId===slate.id&&(!ui.sceneFilter||take.sceneId===ui.sceneFilter));return rows.length?rows.map(take=>slateCard(slate,take)):!ui.sceneFilter&&!takes.some(take=>take.slateId===slate.id)?[slateCard(slate,null)]:[];});
      case 'Scenes':return sceneCards(day,ui.sceneFilter);
      case 'Setups':return setupCards(day);
      case 'Weather':return [timeOrWeather(day,false)];
      case 'Time':return [timeOrWeather(day,true)];
      default:return collectionPanel(day,ui.tab);
    }
  }

  function productionFooter(day){
    const bar=document.getElementById('production-footer-tools');
    const participants=opening('Participants','prod-participants',manageParticipants);
    const units=opening('Units','prod-units',manageUnits);
    const slates=day?daySlates(day):[], takes=day?dayTakes(day):[], selected=takes.find(row=>row.id===state().rowId);
    const slate=slates.find(row=>row.id===(selected?.slateId??state().rowId))??slates[0];
    const cam=button('Cam/Sound',()=>app.shot.openTool('camSound',{slateId:slate?.id,takeId:selected?.id}));cam.disabled=!slate;
    const photos=button('Add Photos',()=>app.shot.openTool('photos',{takeId:selected?.id??takes[0]?.id}));photos.disabled=!takes.length;
    bar.replaceChildren(participants,units,cam,photos);
  }

  function revealDay(list){
    const active=list.querySelector('[aria-pressed="true"]');if(!active||!list.clientHeight)return;
    const outer=list.getBoundingClientRect(), inner=active.getBoundingClientRect();
    if(inner.top<outer.top)list.scrollTop+=inner.top-outer.top;
    else if(inner.bottom>outer.bottom)list.scrollTop+=inner.bottom-outer.bottom;
  }
  const sizeObserver=new ResizeObserver(([entry])=>revealDay(entry.target));

  function render(mount,ctx){
    const day=getDay(ctx), ui=state();
    const previous=mount.querySelector('.prod-day-list');if(previous)sizeObserver.unobserve(previous);
    const shell=el('div',undefined,'prod-shell');const rail=dayRail(day);shell.append(rail);
    const detail=el('div',undefined,'prod-detail');
    if(!day){detail.append(el('p','Create a shoot day to enter the production log.','prod-empty se-slab'));}
    else {
      const tabs=el('nav',undefined,'prod-tabs');tabs.setAttribute('aria-label','Production views');
      for(const name of panels){const id='prod-tab-'+name.toLowerCase().replaceAll(' ','-');const b=pressed(name,()=>{ui.tab=name;app.render();document.getElementById(id).focus();},ui.tab===name);b.id=id;tabs.append(b);}
      const slates=daySlates(day),takes=dayTakes(day);
      const body=el('section',undefined,'prod-content se-scroll');body.id='prod-scroll';body.tabIndex=0;
      const key=day.id+'-'+ui.tab;
      const picks=panelContents(day,ui,slates,takes);
      if(!picks.length)picks.push(el('p','No '+ui.tab.toLowerCase()+' in this scope.','prod-empty se-slab'));
      body.append(...picks);body.addEventListener('scroll',()=>ui.listScroll.set(key,body.scrollTop));
      const records=el('div',undefined,'prod-body');const toolbar=el('div',undefined,'prod-filter');
      if(ui.tab==='Slates'||ui.tab==='Scenes'){
        const activeIds=new Set([...slates.flatMap(row=>row.sceneIds),...project().scenes.filter(scene=>scene.credits.some(row=>row.dayId===day.id)).map(row=>row.id)]);
        const filter=select([['','All scenes'],...project().scenes.filter(scene=>activeIds.has(scene.id)).map(scene=>[scene.id,'Scene '+scene.number])],ui.sceneFilter||'');filter.id='prod-scene-filter';
        filter.onchange=()=>{ui.sceneFilter=filter.value;app.render();document.getElementById(filter.id).focus();};toolbar.append(field('Scene',filter));
      }
      records.append(toolbar,body,reportFooter(day,ui.tab,slates,takes));detail.append(header(day),tabs,records);
    }
    shell.append(detail);mount.replaceChildren(shell);
    productionFooter(day);
    const list=rail.querySelector('.prod-day-list');sizeObserver.observe(list);revealDay(list);
    if(day)mount.querySelector('#prod-scroll').scrollTop=ui.listScroll.get(day.id+'-'+ui.tab)??0;
  }

  app.production={shotTime,reportScope:()=>({...app.getContext(),source:'production',sceneId:state().sceneFilter||null})};
  app.registerWorkspace('production',{render});
})();
