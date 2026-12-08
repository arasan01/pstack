'use strict';

const byId = id => document.getElementById(id);
const drumRows = [
  ['kick', 'Kick', '#df079f', [1,7,9,12,17,23,25,28]],
  ['snare', 'Snare', '#f49a11', [5,13,21,29]],
  ['hat', 'Hat', '#03c7d1', [3,7,11,15,17,19,21,23,27,31]],
  ['open', 'Open Hat', '#31afba', [4,12,24,32]],
  ['clap', 'Clap', '#eb624a', [13,29]],
  ['tom', 'Tom', '#24c62d', [16,30]],
  ['perc', 'Percussion', '#a970ee', [8,14,24,28]]
];

function makePattern(name, variant = 0) {
  const patterns = [null,
    [[1,5,9,13,17,21,25,29],[5,13,21,29],[3,4,7,11,12,15,19,20,23,27,28,31],[7,15,23,31],[5,13,21,29],[30,32],[6,10,22,26]],
    [[1,4,7,11,17,20,25,27],[5,13,21,29,31],[1,5,9,13,17,19,21,23,25,27,29,31],[16,32],[13,27,29],[16,28,30,32],[8,18,24]],
    [[1,7,9,15,17,23,25,31],[5,13,21,29],[1,3,7,9,11,15,17,19,23,25,27,31],[3,11,19,27],[5,13,21,29],[16,32],[4,12,20,28]],
    [[1,9,17,25],[5,13,21,29],[3,7,11,15,19,23,27,31],[15,31],[],[32],[10,26]]
  ];
  return {name, length:32, rate:1, direction:'forward', swing:variant === 1 ? 22 : 0,
    rows:drumRows.map(([id,rowName,color,initialHits], ri) => ({id,name:rowName,voice:id,color,mute:false,solo:false,
      steps:Array.from({length:32}, (_,i) => ({on:(patterns[variant]?.[ri] || initialHits).includes(i+1),
        velocity:id === 'hat' && variant === 0 && i === 20 ? 108 : id === 'hat' && variant === 0 && i === 18 ? 76 : id === 'hat' && variant === 0 && i === 22 ? 82 : (id === 'kick' ? 108 : id === 'snare' ? 98 : 60) + (i*3+ri*7)%20,
        gate:id === 'hat' && i === 20 ? 70 : 87}))}))};
}

function buildProject({withLive=true}={}) {
  const tracks = [
    ['kit','Warehouse Kit','drums','#a860da','warehouse',.74],
    ['bass','Sub Bass','instrument','#42a868','sub',.55],
    ['keys','Soft Keys','instrument','#37a487','keys',.42],
    ['pad','Glass Air','instrument','#488fc8','glass',.32],
    ['texture','Pier Ambience','audio','#42a5b5','',.42],
    ['shaker','Shaker Loop','audio','#3e9cb5','',.36],
    ['pulse','Pulse Lead','instrument','#b865b7','pulse',.30],
    ['lift','Tape Lift','audio','#865ec6','',.36]
  ].map(([id,name,kind,color,patch,volume])=>({id,name,kind,color,patch,volume,pan:0,mute:false,solo:false}));
  tracks[0].inserts=[{type:'eq',params:{low:2,high:-1}},{type:'compressor'}];
  tracks[2].sends={bus1:.18};
  tracks[6].sends={bus2:.20};
  const beat = (id,name,start,v) => ({id,trackId:'kit',name,start,length:32,kind:'pattern',pattern:makePattern(name,v)});
  const midi = (id,trackId,name,start,length,notes) => ({id,trackId,name,start,length,kind:'midi',notes:notes.map(([s,p,l,v])=>({start:s,pitch:p,length:l,velocity:v}))});
  const loop = (id,trackId,name,start,length,kind) => ({id,trackId,name,start,length,kind:'audio',wave:{kind}});
  const bass = [[0,33,3,88],[6,33,2,76],[10,36,4,78],[16,29,4,88],[22,29,2,76],[28,31,3,77]];
  const keys = [[0,57,7,70],[0,60,7,66],[0,64,7,63],[8,55,6,70],[8,60,6,66],[8,64,6,60],[16,53,12,68],[16,57,12,63],[16,60,12,60],[28,55,4,70],[28,59,4,63]];
  const project={name:'Breakwater',tempo:118,key:'Amin',bars:8,cycle:[0,64],master:.78,metronome:false,
    markers:[{start:0,name:'Intro'},{start:32,name:'Verse'},{start:64,name:'Break'},{start:96,name:'Chorus'}],tracks,
    regions:[beat('intro','Pier Intro',0,4),beat('verse','Harbour Break',32,0),beat('fill','Night Fill',64,2),beat('chorus','Breakwater Chorus',96,3),
      midi('bass-a','bass','Sub Bass',0,32,bass),midi('bass-b','bass','Sub Bass',32,32,bass),midi('bass-c','bass','Sub Bass',72,24,[[0,29,6,87],[8,31,4,86],[16,33,5,92]]),midi('bass-d','bass','Sub Bass',96,32,bass),
      midi('keys-a','keys','Harbour Chords',16,32,keys),midi('keys-b','keys','Harbour Chords',48,32,keys),midi('keys-c','keys','Chorus Voicing',96,32,keys),
      midi('pad-a','pad','Air in A Minor',0,32,[[0,69,31,52],[0,76,31,39]]),midi('pad-b','pad','Glass Swell',64,32,[[4,65,27,60],[11,72,19,47]]),midi('pad-c','pad','Air in A Minor',96,32,[[0,69,29,57],[0,76,29,42]]),
      loop('tex-a','texture','Low Tide',0,48,'texture'),loop('tex-b','texture','Waterline',64,64,'ambience'),loop('shake-a','shaker','Shaker in the Hall',32,32,'percussion'),loop('shake-b','shaker','Shaker in the Hall',96,32,'percussion'),
      midi('lead-a','pulse','Signal at the Lock',48,16,[[0,69,3,76],[5,72,3,70],[8,76,5,77]]),midi('lead-b','pulse','Signal at the Lock',96,32,[[0,69,5,79],[6,72,3,71],[9,76,4,74],[16,74,3,74],[22,72,4,74],[27,69,5,76]]),
      loop('lift-a','lift','Tape Lift',56,8,'ambience'),loop('lift-b','lift','Tape Lift',88,8,'ambience')]};
  if(withLive){
    window.BeatProjectAudio?.resolve(project);
    window.BeatLive?.initialize?.(project);
  }
  return project;
}

const entry = new URLSearchParams(location.search).get('workspace') === 'editor' || location.hash === '#editor';
const app = {
  project:buildProject(),
  ui:{track:'kit',region:entry?'verse':null,lower:entry?'step':null,editorOpen:entry,main:'tracks',inspector:false,browser:false,patternBrowser:false,cycle:false,recording:false,tools:{},selections:{tracks:entry?'verse':null,live:null}},
  makePattern,
  isRecording(){return this.ui.recording||Boolean(window.BeatLive?.performanceRecording?.(this));},
  locate(step){
    if(this.isRecording()){finishRecording();this.audio.stopSong();}
    else window.BeatAutomation?.finish?.(this);
    this.audio.seek(step);
  },
  freshProject:buildProject,
  loadProject(project,{main='tracks',lower=null,track=project.tracks[0]?.id,region=null}={}){
    finishRecording();
    window.BeatProjectAudio?.reset(app);
    this.audio.stopSong();this.audio.stopPreview();
    for(const item of this.project.regions)window.BeatStep?.invalidate?.(item.id);
    for(const cell of this.project.live?.cells??[])window.BeatStep?.invalidate?.(cell.region.id);
    this.project=copyProjectData(project);
    window.BeatProjectAudio?.resolve(this.project);
    window.BeatLive?.initialize?.(this.project);
    window.BeatSession?.resolve?.(this.project);
    this.audio.seek(0);
    Object.assign(this.ui,{main,lower,track,region,recording:false,cycle:false,patternBrowser:false,tools:{},live:null,editorOpen:isRegionEditor(lower)});
    this.ui.selections={tracks:main==='tracks'?region:null,live:main==='live'?region:null};
    undoLog.length=redoLog.length=0;
    render();
  },
  id(prefix){
    let id;
    const taken=id=>this.project.tracks.some(item=>item.id===id) || this.regionById(id) ||
      this.project.audioSources?.some(source=>source.id===id || source.regions?.some(item=>item.id===id)) ||
      this.project.regions.some(region=>region.takeFolder?.takes.some(take=>take.id===id)) ||
      this.project.live?.cells?.some(({region})=>region.takeFolder?.takes.some(take=>take.id===id));
    do{id=`${prefix}-${++identity}`;}while(taken(id));
    return id;
  },
  regionById(id,project=this.project){
    return id&&(project.regions.find(region=>region.id===id)||project.live?.cells?.find(cell=>cell.region.id===id)?.region);
  },
  region(){return this.regionById(this.ui.region);},
  track(){return this.project.tracks.find(track=>track.id===this.ui.track);},
  pattern(){return this.region()?.pattern;},
  patternForPreview(kind,id){return kind==='candidate'?window.BeatBrowser?.findPattern(id,this):this.regionById(id)?.pattern;},
  soundForPreview(id){return window.BeatBrowser?.findSound(id);},
  newRegion(kind,trackId,start){
    const track=this.project.tracks.find(item=>item.id===trackId);
    const region={id:this.id('region'),trackId,name:track?.name||'Region',start,length:16,kind};
    if(kind==='pattern') {region.pattern=makePattern(region.name);region.pattern.length=16;for(const row of region.pattern.rows)for(const step of row.steps)step.on=false;}
    else if(kind==='midi') region.notes=[];
    else region.wave={kind:'ambience'};
    return region;
  },
  edit(label,change){
    const before=copyProjectData(this.project);
    change(this.project);
    window.BeatProjectAudio?.resolve(this.project);
    window.BeatSession?.resolve?.(this.project);
    const changes=projectChanges(before,this.project);
    if(!changes.length){this.render();return;}
    undoLog.push({label,changes,time:new Date()}); if(undoLog.length>80) undoLog.shift();
    redoLog.length=0; this.render();
  },
  history(){return undoLog.map(item=>item.label).reverse();},
  redoHistory(){return redoLog.map(item=>item.label).reverse();},
  undo(){restore(undoLog,redoLog,'Undid');},
  redo(){restore(redoLog,undoLog,'Redid');},
  showHistory,
  setMain(name){
    if(name!=='tracks'&&!window.BeatLive)return;
    this.ui.main=name;
    if(name!=='both'&&this.ui.region!==this.ui.selections[name]){
      const visible=this.regionById(this.ui.selections[name]);
      this.selectRegion(visible?.id??null);
    }else render();
  },
  setLower(name){
    this.ui.editorOpen=isRegionEditor(name);
    if(name!=='step'&&['candidate','region'].includes(this.audio.preview?.kind))this.audio.stopPreview();
    this.ui.lower=name;render();
    if(name==='step')window.BeatStep?.restoreFocus?.(this);
  },
  selectTrack(id){this.ui.track=id;if(this.region()?.trackId!==id){this.selectRegion(null);return;}render();},
  selectRegion(id,{open=false,focus=true}={}){
    const was=this.ui.region;
    this.ui.region=id;
    const region=this.region();
    if(region){
      this.ui.track=region.trackId;
      this.ui.selections[this.project.regions.includes(region)?'tracks':'live']=id;
    }
    if(was!==id&&['candidate','region'].includes(this.audio.preview?.kind))this.audio.stopPreview();
    if(open)this.ui.editorOpen=true;
    if(this.ui.editorOpen)this.ui.lower=editorFor(region);
    render();
    if(focus&&was!==id&&this.ui.lower==='step')window.BeatStep?.restoreFocus?.(app);
  },
  replacePattern(id,pattern){
    const region=this.regionById(id);
    if(region?.kind!=='pattern')return;
    if(this.audio.preview?.kind==='candidate')this.audio.stopPreview();
    window.BeatStep?.invalidate?.(id);
    this.edit(`Load ${pattern.name}`,()=>{region.pattern=structuredClone(pattern);});
    this.status(`${pattern.name} loaded into ${region.name}`);
  },
  togglePatternBrowser(){
    if(!this.pattern()) return;
    this.ui.patternBrowser=!this.ui.patternBrowser;
    if(!this.ui.patternBrowser&&this.audio.preview?.kind==='candidate')this.audio.stopPreview();
    render();
  },
  toggleCycle(){this.ui.cycle=!this.ui.cycle;render();},
  status(message){byId('project-status').textContent=message;clearTimeout(statusTimeout);statusTimeout=setTimeout(()=>{byId('project-status').textContent='';},4200);},
  render,
  renderTransport
};
let statusTimeout, identity=0;
const undoLog=[],redoLog=[];

function isRegionEditor(name){return ['step','piano','audio','events','session'].includes(name);}
function editorFor(region){
  if(region?.session&&window.BeatSession)return 'session';
  if(region?.kind==='pattern')return 'step';
  if(region?.kind==='midi'&&window.BeatEditors)return 'piano';
  if(region?.kind==='audio'&&window.BeatEditors)return 'audio';
  return null;
}
function copyProjectData(value,seen=new WeakMap()){
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return value;
  if(seen.has(value))return seen.get(value);
  const copy=Array.isArray(value)?value.map(entry=>copyProjectData(entry,seen)):
    Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,copyProjectData(entry,seen)]));
  seen.set(value,copy);
  return copy;
}

function projectChanges(before,after,path=[],changes=[]){
  if(Object.is(before,after))return changes;
  const nested=before&&after&&typeof before==='object'&&typeof after==='object';
  if(nested&&!ArrayBuffer.isView(before)&&!ArrayBuffer.isView(after)&&Array.isArray(before)===Array.isArray(after)&&(!Array.isArray(before)||before.length===after.length)){
    for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
      path.push(key);projectChanges(before[key],after[key],path,changes);path.pop();
    }
  }else changes.push({path:path.slice(),before,after:copyProjectData(after)});
  return changes;
}

function applyHistory(from,to){
  const saved=from.pop();
  if(!saved)return null;
  to.push(saved);
  const direction=from===undoLog?'before':'after';
  for(const change of saved.changes){
    const parent=change.path.slice(0,-1).reduce((value,key)=>value[key],app.project);
    const key=change.path.at(-1);
    if(change[direction]===undefined)delete parent[key];
    else parent[key]=copyProjectData(change[direction]);
  }
  return saved;
}
function restore(from,to,verb){
  const saved=applyHistory(from,to);
  if(!saved)return;
  recoverSelection();
  render();app.status(`${verb} ${saved.label}`);
}
function recoverSelection(){
  window.BeatProjectAudio?.resolve(app.project);
  if(!app.region())app.ui.region=null;
  if(!app.track())app.ui.track=app.project.tracks[0]?.id;
}
function showHistory(){
  const dialog=byId('undo-history');
  if(dialog.open)return;
  renderHistory();
  dialog.showModal();
  dialog.querySelector('[aria-current=true]').focus();
}
function renderHistory(){
  const dialog=byId('undo-history');
  byId('history-title').textContent=`${app.project.name} — Undo History`;
  byId('history-actions').replaceChildren(...[{label:'Initial state'},...undoLog,...redoLog.slice().reverse()].map((item,index)=>{
    const row=document.createElement('tr');
    const action=document.createElement('button');
    action.type='button';action.textContent=item.label;
    action.setAttribute('aria-current',String(index===undoLog.length));
    row.classList.toggle('is-undone',index>undoLog.length);
    action.onclick=()=>{
      while(undoLog.length>index)applyHistory(undoLog,redoLog);
      while(undoLog.length<index)applyHistory(redoLog,undoLog);
      recoverSelection();render();
      dialog.querySelector('[aria-current=true]').focus();
    };
    for(const value of [String(index),action,item.time?.toLocaleDateString()??'—',item.time?.toLocaleTimeString()??'—']){
      const cell=row.insertCell();
      cell.append(value);
    }
    return row;
  }));
  byId('history-undo').disabled=!undoLog.length;
  byId('history-redo').disabled=!redoLog.length;
}
function setPressed(id,value){byId(id)?.setAttribute('aria-pressed',String(Boolean(value)));}
function toggleBrowser(){app.ui.browser=!app.ui.browser;if(!app.ui.browser&&app.audio.preview?.kind==='sound')app.audio.stopPreview();render();}
function toggleEditor(){
  const visible=isRegionEditor(app.ui.lower);
  app.setLower(visible?null:editorFor(app.region()));
}
function renderTransport(){
  const position=Math.max(0,app.audio?.songPosition()||0);
  const text=`${String(Math.floor(position/16)+1).padStart(3,'0')}.${Math.floor(position/4)%4+1}`;
  if(byId('bar-beat').textContent!==text)byId('bar-beat').textContent=text;
  const playing=Boolean(app.audio?.song.playing);
  setPressed('play',playing);
  byId('play').setAttribute('aria-label',playing?'Pause project':'Play project');
  byId('master-meter').value=app.audio?.meter?.('master')||0;
  window.BeatProject?.renderTransport?.(app);
}
function render(){
  const focus=document.activeElement?.id;
  const ui=app.ui;
  document.title=byId('document-title').textContent=`${app.project.name} — ${ui.main==='live'?'Live Loops':'Tracks'}`;
  byId('tracks').hidden=ui.main==='live';byId('live').hidden=ui.main==='tracks';
  byId('main-workspace').classList.toggle('is-dual',ui.main==='both');
  byId('lower').hidden=!ui.lower;
  byId('step-workspace').hidden=ui.lower!=='step';
  byId('step-toolbar').hidden=ui.lower!=='step';
  byId('pattern-browser').hidden=!ui.patternBrowser||ui.lower!=='step';
  byId('inspector').hidden=!ui.inspector;
  byId('sound-browser').hidden=!ui.browser;
  for(const [name,id] of Object.entries({mixer:'mixer',piano:'piano',audio:'audio-editor',smart:'smart',events:'events',session:'session'}))byId(id).hidden=ui.lower!==name;
  byId('editor-title').textContent={step:'Step Sequencer',piano:'Piano Roll',audio:'Track',mixer:'Mixer',smart:'Smart Controls',events:'Event List',session:'Session Player'}[ui.lower]||'';
  byId('toggle-editor').disabled=!editorFor(app.region());
  setPressed('toggle-editor',isRegionEditor(ui.lower));
  setPressed('toggle-browser',ui.browser);setPressed('cycle',ui.cycle);setPressed('metronome',app.project.metronome);
  setPressed('toggle-inspector',ui.inspector);setPressed('toggle-mixer',ui.lower==='mixer');setPressed('toggle-smart',ui.lower==='smart');
  byId('tempo').value=app.project.tempo;byId('project-key').value=app.project.key;byId('master-volume').value=app.project.master;
  window.BeatProject?.render?.(app);
  window.BeatProjectAudio?.render(app);
  if(ui.main!=='live')window.BeatTracks?.render(app);
  if(ui.main!=='tracks')window.BeatLive?.render(app);
  if(ui.main==='both'){
    byId('live').querySelector('.ll-scroll').scrollTop=byId('tracks').querySelector('.lp-arr-scroll').scrollTop;
  }
  if(ui.lower==='step')window.BeatStep?.render(app);
  if(ui.patternBrowser&&ui.lower==='step')window.BeatBrowser?.renderPattern?.(app);
  if(ui.browser)window.BeatBrowser?.render(app);
  window.BeatMixer?.render(app);
  if(['piano','audio','events'].includes(ui.lower))window.BeatEditors?.render(app);
  if(ui.lower==='session')window.BeatSession?.render(app);
  if(byId('undo-history').open)renderHistory();
  if(focus&&document.activeElement===document.body)byId(focus)?.focus({preventScroll:true});
  renderTransport();
}

const editorDivider=byId('editor-divider');
function sizeEditor(value){
  const size=Math.min(80,Math.max(35,Math.round(value)));
  byId('lower').style.setProperty('--editor-height',`${size}%`);
  editorDivider.setAttribute('aria-valuenow',String(size));
}
editorDivider.addEventListener('pointerdown',event=>{
  if(event.button===0)editorDivider.setPointerCapture(event.pointerId);
});
editorDivider.addEventListener('pointermove',event=>{
  if(!editorDivider.hasPointerCapture(event.pointerId))return;
  const bounds=byId('workspaces').getBoundingClientRect();
  sizeEditor((bounds.bottom-event.clientY)/bounds.height*100);
});
editorDivider.addEventListener('keydown',event=>{
  const direction={ArrowUp:1,ArrowDown:-1}[event.key];
  if(!direction)return;
  event.preventDefault();
  sizeEditor(Number(editorDivider.getAttribute('aria-valuenow'))+direction*4);
});

byId('main-workspace').addEventListener('scroll',event=>{
  const source=event.target;
  if(app.ui.main!=='both'||!source.matches('.ll-scroll,.lp-arr-scroll'))return;
  const selector=source.matches('.ll-scroll')?'#tracks .lp-arr-scroll':'#live .ll-scroll';
  const target=document.querySelector(selector);
  if(target&&target.scrollTop!==source.scrollTop)target.scrollTop=source.scrollTop;
},true);

byId('toggle-editor').onclick=toggleEditor;
byId('toggle-browser').onclick=toggleBrowser;
byId('toggle-inspector').onclick=()=>{app.ui.inspector=!app.ui.inspector;render();};
byId('toggle-mixer').onclick=()=>app.setLower(app.ui.lower==='mixer'?null:'mixer');
byId('toggle-smart').onclick=()=>app.setLower(app.ui.lower==='smart'?null:'smart');
byId('play').onclick=()=>{
  if(app.audio.song.playing)finishRecording();
  app.audio.toggleSong();
};
function finishRecording(){
  window.BeatAutomation?.finish?.(app);
  window.BeatLive?.finishPerformance?.(app);
  window.BeatProject?.stopRecord?.(app);
}

byId('stop').onclick=()=>{
  finishRecording();
  if(app.audio.song.playing)app.audio.stopSong();else app.audio.seek(0);
};
byId('rewind').onclick=()=>app.locate(Math.max(0,app.audio.songPosition()-16));
byId('forward').onclick=()=>app.locate(Math.min(app.project.bars*16-1,app.audio.songPosition()+16));
byId('cycle').onclick=()=>app.toggleCycle();
byId('metronome').onclick=()=>app.edit('Metronome',project=>{project.metronome=!project.metronome;});
byId('tempo').onchange=event=>{
  const value=event.target.valueAsNumber;
  if(!Number.isFinite(value)){event.target.value=app.project.tempo;return;}
  app.edit('Project Tempo',project=>{project.tempo=Math.min(300,Math.max(30,Math.round(value)));});
};
byId('project-key').onchange=event=>app.edit('Project Key',project=>{project.key=event.target.value;});
byId('master-volume').oninput=event=>{app.project.master=event.target.valueAsNumber;};

document.addEventListener('keydown',event=>{
  if(event.defaultPrevented)return;
  if(byId('undo-history').open)return;
  if(window.BeatProject?.key?.(event,app)){event.preventDefault();return;}
  if(window.BeatAutomation?.key?.(event,app)){event.preventDefault();return;}
  if(['piano','audio','events'].includes(app.ui.lower)&&window.BeatEditors?.key?.(event,app)){event.preventDefault();return;}
  const input=event.target.matches('input,textarea,select,[contenteditable=true]');
  if(app.ui.lower==='step'&&window.BeatStep?.key?.(event,app)){event.preventDefault();return;}
  if(input)return;
  const key=event.key.toLowerCase();
  if((event.metaKey||event.ctrlKey)&&key==='z'){
    event.preventDefault();
    if(event.altKey)showHistory();else if(event.shiftKey)app.redo();else app.undo();
    return;
  }
  if(event.metaKey&&key==='2'&&window.BeatMixer){event.preventDefault();window.BeatMixer.openWindow(app);return;}
  if(event.altKey&&!event.metaKey&&!event.ctrlKey&&window.BeatLive){
    if(event.code==='KeyV'){event.preventDefault();app.setMain(app.ui.main==='tracks'?'live':'tracks');return;}
    if(event.code==='KeyB'){event.preventDefault();app.setMain(app.ui.main==='both'?'tracks':'both');return;}
  }
  if(app.ui.main!=='tracks'&&window.BeatLive?.key?.(event,app)){event.preventDefault();return;}
  if(app.ui.main!=='live'&&window.BeatTracks?.key?.(event,app)){event.preventDefault();return;}
  if(event.metaKey||event.ctrlKey||event.altKey)return;
  if(key===' '&&(!event.target.closest('button,[role=button]')||app.isRecording())){
    event.preventDefault();
    if(app.audio.song.playing)finishRecording();
    app.audio.toggleSong();
  }
  else if(key==='e')toggleEditor();
  else if(key==='i')byId('toggle-inspector').click();
  else if(key==='x')byId('toggle-mixer').click();
  else if(key==='y')byId('toggle-smart').click();
  else if(key==='b')toggleBrowser();
  else if(key==='c')app.toggleCycle();
  else if(key==='k')byId('metronome').click();
  else if(key==='enter'&&!event.target.closest('button,[role=button]')){event.preventDefault();app.locate(0);}
});

byId('undo-history').querySelector('[data-history-close]').onclick=()=>byId('undo-history').close();
byId('history-undo').onclick=()=>app.undo();
byId('history-redo').onclick=()=>app.redo();
app.audio=window.createBeatAudio(app);
window.BeatProject?.mount?.(app);
window.BeatMixer?.mount?.(app);
window.BeatProjectAudio?.mount(app);
window.BeatAutomation?.mount(app);
render();
connectStudio();

function connectStudio(){
  const params=new URLSearchParams(location.search);
  if(window.parent===window||params.get('studio')!=='1'||!params.get('instance')||!window.StudioApp)return;
  const root=byId('logic-window');
  const paused=byId('local-audio-paused');
  const resume=byId('resume-local-audio');
  let foreground=false;
  root.inert=true;
  function blockInactiveKey(event){
    if(foreground)return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  window.addEventListener('keydown',blockInactiveKey,true);
  window.addEventListener('keyup',blockInactiveKey,true);
  resume.onclick=()=>{
    if(!foreground||!app.audio.resumeLocalMonitor())return;
    paused.hidden=true;
    byId('play').focus({preventScroll:true});
  };
  window.StudioApp.connect({id:'beat-grid',onState({active,visible}){
    const next=active&&visible;
    root.classList.add('studio-hosted');
    if(next===foreground)return;
    foreground=next;
    if(!next){
      window.BeatStep.setLocalActive(app,false);
      window.BeatProject.setLocalActive(app,false);
      app.audio.setLocalActive(false);
    }
    root.inert=!next;
    if(next){
      app.audio.setLocalActive(true);
      window.BeatProject.setLocalActive(app,true);
      window.BeatStep.setLocalActive(app,true);
    }
    paused.hidden=!app.audio.localMonitorMuted;
  }});
}

requestAnimationFrame(function frame(){
  renderTransport();
  if(app.ui.main!=='live')window.BeatTracks?.frame?.(app);
  window.BeatLive?.frame?.(app);
  if(app.ui.lower==='step')window.BeatStep?.frame?.(app);
  if(app.ui.patternBrowser||app.ui.browser)window.BeatBrowser?.frame?.(app);
  window.BeatMixer?.frame?.(app);
  window.BeatEditors?.frame?.(app);
  if(app.ui.lower==='session')window.BeatSession?.frame?.(app);
  window.BeatProjectAudio?.frame(app);
  window.BeatAutomation?.frame(app);
  requestAnimationFrame(frame);
});
