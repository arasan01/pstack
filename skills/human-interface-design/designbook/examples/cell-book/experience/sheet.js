(() => {
  'use strict';
  const svgNS = 'http://www.w3.org/2000/svg';
  const errors = {
    '#DIV/0!':'The divisor is zero or empty.', '#REF!':'A cell or worksheet reference no longer exists.',
    '#NAME?':'The formula uses an unrecognized name.', '#VALUE!':'A value has the wrong type for this formula.',
    '#N/A':'The formula did not find a matching value.',
    '#NUM!':'The calculation has no valid numeric result.', '#CIRC!':'This formula refers to its own result.'
  };
  const numberFormats = ['General','Number','Currency','Accounting','Date','Percentage','Comma','Text'];
  const fnGroups = {
    Financial:['PMT'], Logical:['IF'], Text:['LEN','UPPER','LOWER','LEFT','RIGHT','CONCAT','TRIM'],
    'Date & Time':['DATE','TODAY','YEAR','MONTH','DAY'], 'Lookup & Reference':['MATCH','INDEX','XLOOKUP'],
    'Math & Trig':['SUM','MIN','MAX','ABS','ROUND'], 'More Functions':['AVERAGE','COUNT']
  };
  const fnSyntax = {
    PMT:'rate, nper, pv, [fv], [type]', IF:'logical_test, value_if_true, value_if_false',
    LEN:'text', UPPER:'text', LOWER:'text', LEFT:'text, [num_chars]', RIGHT:'text, [num_chars]',
    CONCAT:'text1, [text2], …', TRIM:'text', DATE:'year, month, day', TODAY:'', YEAR:'serial_number',
    MONTH:'serial_number', DAY:'serial_number', MATCH:'lookup_value, lookup_array, [match_type]',
    INDEX:'array, row_num, [column_num]', XLOOKUP:'lookup_value, lookup_array, return_array, [if_not_found]',
    SUM:'number1, [number2], …', AVERAGE:'number1, [number2], …', COUNT:'value1, [value2], …',
    MIN:'number1, [number2], …', MAX:'number1, [number2], …', ABS:'number', ROUND:'number, num_digits'
  };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className=cls;
    if (text != null) node.textContent=text;
    return node;
  };
  const label = (node, name) => (node.setAttribute('aria-label',name),node);
  const button = (name, run, glyph) => {
    const node=make('button','ws-button',glyph ?? name);
    node.type='button'; label(node,name); node.title=name;
    node.addEventListener('click',run);
    return node;
  };
  const field = (name, value='', type='text') => {
    const node=label(make('input','ws-field'),name); node.type=type; node.value=value; return node;
  };
  const toggle = (node, value) => (node.setAttribute('aria-pressed',String(Boolean(value))),node);
  const formatNumber = new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
  const refPattern = /("(?:[^"\r\n]|"")*")|(?:('(?:[^']|'')+'!|[A-Za-z_][\w ]*!)?)(\$?)([A-Z])(\$?)([1-9]\d{0,2})(?![A-Z\d_.(])/gi;
  const textRows = text => text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));

  window.CellBook.worksheet = api => {
    const {model, elements, say}=api;
    const mount=elements.worksheet;
    const bar=make('div','ws-formula-bar');
    const nameBox=field('Name Box'); nameBox.spellcheck=false; nameBox.autocomplete='off';
    const cancel=button('Cancel cell edit',()=>cancelEdit(),'×');
    const enter=button('Enter cell edit',()=>commitEdit(),'✓');
    const fx=button('Insert Function',functionDialog,'ƒx');
    const tools=make('div','ws-formula-tools'); tools.append(cancel,enter,fx);
    const formula=label(make('textarea','ws-formula'),'Formula Bar'); formula.rows=1; formula.spellcheck=false;
    const formulaError=make('div','ws-inline-error'); formulaError.id='ws-formula-error'; formulaError.hidden=true;
    bar.append(nameBox,tools,formula);
    const stage=make('div','ws-stage');
    const viewport=make('div','ws-viewport hid-data-scroll');
    const grid=make('table','ws-grid hid-data-grid hid-data-tabular'); grid.setAttribute('role','grid'); grid.setAttribute('aria-multiselectable','true'); grid.tabIndex=0;
    viewport.append(grid);
    const drawing=document.createElementNS(svgNS,'svg'); drawing.classList.add('ws-trace'); drawing.setAttribute('aria-hidden','true');
    const objects=make('div','ws-objects');
    const assist=make('aside','ws-assist'); assist.hidden=true;
    const primary=make('div','ws-primary-pane');
    primary.append(viewport,drawing,objects); stage.append(primary,assist);
    const splitPanes=new Map();
    const rail=make('div','ws-sheets');
    const tabs=label(make('div','ws-sheet-tabs'),'Worksheets'); tabs.setAttribute('role','tablist');
    const firstSheet=button('Scroll sheet tabs left',()=>tabs.scrollBy({left:-150}),'‹');
    const lastSheet=button('Scroll sheet tabs right',()=>tabs.scrollBy({left:150}),'›');
    const allSheets=button('List worksheets',()=>sheetList(),'▤');
    const addSheet=button('New sheet',()=>structural(()=>model.newSheet()),'+');
    rail.append(firstSheet,lastSheet,allSheets,tabs,addSheet);
    const status=make('div','ws-status');
    const mode=make('span','ws-mode');
    const metrics=make('span','ws-metrics');
    const analysisMetric=make('span','ws-analysis-metric');
    const summary=button('Selection statistics',()=>dialog('Selection Statistics',[analysisMetric.textContent,metrics.textContent].filter(Boolean).join(' · ') || 'Select multiple cells to see statistics.','Close'),'∑'); summary.classList.add('ws-summary');
    const views=make('span','ws-views');
    const viewKeys=[['Normal','▦'],['Page Layout','▧'],['Page Break Preview','▥']];
    const viewButtons=viewKeys.map(([n,g])=>button(n,()=>{sheet().view.mode=n; api.refresh();},g));
    const zoom=make('input','ws-zoom'); zoom.type='range'; zoom.min='25'; zoom.max='200'; zoom.step='5'; label(zoom,'Worksheet Zoom');
    const zoomText=button('Zoom level',()=>inputDialog('Zoom','Percent',sheet().view.zoom,n=>applyZoom(Number(n)),'number'));
    views.append(...viewButtons,button('Zoom out',()=>applyZoom(Math.max(25,sheet().view.zoom-10)),'−'),zoom,button('Zoom in',()=>applyZoom(Math.min(200,sheet().view.zoom+10)),'+'),zoomText);
    status.append(mode,analysisMetric,metrics,summary,views);
    mount.append(bar,formulaError,stage,rail,status);

    const sheet=()=>model.sheet();
    const book=()=>model.book();
    const states=new WeakMap();
    const ui=(s=sheet())=>{
      if (!states.has(s)) states.set(s,{ignored:new Map(), watches:new Map()});
      return states.get(s);
    };
    const watchLists=new WeakMap();
    const watches=()=>{
      if (!watchLists.has(book())) watchLists.set(book(),new Map());
      return watchLists.get(book());
    };
    const nodes=new Map(), rowHeads=new Map(), colHeads=new Map();
    let shown=null, renderedVersion, gridSignature, tabSignature, inline=null, gesture=null, touchStart=null, scrollFrame=0;
    let cellView=null;
    const objectByNode=new WeakMap();
    let displayWidths=new Map(), displayHeights=new Map();
    let selectedNodes=[], selectedRows=[], selectedCols=[], markNodes=[], pointNodes=[];
    let officeClipboard=null, paintStyle=null, currentMenu=null, recentFunctions=[];
    const active=(s=sheet())=>s.selection.active ?? s.selection.anchor;
    const selected=()=>model.selection();
    const ordinal=ref=>model.point(ref);
    const numericFormat=(s=sheet(),ref=active(s))=>s.cells[ref]?.style?.number ?? s.cells[ref]?.style?.format ?? 'General';
    const colName=c=>model.address(0,c)[0];
    const savedWidth=(s,c)=>Number(s.widths[colName(c)] ?? 80);
    const columnWidth=(s,c)=>displayWidths.get(c) ?? savedWidth(s,c);
    const rowHeight=(s,r)=>Number(s.heights[String(r+1)] ?? displayHeights.get(r) ?? 20);
    const rowHidden=(s,r)=>s.view.hiddenRows.includes(r)||api.analysisUI?.visibleRow?.(r)===false;
    const namedRanges=()=>Object.entries(model.names()).map(([name,target])=>({name,ref:target.ref ?? target.address,sheetId:target.sheetId}));
    const setRaw=(s,ref,text,style)=>{
      const old=s.cells[ref];
      if (text!=='' || old || style && Object.keys(style).length) s.cells[ref]={raw:text,style:style ?? old?.style ?? {}};
    };
    const ownError=message=>{ throw new Error(message); };
    const guard=()=>{ if (sheet().protected) ownError('This worksheet is protected.'); };
    const hideTrace=()=>{
      for (const s of book().sheets) s.trace={root:null,mode:null,levels:0};
    };
    const sayError=e=>dialog('Cell Book',e.message,'OK');
    const update=action=>{try { action(); api.refresh(); } catch (e) {sayError(e);} };
    const mutate=(title,action)=>update(()=>{
      guard(); const previous=book().version;
      model.change(title,action);
      if (book().version!==previous) hideTrace();
    });
    const structural=action=>update(()=>{
      if (book().structureProtected) ownError('Workbook structure is protected.');
      const previous=book().version;
      action();
      if (book().version!==previous) hideTrace();
    });
    const rects=()=>[sheet().selection,...(sheet().selection.ranges ?? [])];
    const bounds=(refs=selected())=>{
      let top=model.rows,left=model.cols,bottom=-1,right=-1;
      for (const ref of refs) {
        const {r,c}=ordinal(ref); top=Math.min(top,r); bottom=Math.max(bottom,r); left=Math.min(left,c); right=Math.max(right,c);
      }
      return {top,left,bottom,right};
    };
    const rectangle=(onlyRect=true)=>{
      const refs=selected(), box=bounds(refs);
      if (onlyRect && refs.length!==(box.bottom-box.top+1)*(box.right-box.left+1)) ownError('Select a single rectangular range.');
      return box;
    };
    const normalRef=raw=>raw.trim().toUpperCase().replaceAll('$','');
    const hideMenu=()=>{ currentMenu?.remove(); currentMenu=null; };
    const notEditable=()=>Boolean(sheet().draft || sheet().protected);
    const focusGrid=()=>{ if (!document.body.classList.contains('studio-inactive')) grid.focus({preventScroll:true}); };
    const draftNode=()=>sheet().draft?.origin==='bar' ? formula : inline;
    const isWindowActive=()=>!document.body.classList.contains('studio-inactive');

    function referenceFor(a,z) { return a===z ? a : `${a}:${z}`; }
    function nameTarget(text) {
      const defined=namedRanges().find(n=>n.name.toLowerCase()===text.trim().toLowerCase());
      const name=defined?.ref ?? text;
      const [ref, second]=normalRef(name).split(':');
      if (!model.valid(ref) || second!==undefined && !model.valid(second) || name.split(':').length>2) ownError('Enter a cell or range from A1 through Z120, or a defined name.');
      if (defined?.sheetId && defined.sheetId!==sheet().id) {
        model.activateSheet(defined.sheetId); api.refresh();
      }
      if (sheet().draft) {restore(); return;}
      selectRange(ref,second||ref);
      focusGrid(); reveal(ref);
    }
    nameBox.addEventListener('focus',()=>nameBox.select());
    nameBox.addEventListener('keydown',e=>{
      if (e.key==='Enter') { e.preventDefault(); try { nameTarget(nameBox.value); } catch(error) { dialog('Go To',error.message,'OK',()=>nameBox.focus()); } }
      else if (e.key==='Escape') { e.preventDefault(); nameBox.value=active(); focusGrid(); }
    });
    nameBox.addEventListener('blur',()=>{if (!nameBox.value || nameBox.value!==active()) nameBox.value=active();});
    formula.addEventListener('focus',()=>{if (sheet().draft && sheet().draft.origin!=='bar') transferEditor('bar');});
    formula.addEventListener('pointerdown',()=>{if (!sheet().draft && !sheet().protected) beginEdit('bar',model.read(active()),'Edit',false);});
    formula.addEventListener('beforeinput',()=>{if (!sheet().draft && !sheet().protected) beginEdit('bar',model.read(active()),'Edit',false);});
    formula.addEventListener('input',()=>{
      if (sheet().draft) captureDraft(formula);
      else if (!sheet().protected) beginEdit('bar',formula.value,'Edit',false);
    });
    for (const event of ['select','keyup','pointerup','blur']) formula.addEventListener(event,()=>rememberCaret(formula));
    zoom.addEventListener('input',()=>applyZoom(Number(zoom.value)));
    viewport.addEventListener('scroll',()=>{
      if (!shown) return;
      shown.view.scrollTop=viewport.scrollTop; shown.view.scrollLeft=viewport.scrollLeft;
      trackCellView();
      scheduleDrawing();
    },{passive:true});
    const gridResize=new ResizeObserver(()=>{
      trackCellView('resize');
      if (inline && document.activeElement===inline) inline.scrollLeft=sheet().draft.editorScroll ?? 0;
      scheduleDrawing(); scheduleSplitPanes();
    });
    gridResize.observe(viewport);
    gridResize.observe(grid);
    gridResize.observe(stage);

    function dialog(title,content,actionName='OK',after,extras=[]) {
      hideMenu();
      const opener=document.activeElement;
      const box=make('dialog','ws-dialog');
      const head=make('header','ws-dialog-title',title); head.id='ws-dialog-title'; box.setAttribute('aria-labelledby',head.id);
      const body=make('div','ws-dialog-body'); body.append(typeof content==='string'?make('p',null,content):content);
      const foot=make('footer','ws-dialog-actions');
      for (const b of extras) foot.append(b);
      if (actionName) foot.append(button(actionName,()=>box.close()));
      box.append(head,body,foot); elements.panel.append(box);
      box.addEventListener('close',()=>{
        box.remove();
        if (after) after(); else if (opener?.isConnected && !opener.disabled) opener.focus({preventScroll:true});
        else if (!elements.panel.querySelector('dialog[open]')) focusGrid();
      });
      box.showModal(); return box;
    }
    function inputDialog(title,caption,value,action,type='text') {
      const input=field(caption,String(value ?? ''),type);
      const frame=make('label','ws-form-row'); frame.append(caption,input);
      const message=make('p','ws-dialog-error'); message.setAttribute('role','alert');
      const body=make('form','ws-dialog-form'); body.append(frame,message);
      const ok=button('OK',()=>body.requestSubmit());
      const box=dialog(title,body,'Cancel',null,[ok]);
      body.addEventListener('submit',e=>{e.preventDefault(); try { action(input.value); box.close(); } catch (error) {message.textContent=error.message; input.focus();}});
      input.focus(); input.select(); return box;
    }
    function confirm(title,message,action) {
      const go=button('OK',()=>{box.close(); action();});
      const box=dialog(title,message,'Cancel',null,[go]);
      box.querySelector('footer button:last-child').focus();
    }
    function popup(anchor, items) {
      const wasOpen=currentMenu?.origin===anchor;
      hideMenu(); if (wasOpen) return;
      const menu=make('div','ws-popup'); menu.setAttribute('role','menu'); menu.origin=anchor;
      const choices=items.map(([n,act,disabled])=>{
        const item=button(n,()=>{hideMenu(); anchor.focus({preventScroll:true}); act();});
        item.setAttribute('role','menuitem'); item.disabled=Boolean(disabled); return item;
      });
      menu.append(...choices); (anchor.closest('dialog') ?? document.body).append(menu); currentMenu=menu;
      const r=anchor.getBoundingClientRect();
      menu.style.left=`${Math.max(4,Math.min(r.left,innerWidth-menu.offsetWidth-4))}px`;
      menu.style.top=`${r.bottom+menu.offsetHeight<=innerHeight-4?r.bottom:Math.max(4,r.top-menu.offsetHeight)}px`;
      choices.find(b=>!b.disabled)?.focus({preventScroll:true});
      menu.addEventListener('keydown',e=>{
        if (e.key==='Escape') {e.preventDefault(); hideMenu(); anchor.focus({preventScroll:true});}
        if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
        e.preventDefault(); const options=choices.filter(b=>!b.disabled), i=options.indexOf(document.activeElement);
        options[e.key==='Home'?0:e.key==='End'?options.length-1:(i+options.length+(e.key==='ArrowUp'?-1:1))%options.length]?.focus();
      });
    }
    document.addEventListener('pointerdown',e=>{if (currentMenu && !currentMenu.contains(e.target) && !currentMenu.origin.contains(e.target)) hideMenu();});
    document.addEventListener('focusin',e=>{if (currentMenu && !currentMenu.contains(e.target) && !currentMenu.origin.contains(e.target)) hideMenu();});

    function selectRange(a,z=a,{append=false,cell=a,refresh=true,revealTarget=false}={}) {
      const s=sheet();
      if (a===z) {
        const origin=s.cells[a]?.style.coveredBy ?? a;
        const merged=s.cells[origin]?.style.merge;
        if (merged) {
          [a,z]=merged.split(':');
          cell=a;
        }
      }
      const previous=s.selection;
      const ranges=append?[...(previous.ranges ?? []),{anchor:previous.anchor,focus:previous.focus}]:[];
      model.select(a,z);
      if (ranges.length) s.selection.ranges=ranges;
      if (cell!==a) s.selection.active=cell;
      if (revealTarget) reveal(cell);
      if (refresh) { paintSelection(); paintStatus(); api.analysisUI?.selectCell?.(active()); api.ribbon(); }
    }
    function selectAndReveal(ref,sheetId) {
      if (!model.valid(ref)) return;
      if (sheetId && sheetId!==sheet().id) {model.activateSheet(sheetId); api.refresh();}
      if (sheet().draft) { restore(); return; }
      selectRange(ref,ref,{revealTarget:true}); focusGrid();
    }
    function splitGeometry(s) {
      const scale=s.view.zoom/100, headings=s.view.headings!==false;
      const columnRail=headings?Number(grid.style.getPropertyValue('--row-rail').replace('px','')):0;
      const rowRail=headings?22:0;
      const cols=[],rows=[];
      let x=columnRail,y=rowRail;
      for (let c=0;c<model.cols;c++) if (!s.view.hiddenCols.includes(c)) {
        const size=columnWidth(s,c)*scale; cols.push({index:c,start:x,size}); x+=size;
      }
      for (let r=0;r<model.rows;r++) if (!rowHidden(s,r)) {
        const size=rowHeight(s,r)*scale; rows.push({index:r,start:y,size}); y+=size;
      }
      return {cols,rows,width:x,height:y,columnRail,rowRail};
    }
    function layoutSplit() {
      const s=sheet(), split=s.view.split;
      const horizontal=Boolean(split?.cols), vertical=Boolean(split?.rows);
      stage.classList.toggle('ws-split-x',horizontal); stage.classList.toggle('ws-split-y',vertical);
      for (const [key,pane] of splitPanes) if (pane.sheet!==s || key.includes('right')&&!horizontal || key.includes('bottom')&&!vertical) {
        pane.scroller.remove(); splitPanes.delete(key);
      }
      if (!horizontal && !vertical) return;
      const geometry=splitGeometry(s);
      const x=(geometry.cols.find(c=>c.index>=split.cols)?.start ?? 160)-geometry.columnRail;
      const y=(geometry.rows.find(r=>r.index>=split.rows)?.start ?? 100)-geometry.rowRail;
      stage.style.setProperty('--split-x',`${x+geometry.columnRail}px`);
      stage.style.setProperty('--split-y',`${y+geometry.rowRail}px`);
      const regions=[...(horizontal?['right']:[]),...(vertical?['bottom']:[]),...(horizontal&&vertical?['bottom-right']:[])];
      for (const key of regions) {
        let pane=splitPanes.get(key);
        if (!pane) {
          const scroller=label(make('div',`ws-split-pane ws-pane-${key} hid-data-scroll`),`${s.name} split pane ${key.replace('-',' ')}`);
          scroller.setAttribute('role','region'); scroller.tabIndex=0;
          const content=make('div','ws-split-content'); scroller.append(content); stage.append(scroller);
          pane={sheet:s,scroller,content,geometry,frame:0};
          splitPanes.set(key,pane);
          const saved=(ui(s).splitScroll ??= {})[key];
          content.style.width=`${geometry.width}px`; content.style.height=`${geometry.height}px`;
          scroller.scrollLeft=saved?.x ?? (key.includes('right')?x:viewport.scrollLeft);
          scroller.scrollTop=saved?.y ?? (key.includes('bottom')?y:viewport.scrollTop);
          scroller.addEventListener('scroll',()=>{
            ui(s).splitScroll[key]={x:scroller.scrollLeft,y:scroller.scrollTop};
            scheduleSplit(pane);
          },{passive:true});
          scroller.addEventListener('click',e=>{
            const ref=e.target.closest('[data-pane-cell]')?.dataset.paneCell;
            if (ref) selectAndReveal(ref);
          });
          scroller.addEventListener('dblclick',e=>{
            const ref=e.target.closest('[data-pane-cell]')?.dataset.paneCell;
            if (ref && !sheet().draft) {selectAndReveal(ref); beginEdit('bar',model.read(ref));}
          });
        } else {
          pane.geometry=geometry;
          pane.content.style.width=`${geometry.width}px`; pane.content.style.height=`${geometry.height}px`;
        }
        scheduleSplit(pane);
      }
    }
    function scheduleSplit(pane) {
      if (!pane.frame) pane.frame=requestAnimationFrame(()=>{pane.frame=0; if (pane.scroller.isConnected) paintSplit(pane);});
    }
    function paintSplit({sheet:s,scroller,content,geometry}) {
      const {cols,rows,columnRail,rowRail}=geometry;
      const x=scroller.scrollLeft, y=scroller.scrollTop;
      const visible=(track,start,limit)=>track.filter(item=>item.start+item.size>start && item.start<limit);
      const cc=visible(cols,x+columnRail,x+scroller.clientWidth), rr=visible(rows,y+rowRail,y+scroller.clientHeight);
      const activeRef=active(s), selection=new Set(selected());
      const frag=document.createDocumentFragment();
      const slot=(className,text,left,top,width,height)=>{
        const n=make('div',className,text);
        Object.assign(n.style,{left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`});
        frag.append(n); return n;
      };
      for (const r of rr) for (const c of cc) {
        const ref=model.address(r.index,c.index), value=nodes.get(ref)?.firstElementChild.textContent ?? '';
        const n=slot('ws-split-cell',value,c.start,r.start,c.size,r.size);
        n.dataset.paneCell=ref; n.title=ref+(value?`: ${value}`:''); n.style.fontSize=`${13*s.view.zoom/100}px`;
        const source=nodes.get(ref)?.style;
        n.style.backgroundColor=source?.getPropertyValue('--cell-fill') ?? '';
        n.style.color=source?.color ?? '';
        n.style.textAlign=source?.textAlign ?? '';
        n.classList.toggle('ws-split-selected',selection.has(ref)); n.classList.toggle('ws-split-current',ref===activeRef);
      }
      if (columnRail && rowRail) {
        for (const r of rr) slot('ws-split-head',r.index+1,x,r.start,columnRail,r.size);
        for (const c of cc) slot('ws-split-head',colName(c.index),c.start,y,c.size,rowRail);
        slot('ws-split-head',null,x,y,columnRail,rowRail);
      }
      content.replaceChildren(frag);
    }
 
    function scheduleSplitPanes() { for (const pane of splitPanes.values()) scheduleSplit(pane); }
    function cellFrame(ref) {
      const cell=nodes.get(ref);
      if (!cell || cell.hidden || cell.parentElement.hidden) return null;
      const box=cell.getBoundingClientRect(), view=viewport.getBoundingClientRect();
      const x=view.left+viewport.clientLeft, y=view.top+viewport.clientTop;
      const frozenCol=cell.classList.contains('ws-frozen-col'), frozenRow=cell.classList.contains('ws-frozen-row');
      return {
        box, frozenCol, frozenRow,
        left:x+(frozenCol?0:Number(grid.dataset.freezeWidth || 0)),
        top:y+(frozenRow?0:Number(grid.dataset.freezeHeight || 0)),
        right:x+viewport.clientWidth, bottom:y+viewport.clientHeight
      };
    }
    function scrollCellIntoView(frame) {
      if (!frame) return false;
      const {box,frozenCol,frozenRow,left,top,right,bottom}=frame;
      const dx=frozenCol?0:box.left<left?box.left-left:box.right>right?box.right-right:0;
      const dy=frozenRow?0:box.top<top?box.top-top:box.bottom>bottom?box.bottom-bottom:0;
      if (dx) viewport.scrollLeft+=dx;
      if (dy) viewport.scrollTop+=dy;
      return Boolean(dx || dy);
    }
    function reveal(ref) {
      if (scrollCellIntoView(cellFrame(ref))) trackCellView();
    }
    function trackCellView(change) {
      const s=shown; if (!s) return;
      const width=viewport.clientWidth, height=viewport.clientHeight;
      if (!width || !height) return;
      const ref=s.draft?.address ?? active(s);
      const previous=cellView?.sheet===s && cellView.ref===ref ? cellView : null;
      const gridWidth=grid.offsetWidth, gridHeight=grid.offsetHeight;
      const resized=previous && (width!==previous.width || height!==previous.height ||
        gridWidth!==previous.gridWidth || gridHeight!==previous.gridHeight);
      // Resize can clamp scroll offsets before the scroll event. Keep the old visibility until reflow is handled.
      if (resized && !change) return;
      let frame=cellFrame(ref);
      if ((resized || change==='rebuild') && previous?.visible && scrollCellIntoView(frame)) frame=cellFrame(ref);
      const visible=frame && frame.box.width>0 && frame.box.height>0 &&
        Math.max(frame.box.left,frame.left)<Math.min(frame.box.right,frame.right) &&
        Math.max(frame.box.top,frame.top)<Math.min(frame.box.bottom,frame.bottom);
      cellView={sheet:s,ref,width,height,gridWidth,gridHeight,visible};
    }
    function buildGrid() {
      const s=sheet(), v=s.view, scale=v.zoom/100;
      const heading=v.headings!==false;
      const colSize=c=>columnWidth(s,c)*scale;
      const rowSize=r=>rowHeight(s,r)*scale;
      const colHidden=c=>v.hiddenCols.includes(c);
      const railWidth=heading?(matchMedia('(max-width:599px)').matches?32:38):0;
      const headHeight=heading?22:0;
      const frozenX=new Map(), frozenY=new Map();
      let fx=railWidth,fy=headHeight;
      for (let c=0;c<v.freezeCols;c++) if (!colHidden(c)) {frozenX.set(c,fx); fx+=colSize(c);}
      for (let r=0;r<v.freezeRows;r++) if (!rowHidden(s,r)) {frozenY.set(r,fy); fy+=rowSize(r);}
      grid.dataset.freezeWidth=fx; grid.dataset.freezeHeight=fy;
      const cols=make('colgroup'), hr=make('tr'); hr.setAttribute('role','row');
      const thead=make('thead','hid-data-sticky-header'), tbody=make('tbody');
      const topLeft=make('th','ws-corner hid-data-pinned-column');
      topLeft.dataset.all='true'; topLeft.style.height=`${headHeight}px`; topLeft.setAttribute('role','columnheader'); label(topLeft,'Select All Cells');
      const railCol=make('col'); railCol.style.width=`${railWidth}px`; railCol.hidden=!heading;
      topLeft.hidden=!heading; hr.append(topLeft); cols.append(railCol);
      nodes.clear(); rowHeads.clear(); colHeads.clear();
      for (let c=0;c<model.cols;c++) {
        const col=make('col'); col.style.width=`${colSize(c)}px`; col.hidden=colHidden(c); cols.append(col);
        const th=make('th','ws-col-head',model.address(0,c).slice(0,-1));
        th.scope='col'; th.setAttribute('role','columnheader'); th.setAttribute('aria-colindex',c+1);
        th.hidden=colHidden(c)||!heading; th.dataset.col=c; th.style.height=`${headHeight}px`;
        if (frozenX.has(c)) {th.classList.add('ws-frozen-col'); th.style.setProperty('--frozen-x',`${frozenX.get(c)}px`);}
        th.append(resizer('col',c)); hr.append(th); colHeads.set(c,th);
      }
      thead.append(hr); thead.hidden=!heading;
      for (let r=0;r<model.rows;r++) {
        const row=make('tr'); row.setAttribute('role','row'); row.setAttribute('aria-rowindex',r+1);
        row.hidden=rowHidden(s,r); row.style.height=`${rowSize(r)}px`;
        const th=make('th','ws-row-head hid-data-pinned-column',r+1); th.dataset.row=r; th.scope='row'; th.setAttribute('role','rowheader');
        th.hidden=!heading; th.append(resizer('row',r)); rowHeads.set(r,th); row.append(th);
        if (frozenY.has(r)) {th.classList.add('ws-frozen-row'); th.style.setProperty('--frozen-y',`${frozenY.get(r)}px`);}
        for (let c=0;c<model.cols;c++) {
          const ref=model.address(r,c), td=make('td','ws-cell');
          td.setAttribute('role','gridcell'); td.setAttribute('aria-colindex',c+1); td.setAttribute('aria-selected','false');
          td.id=`ws-cell-${ref}`; td.dataset.ref=ref; td.hidden=colHidden(c);
          if (frozenY.has(r)) {td.classList.add('ws-frozen-row'); td.style.setProperty('--frozen-y',`${frozenY.get(r)}px`);}
          if (frozenX.has(c)) {td.classList.add('ws-frozen-col'); td.style.setProperty('--frozen-x',`${frozenX.get(c)}px`);}
          const content=make('span','ws-value sheet-cell-value'); td.append(content);
          row.append(td); nodes.set(ref,td);
        }
        tbody.append(row);
      }
      const width=railWidth+Array.from({length:model.cols},(_,c)=>colHidden(c)?0:colSize(c)).reduce((a,b)=>a+b,0);
      grid.style.width=`${width}px`; grid.style.setProperty('--cell-font',`${13*scale}px`); grid.style.setProperty('--row-rail',`${railWidth}px`);
      grid.replaceChildren(cols,thead,tbody); inline=null;
      grid.setAttribute('aria-rowcount',model.rows); grid.setAttribute('aria-colcount',model.cols);
      grid.setAttribute('aria-label',`${s.name} worksheet`); grid.classList.toggle('ws-no-lines',v.gridlines===false);
      grid.dataset.mode=v.mode;
      paintValues();
    }
    function paintValues() {
      const s=sheet(), show=Boolean(ui().showFormulas);
      for (const [ref,node] of nodes) {
        const data=s.cells[ref], value=data?.raw ? model.value(ref,s) : '';
        const style=data?.style ?? {};
        const conditional=s.conditionalFormats?.find(rule=>rule.addresses.includes(ref) && typeof value==='number' && (rule.operator==='lt'?value<rule.value:value>rule.value));
        const number=typeof value==='number' && numericFormat(s,ref)!=='Text';
        let content=show && data?.raw.startsWith('=')?data.raw:data?.raw?model.display(ref,s):'';
        const width=columnWidth(s,ordinal(ref).c);
        const size=Number(style.fontSize ?? 11);
        if (number && !show && content.length*size*.62>width-12) content='#'.repeat(Math.max(2,Math.floor((width-12)/(size*.62))));
        const error=data?.raw.startsWith('=') && typeof value==='string' ? errors[value] : undefined;
        const text=node.firstElementChild;
        text.textContent=content;
        node.title=error?`${value}: ${error}`:String(content.startsWith('##')?model.display(ref,s):content);
        node.setAttribute('aria-label',`${ref}${content?', '+content:''}${error?', '+error:''}`);
        node.classList.toggle('ws-err-cell',Boolean(error && ui().ignored.get(ref)!==data.raw));
        node.classList.toggle('ws-note-cell',Boolean(s.notes[ref]));
        node.classList.toggle('ws-wrap',Boolean(style.wrap || content.includes('\n')));
        node.dataset.vertical=style.vertical ?? '';
        node.style.textAlign=style.align ?? (number?'right':typeof value==='boolean'?'center':'left');
        const fill=conditional?.fill ?? style.fill ?? style.background;
        node.style.setProperty('--cell-fill',fill || (style.color?'#fff':'var(--ws-paper)'));
        node.style.color=style.color || (fill?'#242424':'');
        node.style.fontWeight=style.bold?'700':''; node.style.fontStyle=style.italic?'italic':'';
        node.style.textDecoration=style.underline?'underline':''; node.style.fontFamily=style.font ?? '';
        node.style.fontSize=style.fontSize?`${size*4/3*s.view.zoom/100}px`:'';
        text.style.insetInlineStart=style.indent?`${6+style.indent*8}px`:'';
        node.style.setProperty('--cell-angle',`${style.orientation ?? 0}deg`);
        node.style.setProperty('--cell-border',style.border?'#495153':'transparent');
        node.dataset.border=style.border || '';
        node.classList.toggle('ws-merged-over',Boolean(style.coveredBy));
        const merged=style.merge?regionSize(style.merge):null;
        text.style.width=merged?`${merged.width}px`:'';
        text.style.minHeight=merged?`${merged.height}px`:'';
        node.classList.toggle('ws-merged-origin',Boolean(style.merge));
        api.analysisUI?.decorateCell?.(node,ref);
      }
    }
    function regionSize(ref) {
      const [a,z]=ref.split(':'), start=ordinal(a), end=ordinal(z||a), s=sheet();
      let width=0,height=0;
      for (let c=start.c;c<=end.c;c++) width+=columnWidth(s,c);
      for (let r=start.r;r<=end.r;r++) height+=rowHeight(s,r);
      return {width:width*s.view.zoom/100,height:height*s.view.zoom/100};
    }
    function paintSelection() {
      const s=sheet();
      for (const n of selectedNodes) {n.classList.remove('ws-selected','ws-active','ws-edge-t','ws-edge-b','ws-edge-l','ws-edge-r','ws-end'); n.setAttribute('aria-selected','false');}
      for (const n of [...selectedRows,...selectedCols]) n.classList.remove('ws-coordinate-selected');
      selectedNodes=[]; selectedRows=[]; selectedCols=[];
      const rowSet=new Set(), colSet=new Set(), seen=new Set();
      const ranges=rects();
      if (ranges.length===1 && ranges[0].anchor===ranges[0].focus && s.cells[active()]?.style?.merge) {
        const [a,z]=s.cells[active()].style.merge.split(':'); ranges[0]={anchor:a,focus:z};
      }
      for (const {anchor,focus} of ranges) {
        const a=ordinal(anchor), z=ordinal(focus);
        const rt=Math.min(a.r,z.r), rb=Math.max(a.r,z.r), cl=Math.min(a.c,z.c), cr=Math.max(a.c,z.c);
        for (let r=rt;r<=rb;r++) for (let c=cl;c<=cr;c++) {
          const ref=model.address(r,c), node=nodes.get(ref); if (!node) continue;
          if (!seen.has(ref)) {seen.add(ref); selectedNodes.push(node); node.classList.add('ws-selected'); node.setAttribute('aria-selected','true');}
          if (r===rt) node.classList.add('ws-edge-t'); if (r===rb) node.classList.add('ws-edge-b');
          if (c===cl) node.classList.add('ws-edge-l'); if (c===cr) node.classList.add('ws-edge-r');
          if (ranges.length===1 && r===rb && c===cr && !s.draft) node.classList.add('ws-end');
          rowSet.add(r); colSet.add(c);
        }
      }
      for (const [set,map,out] of [[rowSet,rowHeads,selectedRows],[colSet,colHeads,selectedCols]]) for (const i of set) {
        const n=map.get(i); if (n) {n.classList.add('ws-coordinate-selected'); out.push(n);}
      }
      const current=nodes.get(active());
      if (current) {current.classList.add('ws-active'); grid.setAttribute('aria-activedescendant',current.id);}
      if (document.activeElement!==nameBox) nameBox.value=s.draft?.address ?? active();
      mount.classList.toggle('ws-editing',Boolean(s.draft));
      bar.hidden=s.view.formulaBar===false && !s.draft;
      formula.readOnly=Boolean(s.protected);
      if (!s.draft) formula.value=model.read(active());
      cancel.disabled=enter.disabled=!s.draft; fx.disabled=Boolean(s.protected || s.draft);
      formulaError.hidden=!s.draft?.error;
      scheduleSplitPanes();
      if (s.draft?.error) {formulaError.textContent=`${s.draft.address}: ${s.draft.error}`; formula.setAttribute('aria-describedby',formulaError.id);}
      else formula.removeAttribute('aria-describedby');
      paintMarks();
      if (cellView?.sheet!==s || cellView.ref!==(s.draft?.address ?? active(s))) trackCellView();
    }
    function paintMarks() {
      for (const n of markNodes) n.classList.remove('ws-copied','ws-fill-preview');
      for (const n of pointNodes) n.classList.remove('ws-reference');
      markNodes=[]; pointNodes=[];
      if (officeClipboard?.sheet===sheet()) for (const ref of officeClipboard.refs) {
        const n=nodes.get(ref); if (n) {n.classList.add('ws-copied'); markNodes.push(n);}
      }
      if (gesture?.kind==='fill' && gesture.ref) for (const ref of model.range(gesture.anchor,gesture.ref)) {
        const n=nodes.get(ref); if (n) {n.classList.add('ws-fill-preview'); markNodes.push(n);}
      }
      const reference=sheet().draft?.reference;
      if (reference) for (const ref of model.range(reference.anchor,reference.focus)) {
        const n=nodes.get(ref); if (n) {n.classList.add('ws-reference'); pointNodes.push(n);}
      }
    }
    function paintStatus() {
      const s=sheet(), draft=s.draft, f=ui();
      mode.textContent=draft?draft.mode ?? 'Edit':f.extending?'Extend Selection':f.adding?'Add to Selection':model.calculationPending?.(s)?'Calculate':'Ready';
      const list=selected();
      if (list.length<2) metrics.textContent='';
      else {
        let count=0,numeric=0,sum=0;
        for (const ref of list) if (model.read(ref)!=='') {
          count++; const value=model.value(ref); if (typeof value==='number') {numeric++; sum+=value;}
        }
        metrics.textContent=`${numeric?`Average: ${formatNumber.format(sum/numeric)}     `:''}Count: ${count}${numeric?`     Sum: ${formatNumber.format(sum)}`:''}`;
      }
      analysisMetric.textContent=api.analysisUI?.status?.() ?? '';
      summary.hidden=!metrics.textContent && !analysisMetric.textContent;
      zoom.value=s.view.zoom; zoomText.textContent=`${s.view.zoom}%`;
      viewButtons.forEach((b,i)=>toggle(b,s.view.mode===viewKeys[i][0]));
    }
    function paintTabs() {
      const s=sheet(), next=[book().id,book().structureProtected,s.id,...book().sheets.flatMap(tab=>[tab.id,tab.name,Boolean(tab.draft)])].join('\0');
      if (tabSignature===next) return;
      tabSignature=next;
      const left=tabs.scrollLeft, prior=document.activeElement?.dataset.sheetTab;
      tabs.replaceChildren(...book().sheets.map(s=>{
        const b=button(s.name,()=>activate(s.id)); b.classList.add('ws-sheet-tab'); b.dataset.sheetTab=s.id; b.setAttribute('role','tab');
        b.setAttribute('aria-selected',String(s===sheet())); b.tabIndex=s===sheet()?0:-1;
        if (s.draft) {b.classList.add('ws-sheet-draft'); label(b,`${s.name}, uncommitted cell edit`);}
        b.addEventListener('dblclick',()=>sheetMenu(b,s,'rename'));
        b.addEventListener('contextmenu',e=>{e.preventDefault(); sheetMenu(b,s);});
        b.addEventListener('keydown',e=>{
          if (e.key==='ContextMenu' || e.shiftKey && e.key==='F10') {e.preventDefault(); sheetMenu(b,s); return;}
          const list=book().sheets, i=list.indexOf(s), next=e.key==='Home'?0:e.key==='End'?list.length-1:e.key==='ArrowRight'?Math.min(i+1,list.length-1):e.key==='ArrowLeft'?Math.max(i-1,0):-1;
          if (next>=0) {e.preventDefault(); activate(list[next].id,true);}
        });
        b.draggable=!book().structureProtected;
        b.addEventListener('dragstart',e=>e.dataTransfer.setData('application/x-cell-book-sheet',s.id));
        b.addEventListener('dragover',e=>{if (e.dataTransfer.types.includes('application/x-cell-book-sheet')) e.preventDefault();});
        b.addEventListener('drop',e=>{
          const id=e.dataTransfer.getData('application/x-cell-book-sheet'); if (!id || id===s.id) return;
          e.preventDefault(); const before=sheet().id;
          structural(()=>{model.activateSheet(id); model.moveSheet(s.id); model.activateSheet(before);});
        });
        return b;
      }));
      tabs.scrollLeft=left;
      addSheet.disabled=Boolean(book().structureProtected);
      if (prior) [...tabs.children].find(b=>b.dataset.sheetTab===prior)?.focus({preventScroll:true});
    }
    function sheetList() { popup(allSheets,book().sheets.map(s=>[`${s===sheet()?'✓  ':''}${s.name}`,()=>activate(s.id)])); }
    function activate(id,focusTab=false) {
      if (id===sheet().id) return;
      model.activateSheet(id); api.refresh();
      if (sheet().draft) restore();
      else if (focusTab) tabs.querySelector('[aria-selected=true]')?.focus();
      else focusGrid();
      const b=tabs.querySelector('[aria-selected=true]');
      if (b) tabs.scrollLeft+=b.offsetLeft<tabs.scrollLeft?b.offsetLeft-tabs.scrollLeft:b.offsetLeft+b.offsetWidth>tabs.scrollLeft+tabs.clientWidth?b.offsetLeft+b.offsetWidth-tabs.scrollLeft-tabs.clientWidth:0;
    }
    function sheetMenu(anchor,s,command) {
      if (s!==sheet()) {model.activateSheet(s.id); api.refresh(); anchor=[...tabs.children].find(b=>b.dataset.sheetTab===s.id);}
      const off=Boolean(book().structureProtected);
      const rename=()=>inputDialog('Rename Sheet','Sheet name',s.name,name=>{if (book().structureProtected) ownError('Workbook structure is protected.'); model.renameSheet(name.trim()); hideTrace(); api.refresh();});
      if (command==='rename') {if (!off) rename(); return;}
      const copy=()=>structural(()=>model.change('Copy Sheet',(_,b)=>{
        let i=2,name;
        do {const suffix=` (${i++})`; name=s.name.slice(0,31-suffix.length)+suffix;} while (b.sheets.some(other=>other.name===name));
        const duplicate={...structuredClone(s), id:crypto.randomUUID(), name, draft:null, selection:{anchor:'A1',focus:'A1'}, trace:{root:null,mode:null,levels:0}};
        b.sheets.splice(b.sheets.indexOf(s)+1,0,duplicate); b.sheetId=duplicate.id;
      }));
      const all=book().sheets, i=all.indexOf(s);
      popup(anchor,[['Insert',()=>structural(()=>model.newSheet()),off],['Rename',rename,off],['Move Left',()=>structural(()=>model.moveSheet(all[i-1].id)),off||!i],['Move Right',()=>structural(()=>model.moveSheet(all[i+1].id)),off||i===all.length-1],['Move or Copy…',()=>{
        const dest=label(make('select','ws-field'),'Target sheet');
        all.forEach(t=>{const o=make('option',null,t.name); o.value=t.id; dest.append(o);}); dest.value=s.id;
        const frame=make('label','ws-form-row'); frame.append('Move to sheet position',dest);
        const box=dialog('Move or Copy',frame,'Cancel',null,[button('Move',()=>{const id=dest.value; box.close(); structural(()=>model.moveSheet(id));}),button('Create a Copy',()=>{box.close(); copy();})]);
      },off],['Delete',()=>confirm('Delete Sheet',`Delete ${s.name}? Formulas that refer to it may show #REF!.`,()=>structural(()=>model.deleteSheet())),off||all.length===1]]);
    }
    function applyZoom(n) {
      if (!Number.isFinite(n) || n<25 || n>200) ownError('Enter a zoom from 25 to 200%.');
      sheet().view.zoom=n; api.refresh(); reveal(sheet().draft?.address ?? active());
    }
    function updateDisplayLayout(s) {
      displayWidths=new Map(); displayHeights=new Map();
      const formulaDisplay=ui(s).showFormulas;
      if (formulaDisplay) for (const [ref,cell] of Object.entries(s.cells)) if (cell.raw.startsWith('=')) {
        const c=ordinal(ref).c, width=Math.min(320,cell.raw.length*7+14);
        if (width>columnWidth(s,c)) displayWidths.set(c,width);
      }
      for (const [ref,{raw,style}] of Object.entries(s.cells)) {
        if (!style.wrap && !raw.includes('\n')) continue;
        const {r,c}=ordinal(ref), font=Number(style.fontSize ?? 11)*4/3;
        const text=formulaDisplay && raw.startsWith('=')?raw:model.display(ref,s);
        const chars=Math.max(1,Math.floor((columnWidth(s,c)-12)/(font*.52)));
        const lines=text.split('\n').reduce((sum,line)=>sum+Math.max(1,style.wrap?Math.ceil(line.length/chars):1),0);
        const requested=Math.ceil(lines*Math.max(16,font*1.12)+3);
        if (requested>rowHeight(s,r) && s.heights[String(r+1)]==null) displayHeights.set(r,requested);
      }
    }
    function render() {
      const s=sheet(); if (!s) return;
      const changed=shown!==s;
      const hadFocus=mount.contains(document.activeElement), old=shown;
      if (!changed) {
        if (inline===document.activeElement) rememberCaret(inline);
        trackCellView();
      }
      if (changed && old) { old.view.scrollTop=viewport.scrollTop; old.view.scrollLeft=viewport.scrollLeft; }
      if (changed || renderedVersion!==book().version || ui().renderValues) updateDisplayLayout(s);
      const sig=JSON.stringify([s.view.zoom,s.view.gridlines,s.view.headings,s.view.freezeRows,s.view.freezeCols,s.view.split,s.view.hiddenRows,s.view.hiddenCols,s.view.filterRevision,s.view.mode,s.widths,s.heights,[...displayWidths],[...displayHeights],matchMedia('(max-width:599px)').matches]);
      const objectsChanged=changed || renderedVersion!==book().version || sig!==gridSignature;
      shown=s;
      const rebuilt=changed || sig!==gridSignature;
      if (rebuilt) {
        gridSignature=sig; buildGrid();
        viewport.scrollTop=s.view.scrollTop; viewport.scrollLeft=s.view.scrollLeft;
      } else if (renderedVersion!==book().version || ui().renderValues) paintValues();
      renderedVersion=book().version; ui().renderValues=false;
      paintSelection(); paintStatus(); paintTabs();
      mountEditor();
      if (!changed && hadFocus && document.activeElement===document.body && s.draft && canRestoreFocus()) focusEditor();
      if (objectsChanged || s.objects.length) paintObjects();
      layoutSplit();
      paintAssist();
      trackCellView(rebuilt?'rebuild':'resize');
      scheduleDrawing();
    }
    function canRestoreFocus() {
      return sheet() && isWindowActive() && !api.state.fileView && !elements.panel.querySelector('dialog[open]');
    }
    function focusEditor() {
      const d=sheet().draft, node=draftNode();
      node?.focus({preventScroll:true}); node?.setSelectionRange(d.start,d.end);
      if (node===inline && inline) inline.scrollLeft=d.editorScroll ?? 0;
    }
    function restore() {
      if (!canRestoreFocus()) return;
      if (!sheet().draft) {focusGrid(); return;}
      mountEditor(); reveal(sheet().draft.address); focusEditor();
    }
    function paintObjects() {
      objects.replaceChildren();
      for (const object of sheet().objects) {
        const n=api.analysisUI?.renderObject?.(object);
        if (n instanceof HTMLElement) {n.classList.add('ws-grid-object'); objectByNode.set(n,object); objects.append(n);}
      }
      scheduleDrawing();
    }
    function rememberCaret(node) {
      const d=sheet()?.draft;
      if (!d || node!==draftNode()) return;
      d.start=node.selectionStart; d.end=node.selectionEnd;
      if (node===inline) d.editorScroll=node.scrollLeft;
    }
    function captureDraft(node) {
      const d=sheet().draft; if (!d || node!==draftNode()) return;
      d.text=node.value; d.error=null; d.reference=null; d.pointSpan=null; d.mode=d.mode==='Point'?d.returnMode ?? 'Edit':d.mode;
      rememberCaret(node); if (node!==formula) formula.value=d.text;
      node.removeAttribute('aria-invalid'); node.removeAttribute('aria-describedby');
      formulaError.hidden=true; formula.removeAttribute('aria-describedby'); paintMarks(); paintStatus();
    }
    function mountEditor() {
      const d=sheet().draft;
      if (!d) {inline?.remove(); inline=null; return;}
      if (formula.value!==d.text) formula.value=d.text;
      if (d.origin==='bar') {inline?.remove(); inline=null; return;}
      const parent=nodes.get(d.address); if (!parent) return;
      if (!inline || inline.parentElement!==parent) {
        inline?.remove(); inline=label(make('textarea','ws-cell-editor'),`Edit cell ${d.address}`); inline.rows=1; inline.spellcheck=false;
        inline.addEventListener('input',()=>captureDraft(inline));
        for (const event of ['select','keyup','pointerup','blur']) inline.addEventListener(event,()=>{if (inline) rememberCaret(inline);});
        parent.append(inline);
      }
      if (inline.value!==d.text) inline.value=d.text;
      inline.setAttribute('aria-invalid',String(Boolean(d.error)));
      if (d.error) inline.setAttribute('aria-describedby',formulaError.id); else inline.removeAttribute('aria-describedby');
    }
    function beginEdit(origin,text,editMode='Edit',focus=true) {
      if (sheet().protected) {say('This worksheet is protected.'); return;}
      const s=sheet(), ref=active();
      if (s.draft) {transferEditor(origin); return;}
      s.draft={address:ref,text,origin,start:text.length,end:text.length,error:null,mode:editMode};
      paintSelection(); paintStatus(); mountEditor(); api.ribbon();
      if (focus) restore();
    }
    function transferEditor(origin) {
      const d=sheet().draft;
      if (!d || d.origin===origin) return;
      d.origin=origin; mountEditor(); const node=draftNode(); node?.focus({preventScroll:true}); node?.setSelectionRange(d.start,d.end);
    }
    function cancelEdit() {
      const s=sheet(); if (!s.draft) return;
      s.draft=null;
      api.refresh(); focusGrid(); say('Cell edit canceled.');
    }
    function validateCommit(s, d, targets) {
      const draftValues=targets.map(ref=>[ref,d.address===ref?d.text:translate(d.text,d.address,ref)]);
      for (const [ref,text] of draftValues) model.validate(text,ref);
      if (draftValues.length===1) model.set(...draftValues[0]);
      else model.change('Enter In Selection',()=>draftValues.forEach(([ref,text])=>setRaw(s,ref,text)));
    }
    function commitEdit({movement,moveTo,fill=false}={}) {
      const s=sheet(), d=s.draft; if (!d) return true;
      const editor=draftNode(); if (editor && editor.value!==d.text && document.activeElement===editor) captureDraft(editor);
      const prior=book().version;
      try { validateCommit(s,d,fill?selected():[d.address]); }
      catch (error) {
        d.error=error.message; paintSelection(); mountEditor();
        if (Number.isInteger(error.offset)) {
          d.start=Math.max(0,Math.min(error.offset,d.text.length));
          d.end=Math.min(d.text.length,d.start+1);
        }
        const message=make('div','ws-warning');
        message.append(make('p',null,`${s.name}!${d.address} — ${error.message}`));
        if (d.text.startsWith('=') && /syntax|range/.test(error.message)) message.append(make('p',null,"If you meant to enter text, type an apostrophe before the equal sign."));
        const box=dialog('Cell Book',message,'OK',restore,[button('Help',()=>dialog('Cell entry help','Use cell addresses such as A1, valid operators and parentheses, or enter an apostrophe before text that starts with =.'))]);
        box.querySelector('footer button:last-child')?.focus();
        return false;
      }
      s.draft=null;
      if (book().version!==prior) hideTrace();
      if (moveTo) selectRange(moveTo,moveTo,{refresh:false});
      else if (movement) move(movement[0],movement[1],{traverse:true,refresh:false});
      api.analysisUI?.selectCell?.(active());
      api.refresh(); focusGrid(); reveal(active());
      if (model.value(d.address,s)==='#CIRC!') {
        const edit=button('Edit in Formula Bar',()=>box.close('edit'));
        const box=dialog('Circular Reference',`${s.name}!${d.address} refers to its own result. Correct the formula or undo the entry.`,'OK',()=>{
          if (box.returnValue==='edit') {selectAndReveal(d.address); beginEdit('bar',model.read(d.address));}
          else focusGrid();
        },[edit]);
      }
      return true;
    }
    function enterPoint() {
      const d=sheet().draft; if (!d?.text.startsWith('=')) return;
      rememberCaret(draftNode()); d.returnMode=d.mode; d.mode='Point';
      d.pointSpan={base:d.text,start:d.start,end:d.end}; paintStatus();
    }
    function leavePoint() {
      const d=sheet().draft; if (!d) return;
      d.mode=d.returnMode ?? 'Edit'; d.pointSpan=null; paintStatus();
    }
    function pickPoint(a,z=a) {
      const d=sheet().draft; if (!d) return;
      if (d.mode!=='Point') enterPoint();
      const {base,start,end}=d.pointSpan ??= {base:d.text,start:d.start,end:d.end};
      const fragment=referenceFor(a,z);
      d.text=base.slice(0,start)+fragment+base.slice(end); d.start=d.end=start+fragment.length;
      d.reference={anchor:a,focus:z}; mountEditor(); paintMarks();
      draftNode()?.setSelectionRange(d.start,d.end);
    }

    function resizer(kind,index) {
      const edge=make('span',`ws-resize ws-resize-${kind}`); edge.dataset.resize=kind;
      edge.addEventListener('pointerdown',e=>{
        if (e.pointerType==='touch' || e.button!==0 || notEditable()) return;
        e.stopPropagation(); e.preventDefault(); edge.setPointerCapture(e.pointerId);
        const start=kind==='col'?e.clientX:e.clientY, old=(kind==='col'?edge.parentElement.offsetWidth:edge.parentElement.offsetHeight)*100/sheet().view.zoom;
        const scale=sheet().view.zoom/100;
        const move=e=>edge.style.transform=kind==='col'?`translateX(${e.clientX-start}px)`:`translateY(${e.clientY-start}px)`;
        const finish=e=>{edge.removeEventListener('pointermove',move); edge.style.transform=''; if (e.type==='pointerup') resize(kind,[index],Math.round(old+((kind==='col'?e.clientX:e.clientY)-start)/scale));};
        edge.addEventListener('pointermove',move); edge.addEventListener('pointerup',finish,{once:true}); edge.addEventListener('pointercancel',finish,{once:true});
      });
      edge.addEventListener('dblclick',e=>{e.stopPropagation(); resize(kind,[index]);});
      return edge;
    }
    function resize(kind,indices,size) {
      mutate(kind==='col'?'Column Width':'Row Height',s=>{
        const dict=kind==='col'?s.widths:s.heights;
        for (const i of indices) {
          let needed=size;
          if (!Number.isFinite(needed)) {
            const cells=Object.keys(s.cells).filter(ref=>ordinal(ref)[kind==='col'?'c':'r']===i);
            needed=kind==='col'?Math.max(36,...cells.map(ref=>model.display(ref).length*7+14)):Math.max(20,...cells.map(ref=>{
              const cell=s.cells[ref], width=columnWidth(s,ordinal(ref).c), lines=Math.max(cell.raw.split('\n').length,cell.style.wrap ? Math.ceil(model.display(ref).length*7/width):1);
              return lines*20;
            }));
          }
          dict[kind==='col'?colName(i):String(i+1)]=Math.min(600,Math.max(kind==='col'?26:16,needed));
        }
      });
    }
    function sizes(kind,auto=false) {
      const b=bounds(), from=kind==='col'?b.left:b.top,to=kind==='col'?b.right:b.bottom;
      const ids=Array.from({length:to-from+1},(_,i)=>from+i);
      if (auto) resize(kind,ids);
      else inputDialog(kind==='col'?'Column Width':'Row Height','Pixels',kind==='col'?columnWidth(sheet(),from):rowHeight(sheet(),from),n=>{
        const size=Number(n); if (size<16 || size>600) ownError('Enter a size from 16 to 600.'); resize(kind,ids,size);
      },'number');
    }
    function targetFor(node) {
      const cell=node.closest?.('[data-ref]');
      if (cell) {const ref=cell.dataset.ref; return {kind:'cell',ref:sheet().cells[ref]?.style?.coveredBy ?? ref};}
      const col=node.closest?.('[data-col]'); if (col) return {kind:'col',ref:model.address(0,Number(col.dataset.col)),index:Number(col.dataset.col)};
      const row=node.closest?.('[data-row]'); if (row) return {kind:'row',ref:model.address(Number(row.dataset.row),0),index:Number(row.dataset.row)};
      if (node.closest?.('[data-all]')) return {kind:'all',ref:'A1'};
      return null;
    }
    function headerRange(kind,a,z=a) {
      const {r,c}=ordinal(z);
      return kind==='col'?[a,model.address(model.rows-1,c)]:kind==='row'?[a,model.address(r,model.cols-1)]:['A1',model.address(model.rows-1,model.cols-1)];
    }
    function selectTarget(target,e,deferPaint=false) {
      const {kind,ref}=target, s=sheet(), f=ui();
      if (s.draft) {
        if (kind!=='cell') return;
        if (s.draft.text.startsWith('=') && (s.draft.mode==='Point' || /[=(,:+\-*/^<>]\s*$/.test(s.draft.text.slice(0,s.draft.start)))) pickPoint(ref);
        else if (ref!==s.draft.address) commitEdit({moveTo:ref});
        return;
      }
      const extend=e.shiftKey || f.extending, add=e.ctrlKey || e.metaKey || f.adding;
      if (kind==='cell') selectRange(extend?s.selection.anchor:ref,ref,{append:add,cell:extend?active():ref});
      else selectRange(...headerRange(kind,extend?s.selection.anchor:ref,ref),{append:add});
      if (f.adding) f.adding=false;
      focusGrid();
      if (kind==='cell' && !deferPaint) applyPaintStyle();
    }
    function applyPaintStyle() {
      if (!paintStyle) return;
      const {style}=paintStyle; paintStyle=null; changeStyle(style);
    }
    viewport.addEventListener('pointerdown',e=>{
      if (e.button!==0 || e.target.closest('button,textarea,.ws-resize')) return;
      const target=targetFor(e.target); if (!target) return;
      if (e.pointerType==='touch') { touchStart={id:e.pointerId,target,x:e.clientX,y:e.clientY}; return; }
      hideMenu();
      const n=nodes.get(target.ref), r=n?.getBoundingClientRect();
      const fill=target.kind==='cell' && n.classList.contains('ws-end') && !notEditable() && r.right-e.clientX<11 && r.bottom-e.clientY<11;
      const point=target.kind==='cell' && sheet().draft?.text.startsWith('=') && (sheet().draft.mode==='Point' || /[=(,:+\-*/^<>]\s*$/.test(sheet().draft.text.slice(0,sheet().draft.start)));
      const s=sheet();
      gesture={id:e.pointerId,target,startX:e.clientX,startY:e.clientY,kind:fill?'fill':point?'point':target.kind,from:structuredClone(s.selection),anchor:fill?model.address(bounds().top,bounds().left):e.shiftKey?s.selection.anchor:target.ref,ref:target.ref,event:e};
      e.preventDefault();
      if (!fill && !point && !s.draft) selectTarget(target,e,true);
    });
    viewport.addEventListener('pointermove',e=>{
      if (!gesture || gesture.id!==e.pointerId) return;
      if (!gesture.moved && Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)<4) return;
      if (!viewport.hasPointerCapture(e.pointerId)) viewport.setPointerCapture(e.pointerId);
      const rect=viewport.getBoundingClientRect();
      if (e.clientX<rect.left+20) viewport.scrollLeft-=20; else if (e.clientX>rect.right-20) viewport.scrollLeft+=20;
      if (e.clientY<rect.top+20) viewport.scrollTop-=20; else if (e.clientY>rect.bottom-20) viewport.scrollTop+=20;
      const target=targetFor(document.elementFromPoint(Math.min(rect.right-3,Math.max(rect.left+3,e.clientX)),Math.min(rect.bottom-3,Math.max(rect.top+3,e.clientY))) ?? viewport);
      if (!target || target.kind!==gesture.target.kind) return;
      gesture.moved=true; gesture.ref=target.ref;
      if (gesture.kind==='point') pickPoint(gesture.anchor,target.ref);
      else if (gesture.kind==='fill') paintMarks();
      else if (!sheet().draft && gesture.kind!=='all') {
        const s=sheet();
        if (gesture.kind==='cell') model.select(gesture.anchor,target.ref);
        else model.select(...headerRange(gesture.kind,gesture.anchor,target.ref));
        if (gesture.event.ctrlKey || gesture.event.metaKey) s.selection.ranges=[...(gesture.from.ranges ?? []),{anchor:gesture.from.anchor,focus:gesture.from.focus}];
        paintSelection();
      }
    });
    function finishGesture(e) {
      if (touchStart?.id===e.pointerId) {
        const start=touchStart; touchStart=null;
        if (e.type==='pointerup' && Math.hypot(e.clientX-start.x,e.clientY-start.y)<7) selectTarget(start.target,e);
        return;
      }
      if (!gesture || gesture.id!==e.pointerId) return;
      const g=gesture; gesture=null;
      if (e.type==='pointercancel') {sheet().selection=g.from; paintSelection(); return;}
      if (g.kind==='fill' && g.moved) dragFill(g.ref);
      else if (g.kind==='point' && !g.moved) pickPoint(g.ref);
      else if (sheet().draft && !g.moved) selectTarget(g.target,g.event);
      else if (g.moved && g.kind!=='point') {paintSelection(); paintStatus(); api.analysisUI?.selectCell?.(active()); api.ribbon(); say(`${selected().length} cells selected`);}
      if (g.kind==='cell' && !sheet().draft) applyPaintStyle();
    }
    document.addEventListener('pointerup',finishGesture);
    document.addEventListener('pointercancel',finishGesture);
    viewport.addEventListener('dblclick',e=>{const t=targetFor(e.target); if (t?.kind==='cell' && !sheet().draft) {selectRange(t.ref); beginEdit('cell',model.read(t.ref));}});
    viewport.addEventListener('contextmenu',e=>{
      const t=targetFor(e.target); if (!t) return; e.preventDefault();
      if (sheet().draft) return;
      if (t.kind!=='cell' || !selected().includes(t.ref)) selectTarget(t,e);
      cellMenu(t.kind==='cell'?nodes.get(t.ref):t.kind==='row'?rowHeads.get(t.index):t.kind==='col'?colHeads.get(t.index):grid,t.kind);
    });
    function cellMenu(anchor,kind) {
      popup(anchor,[['Edit Cell',()=>beginEdit('bar',model.read(active())),notEditable()],['Cut',()=>copy(true),notEditable()],['Copy',()=>copy(false)],['Paste',()=>paste(),notEditable()],['Insert…',()=>shiftCells('Insert'),notEditable()],['Delete…',()=>shiftCells('Delete'),notEditable()],['Clear Contents',()=>clear('contents'),notEditable()],['Format Cells…',formatDialog,notEditable()],...(kind==='row'||kind==='col'?[[kind==='row'?'Row Height…':'Column Width…',()=>sizes(kind),notEditable()],['AutoFit',()=>sizes(kind,true),notEditable()]]:[])]);
    }
    function visibleNeighbor(ref,dr,dc) {
      let {r,c}=ordinal(ref); const s=sheet(), v=s.view;
      do {r+=dr; c+=dc;} while (r>=0 && r<model.rows && c>=0 && c<model.cols &&
        (rowHidden(s,r)||v.hiddenCols.includes(c)||s.cells[model.address(r,c)]?.style.coveredBy));
      return r<0||r>=model.rows||c<0||c>=model.cols?ref:model.address(r,c);
    }
    function dataEdge(ref,dr,dc) {
      const first=visibleNeighbor(ref,dr,dc); if (first===ref) return ref;
      const used=a=>model.read(a)!=='';
      let next=first;
      if (used(ref)&&used(first)) {
        while (visibleNeighbor(next,dr,dc)!==next && used(visibleNeighbor(next,dr,dc))) next=visibleNeighbor(next,dr,dc);
        return next;
      }
      while (!used(next) && visibleNeighbor(next,dr,dc)!==next) next=visibleNeighbor(next,dr,dc);
      return next;
    }
    function move(dr,dc,{extend=false,fast=false,traverse=false,refresh=true}={}) {
      const s=sheet(), ref=active();
      const refs=traverse?selected().filter(a=>nodes.get(a)?.offsetParent && !s.cells[a]?.style.coveredBy):[];
      if (refs.length>1) {
        if (dr) refs.sort((a,b)=>ordinal(a).c-ordinal(b).c || ordinal(a).r-ordinal(b).r);
        s.selection.active=refs[(refs.indexOf(ref)+refs.length+Math.sign(dr||dc))%refs.length];
        if (refresh) {paintSelection(); paintStatus(); api.analysisUI?.selectCell?.(active()); api.ribbon();} reveal(active()); return;
      }
      const start=extend?s.selection.focus:ref;
      const dest=fast?dataEdge(start,dr,dc):visibleNeighbor(start,dr,dc);
      if (extend) selectRange(s.selection.anchor,dest,{cell:ref,refresh,revealTarget:false});
      else selectRange(dest,dest,{append:ui().adding,refresh});
      reveal(dest); if (!extend) ui().adding=false;
    }
    function key(e) {
      if (!sheet() || e.isComposing || e.keyCode===229 || elements.panel.querySelector('dialog[open]')) return false;
      const raw=e.key, k=raw.toLowerCase(), ctrl=e.ctrlKey||e.metaKey, s=sheet(), d=s.draft;
      const handled=()=>{e.preventDefault(); return true;};
      const arrows={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
      if (k==='f6') {
        const regions=[grid,document.getElementById('workbook-title'),document.querySelector('#tabs [aria-selected=true]'),nameBox,tabs.querySelector('[aria-selected=true]'),zoomText].filter(Boolean);
        const current=regions.findIndex(n=>n===document.activeElement || n.contains(document.activeElement));
        regions[(current+regions.length+(e.shiftKey?-1:1))%regions.length]?.focus({preventScroll:true}); return handled();
      }
      if (k==='f9') {recalculate(e.shiftKey); return handled();}
      if (d && (e.target===draftNode() || grid.contains(e.target))) {
        if (k==='escape') {cancelEdit(); return handled();}
        if (k==='f2') {if (d.mode==='Point') leavePoint(); else enterPoint(); return handled();}
        if (k==='end' && e.target===inline && !ctrl && !e.altKey && !e.shiftKey && !d.text.includes('\n')) {
          inline.setSelectionRange(d.text.length,d.text.length);
          inline.scrollLeft=inline.scrollWidth;
          rememberCaret(inline);
          return handled();
        }
        if (arrows[raw] && d.mode==='Point') {
          const from=d.reference?.focus ?? d.address, dest=visibleNeighbor(from,...arrows[raw]);
          pickPoint(e.shiftKey?d.reference?.anchor ?? from:dest,dest); reveal(dest); return handled();
        }
        if (k==='enter' && e.altKey && e.target instanceof HTMLTextAreaElement) {
          const node=e.target; node.setRangeText('\n',node.selectionStart,node.selectionEnd,'end'); captureDraft(node); return handled();
        }
        if (k==='enter') {commitEdit(ctrl?{fill:true}:{movement:[e.shiftKey?-1:1,0]}); return handled();}
        if (k==='tab' && !ctrl) {commitEdit({movement:[0,e.shiftKey?-1:1]}); return handled();}
        if (ctrl && k==='pageup' || ctrl && k==='pagedown') {sheetStep(k==='pageup'?-1:1); return handled();}
        if (e.altKey && k==='=') return handled();
        return true;
      }
      const inGrid=e.target===grid || grid.contains(e.target);
      if (!inGrid) return false;
      if (e.altKey && k==='arrowdown' || k==='escape' && api.state.tab==='Draw' && mount.dataset.inkMode!=='Select') return false;
      if (ctrl && ['z','y'].includes(k)) return false;
      if (k==='escape') {
        if (gesture) {s.selection=gesture.from; gesture=null;}
        officeClipboard=null; paintStyle=null; ui().extending=false; ui().adding=false; paintSelection(); paintStatus(); return handled();
      }
      if (k==='contextmenu' || k==='f10' && e.shiftKey) {cellMenu(nodes.get(active()),'cell'); return handled();}
      if (k==='f8') {if (e.shiftKey) ui().adding=!ui().adding; else ui().extending=!ui().extending; paintStatus(); return handled();}
      if (k==='f2') {beginEdit('cell',model.read(active())); return handled();}
      if (e.altKey && k==='=') {autoSum(); return handled();}
      if (ctrl && k==='1') {formatDialog(); return handled();}
      if (ctrl && k==='`') {showFormulas(); return handled();}
      if (arrows[raw]) {move(...arrows[raw],{extend:e.shiftKey||ui().extending,fast:ctrl}); return handled();}
      if (ctrl && ['pageup','pagedown'].includes(k)) {sheetStep(k==='pageup'?-1:1); return handled();}
      if (k==='home' || k==='end') {
        const {r,c}=ordinal(active()), used=Object.keys(s.cells).filter(ref=>model.read(ref)!=='');
        const b=used.length?bounds(used):{bottom:0,right:0};
        const to=k==='home'?model.address(ctrl?0:r,0):model.address(ctrl?b.bottom:r,ctrl?b.right:Math.max(c,b.right));
        selectRange(e.shiftKey?s.selection.anchor:to,to,{cell:e.shiftKey?active():to}); reveal(to); return handled();
      }
      if (k==='tab' && !ctrl) {
        const {c}=ordinal(active());
        if (selected().length===1 && (e.shiftKey?c===0:c===model.cols-1)) return false;
        move(0,e.shiftKey?-1:1,{traverse:true}); return handled();
      }
      if (k==='enter' && !e.altKey) {move(e.shiftKey?-1:1,0,{traverse:true}); return handled();}
      if (raw===' ' && (ctrl||e.shiftKey)) {
        const {r,c}=ordinal(active()); selectRange(...(ctrl?headerRange('col',model.address(0,c)):headerRange('row',model.address(r,0))),{cell:active()}); return handled();
      }
      if (ctrl && k==='a') {selectRange(...headerRange('all','A1')); return handled();}
      if (k==='delete' || k==='backspace') {clear('contents'); return handled();}
      if (ctrl && ['c','x','v'].includes(k)) return false;
      if (ctrl && k==='d') {fillDirection('Down'); return handled();}
      if (ctrl && k==='r') {fillDirection('Right'); return handled();}
      if (ctrl && ['b','i','u'].includes(k)) {toggleStyle({b:'bold',i:'italic',u:'underline'}[k]); return handled();}
      if (ctrl && ['f','h','g'].includes(k)) {k==='g'?nameBox.focus():findDialog(k==='h'); return handled();}
      if (!ctrl && !e.altKey && raw.length===1) {beginEdit('cell',raw,'Enter'); return handled();}
      return false;
    }
    function sheetStep(delta) {
      const list=book().sheets, i=list.indexOf(sheet())+delta;
      if (list[i]) activate(list[i].id);
    }

    function translate(raw,from,to) {
      if (!raw.startsWith('=')) return raw;
      const a=ordinal(from),z=ordinal(to);
      return raw.replace(refPattern,(part,quoted,tab,colAbs,col,rowAbs,row,offset)=>{
        if (quoted || /[\w.]/.test(raw[offset-1] ?? '')) return part;
        const nextC=col.toUpperCase().charCodeAt(0)-65+(colAbs?0:z.c-a.c), nextR=Number(row)-1+(rowAbs?0:z.r-a.r);
        if (nextC<0 || nextC>=model.cols || nextR<0 || nextR>=model.rows) return '#REF!';
        return `${tab??''}${colAbs}${String.fromCharCode(65+nextC)}${rowAbs}${nextR+1}`;
      });
    }
    function clear(what) {
      if (sheet().draft) return;
      const addresses=selected();
      mutate(`Clear ${what==='contents'?'Contents':what==='formats'?'Formats':'All'}`,s=>{
        if (what!=='formats') for (const ref of addresses) model.validate('',ref);
        for (const ref of addresses) if (s.cells[ref]) {
          if (what==='all') delete s.cells[ref];
          else if (what==='contents') s.cells[ref].raw='';
          else {
            const {merge,coveredBy}=s.cells[ref].style;
            s.cells[ref].style={...(merge?{merge}:{}),...(coveredBy?{coveredBy}:{})};
          }
        }
      });
    }
    function clipboardText(data) { return data.rows.map(row=>row.map(c=>c.raw).join('\t')).join('\n'); }
    function copy(cut=false,event) {
      if (sheet().draft) return;
      try {
        const s=sheet(), refs=selected(), {top,left,bottom,right}=rectangle();
        if (cut) guard();
        officeClipboard={sheet:s,book:book(),refs,cut,rows:Array.from({length:bottom-top+1},(_,r)=>Array.from({length:right-left+1},(_,c)=>{
          const ref=model.address(top+r,left+c), source=s.cells[ref];
          const {merge,coveredBy,...style}=source?.style ?? {};
          const result=model.value(ref,s);
          const value=typeof result==='string' && /^[=']/.test(result)?`'${result}`:String(result ?? '');
          return {ref,raw:source?.raw ?? '',value,style:structuredClone(style)};
        }))};
        const text=clipboardText(officeClipboard);
        if (event?.clipboardData) {event.preventDefault(); event.clipboardData.setData('text/plain',text);}
        else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(()=>say('Range is available to Paste inside Cell Book. Press Ctrl+C with the grid focused to copy to the system clipboard.'));
        paintMarks(); say(`${cut?'Cut':'Copied'} ${refs.length} ${refs.length===1?'cell':'cells'}`);
      } catch (e) {sayError(e);}
    }
    function pasteData(data,kind='all') {
      if (sheet().draft) return;
      const base=ordinal(active()), rows=data.rows;
      if (!rows.length || rows.some(r=>base.c+r.length>model.cols) || base.r+rows.length>model.rows) {sayError(new Error('Paste exceeds the worksheet boundary.')); return;}
      const writes=[];
      rows.forEach((line,r)=>line.forEach((src,c)=>{
        const addr=model.address(base.r+r,base.c+c), raw=kind==='values' && src.ref?src.value:src.ref&&!data.cut?translate(src.raw,src.ref,addr):src.raw;
        writes.push({addr,raw,style:src.style,src});
      }));
      const cut=data.cut && kind==='all' && data.book===book();
      mutate(`Paste${kind==='all'?'':kind==='values'?' Values':' Formats'}`,s=>{
        if (kind!=='formats') for (const w of writes) model.validate(w.raw,w.addr);
        if (cut) {
          if (data.sheet.protected) ownError('The source worksheet is protected.');
          for (const {src:{ref}} of writes) if (data.sheet.cells[ref]) delete data.sheet.cells[ref];
        }
        for (const {addr,raw,style} of writes) setRaw(s,addr,kind==='formats'?model.read(addr):raw,kind==='values'?undefined:style);
        if (cut) officeClipboard=null;
      });
    }
    const externalClipboard=text=>({rows:textRows(text).map(row=>row.map(raw=>({raw})))});
    function paste(kind='all') {
      if (officeClipboard) {pasteData(officeClipboard,kind); return;}
      if (kind==='formats') return;
      const s=sheet(), ref=active();
      const manual=()=>{
        if (sheet()!==s || active()!==ref) return;
        const input=label(make('textarea','ws-field'),'Tab-separated clipboard contents'); input.rows=7;
        const box=dialog('Paste',input,'Cancel',null,[button('Paste',()=>{const data=externalClipboard(input.value); box.close(); pasteData(data,kind);})]); input.focus();
      };
      if (!navigator.clipboard?.readText) {manual(); return;}
      navigator.clipboard.readText().then(text=>{if(sheet()===s && active()===ref) pasteData(externalClipboard(text),kind);},manual);
    }
    grid.addEventListener('copy',e=>{if (!e.target.closest('textarea,input')) copy(false,e);});
    grid.addEventListener('cut',e=>{if (!e.target.closest('textarea,input')) copy(true,e);});
    grid.addEventListener('paste',e=>{
      if (sheet().draft || e.target.closest('textarea,input') || !e.clipboardData) return;
      e.preventDefault(); const text=e.clipboardData.getData('text/plain');
      pasteData(officeClipboard && clipboardText(officeClipboard)===text?officeClipboard:externalClipboard(text));
    });
    function fillDirection(dir) {
      try {
        const {top,left,bottom,right}=rectangle();
        const vertical=dir==='Down'||dir==='Up', reverse=dir==='Up'||dir==='Left';
        const source=vertical?{top:reverse?bottom:top,bottom:reverse?bottom:top,left,right}:{top,bottom,left:reverse?right:left,right:reverse?right:left};
        applyFill(source,{top,left,bottom,right},vertical,false,'Copy Cells');
      } catch (e) {sayError(e);}
    }
    function dragFill(ref) {
      try {
        const seed=rectangle(), p=ordinal(ref);
        const x=Math.max(seed.left-p.c,0,p.c-seed.right),y=Math.max(seed.top-p.r,0,p.r-seed.bottom);
        if (x===0 && y===0) {paintMarks(); return;}
        const vertical=y>=x;
        const dest=vertical?{...seed,top:Math.min(seed.top,p.r),bottom:Math.max(seed.bottom,p.r)}:{...seed,left:Math.min(seed.left,p.c),right:Math.max(seed.right,p.c)};
        applyFill(seed,dest,vertical,true,'Auto');
      } catch (e) {sayError(e);}
    }
    function applyFill(seed,dest,vertical,offer,choice,original) {
      const s=sheet(), snapshots=new Map(), seeds=new Map();
      for (let r=seed.top;r<=seed.bottom;r++) for (let c=seed.left;c<=seed.right;c++) {
        const addr=model.address(r,c); seeds.set(addr,s.cells[addr] ?? {raw:'',style:{}});
      }
      const seedSize=vertical?seed.bottom-seed.top+1:seed.right-seed.left+1;
      const fit=(n,m)=>((n%m)+m)%m;
      const assignments=[];
      for (let r=dest.top;r<=dest.bottom;r++) for (let c=dest.left;c<=dest.right;c++) {
        const addr=model.address(r,c); if (seeds.has(addr)) continue;
        const rr=vertical?seed.top+fit(r-seed.top,seedSize):r, cc=vertical?c:seed.left+fit(c-seed.left,seedSize);
        const from=model.address(rr,cc), base=seeds.get(from), old=original?original.get(addr):s.cells[addr];
        snapshots.set(addr,old);
        const getRaw=i=>seeds.get(model.address(vertical?seed.top+i:r,vertical?c:seed.left+i))?.raw ?? '';
        const values=Array.from({length:seedSize},(_,i)=>Number(getRaw(i)));
        const slope=values[1]-values[0];
        const series=seedSize>1 && values.every((n,i)=>getRaw(i) && Number.isFinite(n) && Math.abs(n-(values[0]+slope*i))<1e-9);
        const raw=choice==='Fill Formatting Only'?old?.raw ?? '':(choice==='Auto'&&series||choice==='Fill Series'&&(series||seedSize===1&&getRaw(0)&&Number.isFinite(values[0])))?String(values[0]+(series?slope:1)*(vertical?r-seed.top:c-seed.left)):translate(base.raw,from,addr);
        assignments.push({addr,raw,style:choice==='Fill Without Formatting'?old?.style ?? {}:base.style});
      }
      if (!assignments.length) return;
      try {
        guard(); for (const {addr,raw} of assignments) model.validate(raw,addr);
        const prior=book().version;
        const outcome=model.change('Auto Fill',tab=>assignments.forEach(({addr,raw,style})=>setRaw(tab,addr,raw,style)));
        if (prior!==book().version) hideTrace();
        selectRange(model.address(dest.top,dest.left),model.address(dest.bottom,dest.right),{refresh:false});
        if (offer) ui().lastFill={seed,dest,vertical,snapshots,version:book().version,entry:outcome?book().undo.at(-1):null};
        else ui().lastFill=null;
        api.refresh(); focusGrid();
      } catch(e) {sayError(e);}
    }
    function fillOptions(anchor) {
      const op=ui().lastFill; if (!op || op.version!==book().version) return;
      popup(anchor,['Copy Cells','Fill Series','Fill Formatting Only','Fill Without Formatting'].map(n=>[n,()=>{
        if (op.version!==book().version) return;
        const b=book(), old=b.undo.at(-1), count=b.undo.length;
        applyFill(op.seed,op.dest,op.vertical,false,n,op.snapshots);
        if (b.undo.length===count+1 && old===op.entry) {
          const next=b.undo.pop(); b.undo.pop(); b.undo.push({...next,before:old.before,version:old.version});
        }
      }]));
    }
    function changeStyle(patch) { if (!sheet().draft) update(()=>model.format(selected(),patch)); }
    function commonStyle(key) {
      const s=sheet(), list=selected(), first=s.cells[list[0]]?.style?.[key] ?? '';
      return list.every(ref=>(s.cells[ref]?.style?.[key] ?? '')===first)?first:null;
    }
    function toggleStyle(key) { if (!notEditable()) changeStyle({[key]:commonStyle(key)!==true}); }
    function formatSelect(name,values,value,action,disabled=false) {
      const select=label(make('select','ws-ribbon-select'),name);
      select.title=name; select.disabled=disabled;
      const current=String(value ?? '');
      if (!values.includes(current)) {const o=make('option',null,current || '—'); o.value=current; select.append(o);}
      for (const v of values) {const o=make('option',null,v); o.value=v; select.append(o);}
      select.value=value==null?'':String(value);
      select.addEventListener('change',()=>{if (select.value) action(select.value);}); return select;
    }
    function applyNumber(name) { changeStyle({number:name,decimals:null}); }
    function decimals(delta) {
      const raw=sheet().cells[active()]?.style.decimals;
      const format=numericFormat();
      const n=raw ?? (format==='Percentage'||format==='General'?0:2);
      changeStyle({decimals:Math.max(0,Math.min(12,n+delta))});
    }
    function colorMenu(anchor,key) {
      const colors=[['Automatic',''],['Black','#252525'],['White','#ffffff'],['Gray','#e8eaeb'],['Light green','#e2f0d9'],['Green','#107c41'],['Light blue','#ddebf7'],['Blue','#1665b8'],['Yellow','#fff2cc'],['Orange','#f8cbad'],['Red','#c00000']];
      popup(anchor,colors.map(([name,value])=>[`${value===commonStyle(key)?'✓  ':''}${name}`,()=>changeStyle({[key]:value})]));
    }
    function formatDialog() {
      if (notEditable()) {say('Finish editing or unprotect the worksheet to change formats.'); return;}
      const body=make('div','ws-format-dialog'), nav=make('div','ws-dialog-tabs'), form=make('div','ws-dialog-form');
      const preset={...sheet().cells[active()]?.style}, patch={};
      const tabs=['Number','Alignment','Font','Border','Fill'];
      const wrap=(title,input)=>{const l=make('label','ws-form-row'); l.append(title,input); form.append(l); return input;};
      const select=(title,key,options,defaultValue)=>wrap(title,formatSelect(title,options,String(patch[key]??preset[key]??defaultValue),v=>{patch[key]=v;}));
      const on=(title,key)=>{
        const input=field(title,'','checkbox'); input.checked=Boolean(patch[key]??preset[key]); input.addEventListener('change',()=>patch[key]=input.checked); wrap(title,input);
      };
      function section(name) {
        for (const b of nav.children) toggle(b,b.textContent===name);
        form.replaceChildren();
        if (name==='Number') {
          select('Category','number',numberFormats,numericFormat());
          const n=wrap('Decimal places',field('Decimal places',patch.decimals??preset.decimals??2,'number')); n.min=0; n.max=12;
          n.addEventListener('input',()=>patch.decimals=Math.max(0,Math.min(12,Number(n.value))));
          form.append(make('p','ws-format-example',`Current display: ${model.display(active()) || '(blank)'}`));
        } else if (name==='Alignment') {
          select('Horizontal','align',['left','center','right'],'left'); select('Vertical','vertical',['top','middle','bottom'],'middle'); on('Wrap text','wrap');
        } else if (name==='Font') {
          select('Font','font',['Aptos','Arial','Calibri','Consolas','Segoe UI','Times New Roman'],'Aptos'); select('Size','fontSize',['8','9','10','11','12','14','16','18','20','24','28'],'11'); on('Bold','bold'); on('Italic','italic'); on('Underline','underline');
        } else if (name==='Border') select('Border style','border',['None','all','bottom','top','left','right'],'None');
        else {const color=wrap('Background color',field('Background color',patch.fill||preset.fill||'#ffffff','color')); color.addEventListener('input',()=>patch.fill=color.value);}
      }
      nav.append(...tabs.map(name=>button(name,()=>section(name)))); body.append(nav,form); section('Number');
      const box=dialog('Format Cells',body,'Cancel',null,[button('OK',()=>{if (patch.border==='None') patch.border=''; box.close(); if (Object.keys(patch).length) changeStyle(patch);})]);
    }
    function mergeCells(kind) {
      let rect;
      try {rect=rectangle();} catch (e) {sayError(e); return;}
      const refs=selected(), {top,left,bottom,right}=rect, a=model.address(top,left), z=model.address(bottom,right);
      const run=()=>mutate(kind,s=>{
        if (kind==='Unmerge Cells') {
          const roots=new Set(refs.map(ref=>s.cells[ref]?.style.coveredBy ?? ref));
          for (const base of roots) {
            const data=s.cells[base]; if (!data?.style.merge) continue;
            const [from,to]=data.style.merge.split(':');
            for (const ref of model.range(from,to)) { const style=s.cells[ref]?.style; if (style) {delete style.merge; delete style.coveredBy;} }
          }
          return;
        }
        for (const ref of refs) if (s.cells[ref]?.style.merge || s.cells[ref]?.style.coveredBy) ownError('Unmerge overlapping cells before merging this range.');
        for (const ref of refs) {
          const data=s.cells[ref] ?? {raw:'',style:{}};
          const style={...data.style,...(ref===a?{merge:referenceFor(a,z),...(kind==='Merge & Center'?{align:'center'}:{})}:{coveredBy:a})};
          setRaw(s,ref,ref===a?data.raw:'',style);
        }
      });
      if (kind!=='Unmerge Cells' && refs.length<2) return;
      if (kind!=='Unmerge Cells' && refs.some(ref=>ref!==a && model.read(ref)!=='')) confirm('Merge Cells','Merging keeps only the upper-left cell’s value.',run); else run();
    }
    function conditionalDialog() {
      const operator=formatSelect('Rule',['Greater Than','Less Than'],'Greater Than',()=>{});
      const value=field('Threshold','0','number'), color=field('Cell fill','#ffc7ce','color');
      const body=make('div','ws-dialog-form');
      for (const [name,input] of [['Rule',operator],['Threshold',value],['Cell fill',color]]) {const row=make('label','ws-form-row'); row.append(name,input); body.append(row);}
      const msg=make('p','ws-dialog-error'); body.append(msg);
      const box=dialog('Conditional Formatting',body,'Cancel',null,[button('OK',()=>{
        const amount=Number(value.value); if (value.value==='' || !Number.isFinite(amount)) {msg.textContent='Enter a numerical threshold.'; return;}
        const addresses=selected(); box.close(); mutate('Conditional Formatting',s=>{
          const rule={addresses,operator:operator.value==='Less Than'?'lt':'gt',value:amount,fill:color.value};
          (s.conditionalFormats ??= []).push(rule);
        });
      })]);
    }
    function shiftCells(action) {
      const body=make('div','ws-dialog-form');
      const options=[action==='Insert'?'Shift cells right':'Shift cells left',action==='Insert'?'Shift cells down':'Shift cells up','Entire row','Entire column'];
      const input=formatSelect('Scope',options,options[0],()=>{}); body.append(input);
      const box=dialog(`${action} Cells`,body,'Cancel',null,[button('OK',()=>{
        box.close(); applyShift(action,options.indexOf(input.value));
      })]);
    }
    function applyShift(action,kind) {
      let area;
      try {area=rectangle();} catch(e) {sayError(e);return;}
      const {top,left,bottom,right}=area, inserting=action==='Insert', vertical=kind===1||kind===2, whole=kind>=2;
      const lo=vertical?top:left, hi=vertical?bottom:right, count=hi-lo+1;
      const max=vertical?model.rows:model.cols;
      const mapRef=ref=>{
        const {r,c}=ordinal(ref), index=vertical?r:c, cross=vertical?c:r;
        if ((!whole && (cross<(vertical?left:top)||cross>(vertical?right:bottom))) || index<lo) return ref;
        if (!inserting && index<=hi) return null;
        const n=index+(inserting?count:-count);
        return n>=max?null:vertical?model.address(n,c):model.address(r,n);
      };
      mutate(`${action} ${kind===2?'Rows':kind===3?'Columns':'Cells'}`,(s,b)=>{
        if (inserting && Object.entries(s.cells).some(([a,c])=>mapRef(a)==null&&(c.raw!==''||Object.keys(c.style).length))) ownError('This would move a cell beyond the worksheet boundary.');
        if (Object.values(s.cells).some(c=>c.style.merge || c.style.coveredBy)) ownError('Unmerge cells before shifting this worksheet.');
        s.cells=Object.fromEntries(Object.entries(s.cells).flatMap(([ref,cell])=>{const to=mapRef(ref);return to?[[to,cell]]:[];}));
        for (const tab of b.sheets) for (const cell of Object.values(tab.cells)) if (cell.raw.startsWith('=')) {
          const text=cell.raw;
          cell.raw=text.replace(refPattern,(part,quoted,prefix,ca,col,ra,row,offset)=>{
            if (quoted || /[\w.]/.test(text[offset-1] ?? '')) return part;
            const target=prefix?.slice(0,-1).replace(/^'|'$/g,'');
            if (target ? target.toLowerCase()!==s.name.toLowerCase() : tab!==s) return part;
            const ref=col.toUpperCase()+row; if (!model.valid(ref)) return part;
            const mapped=mapRef(ref); if (!mapped) return '#REF!';
            return `${prefix??''}${ca}${mapped[0]}${ra}${mapped.slice(1)}`;
          });
        }
      });
    }
    function findDialog(replacing=false) {
      const text=field('Find what'), replacement=field('Replace with');
      const scope=formatSelect('Within',['Sheet','Workbook','Selection'],'Sheet',()=>{});
      const match=field('Match case','','checkbox');
      const form=make('div','ws-dialog-form');
      const fields=[['Find what',text],...(replacing?[['Replace with',replacement]]:[]),['Within',scope],['Match case',match]];
      for (const [name,input] of fields) {const row=make('label','ws-form-row'); row.append(name,input); form.append(row);}
      const info=make('p','ws-find-info'); info.setAttribute('role','status'); form.append(info);
      let matchAt=-1, lastQuery='', current=null, result=null;
      const query=()=>{
        if (!text.value) return [];
        const needle=match.checked?text.value:text.value.toLowerCase();
        const tabs=scope.value==='Workbook'?book().sheets:[sheet()];
        return tabs.flatMap(s=>(scope.value==='Selection'?selected():Object.keys(s.cells)).filter(ref=>{
          const raw=model.read(ref,s), value=model.display(ref,s), haystack=replacing?raw:`${raw}\n${value}`;
          return (match.checked?haystack:haystack.toLowerCase()).includes(needle);
        }).map(ref=>({s,ref})));
      };
      const next=()=>{
        const results=query(), id=JSON.stringify([text.value,scope.value,match.checked]);
        if (lastQuery!==id) {lastQuery=id;matchAt=-1;}
        current=results.length?results[(++matchAt)%results.length]:null; result=current;
        info.textContent=current?`${current.s.name}!${current.ref}: ${model.display(current.ref,current.s)}`:'No matching cells.';
      };
      const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const replace=(all)=>{
        if (notEditable()) {info.textContent='Finish editing or unprotect the worksheet before replacing.';return;}
        const matches=all?query():current?[current]:[];
        if (!matches.length || !text.value) {info.textContent='No matching cells.';return;}
        const re=new RegExp(escaped(text.value),match.checked?'g':'gi'), origin=sheet().id;
        const writes=matches.map(({s,ref})=>({s,ref,raw:model.read(ref,s).replace(re,()=>replacement.value)}));
        try {
          for (const {s,ref,raw} of writes) {model.activateSheet(s.id); model.validate(raw,ref);}
          model.activateSheet(origin); model.change(all?'Replace All':'Replace',()=>writes.forEach(({s,ref,raw})=>setRaw(s,ref,raw)));
          hideTrace(); api.refresh(); info.textContent=`Replaced ${writes.length} ${writes.length===1?'cell':'cells'}.`; current=null; matchAt=-1;
        } catch(e) {model.activateSheet(origin); info.textContent=e.message;}
      };
      const extras=[button('Find Next',next),button('Go to Result',()=>{if (result) box.close('result');})];
      if (replacing) extras.push(button('Replace',()=>replace(false)),button('Replace All',()=>replace(true)));
      const box=dialog(replacing?'Find and Replace':'Find',form,'Close',()=>{if (box.returnValue==='result' && result) selectAndReveal(result.ref,result.s.id); else focusGrid();},extras);
      text.addEventListener('keydown',e=>{if (e.key==='Enter') {e.preventDefault();next();}}); text.focus();
    }

    function autoSum(fn='SUM') {
      if (notEditable()) return;
      const ref=active(), {r,c}=ordinal(ref); const usable=a=>typeof model.value(a)==='number';
      let step=r>0 && usable(model.address(r-1,c))?[-1,0]:c>0 && usable(model.address(r,c-1))?[0,-1]:null;
      let a,z;
      if (step) {
        z=model.address(r+step[0],c+step[1]); a=z;
        while (visibleNeighbor(a,...step)!==a && usable(visibleNeighbor(a,...step))) a=visibleNeighbor(a,...step);
      }
      const arg=a?referenceFor(a,z):'';
      beginEdit('cell',`=${fn}(${arg})`,'Enter');
      const d=sheet().draft; if (!d) return;
      d.start=fn.length+2; d.end=d.start+arg.length;
      if (a) d.reference={anchor:a,focus:z};
      d.pointSpan={base:d.text,start:d.start,end:d.end}; d.returnMode='Edit'; d.mode='Point';
      paintMarks(); paintStatus(); restore();
    }
    function openFunction(name) {
      recentFunctions=[name,...recentFunctions.filter(n=>n!==name)].slice(0,8);
      if (sheet().draft) cancelEdit();
      beginEdit('bar',`=${name}()`,'Edit');
      const d=sheet().draft; if (d) {d.start=d.end=name.length+2; restore();}
    }
    function functionDialog() {
      if (notEditable()) return;
      const search=field('Search for a function');
      const list=label(make('select','ws-function-list'),'Select a function'); list.size=7;
      const desc=make('p','ws-formula-syntax');
      function populate(){
        const query=search.value.trim().toUpperCase(), filtered=Object.keys(fnSyntax).filter(n=>n.includes(query));
        list.replaceChildren(...filtered.map(n=>{const o=make('option',null,n); o.value=n; return o;}));
        if (filtered.length) list.selectedIndex=0;
        describe();
      }
      function describe(){desc.textContent=list.value?`${list.value}(${fnSyntax[list.value]})`:'No supported function matches the search.';}
      const body=make('div','ws-dialog-form'); body.append(search,list,desc); populate();
      search.addEventListener('input',populate); list.addEventListener('change',describe);
      const run=()=>{if (list.value) {picked=list.value; box.close();}};
      let picked='';
      const box=dialog('Insert Function',body,'Cancel',()=>{if (picked) openFunction(picked); else formula.focus();},[button('OK',run)]);
      list.addEventListener('dblclick',run); search.focus();
    }
    function showFormulas() { ui().showFormulas=!ui().showFormulas; ui().renderValues=true; api.refresh(); }
    function recalculate(sheetOnly=false) { model.recalculate?.(sheetOnly?sheet():undefined); ui().renderValues=true; api.refresh(); say(sheetOnly?'Active sheet calculated':'Open workbooks calculated'); }
    function defineDialog(fromLabel=false) {
      const refs=selected();
      const target=fromLabel?refs.find(ref=>ref!==active()):active();
      if (!target) {say('Select a label and at least one cell to name.');return;}
      const rangeRef=fromLabel?target:referenceFor(sheet().selection.anchor,sheet().selection.focus);
      const suggestion=fromLabel?model.read(active()).replace(/\W+/g,'_'):'';
      inputDialog('Define Name','Name',suggestion,name=>{model.defineName(name.trim(),rangeRef); api.refresh();});
    }
    function namesDialog() {
      const area=make('div','ws-dialog-form');
      const list=make('table','ws-name-table');
      const names=namedRanges();
      const header=make('tr'); ['Name','Refers To','Scope'].forEach(n=>header.append(make('th',null,n))); list.append(header);
      for (const def of names) {const row=make('tr'); [def.name,def.ref,book().sheets.find(s=>s.id===def.sheetId)?.name ?? 'Workbook'].forEach(n=>row.append(make('td',null,n))); list.append(row);}
      area.append(list); if (!names.length) area.append(make('p',null,'No names are defined in this workbook.'));
      const box=dialog('Name Manager',area,'Close',null,[button('New…',()=>{box.close();defineDialog();})]);
    }
    function useName(anchor) {
      const names=namedRanges();
      if (!names.length) {dialog('Use in Formula','Define a name before using it in a formula.');return;}
      popup(anchor,names.map(n=>[n.name,()=>{
        if (!sheet().draft) beginEdit('bar',`=${n.name}`);
        else {const d=sheet().draft; d.text=d.text.slice(0,d.start)+n.name+d.text.slice(d.end); d.start=d.end=d.start+n.name.length; mountEditor(); restore();}
      }]));
    }

    const sourceItems=(ref,s)=>model.dependencySources?.(ref,s) ?? model.precedents(ref,s).map(address=>({sheetId:s.id,address}));
    const coordKey=({sheetId,address})=>`${sheetId ?? '?'}!${address}`;
    const readable=p=>`${book().sheets.find(s=>s.id===p.sheetId)?.name ?? p.tab ?? 'Unavailable sheet'}!${p.address}`;
    function traceEdges(traceState) {
      if (!traceState.mode) return [];
      const s=sheet(), graph=new Map();
      if (traceState.mode==='Dependents') for (const tab of book().sheets) for (const addr of Object.keys(tab.cells)) {
        for (const source of sourceItems(addr,tab)) {
          const k=coordKey(source), list=graph.get(k) ?? [];
          list.push({sheetId:tab.id,address:addr}); graph.set(k,list);
        }
      }
      const edges=[], pairs=new Set(), visited=new Set();
      let frontier=[{sheetId:s.id,address:traceState.root}];
      for (let depth=0;depth<traceState.levels && frontier.length;depth++) {
        const next=[];
        for (const node of frontier) {
          const k=coordKey(node), tab=book().sheets.find(t=>t.id===node.sheetId);
          if (visited.has(k) || !tab) continue;
          visited.add(k);
          const peers=traceState.mode==='Precedents'?sourceItems(node.address,tab):graph.get(k) ?? [];
          for (const peer of peers) {
            const [source,dest]=traceState.mode==='Precedents'?[peer,node]:[node,peer], pair=`${coordKey(source)}>${coordKey(dest)}`;
            if (!pairs.has(pair)) {pairs.add(pair); edges.push({source,dest});}
            if (!visited.has(coordKey(peer))) next.push(peer);
          }
        }
        frontier=next;
      }
      return edges;
    }
    function trace(modeName) {
      const s=sheet(), prev=s.trace, root=active(), same=prev.mode===modeName && prev.root===root;
      const next={root,mode:modeName,levels:same?prev.levels+1:1};
      const edges=traceEdges(next);
      if (!edges.length || same && edges.length===(ui().traceEdges ?? traceEdges(prev)).length) {say(edges.length?'No further levels to trace':`No ${modeName.toLowerCase()} found for ${root}`); return;}
      s.trace=next; ui().traceEdges=edges;
      drawTrace(); api.ribbon(); say(`${modeName} for ${root}, level ${next.levels}`);
    }
    function removeArrows(direction) {
      const s=sheet(), current=s.trace;
      if (!current.mode || direction && current.mode!==direction) return;
      const keep=direction && current.levels>1;
      s.trace=keep?{...current,levels:current.levels-1}:{root:null,mode:null,levels:0};
      ui().traceEdges=keep?traceEdges(s.trace):[];
      drawTrace(); api.ribbon();
      say(keep?`${direction} for ${current.root}, level ${s.trace.levels}`:'Trace arrows removed');
    }
    function scheduleDrawing() {
      if (!scrollFrame) scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;drawTrace();positionObjects();});
    }
    function positionObjects() {
      if (!objects.childElementCount) return;
      objects.style.transform=`translate(${-viewport.scrollLeft}px,${-viewport.scrollTop}px)`;
      const view=viewport.getBoundingClientRect();
      for (const node of objects.children) {
        const object=objectByNode.get(node), target=object?.anchor ?? object?.at ?? object?.cell;
        const rect=nodes.get(typeof target==='string'?target:'')?.getBoundingClientRect();
        if (!rect) continue;
        node.style.left=`${rect.left-view.left+viewport.scrollLeft}px`;
        node.style.top=`${rect.top-view.top+viewport.scrollTop}px`;
        if (object.kind==='ink') node.style.transform=`scale(${sheet().view.zoom/100})`;
      }
    }
    function drawingElement(tag,attrs) {
      const n=document.createElementNS(svgNS,tag); for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v); return n;
    }
    function drawTrace() {
      const s=sheet(); drawing.replaceChildren(); if (!s?.trace.mode) return;
      const frame=primary.getBoundingClientRect(), maxX=viewport.clientWidth, maxY=viewport.clientHeight;
      const edges=ui().traceEdges ?? traceEdges(s.trace);
      const visible=p=>{
        if (p.sheetId!==s.id) return null;
        const n=nodes.get(p.address); if (!n || n.hidden || n.parentElement.hidden) return null;
        const b=n.getBoundingClientRect(), y=b.top-frame.top+b.height*.48;
        const startX=n.classList.contains('ws-frozen-col')?0:Number(grid.dataset.freezeWidth);
        const startY=n.classList.contains('ws-frozen-row')?0:Number(grid.dataset.freezeHeight);
        const left=Math.max(startX,b.left-frame.left), right=Math.min(maxX,b.right-frame.left);
        if (right-left<8 || y<Math.max(0,startY-.5) || y>=maxY) return null;
        const inset=right-left<80 ? 4 : 13;
        return {x:left+inset,y,half:b.height*.48};
      };
      for (const {source,dest} of edges) {
        let a=visible(source),z=visible(dest);
        if (!a && !z) continue;
        const offSheet=source.sheetId!==s.id || dest.sheetId!==s.id;
        const error=Boolean(errors[model.value(dest.address,book().sheets.find(t=>t.id===dest.sheetId))]);
        const color=offSheet?'var(--trace-other)':error?'var(--trace-error)':'var(--trace)';
        const substitute=near=>({x:Math.max(Number(grid.dataset.freezeWidth)+8,Math.min(maxX-8,near.x+35)),y:Math.max(Number(grid.dataset.freezeHeight)+8,Math.min(maxY-8,near.y-22))});
        const missing=!a||!z;
        const ghost=!a?substitute(z):!z?substitute(a):null;
        if (!a) a=ghost; if (!z) z=ghost;
        if (a.x===z.x && a.y===z.y) z={x:z.x+13,y:z.y-5};
        const elbow=!missing && a.x!==z.x && a.y!==z.y;
        const lane=elbow ? a.y+Math.sign(z.y-a.y)*a.half : a.y;
        const θ=elbow ? Math.sign(z.y-lane)*Math.PI/2 : Math.atan2(z.y-a.y,z.x-a.x), len=7;
        const bend=elbow ? ` V${lane} H${z.x}` : '';
        const path=`M${a.x} ${a.y}${bend} L${z.x} ${z.y} M${z.x-len*Math.cos(θ-.48)} ${z.y-len*Math.sin(θ-.48)} L${z.x} ${z.y} L${z.x-len*Math.cos(θ+.48)} ${z.y-len*Math.sin(θ+.48)}`;
        drawing.append(drawingElement('path',{d:path,stroke:color,'stroke-width':1.5,fill:'none',...(missing?{'stroke-dasharray':'4 3'}:{})}));
        if (!missing || ghost!==a) drawing.append(drawingElement('circle',{cx:a.x,cy:a.y,r:2.7,fill:color}));
        if (missing) {
          drawing.append(drawingElement('rect',{x:ghost.x-5,y:ghost.y-5,width:10,height:9,fill:'var(--ws-paper)',stroke:color}));
          drawing.append(drawingElement('path',{d:`M${ghost.x-5} ${ghost.y-2}h10 M${ghost.x-2} ${ghost.y-2}v6`,stroke:color,fill:'none'}));
        }
      }
    }
    function traceLinks(anchor) {
      const edges=ui().traceEdges ?? traceEdges(sheet().trace), unique=new Map();
      for (const {source,dest} of edges) for (const p of [source,dest]) if (p.address!==sheet().trace.root || p.sheetId!==sheet().id) unique.set(coordKey(p),p);
      popup(anchor,[...unique.values()].map(p=>{
        const tab=book().sheets.find(s=>s.id===p.sheetId);
        const value=tab ? model.display(p.address,tab) : '';
        return [value ? `${readable(p)}  ·  ${value}` : readable(p),()=>selectAndReveal(p.address,p.sheetId),!tab];
      }));
    }
    function checks() {
      const s=sheet(); return Object.keys(s.cells).filter(a=>s.cells[a].raw.startsWith('=') && errors[model.value(a,s)] && ui().ignored.get(a)!==s.cells[a].raw);
    }
    function showChecking() {
      ui().assist='errors'; ui().errorRef=checks().includes(active())?active():checks()[0]; paintAssist();
      if (ui().errorRef) {selectAndReveal(ui().errorRef); assist.querySelector('.ws-assist-close')?.focus();}
      else assist.querySelector('.ws-assist-close')?.focus();
    }
    function watchWindow() { ui().assist=ui().assist==='watch'?null:'watch'; paintAssist(); if (!assist.hidden) assist.querySelector('button')?.focus(); }
    function paintAssist() {
      const f=ui(), fill=f.lastFill?.version===book().version?f.lastFill:null;
      if (!f.assist && !fill) {assist.hidden=true; assist.replaceChildren(); return;}
      const prior=document.activeElement?.getAttribute('aria-label');
      const focusWas=assist.contains(document.activeElement);
      assist.hidden=false; assist.classList.toggle('ws-assist-fill',!f.assist);
      const contents=[];
      if (fill) {
        const b=button('Auto Fill Options',()=>fillOptions(b)); b.classList.add('ws-fill-options'); contents.push(b);
      }
      if (f.assist) {
        const close=button('Close worksheet pane',()=>{f.assist=null; paintAssist();focusGrid();},'×'); close.classList.add('ws-assist-close');
        const header=make('div','ws-assist-title',f.assist==='watch'?'Watch Window':'Error Checking'); header.append(close); contents.push(header);
        if (f.assist==='errors') {
          const list=checks(); const b=make('div','ws-assist-body');
          if (!list.length) b.append(make('p',null,'No unchecked formula errors on this worksheet.'));
          else {
            if (!list.includes(f.errorRef)) f.errorRef=list[0];
            const ref=f.errorRef, value=model.value(ref); b.append(make('p',null,`${sheet().name}!${ref}: ${value}  ${errors[value]}`));
            const move=step=>{f.errorRef=list[(list.indexOf(ref)+list.length+step)%list.length]; selectAndReveal(f.errorRef); paintAssist();};
            const commands=[['Edit in Formula Bar',()=>{selectAndReveal(ref); beginEdit('bar',model.read(ref));}],['Show Calculation Steps',()=>{selectAndReveal(ref); evaluate();}],['Ignore Error',()=>{f.ignored.set(ref,model.read(ref)); paintValues(); paintAssist();}],['Previous',()=>move(-1)],['Next',()=>move(1)]];
            const line=make('div','ws-assist-actions'); line.append(...commands.map(([n,a])=>button(n,a))); b.append(line);
          }
          contents.push(b);
        } else {
          const line=make('div','ws-assist-actions');
          line.append(button('Add Watch…',()=>{
            let initial=referenceFor(sheet().selection.anchor,sheet().selection.focus);
            inputDialog('Add Watch','Reference',initial,txt=>{
              const [a,z]=normalRef(txt).split(':'); if(!model.valid(a)||z&&!model.valid(z)) ownError('Enter a valid cell or range.');
              for (const address of model.range(a,z||a)) watches().set(coordKey({sheetId:sheet().id,address}),{sheetId:sheet().id,address});
              paintAssist();
            });
          }),button('Delete Watch',()=>{const field=assist.querySelector('input:checked'); if (field) {watches().delete(field.value); paintAssist();}}));
          const scroll=make('div','ws-watch-table'); const t=make('table');
          const head=make('tr'); ['','Book','Sheet','Name','Cell','Value','Formula'].forEach(v=>head.append(make('th',null,v))); t.append(head);
          for (const [id,p] of watches()) {
            const tab=book().sheets.find(s=>s.id===p.sheetId);
            const row=make('tr'), input=field(`Select watch ${readable(p)}`,id,'radio'); input.name='ws-watch-selection';
            const check=make('td'); check.append(input); row.append(check);
            for (const text of [book().title,tab?.name ?? '(unavailable)',namedRanges().find(n=>n.sheetId===p.sheetId&&n.ref===p.address)?.name ?? '']) row.append(make('td',null,text));
            const cell=make('td'); const go=button(p.address,()=>selectAndReveal(p.address,p.sheetId)); go.disabled=!tab; cell.append(go); row.append(cell);
            row.append(make('td',null,tab?model.display(p.address,tab):'—'),make('td',null,tab?model.read(p.address,tab):'—')); t.append(row);
          }
          scroll.append(t); contents.push(line,scroll);
        }
      }
      assist.replaceChildren(...contents);
      if (focusWas && prior) [...assist.querySelectorAll('button,input')].find(n=>n.getAttribute('aria-label')===prior)?.focus({preventScroll:true});
    }
    function evaluate() {
      const s=sheet(), start=active();
      const expression=model.read(start); if (!expression.startsWith('=')) {dialog('Evaluate Formula',`${s.name}!${start} does not contain a formula.`);return;}
      let frames=[{address:start,sheet:s,index:0}];
      const body=make('div','ws-evaluate'), addr=make('p'), preview=make('pre'), intermediate=make('p');
      const next=button('Evaluate',()=>{frames.at(-1).index++;refreshEvaluation();});
      const into=button('Step In',()=>{
        const f=frames.at(-1), sources=sourceItems(f.address,f.sheet);
        const candidates=sources.map(source=>({sheet:book().sheets.find(tab=>tab.id===source.sheetId),address:source.address,index:0})).filter(source=>source.sheet && model.read(source.address,source.sheet).startsWith('=') && !frames.some(old=>old.sheet===source.sheet && old.address===source.address));
        if (!candidates.length) return;
        if (candidates.length===1) {frames.push(candidates[0]);refreshEvaluation();}
        else popup(into,candidates.map(source=>[`${source.sheet.name}!${source.address}`,()=>{frames.push(source);refreshEvaluation();}]));
      });
      const out=button('Step Out',()=>{if (frames.length>1) {frames.pop();refreshEvaluation();}});
      function refreshEvaluation() {
        const f=frames.at(-1), raw=model.read(f.address,f.sheet), steps=model.evaluateSteps?.(f.address,f.sheet) ?? [{expression:raw,value:model.value(f.address,f.sheet)}];
        const step=f.index?steps[Math.min(f.index-1,steps.length-1)]:null;
        addr.textContent=`Reference: ${f.sheet.name}!${f.address}`;
        preview.textContent=step?.expression ?? raw;
        intermediate.textContent=step?.value!=null?`Result: ${String(step.value)}`:'Select Evaluate to calculate the next part.';
        next.disabled=f.index>=steps.length; out.disabled=frames.length===1;
        into.disabled=!sourceItems(f.address,f.sheet).some(p=>{const tab=book().sheets.find(t=>t.id===p.sheetId);return tab&&model.read(p.address,tab).startsWith('=')&&!frames.some(old=>old.sheet===tab&&old.address===p.address);});
      }
      refreshEvaluation(); body.append(addr,preview,intermediate);
      dialog('Evaluate Formula',body,'Close',null,[next,into,out]);
    }

    function rButton(name,action,options={}) {return api.button(name,action,options);}
    function menuButton(name,items,options={}) {
      const n=rButton(name,()=>popup(n,typeof items==='function'?items():items),options);
      n.setAttribute('aria-haspopup','menu'); return n;
    }
    const symbol=(name,icon,action,disabled,pressed)=>rButton(name,action,{icon,short:'',disabled,pressed});
    const ribbonRow=(...children)=>{const row=make('div','ws-ribbon-row'); row.append(...children); return row;};
    function denseGroup(name,children) {
      const group=api.group(name,children); group.classList.add('ws-dense-group'); return group;
    }
    function homeRibbon() {
      const off=notEditable(), editing=Boolean(sheet().draft);
      const h=(n,fn,o={})=>rButton(n,fn,{disabled:off,...o});
      const menu=(n,items,o={})=>menuButton(n,items,{disabled:off,...o});
      const small=(n,g,fn,pressed)=>symbol(n,g,fn,off,pressed);
      const large=(n,g,fn,options={})=>h(n,fn,{big:true,icon:g,...options});
      const currentFont=commonStyle('font'), size=commonStyle('fontSize');
      const number=commonStyle('number');
      const colorControl=(name,key,glyph)=>{
        const control=h(name,()=>colorMenu(control,key),{short:'',icon:glyph});
        control.setAttribute('aria-haspopup','menu'); return control;
      };
      const fontSize=formatSelect('Font Size',['8','9','10','11','12','14','15','16','18','20','24','28','32','36','48','72'],size===''?'11':size,v=>changeStyle({fontSize:Number(v)}),off);
      fontSize.classList.add('ws-font-size');
      const fonts=formatSelect('Font',['Aptos','Arial','Calibri','Consolas','Segoe UI','Times New Roman'],currentFont===''?'Aptos':currentFont,v=>changeStyle({font:v}),off);
      const fontDelta=delta=>changeStyle({fontSize:Math.max(8,Math.min(72,Number(size||11)+delta))});
      const aligned=(key,values,glyphs)=>values.map((v,i)=>small(`${v[0].toUpperCase()+v.slice(1)} Align`,glyphs[i],()=>changeStyle({[key]:v}),commonStyle(key)===v));
      const indent=delta=>changeStyle({indent:Math.min(12,Math.max(0,Number(commonStyle('indent')||0)+delta))});
      const borders=[['No Border',()=>changeStyle({border:''})],...['all','bottom','top','left','right'].map(n=>[`${n[0].toUpperCase()+n.slice(1)} Border`,()=>changeStyle({border:n})])];
      const pasteChoices=()=>[['Paste',()=>paste()],['Values',()=>paste('values')],['Formatting',()=>paste('formats'),!officeClipboard]];
      const orientation=[['Horizontal',()=>changeStyle({orientation:0})],['Angle Counterclockwise',()=>changeStyle({orientation:-45})],['Angle Clockwise',()=>changeStyle({orientation:45})]];
      const find=[['Find…',()=>findDialog()],['Replace…',()=>findDialog(true),off],['Go To…',()=>inputDialog('Go To','Reference',active(),nameTarget)],['Select Formulas',()=>selectSpecial('formulas')],['Select Constants',()=>selectSpecial('constants')]];
      return [
        denseGroup('Clipboard',[
          [large('Paste','▤',()=>paste(),{key:'V'}),menu('Paste Options',pasteChoices,{short:'',icon:'⌄',className:'ws-paste-options'})],
          [h('Cut',()=>copy(true),{icon:'✂',title:'Cut (Ctrl+X)'}),h('Copy',()=>copy(false),{icon:'▣',disabled:editing,title:'Copy (Ctrl+C)'}),h('Format Painter',()=>{paintStyle={style:{...sheet().cells[active()]?.style}};say('Select the cells to receive the copied format');},{short:'Painter',icon:'⚑'})]
        ]),
        denseGroup('Font',[[
          ribbonRow(fonts,fontSize,small('Increase Font Size','A↑',()=>fontDelta(1)),small('Decrease Font Size','A↓',()=>fontDelta(-1))),
          ribbonRow(...[['Bold','B','bold'],['Italic','𝑰','italic'],['Underline','U̲','underline']].map(([name,g,key])=>small(name,g,()=>toggleStyle(key),commonStyle(key)===true)),
            menu('Borders',borders,{short:'',icon:'▦'}),colorControl('Fill Color','fill','▨'),colorControl('Font Color','color','A̲'),small('Font dialog','↘',formatDialog))
        ]]),
        denseGroup('Alignment',[
          [ribbonRow(...aligned('vertical',['top','middle','bottom'],['⤒','≡','⤓']),menu('Orientation',orientation,{short:'',icon:'↗'})),
            ribbonRow(...aligned('align',['left','center','right'],['☰','≡','☷']),small('Decrease Indent','⇤',()=>indent(-1)),small('Increase Indent','⇥',()=>indent(1)))],
          [h('Wrap Text',()=>toggleStyle('wrap'),{icon:'↵',pressed:commonStyle('wrap')===true}),menu('Merge & Center',['Merge & Center','Merge Cells','Unmerge Cells'].map(n=>[n,()=>mergeCells(n)]),{icon:'⊞'})]
        ]),
        denseGroup('Number',[[
          formatSelect('Number Format',numberFormats,number===''?numericFormat():number,applyNumber,off),
          ribbonRow(small('Accounting Number Format','$',()=>applyNumber('Accounting')),small('Percent Style','%',()=>applyNumber('Percentage')),small('Comma Style',',',()=>applyNumber('Comma')),
            small('Increase Decimal','.00',()=>decimals(1)),small('Decrease Decimal','.0',()=>decimals(-1)),small('Format Cells','↘',formatDialog))
        ]]),
        denseGroup('Styles',[
          large('Conditional Formatting','▥',conditionalDialog),large('Format as Table','▦',()=>api.analysisUI.createTable(),{disabled:off||!api.analysisUI?.createTable}),
          menu('Cell Styles',[['Normal',()=>clear('formats')],['Heading',()=>changeStyle({bold:true,fill:'#e2e8e5',color:'#214a32'})],['Total',()=>changeStyle({bold:true,border:'top'})],['Good',()=>changeStyle({fill:'#e2f0d9',color:'#205329'})],['Bad',()=>changeStyle({fill:'#ffc7ce',color:'#9c0006'})]],{big:true,icon:'▧'})
        ]),
        denseGroup('Cells',[
          large('Insert','⊞',()=>shiftCells('Insert')),large('Delete','⊟',()=>shiftCells('Delete')),
          menu('Format',()=>[['Row Height…',()=>sizes('row')],['AutoFit Row Height',()=>sizes('row',true)],['Column Width…',()=>sizes('col')],['AutoFit Column Width',()=>sizes('col',true)],['Rename Sheet…',()=>sheetMenu(tabs.querySelector('[aria-selected=true]'),sheet(),'rename'),book().structureProtected]],{big:true,icon:'▤'})
        ]),
        denseGroup('Editing',[
          [h('AutoSum',()=>autoSum(),{icon:'∑',title:'AutoSum (Alt+=)'}),menu('Fill',['Down','Right','Up','Left'].map(n=>[n,()=>fillDirection(n)]),{icon:'↓'}),menu('Clear',[['Clear All',()=>clear('all')],['Clear Contents',()=>clear('contents')],['Clear Formats',()=>clear('formats')]],{icon:'⌫'})],
          large('Sort & Filter','⇅',()=>api.analysisUI.sortFilter(),{disabled:off||!api.analysisUI?.sortFilter}),
          menu('Find & Select',find,{big:true,icon:'⌕',disabled:editing})
        ])
      ].map(group=>{
        group.dataset.wsHomeGroup=group.querySelector('.ribbon-group-name').textContent;
        return group;
      });
    }
    function selectSpecial(kind) {
      const refs=Object.keys(sheet().cells).filter(a=>{const raw=model.read(a);return raw!=='' && raw.startsWith('=')===(kind==='formulas');});
      if (!refs.length) {say('No matching cells');return;}
      selectRange(refs[0],refs[0],{refresh:false});
      sheet().selection.ranges=refs.slice(1).map(a=>({anchor:a,focus:a})); paintSelection(); paintStatus(); focusGrid(); reveal(refs[0]);
    }
    function formulasRibbon() {
      const off=notEditable(), editing=Boolean(sheet().draft), calculation=model.calculation?.();
      const funcs=ns=>ns.map(n=>[fnSyntax[n]?`${n}  ·  ${fnSyntax[n]}`:`${n}()`,()=>openFunction(n)]);
      const categoryIcons=['$','◇','Aa','▦','⌕','√','▤'];
      const categories=Object.entries(fnGroups).map(([name,ns],i)=>menuButton(name,()=>funcs(ns),{icon:categoryIcons[i],disabled:off}));
      const source=rButton('Trace Links',()=>traceLinks(source),{disabled:!sheet().trace.mode,icon:'↗'});
      const nameUse=rButton('Use in Formula',()=>useName(nameUse),{icon:'ƒx',disabled:!namedRanges().length});
      return [
        denseGroup('Function Library',[
          rButton('Insert Function',functionDialog,{big:true,icon:'ƒx',disabled:off}),
          [rButton('AutoSum',()=>autoSum(),{big:true,icon:'∑',disabled:off,title:'AutoSum (Alt+=)'}),menuButton('Sum Options',['SUM','AVERAGE','COUNT','MIN','MAX'].map(n=>[n,()=>autoSum(n)]),{short:'',icon:'⌄',className:'ws-paste-options',disabled:off})],
          menuButton('Recently Used',()=>funcs(recentFunctions),{big:true,icon:'◷',disabled:off||!recentFunctions.length}),categories.slice(0,3),categories.slice(3,6),categories.slice(6)
        ]),
        denseGroup('Defined Names',[rButton('Name Manager',namesDialog,{big:true,icon:'▤',disabled:editing}),[rButton('Define Name',()=>defineDialog(),{icon:'⊞',disabled:off}),nameUse,rButton('Create from Selection',()=>defineDialog(true),{short:'Create from Selection',icon:'⊟',disabled:off})]]),
        denseGroup('Formula Auditing',[
          [
            rButton('Trace Precedents',()=>trace('Precedents'),{icon:'↦',disabled:editing}),
            rButton('Trace Dependents',()=>trace('Dependents'),{icon:'⇥',disabled:editing}),
            ribbonRow(
              rButton('Remove Arrows',()=>removeArrows(),{icon:'×',disabled:!sheet().trace.mode}),
              menuButton('Remove Arrows Options',[
                ['Remove Precedent Arrows',()=>removeArrows('Precedents'),sheet().trace.mode!=='Precedents'],
                ['Remove Dependent Arrows',()=>removeArrows('Dependents'),sheet().trace.mode!=='Dependents']
              ],{short:'',icon:'⌄',disabled:!sheet().trace.mode})
            )
          ],
          [rButton('Show Formulas',showFormulas,{icon:'ƒx',disabled:editing,pressed:ui().showFormulas}),rButton('Error Checking',showChecking,{icon:'⚠',disabled:editing}),rButton('Evaluate Formula',evaluate,{icon:'⌕',disabled:editing})],
          [rButton('Watch Window',watchWindow,{big:true,icon:'▤',pressed:ui().assist==='watch',disabled:editing}),source]
        ]),
        denseGroup('Calculation',[menuButton('Calculation Options',[['Automatic',()=>update(()=>{model.calculation('Automatic'); recalculate();})],['Manual',()=>update(()=>model.calculation('Manual'))]],{big:true,icon:'▦',disabled:editing,title:`Calculation Options (${calculation})`}),[rButton('Calculate Now',()=>recalculate(),{icon:'⟳',disabled:editing,title:'Calculate Now (F9)'}),rButton('Calculate Sheet',()=>recalculate(true),{icon:'↻',disabled:editing,title:'Calculate Sheet (Shift+F9)'})]])
      ];
    }
    function ribbon(tab) {
      if (!sheet() || tab!=='Home' && tab!=='Formulas') return [];
      const groups=tab==='Home'?homeRibbon():formulasRibbon();
      const jump=menuButton(`${tab} ribbon groups`,()=>groups.map(group=>[
        group.querySelector('.ribbon-group-name').textContent,
        ()=>{
          elements.ribbon.scrollLeft+=group.getBoundingClientRect().left-elements.ribbon.getBoundingClientRect().left-jump.offsetWidth-8;
          group.querySelector('button:not(:disabled), select:not(:disabled)')?.focus({preventScroll:true});
        }
      ]),{icon:'☰',short:'',className:'ws-command-jump'});
      return [jump,...groups];
    }
    const mq=matchMedia('(max-width:599px)'); mq.addEventListener('change',()=>{if (sheet() && !api.state.fileView) render();});
    return {render,ribbon,key,restore,selectAndReveal,focusGrid,cancelEdit,commitEdit};
  };
})();
