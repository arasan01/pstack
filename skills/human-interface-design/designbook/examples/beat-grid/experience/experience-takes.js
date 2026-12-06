(() => {
  'use strict';

  const stateByApp = new WeakMap();
  const bound = new WeakSet();
  const peakCache = new WeakMap();
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const position = n => `${Math.floor(n / 16) + 1}.${Math.floor(n % 16 / 4) + 1}.${n % 4 + 1}`;
  const state = app => {
    if (!stateByApp.has(app)) stateByApp.set(app, {expanded:new Map(), mode:new Map(), anchors:new Map(), menu:null, drag:null});
    return stateByApp.get(app);
  };
  const takeOf = (folder, id) => folder.takes.find(take => take.id === id);
  const folderRegion = (app, id) => app.project.regions.find(region => region.id === id && region.takeFolder);
  const activeComp = folder => folder.saved.find(comp => comp.id === folder.activeId);
  const compName = folder => activeComp(folder)?.name ?? 'Comp A';
  const modeOn = (app, id) => state(app).mode.get(id) !== false;
  const expanded = (app, region) => state(app).expanded.get(region.trackId) === region.id;
  const whole = (region, takeId) => [{start:0, end:region.length, takeId}];

  function applyRange(comp, start, end, takeId) {
    const pieces=[];
    for (const slice of comp) {
      if (slice.end <= start || slice.start >= end) pieces.push(slice);
      else {
        if (slice.start < start) pieces.push({...slice,end:start});
        if (slice.end > end) pieces.push({...slice,start:end});
      }
    }
    pieces.push({start,end,takeId});
    pieces.sort((a,b) => a.start - b.start);
    const result=[];
    for (const piece of pieces) {
      const last=result.at(-1);
      if (last?.takeId===piece.takeId && last.end===piece.start) last.end=piece.end;
      else result.push({...piece});
    }
    return result;
  }

  function makeVariant(app, folder, comp, name) {
    const letter = String.fromCharCode(65 + (folder.saved.length % 26));
    const next = {id:app.id('comp'), name:name || `Comp ${letter}${folder.saved.length >= 26 ? 1 + Math.floor(folder.saved.length/26) : ''}`, comp:comp.map(slice => ({...slice}))};
    folder.saved.push(next);folder.activeId=next.id;folder.comp=next.comp.map(slice => ({...slice}));
    folder.activeTakeId=null;
    return next;
  }

  function stopAudition(app,id) {
    if(app.audio.preview?.kind==='take-folder'&&app.audio.preview.id===id)app.audio.stopPreview();
  }
  function updateRange(app, id, start, end, takeId) {
    const current=folderRegion(app,id), folder=current.takeFolder;
    if (folder.comp.some(slice => slice.takeId===takeId && slice.start<=start && slice.end>=end)) return false;
    stopAudition(app,id);
    app.edit('Quick Swipe Comping', project => {
      const region=app.regionById(id, project), f=region.takeFolder;
      const comp=applyRange(f.comp,start,end,takeId);
      if (f.activeTakeId) makeVariant(app,f,comp);
      else {
        f.comp=comp;
        activeComp(f).comp=comp.map(slice=>({...slice}));
      }
    });
    const take=takeOf(folder,takeId);
    app.status(`${take.name} · ${position(current.start+start)}–${position(current.start+end)}`);
    return true;
  }

  function canPack(regions) {
    if (regions.length < 2) return false;
    const length=regions[0].length;
    return length > 0 && Number.isInteger(length) && regions.every(r => r.kind==='audio' && r.wave && !r.takeFolder && !r.loop && r.length===length && (r.sourceLength??length)>=length && !r.flex && !r.flexMode);
  }
  function takeFrom(app, region, index) {
    const {wave,sourceId,offset=0,sourceDuration=region.sourceLength??region.length,sourceLength,fadeIn,fadeOut,gainDb}=region;
    return {id:app.id('take'),name:`Take ${index+1}`,wave,sourceId,offset,sourceDuration,sourceLength,fadeIn,fadeOut,gainDb,sourceName:region.name};
  }
  function newFolder(app, region, takes) {
    const folder={takes,saved:[],activeId:null,activeTakeId:null,comp:[]};
    makeVariant(app,folder,whole(region,takes.at(-1).id),'Comp A');
    return {...region,wave:takes.at(-1).wave,sourceId:takes.at(-1).sourceId,takeFolder:folder};
  }
  function showNew(app,region) {
    state(app).expanded.set(region.trackId,region.id);
    if (app.ui.lower==='audio') app.setLower(null);
    app.selectRegion(region.id,{focus:false});
    requestAnimationFrame(()=>document.querySelector(`[data-bt-folder="${CSS.escape(region.id)}"][data-bt="menu"]`)?.focus());
  }
  function pack(app, regions) {
    if (!canPack(regions)) {
      app.status('Select at least two unlooped audio regions of the same length.');return false;
    }
    const ordered=[...regions].sort((a,b)=>a.start-b.start), first=ordered[0], ids=new Set(ordered.map(r=>r.id));
    const takes=ordered.map((r,i)=>takeFrom(app,r,i));
    const folder=newFolder(app,{id:first.id,name:first.name,kind:'audio',trackId:first.trackId,start:first.start,length:first.length,muted:first.muted},takes);
    app.edit('Pack Take Folder',project=>{
      project.regions=project.regions.filter(region=>!ids.has(region.id));project.regions.push(folder);
    });
    showNew(app,folder);return true;
  }

  // Alternate locally rendered shaker passes: same two-bar performance, different accents and timing.
  function localWave(tempo, pass, steps) {
    const sampleRate=24000, seconds=15/tempo, pcm=new Float32Array(Math.ceil(steps*seconds*sampleRate));
    const groove=[0,2,4,7,8,10,12,14,16,18,20,22,24,26,28,29,30,31];
    let seed=14191+104729*pass;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for (const [i, step] of groove.entries()) {
      const delay=step===0?0:(random()-.25)*.021, start=Math.max(0,Math.round((step*seconds+delay)*sampleRate));
      const accent=(.52+.21*Math.sin(i*1.74+pass*1.21)+.20*random())*(step%4===0?1.25:1);
      const decay=.030+random()*.030;let previous=0;
      for(let j=0;j<Math.min(Math.ceil(.19*sampleRate),pcm.length-start);j++){
        const t=j/sampleRate, noise=random()*2-1;
        const envelope=Math.min(1,t/.0008)*Math.exp(-t/decay);
        pcm[start+j]+=accent*envelope*(.27*(noise-previous)+.10*Math.sin(t*(4330+80*pass)));
        previous=noise;
      }
    }
    return {kind:'percussion',sampleRate,pcm};
  }
  function createLocal(app,{trackId,start:givenStart}={}) {
    const length=32, project=app.project;
    const cursor=clamp(Math.floor(app.audio.songPosition()/16)*16,0,Math.max(0,project.bars*16-length));
    const preferred=trackId?project.tracks.find(track=>track.id===trackId):app.track();
    const start=Number.isFinite(givenStart)?clamp(Math.floor(givenStart),0,Math.max(0,project.bars*16-1)):cursor;
    const usable=preferred?.kind==='audio' && !project.regions.some(r=>r.trackId===preferred.id && r.start<start+length && start<r.start+r.length);
    const track=usable?preferred:{id:app.id('track'),name:'Shaker Takes',kind:'audio',color:'#528fc1',volume:.48,pan:0,mute:false,solo:false};
    const r={id:app.id('region'),trackId:track.id,name:'Shaker Takes',start,length,kind:'audio'};
    const takes=Array.from({length:3},(_,i)=>({id:app.id('take'),name:`Take ${i+1}`,sourceName:`Shaker Pass ${i+1}`,wave:localWave(project.tempo,i+1,length),offset:0,sourceLength:length,sourceDuration:length}));
    let folder;
    app.edit('Create Shaker Take Folder',p=>{
      if(!usable)p.tracks.push(track);
      for(const take of takes)window.BeatProjectAudio?.attach(p,take,{name:take.sourceName,length});
      folder=newFolder(app,r,takes);p.regions.push(folder);p.bars=Math.max(p.bars,Math.ceil((start+length)/16));
    });
    showNew(app,folder);app.status('Three rendered shaker passes packed into a take folder.');return folder.id;
  }

  function peaks(app, take, length) {
    const bins=Math.min(768,Math.max(192,length*10));
    const key=`${app.project.tempo}/${length}/${take.offset??0}/${take.sourceDuration??length}/${take.sourceLength??length}/${bins}`;
    const cached=peakCache.get(take.wave);
    if(cached?.key===key)return cached.data;
    const data=app.audio.waveform({kind:'audio',...take,length},bins);
    peakCache.set(take.wave,{key,data});return data;
  }
  function peakPath(data,start=0,end=data?.length??0) {
    if(!data?.length || start>=end)return '';
    let upper='',lower='';
    for(let i=start;i<end;i++){
      const x=i+.5, height=Math.min(24,data[i]*23);
      upper+=`L${x} ${(25-height).toFixed(1)}`;
      lower=`L${x} ${(25+height).toFixed(1)}`+lower;
    }
    return `M${start} 25${upper}L${end} 25${lower}Z`;
  }
  function waveSvg(data,start=0,end=data?.length??0) {
    if(!data?.length||start>=end)return '';
    return `<svg viewBox="${start} 0 ${end-start} 50" preserveAspectRatio="none" aria-hidden="true"><path d="M${start} 25H${end}" stroke="currentColor" opacity=".55" stroke-width=".55" vector-effect="non-scaling-stroke"/><path d="${peakPath(data,start,end)}" fill="currentColor"/></svg>`;
  }
  function gridOffsets(region,slice) {
    return `left:${slice.start/region.length*100}%;width:${(slice.end-slice.start)/region.length*100}%`;
  }
  function compPaint(app,region,ranges=region.takeFolder.comp,draft=null) {
    const folder=region.takeFolder;
    const takePeaks=new Map();
    return ranges.map(slice=>{
      const take=takeOf(folder,slice.takeId);
      if(!takePeaks.has(take.id))takePeaks.set(take.id,peaks(app,take,region.length));
      const data=takePeaks.get(take.id), count=data?.length??0;
      const start=Math.round(slice.start/region.length*count), end=Math.round(slice.end/region.length*count);
      return `<span class="bt-slice${draft&&slice.takeId===draft.takeId&&slice.end>draft.start&&slice.start<draft.end?' bt-draft':''}" style="${gridOffsets(region,slice)}">${waveSvg(data,start,end)}</span>`;
    }).join('');
  }
  function highlights(region,takeId,comp,draft=null) {
    const applied=comp.filter(slice=>slice.takeId===takeId).map(slice=>`<span class="bt-slice" style="${gridOffsets(region,slice)}"></span>`).join('');
    return applied+(draft?.takeId===takeId?`<span class="bt-slice bt-draft" style="${gridOffsets(region,draft)}"></span>`:'');
  }
  function header(app,region) {
    const id=esc(region.id), show=expanded(app,region), swipe=modeOn(app,region.id), f=region.takeFolder, name=compName(f);
    const activeTake=takeOf(f,f.activeTakeId), label=activeTake?.name??name;
    const action=(key,text,label,extra='')=>`<button type="button" data-bt="${key}" data-bt-folder="${id}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${text}</button>`;
    const swiping='<svg aria-hidden="true" width="12" height="10" viewBox="0 0 16 12"><path fill="currentColor" d="M1 9h3v3H1zm3-3h3v3H4zm3-3h3v3H7zm3 3h3v3h-3zm3 3h3v3h-3z"/></svg>';
    return `<div class="bt-strip">${action('expand',show?'▾':'▸',`${show?'Collapse':'Expand'} take folder ${region.name}`,`aria-expanded="${show}"`)}${action('menu',esc(activeTake?f.takes.indexOf(activeTake)+1:name.replace('Comp ','')),`Take Folder Menu: ${label}`,'aria-haspopup="menu"')}${action('swipe',swiping,'Quick Swipe Comping',`aria-pressed="${swipe}"`)}<span class="bt-title">${esc(region.name)} — ${esc(label)}</span></div><div class="bt-overview" data-bt-overview="${id}">${compPaint(app,region)}</div>`;
  }
  function rows(app,regions) {
    return regions.find(r=>r.takeFolder&&expanded(app,r))?.takeFolder.takes.length??0;
  }
  function lanes(app,track,regions,{unit}) {
    const r=regions.find(region=>region.takeFolder&&expanded(app,region));
    if(!r)return '';
    const f=r.takeFolder, anchor=state(app).anchors.get(r.id);
    return [...f.takes].reverse().map((take,row)=>{
      const data=peaks(app,take,r.length);
      const ranges=f.comp.filter(section=>section.takeId===take.id);
      const spans=ranges.map(({start,end})=>`${position(r.start+start)} to ${position(r.start+end)}`).join(', ');
      const help=modeOn(app,r.id)?'Drag to comp, or move with the arrow keys and press Enter to apply. Shift plus an arrow extends the range.':'Select the complete take.';
      const summary=`${take.name}, ${take.sourceName||r.name}. ${spans?`In comp: ${spans}.`:'Not in comp.'} ${help}`;
      return `<div role="button" tabindex="0" aria-label="${esc(summary)}" title="${esc(spans||'Not in comp')}" class="bt-take" data-bt="lane" data-bt-folder="${esc(r.id)}" data-bt-take="${esc(take.id)}" data-swipe="${modeOn(app,r.id)}" style="--bt-row:${row};left:${r.start*unit}px;width:${r.length*unit}px"><span class="bt-take-name">${esc(take.name)} <small>${esc(take.sourceName??'')}</small></span><span class="bt-audio">${waveSvg(data)}</span><span class="bt-highlights">${highlights(r,take.id,f.comp)}</span>${anchor?.takeId===take.id?`<span class="bt-range-marker" style="left:${(anchor.step+.5)/r.length*100}%"></span>`:''}</div>`;
    }).join('');
  }

  function flatten(app,id) {
    const r=folderRegion(app,id), folder=r.takeFolder;
    const cutsFade=folder.comp.some(slice=>{
      const take=takeOf(folder,slice.takeId);
      const entry=take.fadeIn??0, exit=r.length-(take.fadeOut??0);
      return (slice.start>0&&slice.start<entry)||(slice.end<entry)||(slice.start>exit)||(slice.end>exit&&slice.end<r.length);
    });
    if(cutsFade){app.status('Move the comp boundaries outside the take fades before flattening.');return;}
    stopAudition(app,id);
    const regions=folder.comp.map((slice,i)=>{
      const take=takeOf(folder,slice.takeId), length=slice.end-slice.start;
      const fadeIn=clamp((take.fadeIn??0)-slice.start,0,length);
      return {id:i===0?r.id:app.id('region'),trackId:r.trackId,start:r.start+slice.start,length,offset:(take.offset??0)+slice.start,name:`${r.name} · ${take.name}`,kind:'audio',wave:take.wave,sourceId:take.sourceId,sourceDuration:take.sourceDuration??r.length,gainDb:take.gainDb,fadeIn,fadeOut:clamp((take.fadeOut??0)-(r.length-slice.end),0,length-fadeIn),muted:r.muted};
    });
    app.edit('Flatten Take Folder',project=>{
      const i=project.regions.findIndex(region=>region.id===id);project.regions.splice(i,1,...regions);
    });
    app.selectRegion(regions[0].id,{focus:false});
    app.status(`Flattened to ${regions.length} audio ${regions.length===1?'region':'regions'}. Undo restores the folder.`);
  }

  function closeMenu(app,focus=false) {
    const s=state(app), menu=s.menu;
    if(!menu)return;
    menu.el.remove();menu.anchor.classList.remove('bt-menu-active');s.menu=null;
    if(focus)focusHeader(menu.root,menu.id,'menu');
  }
  function focusHeader(root,id,action) {
    root.querySelector(`[data-bt-folder="${CSS.escape(id)}"][data-bt="${action}"]`)?.focus({preventScroll:true});
  }
  function focusLane(root,id,takeId) {
    root.querySelector(`[data-bt-folder="${CSS.escape(id)}"][data-bt-take="${CSS.escape(takeId)}"]`)?.focus({preventScroll:true});
  }
  function chooseFull(app,id,takeId) {
    const region=folderRegion(app,id);
    if(region.takeFolder.activeTakeId===takeId)return;
    stopAudition(app,id);
    app.edit('Select Take',project=>{
      const r=app.regionById(id,project);r.takeFolder.comp=whole(r,takeId);r.takeFolder.activeTakeId=takeId;
    });
  }
  function openMenu(app,root,r,anchor) {
    const s=state(app), already=s.menu?.anchor===anchor;
    closeMenu(app);if(already)return;
    const folder=r.takeFolder, menu=document.createElement('div');menu.className='bt-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Take Folder');
    const add=(label,callback,checked=null)=>{
      const control=document.createElement('button');control.type='button';control.setAttribute('role',checked===null?'menuitem':'menuitemradio');
      if(checked!==null)control.setAttribute('aria-checked',checked);
      control.textContent=checked===null?label:`${checked?'✓':'  '}  ${label}`;
      control.onclick=()=>{closeMenu(app);callback();focusHeader(root,r.id,'menu');};menu.append(control);
    };
    const divider=()=>menu.append(document.createElement('hr'));
    for(const comp of folder.saved)add(comp.name,()=>{
      if(!folder.activeTakeId&&folder.activeId===comp.id)return;
      stopAudition(app,r.id);
      app.edit('Select Comp',project=>{const f=app.regionById(r.id,project).takeFolder;f.activeId=comp.id;f.activeTakeId=null;f.comp=comp.comp.map(s=>({...s}));});
    },!folder.activeTakeId&&folder.activeId===comp.id);
    divider();
    add(app.audio.preview?.kind==='take-folder'&&app.audio.preview.id===r.id?'Stop Audition':'Audition Current Comp',()=>app.audio.togglePreview('take-folder',r.id));
    divider();
    for(const take of [...folder.takes].reverse())add(take.name,()=>chooseFull(app,r.id,take.id),folder.activeTakeId===take.id);
    divider();
    add(folder.activeTakeId?'Create New Comp':'Duplicate Comp',()=>app.edit(folder.activeTakeId?'Create New Comp':'Duplicate Comp',project=>{
      const f=app.regionById(r.id,project).takeFolder;makeVariant(app,f,f.comp);
    }));
    add('Flatten',()=>flatten(app,r.id));
    divider();
    add('Quick Swipe Comping',()=>{s.mode.set(r.id,!modeOn(app,r.id));app.render();},modeOn(app,r.id));
    menu.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(app,true);return;}
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();const items=[...menu.querySelectorAll('button')], i=items.indexOf(document.activeElement);
      const next=e.key==='Home'?0:e.key==='End'?items.length-1:(items.length+i+(e.key==='ArrowDown'?1:-1))%items.length;items[next].focus();
    });
    (root.closest('#logic-window')||document.body).append(menu);
    const box=anchor.getBoundingClientRect(), left=clamp(box.left,6,Math.max(6,innerWidth-menu.offsetWidth-6));
    const top=clamp(box.bottom,6,Math.max(6,innerHeight-menu.offsetHeight-6));
    Object.assign(menu.style,{left:`${left}px`,top:`${top}px`});anchor.classList.add('bt-menu-active');
    s.menu={el:menu,anchor,root,id:r.id};(menu.querySelector('[aria-checked=true]')||menu.querySelector('button'))?.focus();
  }

  function paintGesture(app,root,r,draft) {
    const resulting=draft?applyRange(r.takeFolder.comp,draft.start,draft.end,draft.takeId):r.takeFolder.comp;
    const key=CSS.escape(r.id);
    const overview=root.querySelector(`[data-bt-overview="${key}"]`);
    if(overview)overview.innerHTML=compPaint(app,r,resulting,draft);
    for(const lane of root.querySelectorAll(`[data-bt-folder="${key}"][data-bt="lane"]`))
      lane.querySelector('.bt-highlights').innerHTML=highlights(r,lane.dataset.btTake,resulting,draft);
  }
  function gestureRange(a,b,takeId) {return {start:Math.min(a,b),end:Math.max(a,b)+1,takeId};}
  function coordinate(e,lane,length) {
    const rect=lane.getBoundingClientRect();return clamp(Math.floor((e.clientX-rect.left)/rect.width*length),0,length-1);
  }
  function finish(app,commit) {
    const s=state(app), d=s.drag;if(!d)return;
    s.drag=null;
    if(d.lane.hasPointerCapture(d.pointer))d.lane.releasePointerCapture(d.pointer);
    const region=folderRegion(app,d.id);if(!region)return;
    if(commit){
      const {start,end,takeId}=gestureRange(d.from,d.to,d.takeId);
      s.anchors.set(d.id,{step:d.to,takeId});
      if(!updateRange(app,d.id,start,end,takeId))paintGesture(app,d.root,region,null);
      focusLane(d.root,d.id,takeId);
    }else{
      paintGesture(app,d.root,region,null);app.status('Comp swipe canceled.');
    }
  }
  function bind(app,root) {
    if(bound.has(root))return;bound.add(root);
    const hit=e=>e.target.closest('[data-bt]');
    root.addEventListener('pointerdown',e=>{
      const target=hit(e);if(!target)return;
      e.stopImmediatePropagation();
      if(e.button!==0||!e.isPrimary||state(app).drag||target.dataset.bt!=='lane'||!modeOn(app,target.dataset.btFolder))return;
      const r=folderRegion(app,target.dataset.btFolder), takeId=target.dataset.btTake;
      if(!r)return;
      e.preventDefault();target.focus({preventScroll:true});
      const from=coordinate(e,target,r.length);
      state(app).drag={id:r.id,takeId,from,to:from,lane:target,root,pointer:e.pointerId};
      target.setPointerCapture(e.pointerId);paintGesture(app,root,r,gestureRange(from,from,takeId));
    },true);
    root.addEventListener('pointermove',e=>{
      const d=state(app).drag;if(d?.pointer!==e.pointerId)return;
      e.stopImmediatePropagation();const r=folderRegion(app,d.id);if(!r)return;
      const next=coordinate(e,d.lane,r.length);if(next===d.to)return;
      d.to=next;paintGesture(app,root,r,gestureRange(d.from,next,d.takeId));
    },true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>{
      if(state(app).drag?.pointer!==e.pointerId)return;
      e.stopImmediatePropagation();finish(app,type==='pointerup');
    },true);
    root.addEventListener('click',e=>{
      const target=hit(e);if(!target)return;
      e.stopImmediatePropagation();
      const {bt:action,btFolder:id,btTake:takeId}=target.dataset, r=folderRegion(app,id), s=state(app);
      if(!r)return;
      if(action==='menu'){openMenu(app,root,r,target);return;}
      if(action==='expand'){
        closeMenu(app);if(expanded(app,r))s.expanded.delete(r.trackId);else s.expanded.set(r.trackId,r.id);
        if(app.region()?.id!==r.id)app.selectRegion(r.id,{focus:false});else app.render();
        focusHeader(root,id,action);return;
      }
      if(action==='swipe'){
        closeMenu(app);s.mode.set(id,!modeOn(app,id));app.render();focusHeader(root,id,action);return;
      }
      if(!modeOn(app,id)){chooseFull(app,id,takeId);focusLane(root,id,takeId);}
    },true);
    root.addEventListener('dblclick',e=>{if(hit(e))e.stopImmediatePropagation();},true);
    root.addEventListener('keydown',e=>{
      const target=hit(e), s=state(app);
      if(e.key==='Escape'&&s.drag){e.preventDefault();e.stopImmediatePropagation();finish(app,false);return;}
      if(target?.dataset.bt!=='lane'||!['ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(e.key))return;
      e.preventDefault();e.stopImmediatePropagation();
      const {btFolder:id,btTake:takeId}=target.dataset, r=folderRegion(app,id);
      if(!r)return;
      if(!modeOn(app,id)){if(['Enter',' '].includes(e.key))chooseFull(app,id,takeId);focusLane(root,id,takeId);return;}
      const prev=s.anchors.get(id), from=prev?.takeId===takeId?prev.step:0;
      const to=e.key==='Home'?0:e.key==='End'?r.length-1:e.key==='ArrowRight'?clamp(from+1,0,r.length-1):e.key==='ArrowLeft'?clamp(from-1,0,r.length-1):from;
      s.anchors.set(id,{step:to,takeId});
      const apply=e.key==='Enter'||e.key===' '||e.shiftKey;
      if(!apply||!updateRange(app,id,Math.min(from,to),Math.max(from,to)+1,takeId))app.render();
      focusLane(root,id,takeId);
      const marker=root.querySelector(`[data-bt-folder="${CSS.escape(id)}"][data-bt-take="${CSS.escape(takeId)}"] .bt-range-marker`);
      marker?.scrollIntoView({block:'nearest',inline:'nearest'});
      if(!apply)app.status(`${takeOf(r.takeFolder,takeId).name} · ${position(r.start+to)}`);
    },true);
    document.addEventListener('pointerdown',e=>{
      const menu=state(app).menu;if(menu&&!menu.el.contains(e.target)&&!menu.anchor.contains(e.target))closeMenu(app);
    },true);
    window.addEventListener('blur',()=>{finish(app,false);closeMenu(app);});
  }

  window.BeatTakes={canPack,pack,createLocal,header,rows,lanes,bind};
})();
