(() => {
  'use strict';

  const app = window.TypeProof;
  const { model, hosts, commands } = app;
  const measure = document.createElement('canvas').getContext('2d');
  const graphemes = new Intl.Segmenter(undefined, { granularity:'grapheme' });
  const families = { Georgia:'Georgia, serif', Arial:'Arial, sans-serif', 'Times New Roman':'"Times New Roman", serif', 'Courier New':'"Courier New", monospace' };
  const display = { family:'Courier New', size:15, leading:1.5 };
  const paragraphStyles = {
    Headline: {fontFamily:'Georgia',fontSize:34,leading:1.12},
    Body: {fontFamily:'Georgia',fontSize:17,leading:1.25},
  };
  const documentViews = new Map();
  const markers = new Map();
  const ignored = '[data-source-ignore]';
  let reviewRenderer, layoutOverlay, mounted, drag;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // One measured composition. Galley consumes its boundaries, Layout and print its fitted runs.
  function compose(story, revision) {
    const { text, fontSize, fontFamily, leading } = revision;
    const font = `${fontSize}px ${families[fontFamily] ?? `${JSON.stringify(fontFamily)}, serif`}`;
    measure.font = font;
    const widthOf = value => measure.measureText(value.trimEnd()).width;
    const lines = [];
    const lineHeight = fontSize * leading;
    const limit = story.frame.width;
    function add(start,end,visibleEnd=end) {
      const value = text.slice(start,visibleEnd).trimEnd();
      lines.push({ start,end,text:value,width:widthOf(value) });
    }
    let offset = 0;
    if (text) for (const paragraph of text.split('\n')) {
      const end = offset + paragraph.length;
      const next = Math.min(text.length,end+1);
      let start = offset;
      for (const part of paragraph.matchAll(/\S+[\t ]*|[\t ]+/gu)) {
        const wordStart = offset + part.index;
        const wordEnd = wordStart + part[0].length;
        if (widthOf(text.slice(start,wordEnd)) <= limit) continue;
        if (wordStart > start && text.slice(start,wordStart).trim()) {
          add(start,wordStart);
          start = wordStart;
        }
        if (widthOf(text.slice(start,wordEnd)) <= limit) continue;
        for (const { index, segment } of graphemes.segment(part[0])) {
          const at = wordStart+index;
          if (at > start && widthOf(text.slice(start,at+segment.length)) > limit) {
            add(start,at);
            start = at;
          }
        }
      }
      add(start,next,end);
      offset = next;
    }
    const fittedCount = Math.floor(story.frame.height / lineHeight);
    const fitted = lines.slice(0,fittedCount);
    const overset = lines.slice(fittedCount);
    return { text,lines,fitted,overset,fitEnd:overset[0]?.start ?? text.length,lineHeight,font };
  }

  function box(node, x, y, width, height) {
    Object.assign(node.style, { position:'absolute', left:`${x}px`, top:`${y}px`, width:`${width}px` });
    if (height !== undefined) node.style.height = `${height}px`;
    return node;
  }

  function paperText(paper, className, text, x, y, width, style) {
    const item = box(el('div',className,text),x,y,width);
    Object.assign(item.style,style);
    paper.append(item);
  }

  function makePaper(page) {
    const paper = el('article','tp-paper');
    paper.dataset.pageId = page.id;
    paper.setAttribute('aria-label',`${page.publication} · ${page.edition} · page ${page.number}`);
    Object.assign(paper.style,{ position:'relative',boxSizing:'border-box',width:`${page.width}px`,height:`${page.height}px`,background:'#fffdf8',color:'#252924',font:'13px Georgia, serif' });
    const pageWidth = page.width-64;
    const masthead = { font:'bold 42px Georgia, serif', textAlign:'center', letterSpacing:'-2px' };
    const fine = { font:'600 10px Arial, sans-serif', letterSpacing:'.15em', textTransform:'uppercase' };
    paperText(paper,'tp-paper-edition',page.edition,32,37,pageWidth,{ ...fine,textAlign:'center' });
    paperText(paper,'tp-paper-masthead',page.publication,32,59,pageWidth,masthead);
    paperText(paper,'tp-paper-date',page.date,32,117,pageWidth,{ ...fine,borderBlock:'1px solid #74796f',paddingBlock:'7px',textAlign:'right' });
    paperText(paper,'tp-paper-section',page.section,32,124,pageWidth,fine);
    paperText(paper,'tp-paper-footer',`${page.edition}   /   ${page.folio ?? page.number}`,32,page.height-48,pageWidth,{ ...fine,borderTop:'1px solid #74796f',paddingTop:'9px',textAlign:'right' });
    if (page.artwork === 'east-pier') {
      const print = box(el('figure','tp-engraving'),302,373,226);
      print.style.margin = '0';
      print.append(document.getElementById('east-pier').content.cloneNode(true));
      paper.append(print);
      paperText(paper,'tp-caption','The last crossing  /  East Pier',302,603,226,{ ...fine,fontSize:'9px' });
    }
    return paper;
  }

  function makeFrame(paper, story, rev, composition, screen) {
    const { x,y,width,height } = story.frame;
    paperText(paper,'tp-frame-label',story.title,x,y-19,width,{ font:'700 10px Arial, sans-serif',letterSpacing:'.11em',textTransform:'uppercase',color:'#45574e' });
    const frame = box(el('section','tp-frame'),x,y,width,height);
    frame.dataset.storyId = story.id;
    frame.setAttribute('aria-label',`${story.title} frame`);
    const text = el('div','tp-layout-copy');
    Object.assign(text.style,{ width:'100%',height:'100%',overflow:'clip',font:composition.font,lineHeight:`${composition.lineHeight}px` });
    for (const line of composition.fitted) {
      const row = el('div','tp-print-line');
      Object.assign(row.style,{ height:`${composition.lineHeight}px`,whiteSpace:'pre' });
      if (screen) row.append(sourceSpan(story,rev,line.start,line.end,'layout'));
      else row.textContent = line.text;
      text.append(row);
    }
    if (screen && !composition.lines.length) text.append(sourceSpan(story,rev,0,0,'layout'));
    frame.append(text);
    paper.append(frame);
    return { frame,text };
  }

  function renderPage(page, stories, { revision = story=>story.working, mode = 'output' } = {}) {
    const paper = makePaper(page);
    for (const story of stories) if (story.pageId === page.id) {
      const rev = revision(story);
      makeFrame(paper,story,rev,compose(story,rev),mode==='screen');
    }
    return paper;
  }

  function options(doc = model.activeDocument) {
    if (!documentViews.has(doc.id)) documentViews.set(doc.id,{info:true,edges:true,tool:'type',lastView:null,previousView:null});
    return documentViews.get(doc.id);
  }

  function sourceSpan(story, revision, start, end, view) {
    const span = el('span','tp-source-run',revision.text.slice(start,end));
    span.dataset.start = start;
    span.dataset.end = end;
    if (view!=='layout') reviewRenderer?.(span,{story,revision,start,end,view});
    for (const overlay of span.querySelectorAll(ignored)) overlay.contentEditable = 'false';
    return span;
  }

  function sourceNodes(root) {
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{
      acceptNode: node => node.parentElement.closest(ignored) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  function sourceLength(node) {
    if (node.nodeType===Node.TEXT_NODE) return node.length;
    if (node.nodeType===Node.ELEMENT_NODE && node.matches(ignored)) return 0;
    let length=0;
    for (let child=node.firstChild;child;child=child.nextSibling) length+=sourceLength(child);
    return length;
  }

  function sourceOffset(root,node,offset) {
    const overlay=(node.nodeType===Node.ELEMENT_NODE?node:node.parentElement).closest(ignored);
    if (overlay && root.contains(overlay)) { node=overlay;offset=0; }
    let length=node.nodeType===Node.TEXT_NODE?offset:0;
    if (node.nodeType!==Node.TEXT_NODE) {
      let child=node.firstChild;
      for (let i=0;i<offset && child;i++,child=child.nextSibling) length+=sourceLength(child);
    }
    for (let part=node;part!==root;part=part.parentNode) {
      for (let sibling=part.previousSibling;sibling;sibling=sibling.previousSibling) length+=sourceLength(sibling);
    }
    return length;
  }

  function readRange(root) {
    const selection = getSelection();
    if (!selection.rangeCount || !root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) return null;
    const range = selection.getRangeAt(0);
    return { start:sourceOffset(root,range.startContainer,range.startOffset),end:sourceOffset(root,range.endContainer,range.endOffset) };
  }

  function setRange(root,{start,end}) {
    const nodes = sourceNodes(root);
    function endpoint(offset) {
      for (const node of nodes) {
        const length = node.length;
        if (offset <= length) return [node,offset];
        offset -= length;
      }
      return nodes.length ? [nodes.at(-1),nodes.at(-1).length] : [root,0];
    }
    const range = document.createRange();
    range.setStart(...endpoint(start));
    range.setEnd(...endpoint(end));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return range;
  }

  function writable(story) { return !!story?.checkedOut && !story.lockOwner && !story.stale; }

  function edit(story,range,text) {
    const pos = range.start+text.length;
    if (!model.replaceText(story.id,range.start,range.end,text,{ label:'Edit Text',render:false })) {
      app.render('text',{ capture:false });
      return;
    }
    model.updateContext({ range:{start:pos,end:pos},focus:'editor',scrollTop:hosts.view.scrollTop,scrollLeft:hosts.view.scrollLeft });
    if (model.view==='layout' && pos>compose(story,story.working).fitEnd) {
      focusRange(story.id,pos,pos,{view:'galley'});
      return;
    }
    app.render('text',{ capture:false });
  }

  function difference(before,after) {
    let start = 0, back = 0;
    while (start<before.length && start<after.length && before[start]===after[start]) start++;
    while (back<before.length-start && back<after.length-start && before.at(-1-back)===after.at(-1-back)) back++;
    return {range:{start,end:before.length-back},text:after.slice(start,after.length-back)};
  }

  function bindEditor(root,story) {
    const allowed = writable(story);
    root.dataset.editor = story.id;
    root.tabIndex = 0;
    root.setAttribute('role','textbox');
    root.setAttribute('aria-label',`${story.title} text`);
    root.setAttribute('aria-multiline','true');
    root.setAttribute('aria-readonly',String(!allowed));
    root.contentEditable = allowed ? 'plaintext-only' : 'false';
    root.spellcheck = false;
    root.addEventListener('focus',()=>model.updateContext({focus:'editor'}));
    root.addEventListener('copy',event=>{
      const range=readRange(root);
      if (!range || range.start===range.end) return;
      event.preventDefault();
      event.clipboardData.setData('text/plain',story.working.text.slice(range.start,range.end));
    });
    if (!allowed) return;
    let composing = false;
    const syncComposition = () => {
      const after = sourceNodes(root).map(node=>node.data).join('');
      if (after === root.dataset.visibleText) return;
      const {range,text} = difference(root.dataset.visibleText,after);
      edit(story,range,text);
    };
    root.addEventListener('compositionstart',()=>{ composing=true; });
    root.addEventListener('compositionend',()=>{ composing=false;syncComposition(); });
    root.addEventListener('input',()=>{ if (!composing) syncComposition(); });
    root.addEventListener('paste',event=>{
      event.preventDefault();
      const range=readRange(root);
      if (range) edit(story,range,event.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n'));
    });
    root.addEventListener('cut',event=>{
      const range=readRange(root);
      if (!range || range.start===range.end) return;
      event.preventDefault();
      event.clipboardData.setData('text/plain',story.working.text.slice(range.start,range.end));
      edit(story,range,'');
    });
    root.addEventListener('drop',event=>event.preventDefault());
    root.addEventListener('beforeinput',event=>{
      if (composing || event.isComposing || !event.cancelable) return;
      const kind=event.inputType;
      const nativeRange=event.getTargetRanges?.()[0];
      const live=readRange(root);
      const range=nativeRange && root.contains(nativeRange.startContainer) && root.contains(nativeRange.endContainer)
        ? {start:sourceOffset(root,nativeRange.startContainer,nativeRange.startOffset),end:sourceOffset(root,nativeRange.endContainer,nativeRange.endOffset)}
        : live;
      event.preventDefault();
      if (!range) return;
      if (kind==='insertText' || kind==='insertReplacementText') {
        if (event.data!==null) edit(story,range,event.data);
      } else if (kind==='insertParagraph' || kind==='insertLineBreak') edit(story,range,'\n');
      else if (kind==='historyUndo' || kind==='historyRedo') commands.run(kind==='historyUndo'?'edit.undo':'edit.redo');
      else if (kind.startsWith('delete')) {
        if (range.start===range.end) {
          const source=story.working.text.slice(0,root.dataset.visibleText.length);
          if (kind.endsWith('Backward') && range.start>0) range.start=graphemes.segment(source).containing(range.start-1).index;
          if (kind.endsWith('Forward') && range.end<source.length) {
            const segment=graphemes.segment(source).containing(range.end);
            range.end=segment.index+segment.segment.length;
          }
        }
        if (range.start!==range.end) edit(story,range,'');
      }
    });
  }

  function markCopyfit() {
    const mark=el('div','hid-copy-boundary','Copyfit');
    mark.dataset.sourceIgnore='';
    mark.contentEditable='false';
    return mark;
  }

  function sourceView(host,story,rev,composition,view) {
    const galley = view==='galley';
    const info = options().info;
    const board=el('div',`tp-source-view${info?' has-info':''}${galley?' is-galley':' is-story'}`);
    const strip=el('div','tp-source-strip');
    strip.append(el('strong','',story.title),el('span','',`Page ${model.activeDocument.pages.find(p=>p.id===story.pageId)?.number ?? '—'}`));
    board.append(strip);
    const editor=el('div','tp-source-editor');
    Object.assign(editor.style,{fontFamily:families[display.family],fontSize:`${display.size}px`,lineHeight:String(display.leading)});
    editor.dataset.visibleText=rev.text;
    const style=story.working.fontSize>=28?'Headline':'Body';
    if (galley) {
      const rows=composition.lines.length?composition.lines:[{start:0,end:0}];
      for (const [index,line] of rows.entries()) {
        const over=index>=composition.fitted.length && composition.overset.length>0;
        if (over && index===composition.fitted.length) editor.append(markCopyfit());
        const row=el('div',`tp-galley-row${over?' hid-copy-overflow':''}`);
        if (info) {
          row.dataset.number=String(index+1);
          if (index===0 || rev.text[line.start-1]==='\n') row.dataset.style=style;
        }
        row.append(sourceSpan(story,rev,line.start,line.end,view));
        editor.append(row);
      }
    } else {
      const boundaries=composition.overset.length?[{start:0,end:composition.fitEnd,over:false},{start:composition.fitEnd,end:rev.text.length,over:true}]:[{start:0,end:rev.text.length,over:false}];
      for (const {start,end,over} of boundaries) {
        if (over) editor.append(markCopyfit());
        const block=el('div',`tp-story-block${over?' hid-copy-overflow':''}`);
        if (info && !over) block.dataset.style=style;
        block.append(sourceSpan(story,rev,start,end,view));
        editor.append(block);
      }
    }
    bindEditor(editor,story);
    board.append(editor);
    host.replaceChildren(board);
  }

  function actionButton(title,text,run,className='tp-control') {
    const node=el('button',className,text);
    node.type='button';node.title=title;node.setAttribute('aria-label',title);
    node.addEventListener('click',run);
    return node;
  }

  function makeRuler(page,axis) {
    const ruler=el('div',`tp-ruler tp-ruler-${axis}`);
    ruler.setAttribute('aria-hidden','true');
    for (let at=0;at<(axis==='x'?page.width:page.height);at+=56) {
      const label=el('span','',String(at/56));
      label.style[axis==='x'?'left':'top']=`${at}px`;
      ruler.append(label);
    }
    return ruler;
  }

  function offsetFromPoint(root,event) {
    const point=document.caretPositionFromPoint?.(event.clientX,event.clientY);
    if (point && root.contains(point.offsetNode)) return sourceOffset(root,point.offsetNode,point.offset);
    const range=document.caretRangeFromPoint?.(event.clientX,event.clientY);
    return range && root.contains(range.startContainer) ? sourceOffset(root,range.startContainer,range.startOffset) : 0;
  }

  function layoutView(host,doc,story) {
    const page=doc.pages.find(p=>p.id===model.context.pageId) ?? doc.pages[0];
    if (!page) { host.replaceChildren(el('p','tp-empty-page','This assignment has no page.'));return; }
    const state=options();
    const scale=model.context.zoom/100;
    const spread=el('div',`tp-pasteboard tool-${state.tool}`);
    const stage=el('div','tp-spread');
    stage.style.setProperty('--tp-scale',scale);
    stage.style.setProperty('--tp-page-width',`${page.width}px`);
    stage.style.setProperty('--tp-page-height',`${page.height}px`);
    const sheet=el('div','tp-sheet');
    const paper=makePaper(page);
    paper.classList.toggle('show-edges',state.edges);
    sheet.append(makeRuler(page,'x'),makeRuler(page,'y'),paper);
    stage.append(sheet);
    spread.append(stage);
    for (const item of doc.stories) if (item.pageId===page.id) {
      const rev=item.working;
      const composition=compose(item,rev);
      const {frame,text}=makeFrame(paper,item,rev,composition,true);
      const active=item.id===story?.id;
      frame.classList.toggle('is-active',active);
      frame.tabIndex=0;
      frame.dataset.focusId=`frame-${item.id}`;
      layoutOverlay?.(frame,{story:item,revision:rev,composition});
      if (active && state.tool==='type') {
        text.dataset.visibleText=rev.text.slice(0,composition.fitEnd);
        bindEditor(text,item);
      }
      function select(event) {
        if (state.tool==='hand' || event.target.closest('button') || event.target.closest(ignored)) return;
        if (state.tool==='zoom') { changeZoom(event.altKey?-25:25);return; }
        if (active && state.tool==='type' && event.type==='click') return;
        if (state.tool==='type') {
          const position=event.type==='click'?offsetFromPoint(text,event):0;
          focusRange(item.id,position,position,{view:'layout'});
        } else {
          model.selectStory(item.id);
          host.querySelector(`[data-focus-id="${frame.dataset.focusId}"]`)?.focus({preventScroll:true});
        }
      }
      frame.addEventListener('click',select);
      frame.addEventListener('keydown',event=>{
        if (event.target===frame && (event.key==='Enter' || event.key===' ')) { event.preventDefault();select(event); }
      });
      if (composition.overset.length) {
        const port=actionButton(`Show overset text in ${item.title}`,'+',()=>focusRange(item.id,composition.fitEnd,rev.text.length,{view:'galley'}),'hid-copy-port');
        port.dataset.sourceIgnore='';
        frame.append(port);
      }
    }
    spread.addEventListener('pointerdown',event=>{
      if (state.tool!=='hand' || event.button!==0) return;
      event.preventDefault();
      spread.setPointerCapture(event.pointerId);
      drag={x:event.clientX,y:event.clientY,left:host.scrollLeft,top:host.scrollTop};
      spread.classList.add('is-dragging');
    });
    spread.addEventListener('pointermove',event=>{
      if (!drag) return;
      host.scrollLeft=drag.left+drag.x-event.clientX;
      host.scrollTop=drag.top+drag.y-event.clientY;
    });
    for (const event of ['pointerup','lostpointercapture']) spread.addEventListener(event,()=>{drag=null;spread.classList.remove('is-dragging');});
    host.replaceChildren(spread);
  }

  function selectControl(name, values, value, change) {
    const input=el('select','tp-select');
    input.setAttribute('aria-label',name);
    input.title=name;
    for (const [id,label] of values) input.add(new Option(label,id));
    input.value=value;
    input.addEventListener('change',()=>change(input.value));
    return input;
  }

  function status(doc,story,composition) {
    const layout=model.view==='layout';
    const bar=el('div','tp-status-bar');
    const appearance=el('div','tp-appearance');
    if (layout) {
      const previous=actionButton('Previous Page','‹',()=>pageStep(-1));
      const next=actionButton('Next Page','›',()=>pageStep(1));
      const pageId=model.context.pageId;
      previous.disabled=doc.pages[0]?.id===pageId;
      next.disabled=doc.pages.at(-1)?.id===pageId;
      appearance.append(previous,selectControl('Page',doc.pages.map(p=>[p.id,`Page ${p.number}`]),pageId,goPage),next);
      const zoom=model.context.zoom;
      const values=[25,50,75,100,125,150,200].filter(value=>value!==zoom);
      values.push(zoom); values.sort((a,b)=>a-b);
      appearance.append(selectControl('Layout zoom',values.map(value=>[value,`${value}%`]),zoom,value=>setZoom(Number(value))));
    } else {
      appearance.append(selectControl('Display font',Object.keys(families).map(value=>[value,value]),display.family,value=>setDisplay('family',value)),
        selectControl('Display size',[12,15,18,22].map(value=>[value,`${value} px`]),display.size,value=>setDisplay('size',Number(value))),
        selectControl('Display leading',[[1,'Single'],[1.5,'150%'],[2,'Double']],display.leading,value=>setDisplay('leading',Number(value))));
    }
    bar.append(appearance);
    if (story) {
      const { lines,overset,text,lineHeight }=composition;
      const words=text.match(/\S+/g)?.length ?? 0;
      const info=el('div','tp-copyfit-info');
      info.setAttribute('aria-label','Copyfit Info');
      const stats=el('span','tp-copyfit-stats',`L: ${lines.length}   W: ${words}   C: ${text.length}   D: ${Math.round(lines.length*lineHeight)} px`);
      stats.title='Lines, words, characters and composed depth';
      const remaining=Math.floor(story.frame.height/lineHeight)-lines.length;
      const mode=overset.length?'over':remaining>0?'under':'fit';
      const value=overset.length?`OVER: ${overset.length} ${overset.length===1?'LINE':'LINES'}`:remaining>0?`UNDER: ${remaining} ${remaining===1?'LINE':'LINES'}`:'COPYFIT';
      const progress=el('span','hid-capacity-meter',value);
      progress.dataset.capacity=mode;
      progress.style.setProperty('--hid-capacity-fill',`${Math.min(100,100*lines.length*lineHeight/story.frame.height)}%`);
      info.append(stats,progress);
      bar.append(info);
    }
    hosts.status.replaceChildren(bar);
  }

  function toolControls() {
    if (model.view!=='layout') { hosts.tools.replaceChildren();return; }
    const state=options();
    const icons = [
      ['select','Selection Tool','M5 3l14 10-7 1-4 6z'],
      ['type','Type Tool','M5 8V5h14v3m-7-3v14m-4 0h8'],
      ['hand','Hand Tool','M7 13V6a1.5 1.5 0 013 0v5-7a1.5 1.5 0 013 0v7-6a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v6q0 7-6 7-4 0-6-3l-4-6q-1-3 2-2z'],
      ['zoom','Zoom Tool','M16 10a6 6 0 11-12 0 6 6 0 0112 0zm-2 4 6 6'],
    ];
    hosts.tools.replaceChildren(...icons.map(([id,title,path])=>{
      const control=actionButton(title,'',()=>setTool(id),'tp-tool');
      control.innerHTML=`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
      control.dataset.tool=id;
      control.setAttribute('aria-pressed',String(state.tool===id));
      return control;
    }));
  }

  function render(host,current) {
    const {activeDocument:doc,activeStory:story,view}=current;
    const settings=options(doc);
    if (settings.lastView!==view) {
      settings.previousView=settings.lastView;
      settings.lastView=view;
    }
    mounted={ doc:doc.id,story:story?.id,view };
    host.dataset.tpView=view;
    const rev=story?.working;
    const composition=story&&compose(story,rev);
    if (view==='layout') layoutView(host,doc,story);
    else if (story) sourceView(host,story,rev,composition,view);
    else host.replaceChildren(el('p','tp-empty-page','No stories in this document.'));
    toolControls();
    status(doc,story,composition);
  }

  function capture(host,current) {
    const context=current.context;
    if (!context || mounted?.doc!==current.activeDocument?.id || mounted?.story!==current.activeStory?.id || mounted?.view!==current.view) return;
    const editor=host.querySelector('[data-editor]');
    const active=document.activeElement;
    const range=editor&&readRange(editor);
    const update={scrollTop:host.scrollTop,scrollLeft:host.scrollLeft};
    if (active?.dataset.noteDraft && (host.contains(active) || hosts.dock.contains(active))) {
      update.focus=host.contains(active)?'draft-inline':'draft-panel';
      update.draftFocus={id:active.dataset.noteDraft,range:[active.selectionStart,active.selectionEnd,active.selectionDirection]};
    } else if (editor?.contains(active)) { update.focus='editor';if (range) update.range=range; }
    else if (active?.dataset.focusId && host.contains(active)) update.focus=active.dataset.focusId;
    current.updateContext(update);
  }

  function restore(host,current,reason,{focus,reveal}={}) {
    const context=current.context;
    host.scrollTop=context.scrollTop;
    host.scrollLeft=context.scrollLeft;
    if (focus) focusEditor(host,context,reveal);
  }

  function focusEditor(host,context, reveal=false) {
    if (context.draftFocus && (context.focus==='draft-inline' || context.focus==='draft-panel')) {
      const owner=context.focus==='draft-panel'?hosts.dock:host;
      const {id,range}=context.draftFocus;
      const field=owner.querySelector(`textarea[data-note-draft="${CSS.escape(id)}"]`);
      if (field && !field.disabled && field.getClientRects().length) {
        field.focus({preventScroll:true});
        field.setSelectionRange(...range);
        if (reveal) revealBounds(host,field.getBoundingClientRect());
        return;
      }
    }
    const editor=host.querySelector('[data-editor]');
    const frameFocus=context.focus?.startsWith('frame-') && [...host.querySelectorAll('[data-focus-id]')].find(frame=>frame.dataset.focusId===context.focus);
    if (frameFocus) { frameFocus.focus({preventScroll:true});return; }
    if (!editor) return;
    editor.focus({preventScroll:true});
    const range=setRange(editor,context.range);
    if (reveal) revealBounds(host,range.getBoundingClientRect());
  }

  function revealBounds(host,rect) {
    const viewport=host.getBoundingClientRect();
    if (rect.height && (rect.top<viewport.top || rect.bottom>viewport.bottom)) host.scrollTop+=rect.top-viewport.top-48;
    if (rect.width && (rect.left<viewport.left || rect.right>viewport.right)) host.scrollLeft+=rect.left-viewport.left-36;
  }

  function focusRange(storyId,start,end,{view=model.view,focus=true}={}) {
    const story=model.activeDocument?.stories.find(item=>item.id===storyId);
    if (!story) return false;
    start=Math.max(0,Math.min(start,story.working.text.length));
    end=Math.max(start,Math.min(end,story.working.text.length));
    if (view==='layout' && end>compose(story,story.working).fitEnd) view='galley';
    model.selectStory(storyId);
    model.setView(view);
    if (view==='layout') options().tool='type';
    model.updateContext({range:{start,end},focus:'editor',pageId:story.pageId});
    app.render('range',{capture:false});
    if (focus) focusEditor(hosts.view,model.context,true);
    return true;
  }

  function setDisplay(key,value) {
    display[key]=value;
    const label=document.activeElement?.getAttribute('aria-label');
    app.render('display');
    if (label) [...hosts.status.querySelectorAll('select')].find(input=>input.getAttribute('aria-label')===label)?.focus();
  }

  function goPage(pageId) {
    capture(hosts.view,model);
    const active=document.activeElement;
    const focus=active?.getAttribute('aria-label');
    model.updateContext({pageId,scrollTop:0,scrollLeft:0});
    app.render('page',{capture:false});
    if (hosts.status.contains(active)) return;
    if (focus==='Page') hosts.status.querySelector('[aria-label="Page"]')?.focus();
    if (focus==='Previous Page' || focus==='Next Page') {
      const control=hosts.status.querySelector(`[aria-label="${focus}"]`);
      (control.disabled ? hosts.status.querySelector('[aria-label="Page"]') : control).focus();
    }
  }

  function pageStep(amount) {
    const {pages}=model.activeDocument;
    const index=pages.findIndex(page=>page.id===model.context.pageId);
    if (pages[index+amount]) goPage(pages[index+amount].id);
  }

  function setZoom(zoom) {
    capture(hosts.view,model);
    const zoomFocused=document.activeElement?.getAttribute('aria-label')==='Layout zoom';
    const ratio=zoom/model.context.zoom;
    model.updateContext({zoom,scrollTop:Math.round(model.context.scrollTop*ratio),scrollLeft:Math.round(model.context.scrollLeft*ratio)});
    app.render('zoom',{capture:false});
    if (zoomFocused) hosts.status.querySelector('[aria-label="Layout zoom"]')?.focus();
  }

  function changeZoom(amount) { setZoom(Math.max(25,Math.min(200,model.context.zoom+amount))); }

  function setTool(id) {
    options().tool=id;
    app.render('tool');
    hosts.tools.querySelector(`[data-tool="${id}"]`)?.focus();
  }

  function moveStory(delta) {
    const items=model.activeDocument.stories;
    const at=items.indexOf(model.activeStory)+delta;
    if (items[at]) model.selectStory(items[at].id);
  }

  function characterPanel(host,current) {
    const story=current.activeStory;
    if (!story) { host.replaceChildren(el('p','tp-character-empty','Select a story.'));return; }
    const key=JSON.stringify([current.activeDocument.id,story.id]);
    let panel=host.querySelector('.tp-character');
    if (panel?.dataset.target!==key) {
      panel=el('div','tp-character');
      panel.dataset.target=key;
      panel.append(el('h3','tp-character-name',story.title));
      const apply=(prop,value)=>model.transact(story.id,({fontFamily:'Font Family',fontSize:'Type Size',leading:'Leading'})[prop],draft=>{draft[prop]=value;});
      const family=selectControl('Font family',Object.keys(families).map(value=>[value,value]),story.working.fontFamily,value=>apply('fontFamily',value));
      family.name='fontFamily';
      function field(name,aria,prop,min,max,step) {
        const label=el('label','tp-property',name);
        const input=el('input','tp-number');
        Object.assign(input,{type:'number',name:prop,min,max,step,required:true});
        input.setAttribute('aria-label',aria);
        input.addEventListener('change',()=>{
          if (input.checkValidity()) apply(prop,input.valueAsNumber);
          else { input.reportValidity();input.value=story.working[prop]; }
        });
        input.addEventListener('keydown',event=>{
          if (event.key==='Enter') { event.preventDefault();if (input.checkValidity()) apply(prop,input.valueAsNumber);else input.reportValidity(); }
          if (event.key==='Escape') { event.preventDefault();input.value=story.working[prop]; }
        });
        label.append(input);
        return label;
      }
      const type=el('label','tp-property','Font family');type.append(family);
      panel.append(type,field('Size (px)','Type size','fontSize',8,96,1),field('Leading (×)','Leading','leading',0.8,2.5,0.01),el('p','tp-character-state'));
      host.replaceChildren(panel);
    }
    for (const input of panel.querySelectorAll('input,select')) {
      if (input.tagName==='SELECT' && ![...input.options].some(option=>option.value===story.working.fontFamily)) input.add(new Option(story.working.fontFamily,story.working.fontFamily));
      input.value=story.working[input.name];
      input.disabled=!writable(story);
    }
    panel.querySelector('.tp-character-state').textContent=writable(story)?'Formatting applies to this story in Layout and reader output.':'Check out this story to edit its formatting.';
  }

  function paragraphPanel(host,current) {
    const story=current.activeStory;
    if (!story) { host.replaceChildren(el('p','tp-character-empty','Select a story.'));return; }
    if (!host.querySelector('.tp-paragraph')) {
      const panel=el('div','tp-character tp-paragraph');
      panel.append(el('h3','tp-character-name','Paragraph Styles'));
      for (const [name,preset] of Object.entries(paragraphStyles)) {
        const control=actionButton(`Apply ${name}`,name,()=>{
          model.transact(model.activeStory.id,`Apply ${name}`,draft=>Object.assign(draft,preset));
        });
        control.dataset.preset=name;
        panel.append(control);
      }
      panel.append(el('p','tp-character-state','Apply a paragraph preset to all text in the active story. Use Character for individual story-wide settings.'));
      host.replaceChildren(panel);
    }
    for (const control of host.querySelectorAll('[data-preset]')) {
      const applied=Object.entries(paragraphStyles[control.dataset.preset]).every(([key,value])=>story.working[key]===value);
      control.disabled=!writable(story);
      control.setAttribute('aria-pressed',String(applied));
    }
  }

  app.layout=Object.freeze({compose,renderPage});
  app.views=Object.freeze({
    focusRange,
    setReviewRenderer(fn) { reviewRenderer=fn; },
    setLayoutOverlay(fn) { layoutOverlay=fn; },
  });
  app.registerView({render,capture,restore});
  app.registerPanel('character',{label:'Character',render:characterPanel});
  app.registerPanel('paragraph',{label:'Paragraph Styles',render:paragraphPanel});
  hosts.view.addEventListener('focus',event=>{
    if (event.target===hosts.view && model.context?.focus) focusEditor(hosts.view,model.context);
  });
  document.addEventListener('selectionchange',()=>{
    const editor=document.activeElement;
    if (!editor?.matches('[data-editor]') || !hosts.view.contains(editor)) return;
    const range=readRange(editor);
    if (range) model.updateContext({range,focus:'editor'});
  });

  const hasStory=()=>!!model.activeStory;
  const inLayout=()=>model.view==='layout';
  const hasDoc=()=>!!model.activeDocument;
  function register(id, menu, label, enabled, run, extra={}) { commands.register(id,{menu,label,enabled,run,...extra}); }
  register('type.character','Type','Character…',hasStory,()=>app.openPanel('character',{focus:true}));
  register('type.paragraph','Type','Paragraph Styles…',hasStory,()=>app.openPanel('paragraph',{focus:true}));
  register('view.previous-view','View','Switch to Previous View',()=>hasDoc()&&!!options().previousView,()=>model.setView(options().previousView),{shortcut:'Ctrl+Alt+2'});
  register('view.info-column','View','Show Info Column',()=>hasDoc()&&!inLayout(),()=>{options().info=!options().info;app.render('info');},{checked:()=>hasDoc()&&options().info});
  register('view.frame-edges','View','Show Frame Edges',inLayout,()=>{options().edges=!options().edges;app.render('edges');},{checked:()=>hasDoc()&&options().edges});
  register('view.actual-size','View','Actual Size',inLayout,()=>setZoom(100));
  register('view.fit-page','View','Fit Page In Window',inLayout,()=>{
    const page=model.activeDocument.pages.find(item=>item.id===model.context.pageId);
    if (!page) return;
    const zoom=Math.floor(100*Math.min((hosts.view.clientWidth-62)/page.width,(hosts.view.clientHeight-50)/page.height));
    setZoom(Math.max(15,zoom));
  });
  register('view.zoom-in','View','Zoom In',inLayout,()=>changeZoom(25));
  register('view.zoom-out','View','Zoom Out',inLayout,()=>changeZoom(-25));
  register('view.previous-page','View','Previous Page',()=>inLayout()&&model.context.pageId!==model.activeDocument.pages[0]?.id,()=>pageStep(-1),{shortcut:'Shift+PageUp'});
  register('view.next-page','View','Next Page',()=>inLayout()&&model.context.pageId!==model.activeDocument.pages.at(-1)?.id,()=>pageStep(1),{shortcut:'Shift+PageDown'});
  register('view.previous-story','View','Previous Story',()=>hasStory()&&model.activeDocument.stories[0]!==model.activeStory,()=>moveStory(-1),{shortcut:'Ctrl+Alt+['});
  register('view.next-story','View','Next Story',()=>hasStory()&&model.activeDocument.stories.at(-1)!==model.activeStory,()=>moveStory(1),{shortcut:'Ctrl+Alt+]'});
  register('edit.position-marker','Edit','Set Position Marker',hasStory,()=>{
    capture(hosts.view,model);
    markers.set(model.activeDocument.id,{story:model.activeStory.id,view:model.view,...model.context.range});
    app.announce('Position marker set.');
  });
  register('edit.go-to-position-marker','Edit','Go To Position Marker',()=>hasDoc()&&markers.has(model.activeDocument.id),()=>{
    const marker=markers.get(model.activeDocument.id);
    focusRange(marker.story,marker.start,marker.end,{view:marker.view});
  });
})();
