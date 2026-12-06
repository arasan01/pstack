/* Script breakdown owns editable production metadata; source segments remain revision snapshots. */
(() => {
  'use strict';
  const app = window.TakeLog;
  const {el,button,field,uid} = app;
  const states = new Map();
  const tabs = [['slug','Slug'],['breakdown','Breakdown'],['extras','Extras'],['props','Set'],['effects','Effects'],['continuity','Notes'],['changes','Changes'],['shots','Shots'],['wild','WT'],['editor','Ed'],['credit','Credit']];
  const stored = () => app.getProject();
  const valueOf = node => node.value.trim();
  const currentScene = () => app.lookup('scenes', app.getContext().sceneId);
  const printTime = seconds => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const label = row => row.speaker ? row.speaker + ': ' + row.text : row.text;
  const searchText = value => value.toLocaleLowerCase();
  const heading = rev => rev?.segments.find(row => row.kind === 'scene')?.text ?? 'Untitled scene';

  function input(value = '', type = 'text') {
    const node = el('input');
    node.type = type;
    node.value = value;
    return node;
  }

  function select(choices, value) {
    const node = el('select');
    for (const [id,label] of choices) node.add(new Option(label,id));
    node.value = value;
    return node;
  }

  function textarea(value = '') {
    const node = el('textarea');
    node.value = value;
    return node;
  }

  function pressed(label, action, on) {
    const node = button(label, action);
    node.setAttribute('aria-pressed',String(on));
    return node;
  }

  function state() {
    const id = stored().id;
    if (!states.has(id)) states.set(id,{previous:false,tab:'slug',queries:['','',''],paperScroll:new Map(),railScroll:0, focus:null});
    return states.get(id);
  }

  function scopeScene(scene) {
    const project = stored();
    const ctx = app.getContext();
    const slate = project.slates.find(row => row.dayId === ctx.dayId && row.sceneIds.includes(scene.id)) ?? project.slates.find(row => row.sceneIds.includes(scene.id));
    return {sceneId:scene.id, slateId:slate?.id ?? null, takeId:null, episodeId:scene.episode};
  }

  function goScene(scene) { app.openWorkspace('script',scopeScene(scene)); }
  function version(scene, ui) {
    if (!scene) return;
    const current = app.revision(scene);
    if (!ui.previous) return current;
    const index = scene.revisions.indexOf(current);
    return scene.revisions[index-1];
  }

  function showShot(scene, slate, take) {
    app.openWorkspace('shot',{dayId:slate.dayId,sceneId:scene.id,slateId:slate.id,takeId:take?.id ?? null,revisionId:take?.revisionId ?? scene.currentRevisionId});
  }

  function episodeManager() {
    const project=stored();
    const body=el('div',undefined,'se-form');
    const number=input('');number.autofocus=true;
    const title=input();
    body.append(field('Episode Number',number),field('Title',title));
    app.showDialog({title:'Add Episode',content:body,actions:[{label:'Cancel'},{label:'Add',primary:true,run:()=>{
      const id=valueOf(number);
      if(!id || project.episodes.some(row=>row.number===id)){number.setCustomValidity('Enter a unique episode number.');number.reportValidity();return false;}
      const episode={id:uid('episode'),number:id,title:valueOf(title)};
      project.episodes.push(episode);app.save();app.openWorkspace('script',{episodeId:episode.id,sceneId:null,slateId:null,takeId:null});
    }}]});
    number.oninput=()=>number.setCustomValidity('');
  }

  function updateMetadata(scene, key, control, numeric = false) {
    control.onchange=()=>{
      scene.metadata[key] = numeric ? control.valueAsNumber || 0 : valueOf(control);
      app.save();
      if (key === 'eighths' || key === 'estimatedSeconds' || key === 'page') paintRail();
    };
    return control;
  }

  const getRail = () => app.mounts.script.querySelector('.script-scenes');
  function paintRail() {
    const rail=getRail();
    if (!rail) return;
    const ctx=app.getContext(), project=stored(), ui=state();
    const list=rail.querySelector('.scene-list');
    const scroll=list.scrollTop;
    const [sceneQuery,scriptQuery,noteQuery]=ui.queries.map(searchText);
    const sceneRows=project.scenes.filter(scene=>scene.episode===ctx.episodeId).filter(scene=>{
      const rev=version(scene,ui);
      return (!ui.previous||Boolean(rev)) && searchText(scene.number+' '+heading(rev)).includes(sceneQuery) &&
        (!scriptQuery||rev?.segments.some(row=>searchText(label(row)).includes(scriptQuery))) &&
        (!noteQuery||scene.notes.some(note=>searchText(note.text).includes(noteQuery)));
    });
    const rows=sceneRows.map(scene=>{
      const rev=version(scene,ui), active=scene.id===ctx.sceneId;
      const dayCredit=scene.credits.find(record=>record.revisionId===rev?.id && record.dayId===ctx.dayId);
      const actual=project.takes.filter(row=>row.sceneId===scene.id&&row.revisionId===rev?.id&&row.circle).reduce((sum,row)=>sum+row.durationMs,0);
      const row=pressed('',()=>goScene(scene),active);
      row.className='scene-row';row.id='script-row-'+scene.id;
      row.append(el('span',scene.number+'     '+(rev?.label ?? ''),'scene-row-key'),el('strong',heading(rev)),
        el('span','Pages: '+scene.metadata.eighths+'/8   Credited: '+(dayCredit?.eighths ?? 0)+'/8   '+(dayCredit?app.lookup('days',dayCredit.dayId)?.label ?? '':'')),
        el('span','ERT: '+printTime(scene.metadata.estimatedSeconds)+'   ART: '+printTime(Math.round(actual/1000))));
      row.setAttribute('aria-label','Scene '+scene.number+' · '+heading(rev));
      return row;
    });
    list.replaceChildren(...(rows.length?rows:[el('p',project.scenes.some(s=>s.episode===ctx.episodeId)?'No matching scenes.':'Import a script in Revision, or add a scene.','scene-empty')]));
    list.scrollTop=scroll;
    rail.querySelector('.script-totals').textContent=sceneRows.length+' scenes · '+sceneRows.reduce((sum,scene)=>sum+scene.metadata.eighths,0)+'/8 pages';
  }

  function revealSelected(list) {
    const row=list.querySelector('.scene-row[aria-pressed="true"]');
    if(!row || !list.clientHeight)return;
    const frame=list.getBoundingClientRect(), bounds=row.getBoundingClientRect();
    if(bounds.top<frame.top||bounds.height>frame.height&&bounds.bottom>frame.bottom)list.scrollTop+=bounds.top-frame.top;
    else if(bounds.bottom>frame.bottom)list.scrollTop+=bounds.bottom-frame.bottom;
  }
  const sceneListSize=new ResizeObserver(([entry])=>revealSelected(entry.target));

  function makeRail(project,ctx,ui) {
    const rail=el('aside',undefined,'script-scenes');
    rail.setAttribute('aria-label','Episodes and scenes');
    const episodeRow=el('div',undefined,'script-commands');
    if(project.type==='series'){
      const episode=select(project.episodes.map(row=>[row.id,row.number+(row.title?' · '+row.title:'')]),ctx.episodeId);
      episode.id='script-episode';
      episode.onchange=()=>{ui.previous=false;app.openWorkspace('script',{episodeId:episode.value,sceneId:null,slateId:null,takeId:null});};
      episodeRow.append(field('Episode',episode),button('＋',episodeManager));
      episodeRow.lastElementChild.setAttribute('aria-label','Add episode');
    }
    const revise=button('Revision',revisionDialog,'se-secondary');revise.id='revision-command';revise.dataset.workspaceFocus='';episodeRow.append(revise);
    const revisions=el('div',undefined,'script-commands revision-tabs');
    revisions.append(pressed('Current',()=>{ui.previous=false;app.render();document.querySelector('.revision-tabs button').focus();},!ui.previous),pressed('Previous',()=>{ui.previous=true;app.render();document.querySelector('.revision-tabs button:last-child').focus();},ui.previous));
    const filters=el('div',undefined,'script-filters');
    ['Scenes','Script','Notes'].forEach((name,index)=>{
      const control=input(ui.queries[index],'search');
      control.id='search-'+name.toLowerCase();
      control.placeholder='Search '+name;control.setAttribute('aria-label',control.placeholder);
      control.oninput=()=>{ui.queries[index]=control.value;paintRail();};
      filters.append(control);
    });
    const list=el('div',undefined,'scene-list se-slab se-scroll');
    const commands=el('div',undefined,'script-commands rail-actions');
    const add=button('Add Scene',()=>newScene(ctx));
    const comm=button('Comm',()=>{ui.tab='continuity';app.render();document.querySelector('[data-script-tab="continuity"]')?.focus();});
    comm.disabled=!ctx.sceneId;
    commands.append(comm,add);
    rail.append(episodeRow,revisions,filters,list,commands,el('div',undefined,'script-totals'));
    return rail;
  }

  function newScene(ctx) {
    const body=el('div',undefined,'se-form');
    const number=input();number.autofocus=true;
    const slug=input();slug.placeholder='EXT. LOCATION — NIGHT';
    const action=textarea();
    body.append(field('Scene number',number),field('Script heading',slug),field('Action',action));
    app.showDialog({title:'Add Scene',content:body,actions:[{label:'Cancel'},{label:'Add',primary:true,run:()=>{
      const heading=valueOf(slug), display=valueOf(number);
      if(!display||!heading||stored().scenes.some(s=>s.episode===ctx.episodeId&&s.number===display)){body.querySelector('input').focus();app.notify('Enter a unique scene number and heading.');return false;}
      const rows=[{id:'heading',kind:'scene',speaker:'',text:heading}];
      if(valueOf(action))rows.push({id:uid('segment'),kind:'action',speaker:'',text:valueOf(action)});
      createScene(display,ctx.episodeId,'WHITE',rows);
      state().previous=false;goScene(stored().scenes.at(-1));
    }}]});
  }

  function createScene(number,episode,label,segments) {
    const rev={id:uid('revision'),label,segments};
    const parts=segments[0].text.match(/^(INT\.?|EXT\.?|INT\/EXT\.?)\s*(.*?)(?:\s*[—–-]\s*(.*))?$/i);
    const scene={id:uid('scene'),number,episode,currentRevisionId:rev.id,revisions:[rev],metadata:{page:'',act:'',intExt:parts?.[1]??'',set:parts?.[2]??segments[0].text,dayNight:parts?.[3]??'',chronology:'',scriptDate:'',scriptTime:'',eighths:0,estimatedSeconds:0,slug:'',breakdown:''},notes:[],changes:[],characters:[...new Set(segments.map(row=>row.speaker).filter(Boolean))],credits:[]};
    stored().scenes.push(scene);app.save();return scene;
  }

  function parseScript(source,sceneNumber) {
    const groups=new Map();
    let group;
    for (const paragraph of source.replace(/\r/g,'').split('\n').map(line=>line.trim()).filter(Boolean)) {
      const headings=paragraph.match(/^(?:(\d+[a-z]?)\s+)?((?:INT\.?|EXT\.?|INT\/EXT\.?)\s.+)$/i);
      if(headings) {
        const key=headings[1]??(!groups.size?sceneNumber:null);
        if(!key||groups.has(key))throw new Error('Give each imported heading a unique scene number.');
        group=[{id:'heading',kind:'scene',speaker:'',text:headings[2]}];groups.set(key,group);continue;
      }
      if(!group)throw new Error('Start the script with a numbered INT. or EXT. heading.');
      const speech=paragraph.match(/^([A-Z][A-Z .’'-]+):\s*(.+)$/);
      group.push({id:uid('segment'),kind:speech?'dialogue':'action',speaker:speech?.[1]??'',text:speech?.[2]??paragraph});
    }
    if(!groups.size)throw new Error('Enter at least one scene.');
    return groups;
  }

  function revisionDialog() {
    const ctx=app.getContext(), project=stored();
    const body=el('div',undefined,'revision-window');
    const labelInput=input('');labelInput.autofocus=true;labelInput.placeholder='Revision label';
    const paper=select([['Letter','Letter'],['A4','A4']],project.preferences.paper);
    const layout=select(['Normal','Tight','Very Tight'].map(value=>[value,value]),project.preferences.layout);
    const lines=input(project.preferences.linesPerPage,'number');lines.min='20';lines.max='100';
    const options=el('div',undefined,'revision-options');options.append(field('Paper Size',paper),field('Script Layout',layout),field('Lines Per Page',lines));
    const columns=el('div',undefined,'revision-columns');
    const history=el('div',undefined,'se-slab revision-list');
    const all=project.scenes.filter(scene=>scene.episode===ctx.episodeId);
    for(const scene of all)history.append(el('div',scene.number+' · '+scene.revisions.map(row=>row.label).join(' → ')));
    if(!all.length)history.append(el('p','No script imported.','se-muted'));
    const edit=el('div',undefined,'se-form');
    const sourceText=textarea();sourceText.id='revision-source';sourceText.placeholder='12 EXT. FERRY LANDING — NIGHT\nAction on one line.\nELI: Dialogue on another line.';
    const file=input('','file');file.accept='.txt,.fountain,text/plain';
    file.onchange=async()=>{if(!file.files.length)return;try{sourceText.value=await file.files[0].text();if(!labelInput.value)labelInput.value=file.files[0].name.replace(/\.[^.]+$/,'');}catch{problem.textContent='The source file could not be read.';}};
    const problem=el('p',undefined,'se-alert');problem.setAttribute('role','alert');
    edit.append(field('Revision',labelInput),field('Import plain text',file),field('Pending Import',sourceText));
    if(project.id==='breakwater')edit.append(button('Load Pink revision',()=>{
      labelInput.value='PINK';sourceText.value='12 EXT. FERRY LANDING — NIGHT\nEli covers the lantern before the ferry docks.\n14 EXT. OUTER QUAY — DAWN\nThe fog thins; the skiff waits at the second ladder.\nELI: There’s enough light now.';
    },'se-secondary'));
    const left=el('section');left.append(el('h3','Revisions'),history);
    const right=el('section');right.append(el('h3','Pending Imports'),edit);
    columns.append(left,right);body.append(options,columns,problem);
    const previewAction=()=>{
      try {
        const name=valueOf(labelInput);
        if(!name)throw new Error('Name the incoming revision.');
        if(!lines.checkValidity())throw new Error('Enter between 20 and 100 lines per page.');
        const groups=parseScript(sourceText.value,currentScene()?.number??'1');
        const settings={paper:paper.value,layout:layout.value,linesPerPage:lines.valueAsNumber};
        previewRevision(name, groups, settings, ctx, revisionDialog);return false;
      } catch(error){problem.textContent=error.message;return false;}
    };
    app.showDialog({title:'Script Revisions'+(project.type==='series'?' ('+(app.lookup('episodes',ctx.episodeId)?.number??'')+')':''),content:body,actions:[{label:'Cancel'},{label:'Preview Import',primary:true,run:previewAction}],className:'revision-dialog'});
  }

  function previewRevision(name, groups, settings,ctx, back) {
    const project=stored();
    const preview=el('div',undefined,'revision-preview');
    const accepted=[],skipped=[];
    for(const [number,segments] of groups){
      const scene=project.scenes.find(row=>row.episode===ctx.episodeId&&row.number.toUpperCase()===number.toUpperCase());
      if(scene&&project.takes.some(row=>row.sceneId===scene.id&&row.revisionId===scene.currentRevisionId))skipped.push({number,segments});
      else accepted.push({scene,number,segments});
    }
    if(skipped.length)preview.append(el('p','Skipped scenes: '+skipped.map(row=>row.number).join(', ')+' · Recorded camera lines stay on the original revision.','se-alert'));
    for(const entry of accepted){
      const sample=el('section',undefined,'se-slab revision-sample');
      sample.append(el('strong','Scene '+entry.number+' · '+(entry.scene?'New revision':'New scene')),el('pre',entry.segments.map(label).join('\n\n')));preview.append(sample);
    }
    if(!accepted.length)preview.append(el('p','There are no eligible scenes to import.'));
    const actions=[{label:'Cancel'},{label:'Back',run:()=>{back();return false;}}];
    if(accepted.length)actions.push({label:'Apply Revision',primary:true,run:()=>{
      for(const entry of accepted){
        if(entry.scene){
          const scene=entry.scene;
          const rev={id:uid('revision'),label:name,segments:entry.segments};
          scene.revisions.push(rev);scene.currentRevisionId=rev.id;
          scene.characters=[...new Set(rev.segments.map(row=>row.speaker).filter(Boolean))];
        }else createScene(entry.number,ctx.episodeId,name,entry.segments);
      }
      Object.assign(project.preferences,settings);
      state().previous=false;app.save();app.notify('Imported '+name+' · '+accepted.length+' scenes' +(skipped.length?' · Skipped '+skipped.map(row=>row.number).join(', '):''));
      const scene=accepted[0].scene ?? project.scenes.find(row=>row.episode===ctx.episodeId&&row.number===accepted[0].number);
      goScene(scene);
    }});
    app.showDialog({title:'Preview Import · '+name,content:preview,actions,className:'revision-dialog'});
  }

  function listRecords(rows,empty) {
    const result=el('div',undefined,'se-slab script-records');
    for(const row of rows)result.append(el('div',row));
    if(!rows.length)result.append(el('p',empty,'se-muted'));
    return result;
  }

  function noteEditor(scene,kind) {
    const body=el('div',undefined,'se-form');
    const notes=scene.notes.filter(row=>row.kind===kind);
    const selected=select([['','New note'],...notes.map(row=>[row.id,row.text.slice(0,48)])],'');
    const text=textarea();text.autofocus=true;
    selected.onchange=()=>text.value=notes.find(row=>row.id===selected.value)?.text??'';
    body.append(field('Note',selected),field('Text',text));
    app.showDialog({title:'Scene '+scene.number+' · '+(kind==='editor'?'Editor Note':'Continuity Note'),content:body,actions:[{label:'Cancel'},{label:'Save Note',primary:true,run:()=>{
      if(!valueOf(text)){text.focus();return false;}
      const old=notes.find(row=>row.id===selected.value);
      if(old)old.text=valueOf(text);else scene.notes.push({id:uid('note'),kind,dayId:app.getContext().dayId,text:valueOf(text)});
      app.save();app.render();
    }}]});
  }

  function editOverlay(scene,rev,row) {
    const body=el('div',undefined,'se-form');
    const type=select([['alternate','Alternate wording'],['omit','Omit as shot'],['note','Action note']],'alternate');
    const draft=textarea();draft.autofocus=true;
    const existing=scene.changes.find(change=>change.revisionId===rev.id&&change.segmentId===row.id);
    if(existing){type.value=existing.kind;draft.value=existing.text;}
    body.append(el('blockquote',label(row),'se-slab'),field('On-set change',type),field('As shot / note',draft));
    const actions=[{label:'Cancel'}];
    if(existing)actions.push({label:'Remove Change',run:()=>{scene.changes.splice(scene.changes.indexOf(existing),1);app.save();app.render();}});
    actions.push({label:'Save Change',primary:true,run:()=>{
      if(type.value!=='omit'&&!valueOf(draft)){draft.focus();return false;}
      const change={kind:type.value,text:valueOf(draft),revisionId:rev.id,segmentId:row.id,dayId:app.getContext().dayId};
      if(existing)Object.assign(existing,change);else scene.changes.push({id:uid('change'),...change});
      app.save();app.render();
    }});
    app.showDialog({title:'Script Changes · Scene '+scene.number,content:body,actions});
  }

  function creditEditor(scene,rev,ctx) {
    const body=el('div',undefined,'se-form');
    const day=select(stored().days.map(row=>[row.id,row.label]),ctx.dayId);
    const amount=input(0,'number');amount.min='0';amount.max=scene.metadata.eighths;amount.step='1';
    const sync=()=>amount.value=scene.credits.find(row=>row.dayId===day.value&&row.revisionId===rev.id)?.eighths??0;
    day.onchange=sync;sync();body.append(field('Shoot Day',day),field('1/8ths Credited',amount));
    app.showDialog({title:'Credit Scene '+scene.number+' · '+rev.label,content:body,actions:[{label:'Cancel'},{label:'Set Credit',primary:true,run:()=>{
      if(!day.value || !amount.value || !amount.reportValidity()) return false;
      const saved=scene.credits.find(row=>row.dayId===day.value&&row.revisionId===rev.id);
      if(saved)saved.eighths=amount.valueAsNumber;else scene.credits.push({dayId:day.value,revisionId:rev.id,eighths:amount.valueAsNumber});
      app.save();app.render();
    }}]});
  }

  function fields(scene,rev,ui) {
    const wrapper=el('div',undefined,'script-info');
    const meta=scene.metadata;
    const readonly=ui.previous;
    function make(key,title,type='text'){
      const control=input(meta[key],type);control.readOnly=readonly;
      if(type==='number'){control.min='0';control.step='1';}
      control.id='script-meta-'+key;
      return field(title,updateMetadata(scene,key,control,type==='number'));
    }
    const row=el('div',undefined,'script-fields');
    row.append(el('span','Scene '+scene.number,'script-scene-number'),el('span',rev?.label??'No prior revision','revision-color'),make('page','Page'),make('act','Act'));
    const headingRow=el('div',undefined,'script-fields');
    headingRow.append(make('intExt','INT/EXT'),make('set','Set'),make('dayNight','D/N'));
    wrapper.append(row,headingRow);
    return wrapper;
  }

  function breakdown(scene,rev,ctx,ui) {
    const panel=el('section',undefined,'script-breakdown');
    panel.setAttribute('aria-label','Current scene breakdown');
    if(ui.tab==='slug'){
      const bar=el('div',undefined,'chronology');bar.append(el('strong','Chronology:'));
      for(const [key,name,type] of [['chronology','Script Day','text'],['scriptDate','Date','date'],['scriptTime','Time','time']]){
        const control=input(scene.metadata[key],type);control.readOnly=ui.previous;control.id='script-meta-'+key;
        bar.append(field(name,updateMetadata(scene,key,control)));
      }
      const stats=el('div',undefined,'script-fields');
      for(const [name,title] of [['eighths','1/8ths Scripted'],['estimatedSeconds','ERT (sec)']]){
        const control=input(scene.metadata[name],'number');control.min='0';control.readOnly=ui.previous;control.id='script-meta-'+name;
        stats.append(field(title,updateMetadata(scene,name,control,true)));
      }
      const credit=button('Credit',()=>creditEditor(scene,rev,ctx));credit.disabled=ui.previous||!stored().days.length;stats.append(credit);
      const slug=textarea(scene.metadata.slug);slug.id='script-meta-slug';slug.readOnly=ui.previous;
      panel.append(bar,stats,field('Slug',updateMetadata(scene,'slug',slug)));
    }else if(['breakdown','extras','props','effects'].includes(ui.tab)){
      const control=textarea(scene.metadata[ui.tab]);control.id='script-meta-'+ui.tab;control.readOnly=ui.previous;
      panel.append(field(tabs.find(([id])=>id===ui.tab)[1],updateMetadata(scene,ui.tab,control)));
      if(ui.tab==='breakdown') panel.append(el('p','Characters · '+(scene.characters.join(', ')||'None'),'script-inline'));
    }else if(ui.tab==='continuity'||ui.tab==='editor'){
      const kind=ui.tab==='editor'?'editor':'continuity';
      const edit=button('Edit Note',()=>noteEditor(scene,kind),'se-secondary');edit.disabled=ui.previous;
      panel.append(listRecords(scene.notes.filter(row=>row.kind===kind).map(row=>(app.lookup('days',row.dayId)?.label??'Unassigned')+' · '+row.text),'No notes.'),edit);
    }else if(ui.tab==='changes'){
      panel.append(listRecords(scene.changes.filter(row=>row.revisionId===rev?.id).map(row=>row.kind+' · '+(rev.segments.find(segment=>segment.id===row.segmentId)?.text??'')+(row.text?' → '+row.text:'')),'No changes on this revision.'));
      if(!ui.previous&&rev)panel.append(el('p','Choose a passage on the script below to record an on-set change.','script-inline'));
    }else if(ui.tab==='shots'){
      for(const slate of stored().slates.filter(row=>row.sceneIds.includes(scene.id))){
        const takes=stored().takes.filter(row=>row.slateId===slate.id&&row.sceneId===scene.id&&row.revisionId===rev?.id);
        if(ui.previous&&!takes.length)continue;
        const sheet=el('div',undefined,'script-shot-line');sheet.append(el('span',slate.label+' · '+(app.lookup('days',slate.dayId)?.label??'')+' · '+takes.length+' takes'),button('View Shot '+slate.label,()=>showShot(scene,slate,takes.find(row=>row.circle)??takes[0])));panel.append(sheet);
      }
      if(!panel.childElementCount)panel.append(el('p','No shots on this revision.'));
    }else if(ui.tab==='credit'){
      panel.append(listRecords(scene.credits.filter(row=>row.revisionId===rev?.id).map(row=>(app.lookup('days',row.dayId)?.label??'Unassigned')+' • '+row.eighths+'/8'),'No production credit.'));
      const edit=button('Set Credit',()=>creditEditor(scene,rev,ctx));edit.disabled=ui.previous||!stored().days.length;panel.append(edit);
    }else{
      const tracks=stored().days.flatMap(day=>(day.wildTracks??[]).filter(row=>row.sceneId===scene.id).map(row=>day.label+' · '+(row.note??row.text??row.label??row.name??row.id)));
      panel.append(listRecords(tracks,'No wild tracks for this scene.'),button('Production',()=>app.openWorkspace('production',{dayId:ctx.dayId,sceneId:ctx.sceneId})));
    }
    return panel;
  }

  function scriptPaper(scene,rev,ui) {
    const scroll=el('div',undefined,'script-paper-scroll se-slab se-scroll');
    scroll.id='script-paper';scroll.tabIndex=0;scroll.setAttribute('aria-label','Screenplay');
    if(!rev){scroll.append(el('p','This scene has no previous revision. Select Current to return to its screenplay.','scene-empty'));return scroll;}
    const article=el('article',undefined,'se-paper');
    article.dataset.layout=stored().preferences.layout;
    const page=el('div',undefined,'script-page-number');page.append(el('span',scene.number),el('span',scene.metadata.page||'—'));
    article.append(page);
    const query=ui.queries[1].trim();
    for(const row of rev.segments){
      const block=el('div',undefined,'script-segment '+row.kind);block.id='script-segment-'+row.id;
      if(row.speaker)block.append(el('strong',row.speaker,'script-speaker'));
      const text=el(row.kind==='scene'?'h2':'p');
      const i=query?searchText(row.text).indexOf(searchText(query)):-1;
      if(i>=0)text.append(row.text.slice(0,i),el('mark',row.text.slice(i,i+query.length)),row.text.slice(i+query.length));else text.textContent=row.text;
      if(ui.tab==='changes'&&!ui.previous&&row.kind!=='scene'){
        const command=button('Change',()=>editOverlay(scene,rev,row),'script-change-command');command.setAttribute('aria-label','Change '+label(row));block.append(command);
      }
      block.append(text);
      const change=scene.changes.find(item=>item.revisionId===rev.id&&item.segmentId===row.id);
      if(change)block.append(el('aside',(change.kind==='omit'?'Omit as shot':change.kind==='note'?'Action note':'Alternate')+(change.text?' · '+change.text:''),'script-overlay'));
      article.append(block);
    }
    scroll.append(article);
    scroll.addEventListener('scroll',()=>ui.paperScroll.set(scene.id+'/'+rev.id,scroll.scrollTop));
    return scroll;
  }

  function render(mount,ctx) {
    const project=stored(), ui=state(), scene=app.lookup('scenes',ctx.sceneId);
    const previousRail=getRail()?.querySelector('.scene-list');
    const active=document.activeElement;
    const focused=mount.contains(active)?active.id:null;
    if(previousRail)ui.railScroll=previousRail.scrollTop;
    const rail=makeRail(project,ctx,ui);
    const work=el('div',undefined,'script-detail');
    if(scene){
      const rev=version(scene,ui);
      const buttons=el('nav',undefined,'script-detail-tabs');buttons.setAttribute('aria-label','Scene details');
      for(const [id,label] of tabs){
        const tab=pressed(label,()=>{ui.tab=id;app.render();mount.querySelector('[data-script-tab="'+id+'"]').focus();},ui.tab===id);tab.dataset.scriptTab=id;buttons.append(tab);
      }
      work.append(fields(scene,rev,ui),buttons,breakdown(scene,rev,ctx,ui),scriptPaper(scene,rev,ui));
    }else{
      const blank=el('div',undefined,'se-slab empty-script');blank.append(el('h2','Script Breakdown'),el('p','Import a numbered plain-text screenplay or add your first scene.'),button('Import Script',revisionDialog,'se-secondary'));work.append(blank);
    }
    mount.replaceChildren(rail,work);
    if(previousRail)sceneListSize.unobserve(previousRail);
    paintRail();
    const list=rail.querySelector('.scene-list');
    list.scrollTop=ui.railScroll;
    revealSelected(list);
    sceneListSize.observe(list);
    const rev=version(scene,ui);
    if(rev)mount.querySelector('#script-paper').scrollTop=ui.paperScroll.get(scene.id+'/'+rev.id)??0;
    (focused ? document.getElementById(focused) : null)?.focus({preventScroll:true});
  }

  function cast(kind) {
    const project=stored(), scene=currentScene(), actors=kind==='actors';
    const content=el('div',undefined,'se-form');
    const list=el('div',undefined,'se-slab script-records');
    for(const record of project.characters){
      const row=el('div',undefined,'cast-row');
      if(actors){
        const name=input(record.actor);
        name.onchange=()=>{record.actor=valueOf(name);app.save();};
        row.append(field(record.name,name));
      }else{
        const check=input('','checkbox');check.checked=Boolean(scene?.characters.includes(record.name));check.disabled=!scene;
        check.onchange=()=>{scene.characters=check.checked?[...new Set([...scene.characters,record.name])]:scene.characters.filter(value=>value!==record.name);app.save();app.render();};
        row.append(field(record.name,check),el('span',record.actor||'Uncast'));
      }
      list.append(row);
    }
    const name=input();name.placeholder='Screenplay name';
    const actor=input();actor.placeholder='Actor name';
    content.append(list,field('New Character',name),field('Actor',actor),button('Add Character',()=>{
      const key=valueOf(name).toUpperCase();
      if(!key||project.characters.some(row=>row.name===key)){name.focus();return;}
      project.characters.push({id:uid('character'),name:key,actor:valueOf(actor)});app.save();cast(kind);
    }));
    app.showDialog({title:actors?'Actors':'Characters'+(scene?' · Scene '+scene.number:''),content});
  }

  app.script={cast};
  app.registerWorkspace('script',{render});
})();
