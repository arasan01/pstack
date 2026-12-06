(() => {
  'use strict';
  const app = window.resolve;
  const states = new WeakMap();
  const clamp = (n, min, max) => Math.min(Math.max(n,min),max);
  const size = clip => clip.outFrame - clip.inFrame;
  let root, ui, audioContext, playback, scrub, trim;
  let renderedPool, renderedTape;
  const state = () => {
    if (!states.has(app.project)) states.set(app.project,{viewer:'timeline',note:''});
    return states.get(app.project);
  };
  const source = () => app.sources[app.project.sourceId];
  const sourceView = () => app.project.sourceViews[app.project.sourceId];
  const sourceTC = frame => app.tc(frame,0);
  const snapshots = new Map();
  let pictureKey;

  function mount(section) {
    root = section;
    root.innerHTML = `
      <div class="cut-work">
        <div class="cut-upper">
          <section class="cut-media" aria-label="Cut Media Pool">
            <div class="cut-bar"><strong>Media Pool</strong><span class="cut-spacer"></span><span>Master / Evening Line</span></div>
            <div id="cutPool" class="cut-pool"></div>
          </section>
          <section class="cut-viewer" aria-label="Cut Viewer">
            <div class="cut-bar cut-viewer-bar">
              <div class="cut-tabs" role="group" aria-label="Viewer mode">
                <button data-view="source" title="Source Clip">Source Clip</button><button data-view="tape" title="Source Tape">Source Tape</button><button data-view="timeline">Timeline</button>
              </div>
              <span class="cut-spacer"></span><time id="cutViewerClock"></time>
            </div>
            <div class="cut-image"><canvas id="cutPicture" width="640" height="360" role="img"></canvas><div class="cut-meters" aria-label="Stereo output"><i id="cutL"></i><i id="cutR"></i></div></div>
            <div class="cut-scrub"><div id="cutTapeMarks" aria-hidden="true"></div><div class="cut-mark-band" aria-hidden="true"><i id="cutMarkBand" hidden></i></div><input id="cutSeek" type="range" value="0" min="0" max="0" aria-label="Viewer position"></div>
            <div class="cut-bar cut-transport">
              <span id="cutViewerName"></span><span class="cut-spacer"></span>
              <div class="cut-buttons" role="group" aria-label="Transport"><button id="cutPrev" aria-label="Previous frame">◀</button><button id="cutPlay" aria-label="Play">▶</button><button id="cutNext" aria-label="Next frame">▶▏</button></div>
              <span class="cut-spacer"></span><div class="cut-buttons" role="group" aria-label="Source marks"><button id="cutMarkIn" aria-label="Mark In" title="Mark In (I)">In</button><button id="cutMarkOut" aria-label="Mark Out" title="Mark Out (O)">Out</button></div>
            </div>
            <div class="cut-bar cut-range"><span id="cutMarkReadout" class="cut-digits"></span></div>
          </section>
        </div>
        <section class="cut-timelines" aria-label="Cut timelines">
          <div class="cut-bar cut-edits"><strong id="cutTimelineName"></strong><span class="cut-spacer"></span><button id="cutSmart" title="Insert the marked source at the nearest cut">Smart Insert</button><button id="cutAppend" title="Add the marked source after the last picture clip">Append</button><button id="cutUndo" title="Undo timeline edit (⌘Z / Ctrl+Z)">Undo</button></div>
          <div class="cut-track cut-overview">
            <div class="cut-track-head"><time id="cutOverviewClock"></time><span>V2</span><span>V1</span><span>A1</span><span>A2</span></div>
            <div id="cutOverview" class="cut-surface" role="slider" tabindex="0" aria-label="Overview playhead" aria-valuemin="0"><canvas aria-hidden="true"></canvas></div>
          </div>
          <div class="cut-track cut-detail">
            <div class="cut-track-head"><time id="cutDetailClock"></time><span>V2 <small>Titles</small></span><span>V1 <small>Picture</small></span><span>A1 <small>Location</small></span><span>A2 <small>Rail bed</small></span></div>
            <div class="cut-plane"><div id="cutDetail" class="cut-surface" role="slider" tabindex="0" aria-label="Detail playhead" aria-valuemin="0"><canvas aria-hidden="true"></canvas></div><button id="cutInEdge" class="cut-edge" aria-label="Trim In edge by dragging or pressing comma or period" hidden>❮</button><button id="cutOutEdge" class="cut-edge" aria-label="Trim Out edge by dragging or pressing comma or period" hidden>❯</button></div>
          </div>
          <div class="cut-bar cut-status"><output id="cutStatus" role="status"></output><span class="cut-spacer"></span><time id="cutLength" title="Timeline duration"></time></div>
        </section>
      </div>`;
    ui = Object.fromEntries([...root.querySelectorAll('[id]')].map(el=>[el.id,el]));
    root.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>changeViewer(btn.dataset.view));
    ui.cutSeek.oninput = () => moveViewer(Number(ui.cutSeek.value));
    ui.cutPrev.onclick = () => moveViewer(viewerPosition()-1);
    ui.cutNext.onclick = () => moveViewer(viewerPosition()+1);
    ui.cutPlay.onclick = togglePlayback;
    ui.cutMarkIn.onclick = () => mark('in');
    ui.cutMarkOut.onclick = () => mark('out');
    ui.cutSmart.onclick = () => insert(false);
    ui.cutAppend.onclick = () => insert(true);
    ui.cutUndo.onclick = undo;
    bindRuler(ui.cutOverview,'overview');
    bindRuler(ui.cutDetail,'detail');
    bindEdge(ui.cutInEdge,'in');
    bindEdge(ui.cutOutEdge,'out');
    new ResizeObserver(() => { if (app.page==='cut') render(); })
      .observe(root.querySelector('.cut-work'));
  }

  function enter() {
    pictureKey = null;
    document.addEventListener('keydown',onKey);
  }
  function leave() {
    document.removeEventListener('keydown',onKey);
    stopPlayback();
    if (trim) cancelTrim(false);
    if (scrub) { const drag=scrub; scrub=null; if (drag.target.hasPointerCapture(drag.id)) drag.target.releasePointerCapture(drag.id); }
  }

  function changeViewer(viewer) {
    stopPlayback(); state().viewer=viewer; app.notify();
  }
  function tape() {
    let end=0;
    return app.project.pool.map(id=>{
      const start=end; end+=app.sources[id].length;
      return {id,start,end};
    });
  }
  function viewerPosition() {
    if (state().viewer==='timeline') return app.timeline.view.frame;
    const at = sourceView()?.frame ?? 0;
    return state().viewer==='source' ? at : ((tape().find(item=>item.id===source()?.id)?.start ?? 0)+at);
  }
  function viewerLength() {
    if (state().viewer==='timeline') return app.length(app.timeline);
    return state().viewer==='source' ? source()?.length ?? 0 : tape().at(-1)?.end ?? 0;
  }
  function setViewerFrame(frame) {
    const at = clamp(frame,0,Math.max(0,viewerLength()-1));
    if (state().viewer==='timeline') { app.timeline.view.frame=at; return; }
    if (state().viewer==='tape') {
      const item=tape().find(part=>at>=part.start && at<part.end);
      if (item) {app.project.sourceId=item.id; app.project.sourceViews[item.id].frame=at-item.start;}
    } else if (sourceView()) sourceView().frame=at;
  }
  function moveViewer(frame) { stopPlayback(); setViewerFrame(frame); app.notify(); }
  function pickSource(id) {
    stopPlayback();
    app.project.sourceId=id;
    if (state().viewer!=='tape') state().viewer='source';
    state().note=''; app.notify();
  }
  function mark(side) {
    if (state().viewer==='timeline' || !sourceView()) return;
    stopPlayback();
    const view=sourceView();
    if (side==='in') {view.inMark=view.frame; if (view.outMark!==null && view.outMark<view.frame) view.outMark=null;}
    else {view.outMark=view.frame; if (view.inMark!==null && view.inMark>view.frame) view.inMark=null;}
    app.notify();
  }
  function nearest(starts,frame) {
    return starts.reduce((best,at)=>Math.abs(at-frame)<Math.abs(best-frame)?at:best,starts[0]);
  }
  function insert(append) {
    if (!source()) return;
    stopPlayback();
    const timeline=app.timeline, starts=app.starts(timeline), position=append?starts.at(-1):nearest(starts,timeline.view.frame);
    const clip=app.insert({timeline,sourceId:source().id,frame:position});
    if (!clip) return;
    if (state().viewer!=='tape') state().viewer='timeline';
    state().note=`${append?'Appended':'Inserted'} ${size(clip)} f at ${app.tc(position)}`;
    app.notify();
  }
  function undo() {
    stopPlayback();
    const label=app.undo();
    if (!label) return;
    state().note=`Undid ${label.toLowerCase()}`;app.notify();
  }

  function bindRuler(target,scale) {
    const locate=(event,projection)=>{
      const rect=target.getBoundingClientRect();
      return Math.round(projection.start + (event.clientX-rect.left)/rect.width*projection.span);
    };
    target.addEventListener('pointerdown',event=>{
      if(event.button!==0 || trim || scrub)return;
      event.preventDefault();stopPlayback();target.focus({preventScroll:true});
      const rect=target.getBoundingClientRect();
      const projection=geometry(scale);
      scrub={target,id:event.pointerId,projection};target.setPointerCapture(event.pointerId);
      const frame=locate(event,projection);
      const select = scale==='detail' && event.clientY-rect.top>rect.height*.32;
      seekTimeline(frame,select);
    });
    target.addEventListener('pointermove',event=>{
      if(scrub?.target===target && scrub.id===event.pointerId)seekTimeline(locate(event,scrub.projection),false);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) target.addEventListener(type,event=>{
      if(scrub?.target!==target || scrub.id!==event.pointerId)return;
      scrub=null;render();
    });
    target.addEventListener('keydown',event=>{
      if(event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || trim || scrub)return;
      const delta={ArrowLeft:-1,ArrowRight:1,PageDown:24,PageUp:-24}[event.key];
      if(delta===undefined && event.key!=='Home' && event.key!=='End')return;
      event.preventDefault();
      seekTimeline(event.key==='Home'?0:event.key==='End'?app.length(app.timeline)-1:app.timeline.view.frame+delta,true);
    });
  }
  function seekTimeline(frame,pick) {
    stopPlayback();state().viewer='timeline';state().note='';
    setViewerFrame(frame);
    if(pick){
      const timeline=app.timeline;
      timeline.view.clipId=app.clipAt(timeline,timeline.view.frame)?.id ?? null;
      timeline.view.cutKey=null;timeline.view.compare=false;
    }
    app.notify();
  }
  function selectedClip() {
    const timeline=app.timeline;
    return timeline.clips.find(clip=>clip.id===timeline.view.clipId) ?? app.clipAt(timeline,timeline.view.frame);
  }
  function trimFrame(timeline,index,edge) {
    const starts=app.starts(timeline);
    return edge==='in'?starts[index]:starts[index+1]-1;
  }
  function edgeDelta(clip,edge,delta) {
    return edge==='in'?clamp(delta,-clip.inFrame,size(clip)-1):clamp(delta,1-size(clip),app.sources[clip.sourceId].length-clip.outFrame);
  }
  function withEdge(clip,edge,delta) {
    const key=edge==='in'?'inFrame':'outFrame';
    return {...clip,[key]:clip[key]+edgeDelta(clip,edge,delta)};
  }
  function bindEdge(button,edge) {
    button.addEventListener('pointerdown',event=>{
      const clip=selectedClip();
      if(event.button!==0 || !clip || trim || scrub)return;
      event.preventDefault();stopPlayback();button.focus({preventScroll:true});
      const projection=geometry('detail');
      const timeline=app.timeline,index=timeline.clips.indexOf(clip);
      // Preview owns only a temporary replacement; shared timeline changes once on release.
      trim={button,edge,index,clip,timeline,id:event.pointerId,x:event.clientX,projection,delta:0};
      button.setPointerCapture(event.pointerId); render();
    });
    button.addEventListener('pointermove',event=>{
      if (trim?.button!==button || trim.id!==event.pointerId)return;
      trim.delta=edgeDelta(trim.clip,edge,Math.round((event.clientX-trim.x)*trim.projection.span/ui.cutDetail.clientWidth));render();
    });
    button.addEventListener('pointerup',event=>{
      if (trim?.button!==button || trim.id!==event.pointerId)return;
      const {clip,delta}=trim; trim=null;
      if(delta)commitTrim(clip,edge,delta);
      else render();
    });
    for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
      if(trim?.button===button && trim.id===event.pointerId)cancelTrim(true);
    });
    button.addEventListener('keydown',event=>{
      if(event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || trim || scrub)return;
      if(event.code!=='Comma' && event.code!=='Period')return;
      const clip=selectedClip();
      if(!clip)return;
      event.preventDefault();
      commitTrim(clip,edge,(event.code==='Comma'?-1:1)*(event.shiftKey?5:1));
    });
    button.addEventListener('click',event=>{
      const clip=selectedClip();
      if (event.detail===0 && clip && !trim) seekTimeline(trimFrame(app.timeline,app.timeline.clips.indexOf(clip),edge),false);
    });
  }
  function commitTrim(clip,edge,delta) {
    stopPlayback();
    const index=app.timeline.clips.indexOf(clip), movement=edgeDelta(clip,edge,delta);
    if (index<0 || !movement)return;
    state().viewer='timeline';
    state().note=`Trim ${edge==='in'?'In':'Out'} ${movement>0?'+':''}${movement} f`;
    app.change(app.timeline,edge==='in'?'Trim In':'Trim Out',timeline=>{
      timeline.clips[index]=withEdge(clip,edge,movement);
      Object.assign(timeline.view,{clipId:clip.id,cutKey:null,compare:false,frame:trimFrame(timeline,index,edge)});
    });
  }
  function cancelTrim(redraw) {
    const {button,id}=trim;trim=null;
    if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    if(redraw){state().note='Trim canceled';render();}
  }
  function onKey(event) {
    if(app.page!=='cut' || event.defaultPrevented || event.isComposing ||
        event.target.closest?.('dialog, input, textarea, select, [contenteditable]:not([contenteditable="false"])'))return;
    const key=event.key.toLowerCase();
    const undoKey=(event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && key==='z';
    if(trim){
      if((key==='escape' && !event.metaKey && !event.ctrlKey && !event.altKey) || undoKey){
        event.preventDefault();cancelTrim(true);
      }
      return;
    }
    if(scrub)return;
    if(undoKey && app.canUndo()){
      event.preventDefault();undo();return;
    }
    if(event.metaKey || event.ctrlKey || event.altKey)return;
    if((key==='i'||key==='o') && state().viewer!=='timeline' && sourceView()){
      event.preventDefault();mark(key==='i'?'in':'out');
    } else if(key===' ' && !event.target.closest?.('button, a[href]')){
      event.preventDefault();togglePlayback();
    }
  }

  function auditionTimeline() {
    if(state().viewer==='timeline')return app.timeline;
    const ids=state().viewer==='tape'?app.project.pool:[source().id];
    const clips=ids.map(sourceId=>({sourceId,inFrame:0,outFrame:app.sources[sourceId].length,gain:0}));
    const mix={A1:{db:0,mute:false,solo:false},A2:{db:0,mute:true,solo:false}};
    return {clips,mix,bedFrames:0,showTitle:false};
  }
  async function togglePlayback() {
    if (trim || scrub) return;
    if(playback){ stopPlayback(); render(); return; }
    const end=viewerLength();if(end<1)return;
    let start=viewerPosition();if(start>=end-1){start=0;setViewerFrame(0);}
    const session={raf:0,source:null,analyser:null};playback=session;
    const viewer=state().viewer;
    const timeline=auditionTimeline();
    let clock=()=>performance.now()/1000;
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      try {
        audioContext ??= new Audio();await audioContext.resume();
        if (playback!==session || app.page!=='cut')return;
        const node=audioContext.createBufferSource(), split=audioContext.createChannelSplitter(2);
        const left=audioContext.createAnalyser(),right=audioContext.createAnalyser();
        left.fftSize=right.fftSize=128;
        node.buffer=app.audioBuffer(audioContext,timeline,{startFrame:start,endFrame:end});
        node.connect(audioContext.destination);node.connect(split);split.connect(left,0);split.connect(right,1);
        session.source=node;session.split=split;session.analyser=[left,right]; session.samples=new Float32Array(left.fftSize);
        clock=()=>audioContext.currentTime;
      } catch (error) {state().note=`Audio unavailable: ${error.message}`;}
    }
    if(playback!==session || app.page!=='cut' || viewer!==state().viewer)return;
    const epoch=clock();session.source?.start();render();
    const tick=()=>{
      if (playback!==session)return;
      const elapsed=Math.floor((clock()-epoch)*app.fps), frame=Math.min(end-1,start+elapsed);
      if(frame!==viewerPosition()){setViewerFrame(frame);render();}
      if(elapsed>=end-start){stopPlayback();render();}
      else session.raf=requestAnimationFrame(tick);
    };
    tick();
  }
  function stopPlayback() {
    if(!playback)return;
    const session=playback;playback=null;
    cancelAnimationFrame(session.raf);
    if(session.source){session.source.stop();session.source.disconnect();session.split.disconnect();session.analyser.forEach(node=>node.disconnect());}
    renderPlayback();
  }

  function thumbnail(id,frame) {
    const key=`${id}:${frame}`;
    if(!snapshots.has(key)){
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
      paint(canvas,id,frame);snapshots.set(key,canvas);
      if(snapshots.size>192)snapshots.delete(snapshots.keys().next().value);
    }
    return snapshots.get(key);
  }
  function renderPool() {
    const key=app.project.pool.join(',');
    if(renderedPool!==key){
      const buttons=app.project.pool.map(id=>{
        const item=app.sources[id], btn=document.createElement('button');
        btn.dataset.source=id;btn.title=item.name;btn.onclick=()=>pickSource(id);
        const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;canvas.setAttribute('aria-hidden','true');
        canvas.getContext('2d').drawImage(thumbnail(id,item.poster),0,0);
        const name=document.createElement('span');name.textContent=item.name;btn.append(canvas,name);return btn;
      });
      ui.cutPool.replaceChildren(...buttons);renderedPool=key;
    }
    for(const btn of ui.cutPool.children)btn.setAttribute('aria-pressed',String(Number(btn.dataset.source)===source()?.id));
  }
  function geometry(scale,timeline=app.timeline) {
    if(scale==='overview')return {start:0,span:Math.max(1,app.length(timeline))};
    if(trim)return trim.projection;
    const width=ui.cutDetail.clientWidth;
    const span=clamp(Math.round(width/3.3),84,260);
    return {start:app.timeline.view.frame-Math.floor(span/2),span};
  }
  function deck() {
    if(!trim)return {timeline:app.timeline,frame:app.timeline.view.frame};
    const clips=trim.timeline.clips.slice();clips[trim.index]=withEdge(trim.clip,trim.edge,trim.delta);
    const timeline={...trim.timeline,clips};return {timeline,frame:trimFrame(timeline,trim.index,trim.edge)};
  }
  function setPicture(timeline,frame) {
    const playingTimeline=state().viewer==='timeline'||Boolean(trim);
    const canvas=ui.cutPicture, item=source();
    if(playingTimeline){
      const clip=app.clipAt(timeline,frame);
      app.draw(canvas,timeline,frame);canvas.setAttribute('aria-label',clip?`${app.sources[clip.sourceId].name} at ${app.tc(frame)}`:`No picture at ${app.tc(frame)}`);
      pictureKey=null;
    } else if(item) {
      const key=`${item.id}:${sourceView().frame}`;
      if(key!==pictureKey){paint(canvas,item.id,sourceView().frame);pictureKey=key;}
      canvas.setAttribute('aria-label',`${item.name} at ${sourceTC(sourceView().frame)}`);
    } else {
      canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
      canvas.setAttribute('aria-label','No source selected');pictureKey=null;
    }
    ui.cutViewerClock.textContent=playingTimeline?app.tc(frame):sourceTC(sourceView()?.frame ?? 0);
    ui.cutViewerName.textContent=playingTimeline?timeline.name:item?.name ?? 'No source clip';
    const stopped=!viewerLength() || Boolean(trim);
    ui.cutSeek.max=Math.max(0,viewerLength()-1);ui.cutSeek.value=viewerPosition();
    ui.cutSeek.disabled=ui.cutPrev.disabled=ui.cutNext.disabled=stopped;
    ui.cutSeek.setAttribute('aria-valuetext',playingTimeline?app.tc(frame):`${item?.name ?? ''} ${sourceTC(sourceView()?.frame ?? 0)}`);
    const marking=!playingTimeline && Boolean(item);
    ui.cutMarkIn.disabled=ui.cutMarkOut.disabled=!marking;
    if(marking){const [start,end]=app.markedRange(item.id);ui.cutMarkReadout.textContent=`In ${sourceTC(start)}   Out ${sourceTC(end-1)}   ·   ${end-start} f`;}
    else ui.cutMarkReadout.textContent=trim?`${trim.edge==='in'?'In':'Out'} ${trim.delta>0?'+':''}${trim.delta} f`:
      playingTimeline?'Timeline playback':'Import a clip in Media to audition it here';
    const tapeVisible=state().viewer==='tape' && !trim;
    const tapeKey=tapeVisible?`${renderedPool}/${item?.id}`:'';
    if (tapeKey!==renderedTape) {
      renderedTape=tapeKey;
      ui.cutTapeMarks.replaceChildren();
      if(tapeVisible){
        const parts=tape(),full=parts.at(-1)?.end ?? 1;
        for(const part of parts){const bar=document.createElement('i');bar.style.left=`${part.start/full*100}%`;bar.style.width=`${(part.end-part.start)/full*100}%`;bar.classList.toggle('active',part.id===item?.id);ui.cutTapeMarks.append(bar);}
      }
    }
    const markings=sourceView();
    const marked=marking && (markings.inMark!==null || markings.outMark!==null);
    ui.cutMarkBand.hidden=!marked;
    if(marked){
      const [start,end]=app.markedRange(item.id);
      const offset=tapeVisible?(tape().find(part=>part.id===item.id)?.start ?? 0):0;
      const total=viewerLength();
      ui.cutMarkBand.style.left=`${(offset+start)/total*100}%`;
      ui.cutMarkBand.style.width=`${(end-start)/total*100}%`;
    }
    renderPlayback();
    ui.cutPlay.disabled=stopped;
    for(const btn of root.querySelectorAll('[data-view]')){
      btn.disabled=Boolean(trim) || (btn.dataset.view!=='timeline' && !item);
      btn.setAttribute('aria-pressed',String(btn.dataset.view===state().viewer));
    }
  }

  function renderPlayback() {
    for(const [channel,meter] of [ui.cutL,ui.cutR].entries()){
      let peak=0;
      if(playback?.analyser){playback.analyser[channel].getFloatTimeDomainData(playback.samples);for(const sample of playback.samples)peak=Math.max(peak,Math.abs(sample));}
      meter.style.setProperty('--level',`${Math.min(100,peak*140)}%`);
    }
    ui.cutPlay.textContent=playback?'■':'▶';ui.cutPlay.setAttribute('aria-label',playback?'Stop':'Play');
  }
  function canvasLayer(surface) {
    const canvas=surface.firstElementChild, width=surface.clientWidth, height=surface.clientHeight;
    if(!width || !height)return null;
    const dpr=Math.min(2,window.devicePixelRatio || 1);
    if(canvas.width!==Math.round(width*dpr) || canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const parent=surface.closest('.cut-track');
    const rows=[...parent.querySelector('.cut-track-head').children].map(el=>el.offsetHeight);
    return {ctx,width,height,rows};
  }
  function filmstrip(ctx,clip,start,end,width,x,y,h) {
    const tileWidth=h*16/9;
    const left=Math.max(0,x(start)), right=Math.min(width,x(end));
    const span=x(end)-x(start);
    if (right<=left || span<1)return;
    ctx.save();ctx.beginPath();ctx.rect(left,y,right-left,h);ctx.clip();
    for(let cell=x(start)+Math.floor((left-x(start))/tileWidth)*tileWidth;cell<right;cell+=tileWidth){
      const fraction=clamp((cell+tileWidth/2-x(start))/span,0,1);
      const frame=clamp(clip.inFrame+Math.floor(fraction*size(clip)),clip.inFrame,clip.outFrame-1);
      ctx.drawImage(thumbnail(clip.sourceId,frame),cell,y,tileWidth,h);
    }
    ctx.restore();
  }
  function waveform(ctx,timeline,track,left,right,frameAt,y,h) {
    const middle=y+h/2;
    ctx.beginPath();ctx.moveTo(left,middle);
    for(let px=Math.ceil(left);px<right;px+=2){
      const time=Math.max(0,frameAt(px)/app.fps);
      let peak=0;
      for(let sample=0;sample<4;sample++)peak=Math.max(peak,Math.abs(app.sampleTrack(timeline,time+sample*.006,0,track)));
      const dy=Math.min(h/2,peak*h*1.5);
      ctx.moveTo(px,middle-dy);ctx.lineTo(px,middle+dy);
    }
    ctx.strokeStyle='#8bd9b7';ctx.stroke();
  }
  function renderTracks(surface,scale,timeline,frame) {
    const layer=canvasLayer(surface);if(!layer)return;
    const {ctx,width,height,rows}=layer, detail=scale==='detail';
    const {start,span}=geometry(scale,timeline), starts=app.starts(timeline), ticks=width<490?(detail?48:96):(detail?24:48);
    const x=value=>(value-start)*width/span;
    const at=px=>start+(px/width)*span;
    const y=rows.reduce((offsets,h)=>[...offsets,offsets.at(-1)+h],[0]);
    const drawBlock=(row,begin,end,color)=>{
      const l=Math.max(0,x(begin)),r=Math.min(width,x(end)-1);
      if(r<=l)return null;
      ctx.fillStyle=color;ctx.fillRect(l,y[row]+1,r-l,rows[row]-2);
      return [l,r];
    };
    ctx.fillStyle='#28282d';ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#25252a';ctx.fillRect(0,0,width,rows[0]);
    for(const top of y){ctx.fillStyle='#19191e';ctx.fillRect(0,top,width,1);}
    const first=Math.ceil(Math.max(0,start)/6)*6;
    ctx.font='9px ui-monospace, monospace';
    for(let tick=first;tick<=start+span;tick+=6){
      const tx=Math.floor(x(tick)),major=tick%ticks===0;
      ctx.fillStyle=major?'#84858d':'#52535a';ctx.fillRect(tx,0,1,major?8:4);
      if(major){
        ctx.fillStyle='#adadb6';ctx.fillText(app.tc(tick),tx+3,18);
        if(detail){ctx.fillStyle='#393940';ctx.fillRect(tx,rows[0],1,height-rows[0]);}
      }
    }
    if(timeline.showTitle)drawBlock(1,...app.titleRange,'#a69a81');
    const pickedId=detail?(trim?.clip.id ?? selectedClip()?.id):null;
    for(const [i,clip] of timeline.clips.entries()){
      const begin=starts[i],end=starts[i+1],picked=pickedId===clip.id;
      const block=drawBlock(2,begin,end,'#367da2');
      if(block && detail){
        const [l,r]=block;
        const h=Math.max(1,rows[2]-16);
        filmstrip(ctx,clip,begin,end,width,x,y[2]+2,h);
        if(r-l>28){
          ctx.save();ctx.beginPath();ctx.rect(l,y[2],r-l,rows[2]);ctx.clip();
          ctx.fillStyle='#f3fbff';ctx.font='10px sans-serif';ctx.fillText(app.sources[clip.sourceId].name,l+4,y[3]-4);ctx.restore();
        }
        if(picked){ctx.strokeStyle='#8fc7e4';ctx.strokeRect(l+.5,y[2]+1.5,r-l-1,rows[2]-3);}
      }
      const audio=drawBlock(3,begin,end,'#216941');
      if(audio && detail) waveform(ctx,timeline,'A1',audio[0],audio[1],at,y[3]+2,rows[3]-4);
    }
    const bed=drawBlock(4,0,timeline.bedFrames,'#235c42');
    if(bed && detail)waveform(ctx,timeline,'A2',bed[0],bed[1],at,y[4]+2,rows[4]-4);
    const cursor=Math.floor(x(frame));
    if(!detail){
      ctx.strokeStyle='#7f88a57a';ctx.strokeRect(Math.max(0,x(geometry('detail').start))+.5,1,Math.max(1,Math.min(width,x(geometry('detail').start+geometry('detail').span))-Math.max(0,x(geometry('detail').start))-1),height-2);
    }
    const smartX=Math.floor(x(nearest(starts,frame)));
    if(smartX!==cursor && smartX>=0 && smartX<width){
      ctx.fillStyle='#e2e1e6';ctx.beginPath();ctx.moveTo(smartX-3,rows[0]-7);ctx.lineTo(smartX+3,rows[0]-7);ctx.lineTo(smartX,rows[0]-2);ctx.fill();
    }
    ctx.fillStyle='#f0504a';ctx.fillRect(cursor,1,1,height);
    ctx.beginPath();ctx.moveTo(cursor-4,0);ctx.lineTo(cursor+5,0);ctx.lineTo(cursor+1,8);ctx.fill();
    surface.setAttribute('aria-valuemax',String(Math.max(0,app.length(timeline)-1)));
    surface.setAttribute('aria-valuenow',String(frame));surface.setAttribute('aria-valuetext',app.tc(frame));
    if(detail){
      const clip=selectedClip(), index=clip?app.timeline.clips.indexOf(clip):-1;
      const split=index>=0 && x(starts[index+1])-x(starts[index])<20;
      for(const [button,edge] of [[ui.cutInEdge,'in'],[ui.cutOutEdge,'out']]){
        const position=index<0?NaN:x(starts[index+(edge==='out'?1:0)]);
        const show=Number.isFinite(position) && position>=-1 && position<=width+1;
        button.hidden=!show && trim?.button!==button;
        button.style.left=`${clamp(position,0,width)}px`;
        const edgeHeight=split?(rows[2]-4)/2:rows[2]-4;
        button.style.top=`${y[2]+2+(split && edge==='out'?edgeHeight:0)}px`;
        button.style.height=`${edgeHeight}px`;
        button.classList.toggle('picked',trim?.button===button);
      }
    }
  }
  function render() {
    if(!root || root.hidden)return;
    renderPool();
    const {timeline,frame}=deck();
    ui.cutTimelineName.textContent=timeline.name;
    ui.cutOverviewClock.textContent=ui.cutDetailClock.textContent=app.tc(frame);
    ui.cutLength.textContent=sourceTC(app.length(timeline));
    const selected=selectedClip();
    ui.cutStatus.value=trim?`Trim ${trim.edge==='in'?'In':'Out'} · ${trim.delta>0?'+':''}${trim.delta} f`:
      state().note || (selected?`${app.sources[selected.sourceId].name} · V1 / A1`:'V1 / A1');
    const available=app.project.pool.includes(source()?.id);
    ui.cutSmart.disabled=ui.cutAppend.disabled=!available || Boolean(trim);
    ui.cutSmart.title=`Insert at ${app.tc(nearest(app.starts(timeline),frame))}`;
    ui.cutUndo.disabled=!app.canUndo(app.timeline) || Boolean(trim);
    setPicture(timeline,frame);
    renderTracks(ui.cutOverview,'overview',timeline,frame);
    renderTracks(ui.cutDetail,'detail',timeline,frame);
  }
  app.register('cut',{mount,enter,leave,render,stopPrivatePlayback:stopPlayback});
})();