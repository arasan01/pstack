(() => {
  'use strict';
  const $ = id => document.querySelector(`#lower section:not([hidden]) #${CSS.escape(id)}`)??document.getElementById(id);
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const pitchName = pitch => `${names[pitch % 12]}${Math.floor(pitch / 12) - 2}`;
  const position = steps => `${Math.floor(steps / 16) + 1}.${Math.floor(steps % 16 / 4) + 1}.${Math.floor(steps % 4) + 1}`;
  const node = (tag, cls, text) => Object.assign(document.createElement(tag), {className:cls || '', textContent:text ?? ''});
  const button = (label, action, text=label) => {
    const el=node('button','',text);el.type='button';el.title=label;el.setAttribute('aria-label',label);el.onclick=action;return el;
  };
  const press = (el,on) => {el.setAttribute('aria-pressed',on);return el;};
  const piece = (tag, cls, ...children) => {const el=node(tag,cls);el.append(...children);return el;};
  const toolset = (label, options, active, chosen) => {
    const group=node('div','ee-segment');group.setAttribute('role','group');group.setAttribute('aria-label',label);
    for(const [id,title] of options)group.append(press(button(title,()=>chosen(id)),id===active));
    return group;
  };
  const option = (text,value) => Object.assign(node('option','',text),{value});
  const mounts={piano:'piano',audio:'audio-editor',events:'events'};
  const divisions=[[1,'1/16'],[2,'1/8'],[4,'1/4'],[8,'1/2'],[16,'1 Bar']];
  const state={id:null,selected:null,selection:new Set(),view:'list',tool:'pointer',audioTool:'pointer',
    zoom:16,lane:14,snap:1,quantize:2,strength:100,swing:50,audition:true,midiIn:false,velocityLane:false,catch:false,
    eventLevel:'notes',showNotes:true,clef:'auto',defaultLength:1,defaultVelocity:80,audioMode:'track'};
  let gesture, activeView, noteClipboard=[], flexEditor, flexContext, projectIdentity, audioRange;
  const NS='http://www.w3.org/2000/svg';
  function svg(tag, attrs={}){
    const n=document.createElementNS(NS,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    return n;
  }
  function field(label,id,value,min,max,onchange,step=1){
    const input=Object.assign(node('input'),{id,type:'number',value:String(value),min:String(min),max:String(max),step:String(step)});
    input.onchange=()=>{
      const next=input.valueAsNumber;
      if(!Number.isFinite(next)){input.value=value;return;}
      const accepted=clamp(Math.round(next/step)*step,min,max);
      input.value=accepted;if(accepted!==value)onchange(accepted);
    };
    input.onkeydown=e=>{
      if(e.key==='Escape')input.value=value;
      if(e.key==='Enter'){e.preventDefault();input.blur();}
    };
    return piece('label','ee-field',node('span','',label),input);
  }
  function selectField(label,id,value,choices,change){
    const select=Object.assign(node('select'),{id});
    select.append(...choices.map(([v,text])=>option(text,v)));select.value=value;
    select.onchange=()=>change(Number(select.value));
    return piece('label','ee-field',node('span','',label),select);
  }
  function setRegion(app,label,change){
    const id=app.region().id;
    app.edit(label,project=>change(app.regionById(id,project),project));
  }
  function isArrangementRegion(app,r=app.region()){return app.project.regions.includes(r);}
  function editorPosition(app,r,arrangement){
    const song=app.audio.songPosition();
    if(arrangement)return song;
    const running=app.ui.live?.running?.[r.trackId];
    if(!app.audio.song.playing||running?.region.id!==r.id||song<running.origin)return null;
    return r.start+(song-running.origin)%(r.sourceLength??r.length);
  }
  function cue(app,pitch,velocity){
    if(state.audition)app.audio.cueNote(app.region().trackId,pitch,velocity);
  }
  function selected(app){return app.region()?.notes?.[state.selected];}
  function selectNotes(indices, primary=null){
    state.selection=new Set(indices);
    state.selected=state.selection.has(primary)?primary:indices.at(-1)??null;
  }
  function setNote(app,index,props,label){
    const region=app.region(), note=region.notes[index];
    if(!note)return;
    const next={...note,...props};
    if('start' in props)next.start=clamp(next.start,0,Math.max(0,region.length-note.length));
    if('pitch' in props)next.pitch=clamp(next.pitch,0,127);
    if('length' in props)next.length=clamp(next.length,.001,Math.max(.001,region.length-next.start));
    if('velocity' in props)next.velocity=clamp(next.velocity,0,127);
    selectNotes([index]);
    state.defaultLength=next.length;state.defaultVelocity=Math.max(1,next.velocity);
    const changedSound=next.pitch!==note.pitch||next.velocity!==note.velocity;
    setRegion(app,label,r=>Object.assign(r.notes[index],next));
    if(changedSound)cue(app,next.pitch,next.velocity);
  }
  function addNote(app,start,pitch,length=state.defaultLength,velocity=state.defaultVelocity){
    const region=app.region();
    selectNotes([region.notes.length]);
    setRegion(app,'Add Note',r=>r.notes.push({start,pitch,length:Math.min(length,region.length-start),velocity}));
    cue(app,pitch,velocity);
  }
  function removeNote(app){
    if(!state.selection.size)return;
    const indices=state.selection;selectNotes([]);
    setRegion(app,indices.size===1?'Delete Note':'Delete Notes',r=>{r.notes=r.notes.filter((_,i)=>!indices.has(i));});
  }
  function chooseNote(app,index,id,extend=false){
    if(extend){
      const indices=[...state.selection];
      selectNotes(state.selection.has(index)?indices.filter(i=>i!==index):[...indices,index],index);
    }else selectNotes([index]);
    app.render();
    if(id)$(id)?.focus({preventScroll:true});
    const note=selected(app);if(note)cue(app,note.pitch,note.velocity);
  }
  function quantizeNotes(app, indices=state.selection){
    setRegion(app,'Quantize Note Timing',r=>{
      for(const [i,n] of r.notes.entries()){
        if(indices.size&&!indices.has(i))continue;
        const division=Math.round((r.start+n.start)/state.quantize);
        const target=(division+(division%2?(state.swing-50)/50:0))*state.quantize-r.start;
        n.start=clamp(Math.round((n.start+(target-n.start)*state.strength/100)*1000)/1000,0,Math.max(0,r.length-n.length));
      }
    });
  }
  function clipboardEdit(app,command){
    const r=app.region();
    if(command==='paste'){
      if(!noteClipboard.length)return;
      const origin=noteClipboard[0].start;
      const at=clamp(Math.floor((editorPosition(app,r,isArrangementRegion(app,r))??r.start)-r.start),0,Math.max(0,r.length-1));
      const notes=noteClipboard.filter(n=>at+n.start-origin<r.length).map(n=>{
        const start=at+n.start-origin;
        return {...n,start,length:Math.min(n.length,r.length-start)};
      });
      selectNotes(notes.map((_,i)=>r.notes.length+i));
      setRegion(app,'Paste Notes',region=>region.notes.push(...notes));focusGridCell(app);
    }else if(state.selection.size){
      noteClipboard=r.notes.filter((_,i)=>state.selection.has(i)).map(n=>({...n})).sort((a,b)=>a.start-b.start);
      if(command==='cut')removeNote(app);else app.status(`Copied ${noteClipboard.length} ${noteClipboard.length===1?'note':'notes'}`);
    }
  }
  function selectAllNotes(app){
    selectNotes(app.region().notes.map((_,i)=>i));
    app.render();
  }
  function focusGridCell(app){
    const id=app.ui.lower==='piano'?`ee-note-${state.selected}`:`ee-${state.view}-${state.selected}`;
    $(id)?.focus();
  }
  function editSelector(app,lower){
    const choices=[['piano','Piano Roll'],['score','Score'],['list','Event List']];
    const current=lower==='events'?state.view:lower;
    const tabs=toolset('Region editor',choices,current,next=>{
      if(gesture)finish(false);
      if(next==='list'){openEventList(app);}
      else if(next==='score'){state.view='score';app.setLower('events');}
      else app.setLower(next);
      $(`ee-view-${next}`)?.focus();
    });
    [...tabs.children].forEach((item,index)=>{
      item.id=`ee-view-${choices[index][0]}`;
      item.disabled=choices[index][0]!=='list'&&app.region()?.kind!=='midi';
    });
    return piece('div','ee-tabs',tabs);
  }
  function commandMenu(label, commands){
    const trigger=button(`${label} menu`,()=>{},`${label} ⌄`);trigger.id=`ee-menu-${label.toLowerCase()}`;
    const popup=node('div','ee-menu-popup');popup.popover='auto';popup.setAttribute('aria-label',`${label} commands`);
    trigger.onclick=()=>{popup.togglePopover();};
    trigger.setAttribute('aria-expanded','false');
    popup.addEventListener('toggle',e=>{
      trigger.setAttribute('aria-expanded',String(e.newState==='open'));
      if(e.newState==='open'){
        const {left,bottom}=trigger.getBoundingClientRect();
        popup.style.left=`${Math.max(4,Math.min(left,innerWidth-214))}px`;
        popup.style.top=`${Math.max(4,Math.min(bottom+2,innerHeight-popup.offsetHeight-4))}px`;
        popup.querySelector('button:not(:disabled)')?.focus();
      }
    });
    for(const [title,run,shortcut='',enabled=true] of commands){
      const item=button(title,()=>{popup.hidePopover();trigger.focus();run();});
      item.disabled=!enabled;if(shortcut)item.append(node('kbd','',shortcut));popup.append(item);
    }
    popup.onkeydown=e=>{
      if(e.key==='Escape'){popup.hidePopover();trigger.focus();e.preventDefault();}
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
      const items=[...popup.querySelectorAll('button:not(:disabled)')], index=items.indexOf(document.activeElement);
      items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();e.preventDefault();
    };
    return piece('div','ee-menu',trigger,popup);
  }
  function toolbar(app,lower,details=[],functions=[],views=[]){
    const midi=app.region()?.kind==='midi';
    const edits=[['Undo',()=>app.undo(),'⌘Z',app.history().length>0],
      ['Redo',()=>app.redo(),'⇧⌘Z',app.redoHistory().length>0],['Undo History',()=>app.showHistory(),'⌥⌘Z']];
    if(midi&&!(lower==='events'&&state.view==='list'&&state.eventLevel==='regions')){
      const has=state.selection.size>0;
      edits.push(['Cut',()=>clipboardEdit(app,'cut'),'⌘X',has],['Copy',()=>clipboardEdit(app,'copy'),'⌘C',has],
        ['Paste',()=>clipboardEdit(app,'paste'),'⌘V',noteClipboard.length>0],['Delete',()=>removeNote(app),'⌫',has],
        ['Select All Notes',()=>selectAllNotes(app),'⌘A',app.region().notes.length>0]);
    }
    const strip=piece('div','ee-toolbar',commandMenu('Edit',edits),...(functions.length?[commandMenu('Functions',functions)]:[]),
      ...(views.length?[commandMenu('View',views)]:[]),...details);
    return lower==='audio'?strip:piece('header','ee-head',editSelector(app,lower),strip);
  }
  function toolMenu(label,current,items,fn){
    const select=node('select');select.setAttribute('aria-label',label);select.id=label==='Audio tool'?'ee-audio-tool':'ee-midi-tool';
    select.append(...items.map(([id,title])=>option(title,id)));select.value=current;
    select.onchange=()=>fn(select.value);return select;
  }
  function zoom(app,vertical=false){
    const label=node('label','ee-zoom',vertical?'↕':'↔');
    const input=Object.assign(node('input'),{id:vertical?'ee-vertical-zoom':'ee-horizontal-zoom',type:'range',min:vertical?'8':'6',max:vertical?'26':'42',value:vertical?state.lane:state.zoom});
    input.setAttribute('aria-label',vertical?'Vertical zoom':'Horizontal zoom');
    input.onchange=()=>{state[vertical?'lane':'zoom']=input.valueAsNumber;app.render();};
    label.append(input);return label;
  }
  function identity(app,glyph){
    const region=app.region(), el=piece('header','ee-identity',node('span','',glyph),node('strong','',region.name),node('small','',`on Track ${app.track()?.name ?? ''}`));
    el.style.setProperty('--ee-color',app.track()?.color ?? '#7ac9a5');return el;
  }
  function noteInspector(app){
    const box=piece('aside','ee-inspector',identity(app,'♬'));
    const note=selected(app), r=app.region(), count=state.selection.size;
    const quantize=button('Quantize note timing',()=>quantizeNotes(app),'Q');
    quantize.disabled=!r.notes.length;quantize.id='ee-quantize';
    function slider(label,prop,min,max,suffix=''){
      const input=Object.assign(node('input'),{id:`ee-${prop}`,type:'range',min,max,value:state[prop]});
      input.onchange=()=>{state[prop]=input.valueAsNumber;app.render();};
      return piece('label','ee-stacked-field',node('span','',`${label} ${state[prop]}${suffix}`),input);
    }
    box.append(piece('div','ee-group',node('h3','','Time Quantize'),
      piece('div','ee-control-row',selectField('Value','ee-quantize-grid',state.quantize,divisions,value=>{state.quantize=value;app.render();}),quantize),
      slider('Strength','strength',0,100,'%'),slider('Swing','swing',50,75)));
    if(count>1){
      const notes=[...state.selection].map(i=>r.notes[i]), first=notes[0].velocity;
      const uniform=notes.every(n=>n.velocity===first);
      const amount=Object.assign(node('input'),{id:'ee-group-velocity',type:'number',min:1,max:127,value:uniform?first:'',placeholder:uniform?'':'Mixed'});
      amount.onchange=()=>{
        if(!Number.isFinite(amount.valueAsNumber)){amount.value=uniform?first:'';return;}
        setRegion(app,'Set Notes Velocity',region=>{for(const i of state.selection)region.notes[i].velocity=clamp(Math.round(amount.valueAsNumber),1,127);});
      };
      box.append(piece('div','ee-group',node('h3','',`${count} Notes selected`),piece('label','ee-field',node('span','','Velocity'),amount)));
      return box;
    }
    if(!note){box.append(piece('div','ee-group',node('p','ee-tip','Select a note to edit its position, length, pitch, and velocity.')));return box;}
    const i=state.selected;
    const velocity=Object.assign(node('input'),{id:'ee-velocity-slider',type:'range',min:1,max:127,value:note.velocity});
    velocity.setAttribute('aria-label','Velocity slider');
    velocity.onchange=()=>setNote(app,i,{velocity:velocity.valueAsNumber},'Set Note Velocity');
    box.append(piece('div','ee-group',node('h3','',`${pitchName(note.pitch)} · ${position(r.start+note.start)}`),
      field('Position (1/16)','ee-start',note.start+1,1,r.length-note.length+1,v=>setNote(app,i,{start:v-1},'Move Note'),.001),
      field('Length (1/16)','ee-length',note.length,.001,r.length-note.start,v=>setNote(app,i,{length:v},'Resize Note'),.001),
      field('Pitch (MIDI)','ee-pitch',note.pitch,0,127,v=>setNote(app,i,{pitch:v},'Transpose Note')),
      field('Velocity','ee-velocity',note.velocity,1,127,v=>setNote(app,i,{velocity:v},'Set Note Velocity')),velocity,
      button('Delete selected note',()=>removeNote(app),'Delete Note')));
    return box;
  }
  function timeGrid(app,kind,start,length){
    const unit=state.zoom;
    const el=node('div',`ee-canvas${kind==='midi'?' ee-midi-canvas':''}`);el.style.setProperty('--ee-u',`${unit}px`);el.style.setProperty('--ee-grid-width',`${unit*length}px`);
    el.style.setProperty('--ee-color',kind==='audio'?'#91c8ef':app.track()?.color ?? '#90c8a8');
    el.style.setProperty('--ee-beat-offset',`${-unit*(start%4)}px`);
    el.style.setProperty('--ee-bar-offset',`${-unit*(start%16)}px`);
    const ruler=node('div','ee-ruler');
    const arrangement=isArrangementRegion(app);
    for(let offset=0;offset<length;){
      const step=start+offset, count=Math.min(length-offset,4-step%4);
      const label=position(step).split('.').slice(0,step%16===0?1:step%4===0?2:3).join('.');
      const tick=arrangement?button(`Set playhead to ${position(step)}`,()=>app.locate(step),label):node('span','ee-tick',label);
      tick.style.width=`${unit*count}px`;tick.classList.toggle('ee-bar',step%16===0);
      tick.classList.toggle('ee-cycle',arrangement&&app.ui.cycle&&step>=app.project.cycle[0]&&step<app.project.cycle[1]);ruler.append(tick);
      offset+=count;
    }
    const name=kind==='midi'&&state.selection.size?`${app.region().name}  •  ${state.selection.size} ${state.selection.size===1?'Note':'Notes'}`:app.region().name;
    const strip=piece('div','ee-region-strip',node('span','','▹'),document.createTextNode(name));
    el.append(node('div','ee-corner'),ruler,node('div','ee-region-corner'),strip);
    return el;
  }
  function playhead(grid,start,length,app){
    const el=node('i','ee-playhead');el.setAttribute('aria-hidden','true');grid.append(el);
    const r=app.region();
    activeView={lower:app.ui.lower,el,start,length,unit:state.zoom,r,arrangement:isArrangementRegion(app,r)};
  }
  function frame(app){
    if(flexContext&&app.ui.lower!=='audio')closeFlex();
    if(!activeView||activeView.lower!==app.ui.lower||!activeView.el.isConnected)return;
    const {el,start,length,unit,r,arrangement}=activeView, position=editorPosition(app,r,arrangement);
    const local=position===null?-1:position-start, hidden=local<0||local>=length;
    if(el.hidden!==hidden)el.hidden=hidden;
    if(!hidden){
      const x=local*unit;el.style.transform=`translateX(${x}px)`;
      if(state.catch&&app.audio.song.playing){
        const scroll=el.closest('.ee-scroll');
        if(scroll&&x>=scroll.scrollLeft+scroll.clientWidth-50)scroll.scrollLeft=x;
        else if(scroll&&x<scroll.scrollLeft)scroll.scrollLeft=Math.max(0,x-12);
      }
    }
  }
  function noteColor(velocity){return `hsl(${clamp(177-(velocity-35)*2,0,179)} 54% ${42+velocity*.075}%)`;}
  function paintNote(el,n,top,lane){
    const unit=state.zoom;
    Object.assign(el.style,{left:`${n.start*unit+1}px`,width:`${Math.max(3,n.length*unit-1)}px`,top:`${(top-n.pitch)*lane+1}px`});
    el.style.setProperty('--ee-velocity',noteColor(n.velocity));el.style.setProperty('--ee-level',`${n.velocity/127*91}%`);
    el.firstChild.textContent=pitchName(n.pitch);
    const label=`${pitchName(n.pitch)}, local step ${n.start+1}, length ${n.length}, velocity ${n.velocity}`;
    el.title=label;el.setAttribute('aria-label',label);
  }
  function toggle(app,label,id,glyph,prop){
    const el=press(button(label,()=>{state[prop]=!state[prop];app.render();},glyph),state[prop]);el.id=id;return el;
  }
  function revealNote(app){
    const scroll=$('ee-piano-scroll'), grid=$('ee-note-grid');
    if(!scroll||!grid)return;
    const note=$(`ee-note-${state.selected}`)||grid.querySelector('.ee-note');
    if(!note)return;
    scroll.scrollTop=Math.max(0,note.offsetTop-20);
    scroll.scrollLeft=Math.max(0,note.offsetLeft-30);
  }
  function adjustNotes(r, items, mode, amount, pitch=0, bottom=0, top=127){
    let lower=-Infinity,upper=Infinity,loPitch=-Infinity,hiPitch=Infinity;
    for(const {note:n} of items){
      if(mode==='move'){
        lower=Math.max(lower,-n.start);upper=Math.min(upper,r.length-n.start-n.length);
        loPitch=Math.max(loPitch,bottom-n.pitch);hiPitch=Math.min(hiPitch,top-n.pitch);
      }else if(mode==='length'){
        lower=Math.max(lower,.001-n.length);upper=Math.min(upper,r.length-n.start-n.length);
      }else{
        lower=Math.max(lower,1-n.velocity);upper=Math.min(upper,127-n.velocity);
      }
    }
    amount=amount===0?0:clamp(amount,lower,upper);pitch=clamp(pitch,loPitch,hiPitch);
    return items.map(({note:n,i})=>({i,n:mode==='move'?{...n,start:n.start+amount,pitch:n.pitch+pitch}:
      mode==='length'?{...n,length:n.length+amount}:{...n,velocity:n.velocity+amount}}));
  }
  function applyNotes(app,draft,label,primary){
    selectNotes(draft.map(({i})=>i),primary);
    const next=draft.find(({i})=>i===primary)?.n;
    const original=app.region().notes[primary], hear=next&&(next.pitch!==original.pitch||next.velocity!==original.velocity);
    if(next){state.defaultLength=next.length;state.defaultVelocity=clamp(next.velocity,1,127);}
    setRegion(app,label,r=>{for(const {n,i} of draft)Object.assign(r.notes[i],n);});
    if(hear)cue(app,next.pitch,next.velocity);
  }
  function velocityLane(app,grid){
    const r=app.region(), heading=node('span','ee-lane-name','Velocity'), view=node('div','ee-velocity-lane');
    view.setAttribute('aria-label','Note velocity lane');
    r.notes.forEach((n,i)=>{
      const id=`ee-velocity-point-${i}`;
      const label=`Velocity ${n.velocity}, ${pitchName(n.pitch)} at ${position(r.start+n.start)}`;
      const item=press(button(label,e=>chooseNote(app,i,id,e.shiftKey),''),state.selection.has(i));
      item.id=id;item.dataset.note=i;item.style.setProperty('--ee-v',`${n.velocity/127*100}%`);
      item.style.left=`${n.start*state.zoom}px`;item.style.setProperty('--ee-velocity',noteColor(n.velocity));
      item.onpointerdown=e=>begin(e,item,app,'Change Note Velocity',(_,dy)=>({velocity:clamp(n.velocity-Math.round(dy*2),1,127)}),next=>{
        item.style.setProperty('--ee-v',`${next.velocity/127*100}%`);
      },next=>setNote(app,i,next,'Change Note Velocity'),()=>item.style.setProperty('--ee-v',`${n.velocity/127*100}%`));
      view.append(item);
    });
    grid.append(heading,view);
  }
  function pianoView(app){
    const r=app.region(), notes=r.notes;
    let low=127,high=0;
    for(const n of notes){low=Math.min(low,n.pitch);high=Math.max(high,n.pitch);}
    const mid=notes.length?Math.round((low+high)/2):60;
    const top=127,bottom=0;
    const lane=state.lane, unit=state.zoom, keys=node('div','ee-keys'), grid=node('div','ee-note-grid');
    grid.dataset.tool=state.tool;grid.tabIndex=0;grid.id='ee-note-grid';grid.setAttribute('aria-label','Piano Roll note grid');
    grid.dataset.mid=mid;
    const canvas=timeGrid(app,'midi',r.start,r.length);canvas.style.setProperty('--ee-pitch',`${lane}px`);
    for(let pitch=top;pitch>=bottom;pitch--){
      const black=names[pitch%12].includes('♯'), octave=pitch%12===0;
      const pianoKey=press(button(state.midiIn?`Enter ${pitchName(pitch)} at playhead`:`Play ${pitchName(pitch)} and select notes of that pitch`,e=>{
        if(app.ui.recording&&window.BeatProject){
          if(!e.detail){window.BeatProject.noteOn(app,pitch,90);window.BeatProject.noteOff(app,pitch);}
          return;
        }
        if(state.midiIn){
          const at=playheadStep(app,r), advance=Math.max(state.defaultLength,state.snap);
          if(isArrangementRegion(app,r)){
            if(app.audio.songPosition()>=r.start+r.length){app.status('Move the playhead inside the region to enter another note.');return;}
            app.locate(Math.min(r.start+at+advance,r.start+r.length));
          }
          addNote(app,at,pitch);
          return;
        }
        cue(app,pitch,90);
        const old=selected(app)?.pitch??pitch;
        const range=e.shiftKey?[Math.min(old,pitch),Math.max(old,pitch)]:[pitch,pitch];
        selectNotes(notes.flatMap((n,i)=>n.pitch>=range[0]&&n.pitch<=range[1]?[i]:[]));
        app.render();
      },octave?pitchName(pitch):' '),notes.some((n,i)=>n.pitch===pitch&&state.selection.has(i)));
      pianoKey.className=`ee-key${black?' black':''}`;pianoKey.id=`ee-piano-key-${pitch}`;
      pianoKey.tabIndex=pitch===(selected(app)?.pitch??mid)?0:-1;
      pianoKey.onkeydown=e=>{
        if(!['ArrowUp','ArrowDown'].includes(e.key))return;
        const next=$(`ee-piano-key-${pitch+(e.key==='ArrowUp'?1:-1)}`);
        if(next){pianoKey.tabIndex=-1;next.tabIndex=0;next.focus();}
        e.preventDefault();
      };
      let held=false;
      pianoKey.onpointerdown=e=>{
        if(e.button!==0)return;
        if(!app.ui.recording||!window.BeatProject)return;
        held=true;pianoKey.setPointerCapture(e.pointerId);window.BeatProject.noteOn(app,pitch,90);
      };
      const releasePianoKey=()=>{if(held){held=false;window.BeatProject.noteOff(app,pitch);}};
      pianoKey.onpointerup=pianoKey.onpointercancel=pianoKey.onlostpointercapture=releasePianoKey;
      keys.append(pianoKey);grid.append(node('div',`ee-pitch-row${black?' black':''}${octave?' octave':''}`));
    }
    const elements=[];
    function at(e){
      const rect=grid.getBoundingClientRect(), snap=e.ctrlKey&&e.shiftKey?1:state.snap;
      return {x:e.clientX-rect.left,y:e.clientY-rect.top,
        start:clamp(Math.floor((e.clientX-rect.left)/unit/snap)*snap,0,Math.max(0,r.length-1)),
        pitch:clamp(top-Math.floor((e.clientY-rect.top)/lane),bottom,top)};
    }
    const info=node('output','ee-info',`${pitchName(mid)}  ${position(r.start)}`);
    info.setAttribute('aria-label','Pitch and position under pointer');
    grid.addEventListener('pointermove',e=>{
      const p=at(e);info.value=`${pitchName(p.pitch)}  ${position(r.start+p.start)}`;
    });
    const box=node('i','ee-marquee');box.hidden=true;
    const ghost=piece('div','ee-note ee-draft ee-ghost',node('span','ee-note-label'));ghost.hidden=true;
    const readout=node('div','ee-edit-readout');readout.hidden=true;readout.setAttribute('aria-hidden','true');
    const showDraft=n=>{
      readout.hidden=false;
      readout.style.left=`${Math.min(n.start*unit,Math.max(0,grid.clientWidth-142))}px`;
      readout.style.top=`${(top-n.pitch)*lane+lane+3}px`;
      readout.textContent=`${pitchName(n.pitch)}  ${position(r.start+n.start)} · Len ${Number(n.length.toFixed(3))} · Vel ${n.velocity}`;
    };
    grid.append(box,ghost,readout);
    grid.onpointerdown=e=>{
      if(e.target!==grid)return;
      grid.focus({preventScroll:true});
      const p=at(e);
      if(state.tool==='pencil'&&p.x<r.length*unit){
        const base={start:p.start,pitch:p.pitch,velocity:state.defaultVelocity,length:state.defaultLength};
        begin(e,grid,app,'Add Note',dx=>({...base,length:clamp(base.length+Math.round(dx/unit/state.snap)*state.snap,.001,r.length-p.start)}),
          n=>{ghost.hidden=false;paintNote(ghost,n,top,lane);showDraft(n);},
          n=>{addNote(app,n.start,n.pitch,n.length,n.velocity);focusGridCell(app);},()=>{ghost.hidden=true;readout.hidden=true;});
      }else if(state.tool==='pointer'||state.tool==='quantize'){
        begin(e,grid,app,'Select Notes',(dx,dy)=>({x:Math.min(p.x,p.x+dx),y:Math.min(p.y,p.y+dy),w:Math.abs(dx),h:Math.abs(dy)}),
          b=>{box.hidden=false;Object.assign(box.style,{left:`${b.x}px`,top:`${b.y}px`,width:`${b.w}px`,height:`${b.h}px`});},
          b=>{
            const indices=notes.flatMap((n,i)=>n.start*unit<=b.x+b.w&&(n.start+n.length)*unit>=b.x&&
              (top-n.pitch)*lane<=b.y+b.h&&(top-n.pitch+1)*lane>=b.y?[i]:[]);
            selectNotes(e.shiftKey?[...state.selection,...indices]:indices);
            if(state.tool==='quantize'&&indices.length)quantizeNotes(app);else app.render();
          },()=>{box.hidden=true;});
      }
    };
    const createAt=e=>{const p=at(e);if(p.x<r.length*unit){addNote(app,p.start,p.pitch);focusGridCell(app);}};
    grid.onclick=e=>{if(e.target===grid&&state.tool==='pencil'&&e.detail===1)createAt(e);};
    grid.ondblclick=e=>{if(e.target===grid&&state.tool==='pointer')createAt(e);};
    notes.forEach((n,index)=>{
      const id=`ee-note-${index}`;
      const el=press(button('',e=>{
        if(state.tool==='eraser'){
          if(!state.selection.has(index))selectNotes([index]);
          removeNote(app);$('ee-note-grid')?.focus();
        }else if(state.tool==='quantize'){
          if(!state.selection.has(index))selectNotes([index]);
          quantizeNotes(app);
        }else chooseNote(app,index,id,e.shiftKey);
      },''),state.selection.has(index));
      el.className='ee-note';el.id=id;el.dataset.note=index;el.append(node('span','ee-note-label'));paintNote(el,n,top,lane);
      el.onpointerdown=e=>{
        if(e.shiftKey||state.tool==='eraser'||state.tool==='quantize')return;
        const right=el.getBoundingClientRect().right;
        const mode=state.tool==='velocity'?'velocity':right-e.clientX<=Math.max(3,Math.min(9,el.offsetWidth*.28))?'length':'move';
        const label=mode==='velocity'?'Change Note Velocity':mode==='length'?'Resize Note':'Move Note';
        const indices=state.selection.has(index)?[...state.selection]:[index];
        const items=indices.map(i=>({note:notes[i],i}));
        const snap=e.altKey||e.ctrlKey?1:state.snap;
        begin(e,el,app,label,(dx,dy)=>adjustNotes(r,items,mode,
          mode==='velocity'?-Math.round(dy*1.7):Math.round(dx/unit/snap)*snap,
          mode==='move'?-Math.round(dy/lane):0,bottom,top),
          next=>{
            for(const {n:note,i} of next){elements[i].classList.add('ee-draft');paintNote(elements[i],note,top,lane);}
            showDraft(next.find(({i})=>i===index).n);
          },
          next=>applyNotes(app,next,label,index),
          ()=>{
            readout.hidden=true;
            for(const {note,i} of items){elements[i].classList.remove('ee-draft');paintNote(elements[i],note,top,lane);}
          });
      };
      grid.append(el);elements[index]=el;
    });
    playhead(grid,r.start,r.length,app);canvas.append(keys,grid);
    if(state.velocityLane)velocityLane(app,canvas);
    const scroll=piece('div','ee-scroll',canvas);scroll.id='ee-piano-scroll';
    const audition=toggle(app,'Audition Notes','ee-midi-out','MIDI Out','audition');
    const midiIn=toggle(app,'Step Input via Piano Keys','ee-midi-in','MIDI In','midiIn');
    const velocity=toggle(app,'Show Velocity Lane','ee-velocity-lane','⌁','velocityLane');
    const follow=toggle(app,'Catch Playhead','ee-catch','⇥','catch');
    const tools=toolMenu('Piano Roll tool',state.tool,[['pointer','↖ Pointer'],['pencil','✎ Pencil'],['eraser','Eraser'],['velocity','↕ Velocity'],['quantize','Q Quantize']],v=>{state.tool=v;app.render();});
    const snap=selectField('Snap','ee-snap',state.snap,divisions,value=>{state.snap=value;app.render();});
    const add=button('Create note at playhead',()=>insertAtPlayhead(app,selected(app)?.pitch??mid),'+ Note');add.id='ee-piano-add';
    const functions=[['Create Note at Playhead',()=>insertAtPlayhead(app,selected(app)?.pitch??mid)],['Quantize Note Timing',()=>quantizeNotes(app),'',notes.length>0]];
    const views=[['Go to Selected Note',()=>revealNote(app),'',state.selection.size>0],
      [state.velocityLane?'Hide Velocity Lane':'Show Velocity Lane',()=>velocity.click()]];
    return piece('div','ee-shell',toolbar(app,'piano',[velocity,midiIn,audition,follow,tools,info,snap,add,node('span','ee-spacer'),zoom(app,true),zoom(app)],functions,views),piece('div','ee-work',noteInspector(app),scroll));
  }
  function begin(event,target,app,label,derive,paint,apply,reset){
    if(event.button!==0||!event.isPrimary||gesture)return;
    const {pointerId,clientX,clientY}=event;
    gesture={target,app,label,apply,reset,id:pointerId,value:null};target.setPointerCapture(pointerId);
    target.onpointermove=e=>{
      if(gesture?.id!==e.pointerId)return;
      const dx=e.clientX-clientX,dy=e.clientY-clientY;
      if(!gesture.value&&Math.abs(dx)+Math.abs(dy)<3)return;
      gesture.value=derive(dx,dy);paint(gesture.value);
    };
    target.onpointerup=e=>{if(gesture?.id===e.pointerId)finish(true);};
    target.onpointercancel=target.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)finish(false);};
  }
  function finish(commit){
    if(!gesture)return;
    const g=gesture;gesture=null;
    if(g.target.hasPointerCapture(g.id))g.target.releasePointerCapture(g.id);
    if(g.value)blockedPointerClick=true;
    if(commit&&g.value){g.apply(g.value);return;}
    g.reset();if(!commit)g.app.status(`${g.label} canceled`);
  }
  let blockedPointerClick=false;
  document.addEventListener('pointerdown',()=>{blockedPointerClick=false;},true);
  document.addEventListener('click',e=>{
    if(!blockedPointerClick||!e.detail)return;
    blockedPointerClick=false;e.stopImmediatePropagation();e.preventDefault();
  },true);
  window.addEventListener('blur',()=>finish(false));

  function audioState(r){return {start:r.start,length:r.length,offset:r.offset??0,fadeIn:r.fadeIn??0,fadeOut:r.fadeOut??0};}
  function trimValues(base,edge,amount){
    const length=base.length-amount, removed=Math.max(0,amount);
    const fadeIn=base.fadeIn-(edge==='left'?removed:0), fadeOut=base.fadeOut-(edge==='right'?removed:0);
    return {...base,length,start:base.start+(edge==='left'?amount:0),offset:base.offset+(edge==='left'?amount:0),fadeIn:clamp(fadeIn,0,length),fadeOut:clamp(fadeOut,0,length-clamp(fadeIn,0,length))};
  }
  function trimAllowed(r,edge){return !r.takeFolder&&(!r.flex||edge==='right')&&(!r.loop||edge==='right');}
  function trimLimit(app,r,edge){
    if(edge==='left')return isArrangementRegion(app,r)?Math.min(r.start,r.offset??0):r.offset??0;
    if(r.flex||r.loop)return 0;
    const sourceLength=r.wave?.pcm?r.wave.pcm.length/r.wave.sampleRate*app.project.tempo/15:r.sourceDuration??r.sourceLength??r.length;
    const projectEnd=isArrangementRegion(app,r)?app.project.bars*16:r.start+sourceLength;
    return Math.max(0,Math.floor(Math.min(sourceLength-(r.offset??0),projectEnd-r.start)-r.length+1e-7));
  }
  function trimSelection(app){
    if(!audioRange)return;
    const r=app.region();
    if(!trimAllowed(r,'left'))return;
    const [start,end]=audioRange;
    audioRange=null;
    changeAudio(app,'Trim to Selection',trimValues(trimValues(audioState(r),'left',start),'right',r.length-end));
    if(start===0&&end===r.length)app.render();
  }
  function changeAudio(app,label,next){
    const r=app.region();
    if(Object.entries(next).every(([name,value])=>(r[name]??0)===value))return;
    if('length' in next){
      audioRange=null;
      if(!isArrangementRegion(app,r))next={...next,start:r.start};
      if(!r.loop&&!r.flex&&r.sourceLength!==undefined)next={...next,sourceLength:next.length};
    }
    setRegion(app,label,region=>{
      if(('length' in next||'offset' in next)&&r.wave&&!r.wave.pcm)region.sourceDuration??=r.sourceLength??r.length;
      if(region.automation&&'length' in next&&window.BeatAutomation?.slice){
        region.automation=window.BeatAutomation.slice(region.automation,next.offset-(r.offset??0),next.length);
      }
      Object.assign(region,next);
    });
  }
  function split(app,absolute){
    const r=app.region(), before=audioState(r), at=absolute-r.start;
    if(!isArrangementRegion(app,r)){app.status('Copy the cell to Tracks before splitting it.');return;}
    if(r.loop||r.takeFolder||r.flex){app.status('Split requires an unlooped region without Flex edits or take folders.');return;}
    if(at<=0||at>=r.length||at<before.fadeIn||r.length-at<before.fadeOut){app.status('Place the playhead inside the region, outside its fades.');return;}
    const rightId=app.id('region');
    setRegion(app,'Split Audio Region',(left,project)=>{
      if(!left.wave.pcm)left.sourceDuration??=left.sourceLength??left.length;
      const right={...left,id:rightId,start:absolute,length:left.length-at,offset:before.offset+at,fadeIn:0};
      if(left.sourceLength!==undefined){right.sourceLength=right.length;left.sourceLength=at;}
      if(left.automation&&window.BeatAutomation?.slice){
        right.automation=window.BeatAutomation.slice(left.automation,at,right.length);
        left.automation=window.BeatAutomation.slice(left.automation,0,at);
      }
      project.regions.push(right);
      left.length=at;left.fadeOut=0;
    });
  }
  function audioInspector(app){
    const r=app.region(), base=audioState(r), box=piece('aside','ee-inspector',identity(app,'∿'));
    const input=(label,name,value,limit,accept,min=0)=>field(label,`ee-audio-${name}`,value,min,limit,accept,.25);
    const fade=(name,value)=>changeAudio(app,name==='fadeIn'?'Set Fade In':'Set Fade Out',{[name]:value});
    box.append(piece('div','ee-group',node('h3','','Region'),node('span','ee-kicker',`${position(r.start)} → ${position(r.start+r.length)} · ${r.length} × 1/16`),node('span','ee-kicker',`Source offset: ${base.offset} × 1/16`),
      ...(isArrangementRegion(app,r)?[field('Position (1/16)','ee-audio-position',r.start+1,1,app.project.bars*16-r.length+1,v=>changeAudio(app,'Move Audio Region',{start:v-1}))]:[]),
      ...(trimAllowed(r,'left')?[input('Trim start','trim-start',0,Math.max(0,r.length-1),v=>changeAudio(app,'Trim Region Start',trimValues(base,'left',v)),-trimLimit(app,r,'left'))]:[]),
      ...(trimAllowed(r,'right')?[input('Trim end','trim-end',0,Math.max(0,r.length-1),v=>changeAudio(app,'Trim Region End',trimValues(base,'right',v)),-trimLimit(app,r,'right'))]:[]),
      input('Fade In','fade-in',base.fadeIn,r.length-base.fadeOut,v=>fade('fadeIn',v)),input('Fade Out','fade-out',base.fadeOut,r.length-base.fadeIn,v=>fade('fadeOut',v)),
      node('p','ee-tip',r.takeFolder?'Flatten this Take Folder in Tracks before trimming it.':r.flex?'Clear Flex edits before trimming the start.':r.loop?'Repeated audio retains its loop start.':'Values in sixteenth steps. Negative trims reveal retained audio.')));
    if(audioRange)box.append(piece('div','ee-group',node('h3','','Marquee Selection'),
      node('span','ee-kicker',`${position(r.start+audioRange[0])} → ${position(r.start+audioRange[1])}`),
      ...(trimAllowed(r,'left')?[button('Trim to Selection',()=>trimSelection(app))]:[])));
    return box;
  }
  function wavePath(peaks,width){
    if(!peaks?.length)return '';
    const half=112;let up='',down='';
    for(let i=0;i<peaks.length;i++){
      const x=(i+.5)/peaks.length*width, y=clamp(peaks[i],0,1)*half;
      up+=`L${x.toFixed(2)},${(117.5-y).toFixed(2)}`;
      down=`L${x.toFixed(2)},${(117.5+y).toFixed(2)}`+down;
    }
    return `M0,117.5${up}L${width},117.5${down}Z`;
  }
  function closeFlex(){
    flexEditor?.close();
    flexContext=null;state.audioMode='track';
  }
  function openAudioMode(app,mode){
    if(app.region()?.kind!=='audio'||!window.BeatFlex)return false;
    if(mode==='track'){closeFlex();}
    else{
      flexEditor??=window.BeatFlex.createFlexEditor({store:app,audio:app.audio});
      const id=app.region().id;
      if(flexContext?.project!==app.project||flexContext.id!==id||flexContext.mode!==mode)closeFlex();
      flexContext={project:app.project,id,mode};state.audioMode=mode;
    }
    if(app.ui.lower==='audio')app.render();else app.setLower('audio');
    return true;
  }
  function audioModeButton(app,mode,label,glyph){
    const el=press(button(label,()=>openAudioMode(app,state.audioMode===mode?'track':mode),glyph),state.audioMode===mode);
    el.id=`ee-audio-${mode}`;return el;
  }
  function audioView(app){
    const r=app.region(), base=audioState(r), unit=state.zoom, width=r.length*unit;
    const arrangement=isArrangementRegion(app,r), canSplit=arrangement&&!r.loop&&!r.takeFolder&&!r.flex;
    const modes=window.BeatFlex?[audioModeButton(app,'flex','Show Flex Time','⋈'),audioModeButton(app,'tempo','Show Smart Tempo','Smart Tempo')]:[];
    if(state.audioMode!=='track'){
      const returnButton=button('Return to Audio Track Editor',()=>openAudioMode(app,'track'),'〈 Track');returnButton.id='ee-audio-return';
      return piece('div','ee-shell',toolbar(app,'audio',[returnButton,...modes]),piece('div','ee-flex-work',flexEditor.render(r,state.audioMode)));
    }
    const scale=piece('div','ee-audio-scale',...['100','50','0','−50','−100'].map(v=>node('span','',v)));
    const grid=node('div','ee-wave-grid');grid.id='ee-waveform';grid.tabIndex=0;grid.setAttribute('aria-label','Audio region waveform');
    const waveform=svg('svg',{viewBox:`0 0 ${width} 235`,preserveAspectRatio:'none','aria-hidden':true});
    const peaks=app.audio.waveform(r,Math.min(720,Math.max(100,Math.ceil(width/2))));
    const line=svg('path',{d:`M0 117.5H${width}`,class:'ee-middle'});
    const wave=svg('path',{d:wavePath(peaks,width),fill:'currentColor'});
    const shadeLeft=svg('rect',{x:0,y:0,height:235,class:'ee-selection'}), shadeRight=svg('rect',{y:0,height:235,class:'ee-selection'});
    const fadeLeft=svg('path',{class:'ee-fade'}),fadeRight=svg('path',{class:'ee-fade'});
    const rangeOverlay=svg('rect',{y:0,height:235,class:'ee-audio-range'});
    waveform.append(line,wave,shadeLeft,shadeRight,rangeOverlay,fadeLeft,fadeRight);grid.append(waveform);
    function paintRange(range){
      rangeOverlay.setAttribute('x',(range?.[0]??0)*unit);
      rangeOverlay.setAttribute('width',range?(range[1]-range[0])*unit:0);
    }
    paintRange(audioRange);
    const edgeButtons=[];
    const tools=[['trim-start','Trim start','↦'],['trim-end','Trim end','↤'],['fade-in','Fade in','◢'],['fade-out','Fade out','◣']];
    function updateDraft(next){
      const left=(next.start-base.start)*unit, right=left+next.length*unit;
      const fi=left+next.fadeIn*unit, fo=right-next.fadeOut*unit;
      shadeLeft.setAttribute('width',Math.max(0,left));shadeRight.setAttribute('x',right);shadeRight.setAttribute('width',Math.max(0,width-right));
      fadeLeft.setAttribute('d',next.fadeIn?`M${left} 0H${fi}L${left} 235Z`:'');
      fadeRight.setAttribute('d',next.fadeOut?`M${right} 0H${fo}L${right} 235Z`:'');
      [left,right,fi,fo].forEach((x,i)=>{
        const handle=edgeButtons[i], handleWidth=i<2?14:17;
        handle.style.left=`${clamp(x-(i%2?handleWidth:0),0,Math.max(0,width-handleWidth))}px`;
      });
    }
    const readout=node('div','ee-edit-readout ee-wave-readout');readout.hidden=true;readout.setAttribute('aria-hidden','true');grid.append(readout);
    for(const [key,label,glyph] of tools){
      const start=key.endsWith('start')||key.endsWith('in'), isFade=key.startsWith('fade'), edge=start?'left':'right';
      const handle=button(label,()=>{$(`ee-audio-${key}`)?.focus();},glyph);
      handle.id=`ee-handle-${key}`;handle.className=`ee-handle${isFade?' fade':''}`;
      handle.hidden=!isFade&&!trimAllowed(r,edge);
      const outward=isFade?0:trimLimit(app,r,edge);
      const change=delta=>{
        if(!isFade)return trimValues(base,edge,clamp(delta*(start?1:-1),-outward,Math.max(0,base.length-1)));
        const prop=start?'fadeIn':'fadeOut', other=start?'fadeOut':'fadeIn';
        return {[prop]:clamp(base[prop]+delta*(start?1:-1),0,base.length-base[other])};
      };
      handle.onpointerdown=e=>begin(e,handle,app,label,dx=>change(Math.round(dx/unit)),next=>{
        handle.classList.add('ee-draft');updateDraft({...base,...next});
        readout.hidden=false;
        readout.style.left=`${clamp(handle.offsetLeft-70,0,Math.max(0,width-153))}px`;
        readout.textContent=isFade?`${label}: ${next[start?'fadeIn':'fadeOut']} × 1/16`:`${position(next.start)} · Length ${next.length} × 1/16`;
      },next=>{readout.hidden=true;changeAudio(app,label,next);handle.classList.remove('ee-draft');$(`ee-handle-${key}`)?.focus({preventScroll:true});},
      ()=>{readout.hidden=true;handle.classList.remove('ee-draft');updateDraft(base);});
      handle.onkeydown=e=>{
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
        e.preventDefault();changeAudio(app,label,change(e.key==='ArrowLeft'?-1:1));
      };
      grid.append(handle);edgeButtons.push(handle);
    }
    const positionAt=e=>clamp(Math.round((e.clientX-grid.getBoundingClientRect().left)/unit),0,r.length);
    const tool=state.audioTool==='scissors'&&!canSplit?'pointer':state.audioTool;
    grid.dataset.tool=tool;
    grid.onpointerdown=e=>{
      if(e.target!==grid||tool!=='marquee')return;
      grid.focus({preventScroll:true});
      const origin=positionAt(e);
      begin(e,grid,app,'Select Audio Range',dx=>{
        const end=clamp(origin+Math.round(dx/unit),0,r.length);
        return [Math.min(origin,end),Math.max(origin,end)];
      },paintRange,next=>{audioRange=next[0]===next[1]?null:next;app.render();},()=>paintRange(audioRange));
    };
    grid.onclick=e=>{
      if(e.target!==grid)return;
      const at=r.start+positionAt(e);
      if(tool==='scissors')split(app,at);
      else if(tool==='marquee'&&audioRange){audioRange=null;app.render();}
      else if(arrangement&&tool==='pointer')app.locate(at);
    };
    updateDraft(base);playhead(grid,r.start,r.length,app);
    const canvas=timeGrid(app,'audio',r.start,r.length);canvas.append(scale,grid);
    const scroll=piece('div','ee-scroll',canvas);scroll.id='ee-audio-scroll';
    const options=[['pointer','↖ Pointer'],['marquee','＋ Marquee']];
    if(canSplit)options.push(['scissors','✂ Scissors']);
    const toolsMenu=toolMenu('Audio tool',tool,options,v=>{state.audioTool=v;app.render();});
    const actions=[], functions=[];
    if(arrangement){
      const splitHere=()=>split(app,Math.floor(app.audio.songPosition()));
      if(canSplit){
        const splitButton=button('Split at Playhead',splitHere);splitButton.id='ee-split';actions.push(splitButton);
        functions.push(['Split at Playhead',splitHere,'⌘T']);
      }
      const play=button(audioRange?'Play from Selection Start':'Play from Region Start',()=>{
        app.locate(r.start+(audioRange?.[0]??0));if(!app.audio.song.playing)app.audio.toggleSong();
      },audioRange?'▶ Selection Start':'▶ Region Start');play.id='ee-audio-play';
      actions.unshift(play);
    }
    if(trimAllowed(r,'left'))functions.push(['Trim to Selection',()=>trimSelection(app),'',Boolean(audioRange)]);
    if(base.fadeIn||base.fadeOut)functions.push(['Remove Fades',()=>changeAudio(app,'Remove Fades',{fadeIn:0,fadeOut:0})]);
    const views=[['Go to Region Start',()=>{scroll.scrollLeft=0;if(arrangement)app.locate(r.start);}]];
    const follow=toggle(app,'Catch Playhead','ee-catch','⇥','catch');
    return piece('div','ee-shell',toolbar(app,'audio',[...modes,follow,toolsMenu,...actions,node('span','ee-spacer'),zoom(app)],functions,views),piece('div','ee-work ee-audio-work',audioInspector(app),scroll));
  }

  function playheadStep(app,r){
    const local=(editorPosition(app,r,isArrangementRegion(app,r))??r.start)-r.start;
    return clamp(Math.floor(local/state.snap)*state.snap,0,Math.max(0,r.length-1));
  }
  function insertAtPlayhead(app,pitch){
    addNote(app,playheadStep(app,app.region()),pitch);focusGridCell(app);
  }

  function openEventList(app){
    state.view='list';state.eventLevel=app.region()?.kind==='midi'?'notes':'regions';
    app.setLower('events');$('ee-event-level')?.focus();return true;
  }
  function eventList(app){
    const r=app.region(), regions=state.eventLevel==='regions';
    const headings=regions?['Position','Status','Name','Track','Length']:['Position','Status','Ch','Num (Pitch)','Val (Velocity)','Length'];
    const header=piece('thead','',piece('tr','',...headings.map(text=>Object.assign(node('th','',text),{scope:'col'}))));
    const body=node('tbody'), actions=[], functions=[];
    const level=button(regions?'Show selected region’s notes':'Show project regions',()=>{
      state.eventLevel=regions?'notes':'regions';app.render();
    },regions?'↳ Events':'↰ Regions');level.id='ee-event-level';level.disabled=regions&&r?.kind!=='midi';actions.push(level);
    let count=0;
    if(regions){
      const ordered=[...app.project.regions].sort((a,b)=>a.start-b.start);
      count=ordered.length;
      for(const item of ordered){
        const row=node('tr');row.setAttribute('aria-selected',Boolean(r?.id===item.id));
        const select=button(`Open ${item.name}`,()=>{
          app.selectRegion(item.id,{open:true,focus:false});
          if(item.kind==='midi')openEventList(app);
        },item.name);
        row.append(node('td','',position(item.start)),node('td','',item.kind==='midi'?'MIDI':item.kind==='audio'?'Audio':'Pattern'),
          piece('td','',select),node('td','',app.project.tracks.find(track=>track.id===item.trackId)?.name),node('td','',String(item.length)));
        body.append(row);
      }
    }else{
      const ordered=state.showNotes?r.notes.map((n,i)=>({n,i})).sort((a,b)=>a.n.start-b.n.start||a.n.pitch-b.n.pitch):[];
      count=ordered.length;
      for(const {n,i} of ordered){
        const row=node('tr');row.setAttribute('aria-selected',state.selection.has(i));
        const id=`ee-list-${i}`;
        const select=button(`Select note at ${position(r.start+n.start)}, ${pitchName(n.pitch)}`,e=>chooseNote(app,i,id,e.shiftKey),position(r.start+n.start));select.id=id;select.dataset.note=i;
        function input(key,value,min,max,label,step=1){
          const el=field(label,`ee-list-${i}-${key}`,value,min,max,accepted=>setNote(app,i,{[key]:accepted-(key==='start'?1:0)},`Edit Event ${label}`),step).lastChild;
          el.setAttribute('aria-label',`${label} for ${pitchName(n.pitch)} at ${position(r.start+n.start)}`);
          return el;
        }
        row.append(piece('td','',piece('div','ee-event-position',select,input('start',n.start+1,1,r.length-n.length+1,'Local Position',.001))),
          node('td','','Note'),node('td','','1'),piece('td','',input('pitch',n.pitch,0,127,'Pitch')),
          piece('td','',input('velocity',n.velocity,0,127,'Velocity')),piece('td','',input('length',n.length,.001,r.length-n.start,'Length',.001)));body.append(row);
      }
      const add=button('Create Note Event',()=>{state.showNotes=true;insertAtPlayhead(app,selected(app)?.pitch??60);},'+ Note');add.id='ee-event-add';
      const del=button('Delete Selected Notes',()=>removeNote(app),'Delete');del.disabled=!state.selection.size;del.id='ee-event-delete';
      actions.push(toggle(app,'Show Note Events','ee-event-filter','Notes','showNotes'),
        toggle(app,'Audition Notes','ee-midi-out','MIDI Out','audition'),add,del,
        selectField('Quantize','ee-quantize-grid',state.quantize,divisions,value=>{state.quantize=value;app.render();}));
      const q=button('Quantize note timing',()=>quantizeNotes(app),'Q');q.id='ee-quantize';q.disabled=!r.notes.length;actions.push(q);
      functions.push(['Quantize Note Timing',()=>quantizeNotes(app),'',r.notes.length>0]);
    }
    if(!count){
      const empty=node('td','ee-empty',regions?'There are no regions in Tracks.':state.showNotes?'No note events in this region.':'Note events are hidden by the Notes filter.');
      empty.colSpan=headings.length;body.append(piece('tr','',empty));
    }
    const table=piece('table','ee-table',header,body);
    const status=piece('footer','ee-event-status',node('span','',regions?app.project.name:r.name),
      node('span','',`${count} ${regions?(count===1?'Region':'Regions'):(count===1?'Event':'Events')}`));
    return piece('div','ee-shell',toolbar(app,'events',actions,functions),piece('div','ee-table-wrap',table),status);
  }
  const diatonic=[0,0,1,1,2,3,3,4,4,5,5,6];
  function scoreView(app){
    const r=app.region(), bass=state.clef==='bass'||state.clef==='auto'&&(r.notes[0]?.pitch??60)<55, reference=bass?43:64;
    const staffTop=55, staffBottom=87, staffStart=35, noteStart=94, bars=Math.ceil(r.length/16), width=Math.max(580,112+bars*165), pad=22;
    const diatonicNumber=p=>Math.floor(p/12)*7+diatonic[p%12];
    const ys=r.notes.map(n=>staffBottom-(diatonicNumber(n.pitch)-diatonicNumber(reference))*4);
    const overflow=Math.max(0,25-Math.min(25,...ys)), height=Math.max(160,...ys.map(y=>y+42))+overflow;
    const draw=svg('svg',{viewBox:`0 0 ${width} ${height}`,role:'group','aria-label':'Selected MIDI region in staff notation'});
    const staff=svg('g',{transform:`translate(0 ${overflow})`});draw.append(staff);
    function label(x,y,text,attributes={}){const el=svg('text',{x,y,fill:'#1d211b',...attributes});el.textContent=text;staff.append(el);}
    label(staffStart,40,r.name,{'font-size':14,'font-family':'Georgia,serif'});
    for(let i=0;i<5;i++)staff.append(svg('line',{x1:staffStart,y1:staffTop+i*8,x2:width-pad,y2:staffTop+i*8,class:'ee-staff-line'}));
    label(staffStart+3,bass?81:91,bass?'𝄢':'𝄞',{'font-size':42,'font-family':'Bravura, Apple Symbols, serif'});
    label(74,staffTop+15,'4',{'font-size':16,'font-family':'Georgia,serif','font-weight':700});
    label(74,staffTop+31,'4',{'font-size':16,'font-family':'Georgia,serif','font-weight':700});
    const tick=(width-noteStart-pad)/r.length;
    for(let bar=0;bar<=bars;bar++){
      const x=noteStart+Math.min(r.length,bar*16)*tick;
      staff.append(svg('line',{x1:x,y1:staffTop,x2:x,y2:staffBottom,stroke:'#404840','stroke-width':1}));
      if(bar<bars)label(x+4,staffTop-5,Math.floor(r.start/16)+bar+1,{'font-size':9});
    }
    r.notes.forEach((n,i)=>{
      const x=noteStart+8+n.start*tick*(width-noteStart-pad-12)/(width-noteStart-pad),y=ys[i], id=`ee-score-${i}`;
      const duration=[16,12,8,6,4,3,2,1].find(step=>step<=n.length)??1;
      const item=svg('g',{id,tabindex:0,role:'button','aria-pressed':state.selection.has(i),'data-note':i,'aria-label':`${pitchName(n.pitch)} at ${position(r.start+n.start)}, length ${n.length} sixteenths`,class:'ee-staff-note'});
      item.append(svg('rect',{x:x-7,y:y-7,width:14,height:14,class:'ee-note-hot'}));
      for(let ledger=staffBottom+8;ledger<=y;ledger+=8)item.append(svg('line',{x1:x-7,y1:ledger,x2:x+7,y2:ledger}));
      for(let ledger=staffTop-8;ledger>=y;ledger-=8)item.append(svg('line',{x1:x-7,y1:ledger,x2:x+7,y2:ledger}));
      item.append(svg('ellipse',{cx:x,cy:y,rx:duration===16?5.5:4.6,ry:3.3,transform:`rotate(-18 ${x} ${y})`,class:duration>=8?'ee-hollow':''}));
      if(duration<16){
        const down=y<staffTop+16, end=y+(down?23:-23), stem=x+(down?-4:4);
        item.append(svg('line',{x1:stem,x2:stem,y1:y,y2:end}));
        for(let flag=0;flag<(duration<=1?2:duration<=3?1:0);flag++){
          const from=end+flag*(down?-5:5);
          item.append(svg('path',{d:`M${stem} ${from}q8 ${down?-6:6} 6 ${down?-13:13}`,fill:'none'}));
        }
      }
      if([3,6,12].includes(duration))item.append(svg('circle',{cx:x+7,cy:y-1,r:1}));
      if(names[n.pitch%12].includes('♯')){const sharp=svg('text',{x:x-13,y:y+4,'font-size':12,stroke:'none'});sharp.textContent='♯';item.append(sharp);}
      item.onclick=e=>chooseNote(app,i,id,e.shiftKey);
      item.onkeydown=e=>{if(!['Enter',' '].includes(e.key))return;e.preventDefault();chooseNote(app,i,id,e.shiftKey);};staff.append(item);
    });
    const palette=node('select');palette.id='ee-score-duration';palette.setAttribute('aria-label','Note duration');
    palette.append(...[[1,'Sixteenth'],[2,'Eighth'],[4,'Quarter'],[8,'Half'],[16,'Whole']].map(([v,name])=>option(name,v)));
    palette.value=[1,2,4,8,16].find(n=>n>=state.defaultLength)??16;
    palette.onchange=()=>{state.defaultLength=Number(palette.value);};
    const add=button('Insert Note at Playhead',()=>{state.defaultLength=Number(palette.value);insertAtPlayhead(app,selected(app)?.pitch??(bass?48:60));},'+ Note');add.id='ee-score-add';
    draw.ondblclick=e=>{
      if(e.target.closest('[data-note]'))return;
      const bounds=draw.getBoundingClientRect();
      const x=(e.clientX-bounds.left)*width/bounds.width, y=(e.clientY-bounds.top)*height/bounds.height-overflow;
      if(x<noteStart||x>width-pad)return;
      const diatonicPitch=diatonicNumber(reference)+Math.round((staffBottom-y)/4);
      const pitch=Math.floor(diatonicPitch/7)*12+[0,2,4,5,7,9,11][((diatonicPitch%7)+7)%7];
      addNote(app,clamp(Math.floor((x-noteStart)/tick/state.snap)*state.snap,0,Math.max(0,r.length-1)),clamp(pitch,0,127),Number(palette.value));
      focusGridCell(app);
    };
    const clef=node('select');clef.id='ee-score-clef';clef.setAttribute('aria-label','Clef');
    clef.append(option('Auto Clef','auto'),option('Treble Clef','treble'),option('Bass Clef','bass'));clef.value=state.clef;
    clef.onchange=()=>{state.clef=clef.value;app.render();};
    return piece('div','ee-shell',toolbar(app,'events',[clef,piece('label','ee-part-box',node('span','','Part Box'),palette),add],
      [['Insert Note at Playhead',()=>add.click()]]),piece('div','ee-work',noteInspector(app),piece('div','ee-score-scroll',piece('div','ee-score',draw))));
  }

  function render(app){
    const lower=app.ui.lower, host=$(mounts[lower]), region=app.region(), present=host.firstElementChild;
    if(gesture)finish(false);
    const projectChanged=projectIdentity!==app.project;
    if(projectChanged||region?.id!==state.id){
      projectIdentity=app.project;state.id=region?.id;selectNotes([]);audioRange=null;
      if(flexContext&&(flexContext.project!==app.project||flexContext.id!==region?.id))closeFlex();
    }
    if(lower==='events'&&state.view==='list'&&region?.kind!=='midi')state.eventLevel='regions';
    const regionLevel=lower==='events'&&state.view==='list'&&state.eventLevel==='regions';
    if(!regionLevel&&(!region||(lower==='audio'?region.kind!=='audio':region.kind!=='midi'))){
      host.replaceChildren(node('p','ee-empty',lower==='audio'?'Select an audio region in Tracks.':'Select a MIDI region in Tracks.'));activeView=null;return;
    }
    if(region?.kind==='midi'){
      const valid=[...state.selection].filter(i=>i<region.notes.length);
      if(valid.length!==state.selection.size)selectNotes(valid,state.selected);
    }
    if(audioRange&&(!region||audioRange[1]>region.length))audioRange=null;
    if(lower==='events'){
      const name=state.view==='score'?'Score':'Event List';$('editor-title').textContent=name;host.setAttribute('aria-label',name);
    }
    const current=present?.querySelector('.ee-scroll,.ee-table-wrap,.ee-score-scroll'), oldFocus=document.activeElement?.id;
    activeView=null;
    const viewKey=lower==='events'?`${state.view}:${state.eventLevel}`:lower;
    const keep=current&&!projectChanged&&host.dataset.eeRegion===(region?.id??'')&&host.dataset.eeView===viewKey;
    const left=keep?current.scrollLeft:0, top=keep?current.scrollTop:0;
    const previousLane=Number(host.dataset.eePitch)||state.lane;
    host.dataset.eeRegion=region?.id??'';host.dataset.eeView=viewKey;host.dataset.eePitch=String(state.lane);
    const view=lower==='piano'?pianoView(app):lower==='audio'?audioView(app):state.view==='score'?scoreView(app):eventList(app);
    host.replaceChildren(view);
    const scroll=view.querySelector('.ee-scroll,.ee-table-wrap,.ee-score-scroll');
    if(keep&&scroll){scroll.scrollTop=top*(lower==='piano'?state.lane/previousLane:1);scroll.scrollLeft=left;}
    if(lower==='piano'&&!keep){
      const grid=view.querySelector('.ee-note-grid');
      scroll.scrollTop=Math.max(0,(127-Number(grid.dataset.mid))*state.lane-scroll.clientHeight*.42);
      if(selected(app))revealNote(app);
    }
    if(oldFocus&&document.activeElement===document.body){
      const replacement=host.querySelector(`#${CSS.escape(oldFocus)}`);replacement?.focus({preventScroll:true});
    }
    frame(app);
  }
  function key(e,app){
    const lower=app.ui.lower;
    if(!mounts[lower])return false;
    if(e.key==='Escape'&&gesture){finish(false);return true;}
    const host=$(mounts[lower]), r=app.region();
    if(e.defaultPrevented||!host.contains(e.target)||e.target.closest('input,select,textarea,[contenteditable=true]'))return false;
    const key=e.key.toLowerCase(), cmd=e.metaKey||e.ctrlKey;
    if(lower==='audio'&&state.audioMode==='track'&&r?.kind==='audio'){
      if(cmd&&key==='t'&&!e.altKey&&!r.loop&&!r.takeFolder&&!r.flex&&isArrangementRegion(app,r)){
        split(app,Math.floor(app.audio.songPosition()));return true;
      }
      if(key==='escape'&&audioRange){audioRange=null;app.render();return true;}
      if(e.target.id==='ee-waveform'&&['arrowleft','arrowright'].includes(key)){
        const delta=key==='arrowleft'?-1:1;
        if(e.shiftKey){
          const anchor=clamp(Math.floor(app.audio.songPosition()-r.start),0,r.length);
          const [start,end]=audioRange??[anchor,anchor];
          const from=delta<0?Math.max(0,start-1):start,to=delta>0?Math.min(r.length,end+1):end;
          audioRange=to>from?[from,to]:null;app.render();return true;
        }
        if(isArrangementRegion(app,r)){app.locate(clamp(Math.floor(app.audio.songPosition())+delta,r.start,r.start+r.length));return true;}
      }
      return false;
    }
    if(r?.kind!=='midi'||(lower==='events'&&state.view==='list'&&state.eventLevel==='regions'))return false;
    if(cmd&&!e.altKey){
      if(key==='a'){selectAllNotes(app);return true;}
      const command={x:'cut',c:'copy',v:'paste'}[key];
      if(command){clipboardEdit(app,command);return true;}
      return false;
    }
    if(e.altKey)return false;
    if(key==='escape'&&state.selection.size){selectNotes([]);app.render();return true;}
    const from=e.target.closest('[data-note]');
    const index=from?Number(from.dataset.note):state.selected;
    if((key==='delete'||key==='backspace')&&(from||state.selection.size)){
      if(from&&!state.selection.has(index))selectNotes([index]);
      removeNote(app);($('ee-note-grid')||$('ee-event-add')||$('ee-score-add'))?.focus();return true;
    }
    if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)&&index!==null&&r.notes[index]){
      const items=(state.selection.has(index)?[...state.selection]:[index]).map(i=>({i,note:r.notes[i]}));
      const horizontal=key==='arrowleft'||key==='arrowright', direction=key==='arrowleft'||key==='arrowdown'?-1:1;
      const mode=e.shiftKey?(horizontal?'length':'velocity'):'move';
      const draft=adjustNotes(r,items,mode,direction*(horizontal?state.snap:e.shiftKey?5:0),!horizontal&&!e.shiftKey?direction:0);
      applyNotes(app,draft,mode==='length'?'Resize Note':mode==='velocity'?'Change Note Velocity':horizontal?'Move Note':'Transpose Note',index);
      const cell=from?$(from.id):null;if(cell){cell.focus({preventScroll:true});cell.scrollIntoView({block:'nearest',inline:'nearest'});}
      return true;
    }
    return false;
  }
  window.BeatEditors={render,frame,key,openAudioMode,openEventList};
})();
