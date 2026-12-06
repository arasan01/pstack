(() => {
  const M=window.ShelfModel, O=window.ShelfOrbit, A=window.ShelfArrange;
  const signs={undo:'↶',redo:'↷',front:'▤',top:'▥',orbit:'◇',save:'▣',send:'➤',paper:'▧',rules:'☷',analytics:'▥',product:'◈',log:'▤',close:'×',zoom:'⌖'};
  const icon=id=>`<i aria-hidden="true">${signs[id]}</i>`;
  const art={can:'M10 1H90L98 9V91L90 99H10L2 91V9Z',box:'M1 1H99V99H1Z',bottle:'M34 0H66V13L72 19 85 28 92 37 96 60 90 78 94 89 88 98H12L6 89 10 78 4 60 8 37 15 28 28 19 34 13Z'};
  (window.ShelfAreas||={}).editor=(root,ctx)=>{
    const f=M.fixture(ctx.params.fixtureId)||M.fixtures[0], id=f.id, doc=M.doc(id), ui=doc.ui;
    ui.cameras.orbit??=O.initialCamera();
    const esc=ctx.esc, labelShelf=s=>f.shelves.find(v=>v.id===s)?.name;
    const mm=M.decimal;
    const stock=p=>p.facings*p.rows;
    const article=()=>ui.draft&&M.product(ui.draft.base.sku);
    const next=()=>M.proposal(id);
    const hasDraft=()=>M.pendingPlacement(doc);
    const current=()=>doc.placements.find(p=>p.id===ui.selected);
    const base=()=>ui.draft?.base;
    const isOrbit=()=>ui.view==='orbit';
    const arranging=()=>!!ui.arrangement?.open;
    const panMode=()=>isOrbit()?!!ui.orbitPan:!!ui.pan;
    const groupPending=()=>M.pendingGroup(doc);
    const pendingMessage=verb=>`Apply or cancel the ${groupPending()?'group arrangement':'placement'} before ${verb}.`;
    const btn=(action,label,symbol='',extra='')=>`<button type="button" data-ed-act="${action}" data-ed-focus="act:${action}" ${extra}>${symbol?icon(symbol):''}${label?`<span>${label}</span>`:''}</button>`;
    const railButton=(action,label,short,symbol)=>btn(action,label,symbol,`aria-label="${label}" data-ed-short="${short}"`);
    if(ctx.params.sku){
      if(ctx.params.insert){
        if(!arranging()&&M.insert(id,ctx.params.sku)) {ui.view='top';ui.focus={key:'field:x'};ui.notice='New placement · Apply to add to shelf';}
        else ui.notice=arranging()?'Close Arrange before adding a product.':'The product cannot be added while archived or another placement is unresolved.';
      }else{
        const p=doc.placements.find(p=>p.sku===ctx.params.sku&&p.shelfId===ui.shelfId)||doc.placements.find(p=>p.sku===ctx.params.sku);
        if(!arranging()&&p&&M.select(id,p.id)) {ui.focus={key:`pick:${p.id}`};ui.notice='';}
      }
    }
    root.innerHTML=`<section class="ed-work" data-editor="${id}">
      <header class="ed-toolbar">
        <div class="ed-crumb"><button type="button" data-ed-act="store" data-ed-focus="act:store">${esc(M.stores.find(s=>s.id===f.storeId).name)}</button><span>/</span><b>${esc(f.name)}</b></div>
        <div class="ed-history">${btn('undo','','undo','aria-label="Undo" title="Undo · Ctrl/⌘ Z"')}${btn('redo','','redo','aria-label="Redo" title="Redo · Ctrl/⌘ Shift Z"')}</div>
        <div class="ed-commands">${btn('catalog','Products')}${btn('rules','','rules','aria-label="Layout rules" title="Layout rules"')}${btn('details','Details','','aria-label="Product layout settings"')}${btn('arbitrary','Arbitrary layout','','title="Switch between 1 mm and 10 mm pointer positioning"')}${btn('paper','Paper','paper')}${btn('send','Send for execution','send')}${btn('save','Save','save','class="ed-save"')}</div>
      </header>
      <div class="ed-body">
        <aside class="ed-catalog" aria-label="Planogram products">
          <header><b data-ed-count></b><label>Display <select data-ed-display data-ed-focus="display"><option value="all">All</option><option value="placed">Placed on planogram</option><option value="shelf">Current shelf</option></select></label></header>
          <input type="search" data-ed-search data-ed-focus="search" aria-label="Search products" placeholder="Search products…">
          <div class="ed-table"><table><thead><tr><th>Name</th><th>Article</th><th>Stock</th><th>Placed</th></tr></thead><tbody data-ed-rows></tbody></table></div>
          <div data-ed-summary class="ed-summary"></div>
          <footer>${btn('products-area','Open Products')}${btn('catalog-rules','Layout rules','rules')}</footer>
        </aside>
        <section class="ed-stage" aria-label="Planogram drawing">
          <div class="ed-viewbar">
            <div class="ed-views" role="group" aria-label="Projection">${btn('front','Front','front')}${btn('top','Top','top')}${btn('orbit','3D','orbit')}</div>
            ${btn('arrange','Arrange','','aria-controls="ed-arrange" aria-expanded="false"')}
            ${btn('pick-shelf','Pick from shelf','','aria-controls="ed-shelf-picker" aria-expanded="false" hidden')}
            <div class="ed-top-controls" data-ed-topctrl>
              ${btn('prev','↓','','aria-label="Lower shelf"')}<strong class="ed-shelf-title" data-ed-title></strong>${btn('next','↑','','aria-label="Higher shelf"')}${btn('front-close','','close','aria-label="Close top view"')}
            </div>
            <span class="ed-revision" data-ed-revision></span>
          </div>
          <div class="ed-orbit-controls" data-ed-orbit-controls role="group" aria-label="3D camera" hidden>
            ${btn('orbit-mode','Orbit mode','','title="Drag over packages to orbit instead of moving them"')}
            <div class="ed-orbit-directions">
              ${btn('orbit-left','←','','aria-label="Orbit left" title="Orbit left"')}${btn('orbit-right','→','','aria-label="Orbit right" title="Orbit right"')}${btn('orbit-up','↑','','aria-label="Tilt up" title="Tilt up"')}${btn('orbit-down','↓','','aria-label="Tilt down" title="Tilt down"')}
            </div>
            <span class="ed-orbit-hint" data-ed-orbit-hint></span>
          </div>
          <div class="ed-selection" data-ed-selection hidden><span data-ed-selected></span>${btn('highlight','Highlight SKU')}${btn('edit','Set up')}${btn('remove','Remove','','aria-label="Remove selected placement"')}${btn('clear','','close','aria-label="Clear selection"')}</div>
          <div class="ed-board">
            <svg data-ed-svg aria-label="Planogram fixture" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="ed-hatch" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V13" stroke="#b52516" stroke-width="4"/></pattern><linearGradient id="ed-shine"><stop stop-color="#000" stop-opacity=".32"/><stop offset=".18" stop-color="#fff" stop-opacity=".36"/><stop offset=".43" stop-color="#fff" stop-opacity=".03"/><stop offset=".86" stop-color="#fff" stop-opacity=".17"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs><g data-ed-scene></g><g data-ed-ghost aria-hidden="true"></g></svg>
          </div>
          <section class="ed-shelf-picker" id="ed-shelf-picker" aria-label="Pick from shelf" hidden>
            <header>
              <label>Shelf <select data-ed-pick-scope>${[...f.shelves].reverse().map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
              ${btn('close-shelf-picker','Close','','aria-label="Close shelf picker"')}
            </header>
            <p data-ed-pick-status role="status"></p>
            <ul data-ed-pick-choices></ul>
          </section>
          <form class="ed-placement" aria-label="Product layout settings" hidden>
            <div class="ed-offsets">
              <label>From left <small>mm</small><input name="x" inputmode="decimal" data-ed-focus="field:x" spellcheck="false" aria-describedby="ed-fit"></label>
              <label>From back <small>mm</small><input name="y" inputmode="decimal" data-ed-focus="field:y" spellcheck="false" aria-describedby="ed-fit"></label>
              <label>Facings<input name="facings" inputmode="numeric" data-ed-focus="field:facings" aria-describedby="ed-fit"></label>
              <label>Depth rows<input name="rows" inputmode="numeric" data-ed-focus="field:rows" aria-describedby="ed-fit"></label>
              <label class="ed-shelf-field">Shelf<select data-ed-focus="field:shelf" name="shelf">${f.shelves.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
              ${btn('turn','Turn 90°')}
              <button type="submit" data-ed-focus="apply">Apply</button>${btn('cancel','Cancel')}
            </div>
            <output id="ed-fit" aria-live="polite"></output>
          </form>
          <footer class="ed-bottom">
            <div class="ed-arrange-key" hidden><span>Current group</span><span>Proposed positions</span></div>
            <output data-ed-readout aria-live="polite"></output>
            <div class="ed-camera" role="group" aria-label="View controls">${btn('images','Photos')}${btn('dimensions','Dimensions')}${btn('pan','Pan mode')}${btn('reset','','zoom','title="Fit view" aria-label="Fit view"')}${btn('minus','−','','aria-label="Zoom out"')}<output data-ed-zoom></output>${btn('plus','+','','aria-label="Zoom in"')}</div>
          </footer>
          <aside class="ed-arrange" id="ed-arrange" aria-label="Arrange placements" hidden></aside>
        </section>
        <aside class="ed-rail" aria-label="Planogram tools">${railButton('product','Product information','Info','product')}${railButton('layout','Product layout','Layout','rules')}${railButton('analytics','Analytics','Use','analytics')}${railButton('log','Log','Log','log')}</aside>
        <section class="ed-tool" hidden aria-label="Planogram tool"><header><b data-ed-tool-title></b>${btn('close-tool','','close','aria-label="Close tool"')}</header><div data-ed-tool-body></div></section>
      </div>
      <dialog class="ed-dialog" aria-labelledby="ed-dialog-title"><h2 id="ed-dialog-title">Save before sending</h2><p>Only a saved planogram version can be sent for execution. Save revision <b data-ed-dialog-version></b> and continue?</p><menu>${btn('stay','Cancel')}${btn('save-send','Save and continue','save')}</menu></dialog>
    </section>`;
    const el=(selector)=>root.querySelector(selector), ed=el('.ed-work'), svg=el('[data-ed-svg]'), scene=el('[data-ed-scene]'), ghost=el('[data-ed-ghost]');
    const form=el('.ed-placement'), fit=el('#ed-fit'), dialog=el('.ed-dialog'), search=el('[data-ed-search]'), display=el('[data-ed-display]');
    const picker=el('#ed-shelf-picker'), pickerToggle=el('[data-ed-act="pick-shelf"]');
    const pickScope=el('[data-ed-pick-scope]'), pickChoices=el('[data-ed-pick-choices]'), pickStatus=el('[data-ed-pick-status]');
    const actions=name=>root.querySelectorAll(`[data-ed-act="${name}"]`);
    const input=name=>form.elements.namedItem(name);
    display.value=ui.display; search.value=ui.query;
    const compact=matchMedia('(max-width:680px)');
    let gesture=null, dialogOrigin=null, queued=false, projector, arrange, groupPreview=null;
    const clean=()=>{ if(queued) cancelAnimationFrame(queued); ed.remove(); };
    const r=(x,y,w,h,attributes='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${attributes}/>`;
    function captureFocus(e){
      const node=e?.target??document.activeElement;
      if (!ed.contains(node)||!node.dataset.edFocus||node.closest('dialog')) return;
      const focus={key:node.dataset.edFocus};
      if (typeof node.selectionStart==='number') { focus.start=node.selectionStart;focus.end=node.selectionEnd;focus.direction=node.selectionDirection; }
      ui.focus=focus;
    }
    function restoreFocus(focus=ui.focus){
      if(!focus)return;
      const node=Array.from(ed.querySelectorAll('[data-ed-focus]')).find(node=>node.dataset.edFocus===focus.key&&(!node.closest('.ed-catalog')||getComputedStyle(node.closest('.ed-catalog')).display!=='none'));
      if (!node||!node.getClientRects().length||node.disabled)return;
      node.focus({preventScroll:true});
      if (focus.start!==undefined) node.setSelectionRange(focus.start,focus.end,focus.direction);
    }
    const focusKey=key=>restoreFocus({key});
    function camera(){return ui.cameras[ui.view];}
    const frontShelves=M.frontShelves(f), highest=frontShelves.at(-1);
    const stackedHeight=highest.baseline+highest.height;
    const plinth=185;
    const baselineById=new Map(frontShelves.map(s=>[s.id,s.baseline]));
    const floor=shelfId=>plinth+baselineById.get(shelfId);
    function drawCamera(){
      const c=camera();
      if(isOrbit()){
        projector=O.projector(f,c);
        svg.setAttribute('viewBox',projector.viewBox);
      }else{
        const top=ui.view==='top';
        const width=(f.width+144)*100/c.zoom,height=(top?f.depth+158:stackedHeight+240)*100/c.zoom;
        const centerX=f.width/2+c.x, centerY=(top?f.depth/2:-stackedHeight/2-93)+c.y;
        svg.setAttribute('viewBox',`${centerX-width/2} ${centerY-height/2} ${width} ${height}`);
      }
      const zoom=el('[data-ed-zoom]'), value=`${c.zoom}%`;
      if(zoom.textContent!==value)zoom.textContent=value;
    }
    function pack(a,x,y,w,h,top){
      const outline=art[a.form]??art.box;
      const shape=top&&a.form==='bottle'?'M18 4H82L95 18V82L82 96H18L5 82V18Z':outline;
      if(!ui.images)return r(x+1,y+1,w-2,h-2,`fill="${esc(a.color)}" stroke="#fff" stroke-width="2"`);
      return `<g transform="translate(${x} ${y}) scale(${w/100} ${h/100})"><path d="${shape}" fill="${esc(a.color)}" stroke="#211f1a" stroke-width="2"/><path d="${shape}" fill="url(#ed-shine)"/>${a.form==='bottle'&&!top?'<path d="M33 2H67V13H33Z" fill="#252628"/><path d="M18 86H82" stroke="#fff" opacity=".5"/>':'<path d="M9 11H91M9 90H91" stroke="#fff" opacity=".55" stroke-width="2.5"/>'}<path d="M16 40H84V69H16Z" fill="#222937" opacity=".82"/><text x="50" y="61" text-anchor="middle" font-family="monospace" font-weight="700" font-size="22" fill="#fffdf5">${esc(a.code??a.id.slice(0,2).toUpperCase())}</text><path d="M20 74h60m-52 5h44" stroke="#fff" stroke-width="2" opacity=".68"/></g>`;
    }
    function renderedBounds(p){
      const z=M.footprint(p);
      return ui.view==='top'?{x:p.x,y:p.y,w:z.w,h:z.d,unit:z.unitWidth,depth:z.unitDepth}:{x:p.x,y:-floor(p.shelfId)-z.h,w:z.w,h:z.h,unit:z.unitWidth,depth:z.unitDepth};
    }
    function renderPlacement(p,interactive){
      const a=M.product(p.sku), b=renderedBounds(p), top=ui.view==='top';
      let packs='';
      for(let j=0;j<(top?p.rows:1);j++)for(let i=0;i<p.facings;i++){
        const x=b.x+i*b.unit,y=b.y+j*b.depth,h=top?b.depth:b.h;
        packs+=pack(a,x,y,b.unit,h,top);
        if(interactive) {
          if(top||!ui.images) packs+=r(x,y,b.unit,h,'class="ed-hit"');
          else packs+=`<path d="${art[a.form]??art.box}" transform="translate(${x} ${y}) scale(${b.unit/100} ${h/100})" class="ed-hit"/>`;
        }
      }
      const selected=p.id===ui.selected;
      const attrs=interactive?` class="ed-pack${selected?' selected':''}${ui.highlight===p.sku?' related':''}" data-ed-pick="${p.id}" data-ed-sku-geometry="${esc(p.sku)}" data-ed-focus="pick:${p.id}" tabindex="0" role="button" aria-pressed="${selected}" aria-label="${esc(a.name)}, ${esc(labelShelf(p.shelfId))}, ${mm(p.x)} millimetres from left, ${mm(p.y)} from back, ${p.facings} facings, ${p.rows} rows"`:'';
      return `<g${attrs}>${packs}${interactive?r(b.x,b.y,b.w,b.h,'class="ed-edge"')+r(b.x-4,b.y-4,b.w+8,b.h+8,'class="ed-focus-ring"'):''}</g>`;
    }
    function drawOrbitScene(){
      scene.innerHTML=O.scene(projector,doc.placements,{selected:ui.selected,highlight:ui.highlight,shelfId:ui.shelfId,esc,images:ui.images,dimensions:ui.dimensions});
    }
    function drawScene(){
      drawCamera();
      if(isOrbit()){
        drawOrbitScene();
        svg.setAttribute('aria-label',`3D view of ${f.name} — ${f.shelves.length} shelves`);
        return;
      }
      const top=ui.view==='top';
      let drawing='';
      if(top){
        drawing=r(0,0,f.width,f.depth,'class="ed-fixture"')+r(0,-20,f.width,20,'fill="#686a6c"');
        drawing+=`<text class="ed-svg-caption" x="0" y="-30">BACK</text><text class="ed-svg-caption" x="0" y="${f.depth+24}">FRONT</text>`;
        if(ui.dimensions)drawing+=`<path d="M0 ${f.depth+30}v8m0-4h${f.width}m0-4v8 M${f.width+9} 0h12m-6 0v${f.depth}m-6 0h12" class="ed-dimension"/><text class="ed-svg-caption" x="${f.width/2}" y="${f.depth+52}" text-anchor="middle">${f.width} mm</text><text class="ed-svg-caption" x="${f.width+26}" y="${f.depth/2}" writing-mode="vertical-rl">${f.depth} mm</text>`;
      }else{
        const h=stackedHeight+plinth;
        drawing=r(0,-h,f.width,h,'class="ed-fixture"')+r(0,-plinth,f.width,plinth,'fill="#67696b"');
        for(const s of frontShelves){
          const y=-(plinth+s.baseline);
          drawing+=r(0,y-2,f.width,10,'fill="#686a6c"');
          drawing+=`<g class="ed-shelf-number${s.id===ui.shelfId?' selected':''}" data-ed-shelf="${s.id}" data-ed-focus="shelf:${s.id}" tabindex="0" role="button" aria-label="Open top view of ${esc(s.name)}">${r(-51,y,50,56)}<text x="-26" y="${y+42}" text-anchor="middle" font-size="38">${s.id}</text></g>`;
        }
        if(ui.dimensions)drawing+=`<text class="ed-svg-caption" x="${f.width/2}" y="46" font-size="35" text-anchor="middle">${f.width} mm wide</text>`;
      }
      const visible=top?doc.placements.filter(p=>p.shelfId===ui.shelfId):[...doc.placements].sort((a,b)=>baselineById.get(a.shelfId)-baselineById.get(b.shelfId)||a.y+M.footprint(a).d-b.y-M.footprint(b).d);
      scene.innerHTML=drawing+visible.map(p=>renderPlacement(p,true)).join('');
      svg.setAttribute('aria-label',top?`Top view of ${labelShelf(ui.shelfId)} — ${f.width} × ${f.depth} millimetres`:`Front view of ${f.name} — ${f.shelves.length} shelves`);
    }
    function drawGroup(){
      const members=ui.arrangement.ids;
      const before=doc.placements.filter(p=>members.includes(p.id));
      const after=groupPreview?.changed?groupPreview.items:[];
      const invalid=after.length>0&&!groupPreview.ok;
      function outlines(items,beforeMove){
        if(!items.length)return '';
        if(isOrbit())return O.draft(projector,items,{invalid:!beforeMove&&invalid,outlineOnly:beforeMove,esc});
        return items.filter(p=>ui.view!=='top'||p.shelfId===ui.shelfId).map(p=>{
          const b=renderedBounds(p);
          return r(b.x,b.y,b.w,b.h,'class="ed-draft-outline"');
        }).join('');
      }
      ghost.innerHTML=`<g class="ed-group-before">${outlines(before,true)}</g><g class="ed-group-after${invalid?' invalid':''}">${outlines(after,false)}</g>`;
    }
    function drawDraft(proposal){
      if(arranging()){drawGroup();return;}
      const p=proposal?.p;
      if(!p||!proposal.changed||(ui.view==='top'&&p.shelfId!==ui.shelfId)) {ghost.replaceChildren();return;}
      if(isOrbit()){
        ghost.innerHTML=p.facings<=60&&p.rows<=60?O.draft(projector,[p],{invalid:proposal.errors.length>0,esc}):'';
        return;
      }
      const b=renderedBounds(p), bad=proposal.errors.length>0;
      const clipped=[];
      if(ui.view==='top'){
        for(const edge of proposal.overhang){
          const d=edge.mm;
          if(edge.side==='left')clipped.push(r(b.x,b.y,Math.min(d,b.w),b.h));
          if(edge.side==='right')clipped.push(r(Math.max(b.x,f.width),b.y,Math.min(d,b.w),b.h));
          if(edge.side==='back')clipped.push(r(b.x,b.y,b.w,Math.min(d,b.h)));
          if(edge.side==='front')clipped.push(r(b.x,Math.max(b.y,f.depth),b.w,Math.min(d,b.h)));
        }
        for(const hit of proposal.overlaps)clipped.push(r(hit.x,hit.y,hit.w,hit.d));
      }
      const offscreen=b.x+b.w < -70 || b.x>f.width+70 || (ui.view==='top'&&(b.y+b.h < -76 || b.y>f.depth+76));
      if(offscreen){ghost.replaceChildren();return;}
      const renderSafe=p.facings<=60&&p.rows<=60;
      ghost.innerHTML=`<g class="ed-draft${bad?' invalid':''}">${renderSafe?`<g opacity=".72">${renderPlacement(p,false)}</g>`:''}<g fill="url(#ed-hatch)">${clipped.join('')}</g>${r(b.x,b.y,b.w,b.h,'class="ed-draft-outline"')}</g>`;
    }
    function drawCatalog(){
      const q=ui.query.trim().toLowerCase(),list=doc.placements;
      const placed=new Map();
      for(const p of list){if(ui.display==='shelf'&&p.shelfId!==ui.shelfId)continue;placed.set(p.sku,(placed.get(p.sku)||0)+stock(p));}
      const groups=new Map();let count=0;
      for(const a of M.products){
        if(a.archived||(!placed.has(a.id)&&ui.display!=='all')||!`${a.name} ${a.brand} ${a.id}`.toLowerCase().includes(q))continue;
        if(!groups.has(a.brand))groups.set(a.brand,[]);
        groups.get(a.brand).push(a); count++;
      }
      el('[data-ed-count]').textContent=`Products: ${count}`;
      el('[data-ed-rows]').innerHTML=Array.from(groups,([key,items])=>{
        const open=ui.openGroups.includes(key)||!!q, brand=esc(key);
        return `<tr class="ed-group"><td colspan="4"><button type="button" data-ed-group="${brand}" data-ed-focus="brand:${brand}" aria-expanded="${open}">${open?'⌄':'›'} ${brand}</button></td></tr>`+(open?items.map(a=>`<tr class="${article()?.id===a.id?'selected':''}"><td><button type="button" title="${esc(a.name)}" data-ed-sku="${esc(a.id)}" data-ed-focus="sku:${esc(a.id)}" aria-pressed="${article()?.id===a.id}"><i style="background:${esc(a.color)}" aria-hidden="true"></i>${esc(a.name)}</button></td><td>${esc(a.id.toUpperCase())}</td><td>${a.stock??'—'}</td><td>${placed.get(a.id)??0}</td></tr>`).join(''):'');
      }).join('')||'<tr><td colspan="4">No matching products</td></tr>';
      const p=base(),a=article();
      el('[data-ed-summary]').innerHTML=a?`<div class="ed-swatch" style="background:${esc(a.color)}">${a.code}</div><div><b>${esc(a.name)}</b><br>Article ${esc(a.id.toUpperCase())} · ${a.width} × ${a.depth} × ${a.height} mm<br>${p?esc(labelShelf(p.shelfId)):''}</div>`:'';
    }
    function drawShelfChoices(){
      if(picker.hidden)return;
      const focused=pickChoices.contains(document.activeElement)?document.activeElement.dataset.edPickChoice:null;
      pickStatus.textContent='';
      const placements=doc.placements.filter(p=>p.shelfId===pickScope.value).sort((a,b)=>a.x-b.x||a.y-b.y||a.id.localeCompare(b.id));
      pickChoices.innerHTML=placements.map(p=>{
        const a=M.product(p.sku), selected=p.id===ui.selected;
        return `<li><button type="button" data-ed-pick-choice="${esc(p.id)}" aria-current="${selected}">
          <span><b>${esc(a.name)}</b><span class="ed-shelf-current">Selected</span></span>
          <small>Article ${esc(a.id.toUpperCase())} · ${esc(p.id)}<br>X ${mm(p.x)} mm · Depth ${mm(p.y)} mm</small>
        </button></li>`;
      }).join('')||'<li class="ed-shelf-empty">No placements on this shelf.</li>';
      if(focused){
        const row=pickChoices.querySelector(`[data-ed-pick-choice="${CSS.escape(focused)}"]`);
        (row??pickScope).focus();
      }
    }
    function setShelfPicker(open){
      picker.hidden=!open;
      pickerToggle.setAttribute('aria-expanded',open);
      if(open){
        pickScope.value=ui.shelfId;
        drawShelfChoices();
        pickScope.focus();
      }
    }
    function closeShelfPicker(){
      setShelfPicker(false);
      pickerToggle.focus();
    }
    function drawPlacement(){
      const d=ui.draft, p=next();
      form.hidden=!d||arranging();
      if(d){
        for(const [key,value] of Object.entries(d.raw)) if(input(key).value!==value)input(key).value=value;
        input('shelf').value=d.base.shelfId;
      }
      const pending=hasDraft(), issues=p?.errors||[];
      const status=!d?'':pending&&issues.length?`Not applied · ${issues.join(' · ')}`:p?.p? `${p.changed?'Preview · ':''}${p.p.facings} facings × ${p.p.rows} rows = ${stock(p.p)} units · ${mm(p.box.w)} × ${mm(p.box.d)} mm · Back clearance ${mm(p.clearance.back)} mm · Front clearance ${mm(p.clearance.front)} mm`:'';
      if(fit.textContent!==status)fit.textContent=status;
      fit.classList.toggle('invalid',pending&&issues.length>0);
      form.querySelector('[type=submit]').disabled=!p?.changed||issues.length>0;
      const can=el('[data-ed-act="cancel"]');can.disabled=!pending;
      drawDraft(p);
    }
    function drawChrome(){
      ed.dataset.view=ui.view;ed.dataset.catalog=ui.productsOpen;ed.dataset.hideCatalog=!!ui.hideCatalog;ed.dataset.pan=panMode();
      ed.dataset.orbitMode=!!ui.orbitMode;
      ed.dataset.arranging=arranging();
      el('.ed-arrange').hidden=!arranging();
      const key=el('.ed-arrange-key');
      const invalidGroup=groupPending()&&groupPreview?.ok===false;
      key.hidden=!arranging();
      key.classList.toggle('invalid',invalidGroup);
      const proposalLabel=invalidGroup?'Rejected positions':'Proposed positions';
      if(key.lastElementChild.textContent!==proposalLabel)key.lastElementChild.textContent=proposalLabel;
      el('[data-ed-act="arrange"]').setAttribute('aria-expanded',arranging());
      el('[data-ed-act="arrange"]').disabled=!arranging()&&hasDraft();
      el('[data-ed-orbit-controls]').hidden=!isOrbit();
      pickerToggle.hidden=!isOrbit();
      if(!isOrbit()&&!picker.hidden)setShelfPicker(false);
      if(isOrbit()){
        const hint=el('[data-ed-orbit-hint]');
        const text=panMode()?'Drag to pan · Turn off Pan mode to pick':ui.orbitMode?'Drag anywhere to orbit · Turn off Orbit mode to pick':arranging()?'Drag empty space to orbit · Check placements in Arrange':'Drag empty space to orbit · Drag a package to move it';
        if(hint.textContent!==text)hint.textContent=text;
      }
      el('[data-ed-topctrl]').hidden=ui.view!=='top';
      el('[data-ed-title]').textContent=`Top view · ${labelShelf(ui.shelfId)}`;
      el('[data-ed-revision]').textContent=`${doc.dirty?'Unsaved · ':''}Revision ${doc.revision}`;
      const p=current(),a=article();
      el('[data-ed-selection]').hidden=!a;
      el('[data-ed-selected]').textContent=a?`Selected: 1 · ${a.name} · ${labelShelf(base().shelfId)}`:'';
      const message=ui.notice || (p?`${labelShelf(p.shelfId)} · ${mm(p.x)} mm from left · ${mm(p.y)} mm from back · ${stock(p)} units`:isOrbit()?`Active shelf · ${labelShelf(ui.shelfId)}`:ui.view==='top'?'Pick a package or insert an article from Products':'Double-click a shelf number to inspect its depth');
      const hiddenGroup=groupPending()&&ui.view==='top'&&ui.arrangement.shelfId!==ui.shelfId;
      const readout=hiddenGroup?`Group preview on ${labelShelf(ui.arrangement.shelfId)} · not shown on ${labelShelf(ui.shelfId)}`:!arranging()&&hasDraft()&&ui.view==='top'&&base().shelfId!==ui.shelfId?`Placement draft on ${labelShelf(base().shelfId)} · not shown on ${labelShelf(ui.shelfId)}`:message;
      if(el('[data-ed-readout]').textContent!==readout)el('[data-ed-readout]').textContent=readout;
      for(const [name,on] of Object.entries({front:ui.view==='front',top:ui.view==='top',orbit:isOrbit(),'orbit-mode':!!ui.orbitMode,catalog:compact.matches?ui.productsOpen:!ui.hideCatalog,arbitrary:ui.arbitrary,images:ui.images,dimensions:ui.dimensions,pan:panMode(),highlight:!!a&&ui.highlight===a.id,turn:base()?.turned||false}))for(const b of actions(name)) b.setAttribute('aria-pressed',on);
      const pending=M.pending(doc);
      for(const [name,disabled] of Object.entries({undo:!doc.past.length||pending,redo:!doc.future.length||pending,prev:ui.shelfId==='1',next:ui.shelfId===f.shelves.at(-1).id,remove:!p||pending||arranging(),edit:arranging(),layout:arranging(),clear:groupPending(),save:!doc.dirty||pending,plus:camera().zoom>=180,minus:camera().zoom<=60}))for(const b of actions(name)) b.disabled=disabled;
    }
    function drawTool(){
      const tool=el('.ed-tool'), p=current(),a=article();
      tool.hidden=!ui.tool;
      if(!ui.tool)return;
      const v=M.metrics(id), labels={rules:'Layout rules',product:'Product information',analytics:'Shelf analytics',log:'Edit history'};
      el('[data-ed-tool-title]').textContent=labels[ui.tool];
      el('[data-ed-tool-body]').innerHTML={
        rules:`<p>Place packages inside the ${f.width} × ${f.depth} mm shelf. The move cannot cross an edge or intersect another package. Packages may touch.</p><p>Arrow keys move the selected position by 10 mm (Shift: 1 mm). Enter applies; Escape cancels a draft.</p>`,
        product:a?`<p><b>${esc(a.name)}</b><br>${esc(a.brand)} · ${esc(a.category)}<br>Width ${a.width}, depth ${a.depth}, height ${a.height} mm${p?`<br>${esc(labelShelf(p.shelfId))}: ${p.facings} facings × ${p.rows} rows`:''}</p>`:'<p>Pick a product on the shelf to inspect dimensions.</p>',
        analytics:`<p>${v.facings} facings · ${v.stock} units<br>${Math.round(v.area/v.capacity*100)}% fixture area used</p><ul>${f.shelves.map(s=>{const n=M.metrics(id,doc.placements.filter(q=>q.shelfId===s.id));return `<li>${esc(s.name)}: ${n.facings} facings, ${n.stock} units</li>`;}).join('')}</ul>`,
        log:`<p>Working revision ${doc.revision} · saved revision ${doc.saved.revision}</p><p>${doc.past.length} previous ${doc.past.length===1?'revision':'revisions'} · ${doc.future.length} available to redo</p>`
      }[ui.tool];
    }
    function redraw(refreshGroup=false){
      const focus=document.activeElement?.dataset.edFocus;
      drawChrome();drawScene();drawCatalog();drawTool();
      drawShelfChoices();
      if(refreshGroup&&arranging())arrange.refresh();
      else drawPlacement();
      if(focus?.startsWith('pick:')||focus?.startsWith('shelf:')||focus?.startsWith('sku:')||focus?.startsWith('brand:'))focusKey(focus);
    }
    function show(view,shelfId=ui.shelfId){
      if(view==='top'&&!arranging()&&base()&&base().shelfId!==shelfId&&!hasDraft())M.select(id,null);
      ui.view=view;ui.shelfId=shelfId;ui.notice='';
      redraw(true);
    }
    function scheduleDraw(draw){
      if(!queued)queued=requestAnimationFrame(()=>{queued=false;draw();});
    }
    function notice(text){ui.notice=text;drawChrome();}
    function drawPose(){
      if(!isOrbit()){drawCamera();return;}
      const focus=scene.contains(document.activeElement)?document.activeElement.dataset.edFocus:null;
      drawScene();drawDraft(arranging()?null:next());
      if(focus)focusKey(focus);
    }
    function pick(placementId,deferControls=false){
      if(groupPending()&&placementId!==ui.selected){notice(pendingMessage('changing the selection'));return false;}
      if(!M.select(id,placementId)){notice('Apply or cancel the current placement first.');return false;}
      const a=article();
      if(a&&!ui.openGroups.includes(a.brand))ui.openGroups.push(a.brand);
      if(isOrbit())drawOrbitScene();
      else scene.querySelectorAll('[data-ed-pick]').forEach(g=>{const on=g.dataset.edPick===ui.selected;g.classList.toggle('selected',on);g.setAttribute('aria-pressed',on);});
      ui.notice='';
      if(!deferControls)drawPickControls();
      return true;
    }
    function drawPickControls(){
      drawChrome();drawPlacement();drawCatalog();drawTool();
      if(!picker.hidden){
        pickStatus.textContent='';
        for(const row of pickChoices.querySelectorAll('[data-ed-pick-choice]'))row.setAttribute('aria-current',row.dataset.edPickChoice===ui.selected);
      }
    }
    function commit(){
      if(arranging())return false;
      const p=M.apply(id);
      if(!p){notice('Resolve the placement before applying.');return false;}
      ui.notice='';redraw();focusKey(`pick:${p.id}`); return true;
    }
    function toggleTool(tool){ui.tool=ui.tool===tool?null:tool;drawTool();if(ui.tool)focusKey('act:close-tool');}
    function save(){
      if(groupPending()){notice(pendingMessage('saving'));return false;}
      const v=M.save(id);
      if(!v){notice('Apply or cancel the placement before saving.');return false;}
      notice(`Revision ${v.revision} saved locally`);drawTool();ctx.notify(`${f.name} saved · revision ${v.revision}`);
      return true;
    }
    function run(name,button){
      if(name==='store') return ctx.go('stores',{storeId:f.storeId,fixtureId:id});
      if(name==='products-area') return ctx.go('products');
      if(['front','top','orbit','front-close'].includes(name)){show(name==='front-close'?'front':name);if(name==='front-close')focusKey('act:top');return;}
      if(name==='pick-shelf')return picker.hidden?setShelfPicker(true):closeShelfPicker();
      if(name==='close-shelf-picker')return closeShelfPicker();
      if(name==='arrange'){
        if(arranging())arrange.cancel();
        else if(!hasDraft())arrange.open();
        return;
      }
      if(name==='prev'||name==='next') {show('top',String(Number(ui.shelfId)+(name==='prev'?-1:1)));if(button.disabled)focusKey('act:front-close');return;}
      if(name==='undo'||name==='redo'){
        if(groupPending())return notice(pendingMessage(name==='undo'?'undoing':'redoing'));
        if(M.history(id,name==='redo')) {ui.notice=`${name==='redo'?'Restored':'Undone'} · revision ${doc.revision}`;redraw(true);if(button?.disabled)focusKey(ui.selected?`pick:${ui.selected}`:`act:${ui.view}`);}
        return;
      }
      if(name==='save'){if(save())focusKey(`act:${ui.view}`);return;}
      if(name==='paper')return ctx.go('paper',{fixtureId:id});
      if(name==='send'){
        if(hasDraft()||groupPending())return notice(pendingMessage('sending'));
        if(!doc.dirty)return ctx.go('send',{fixtureId:id});
        dialogOrigin=button;el('[data-ed-dialog-version]').textContent=doc.revision;dialog.showModal();focusKey('act:stay');return;
      }
      if(name==='stay'){dialog.close();return;}
      if(name==='save-send'){if(save()){dialog.close();ctx.go('send',{fixtureId:id});}return;}
      if(name==='edit'||name==='layout') {
        if(ui.draft)focusKey('field:x');
        else notice('Pick a package to open its settings.');
        return;
      }
      if(name==='turn'&&ui.draft) {ui.draft.base.turned=!ui.draft.base.turned;drawChrome();drawPlacement();return;}
      if(name==='catalog'){
        if(compact.matches)ui.productsOpen=!ui.productsOpen;
        else ui.hideCatalog=!ui.hideCatalog;
        drawChrome();if(compact.matches&&ui.productsOpen)search.focus();return;
      }
      if(name==='highlight'){
        const a=article();
        if(a){ui.highlight=ui.highlight===a.id?null:a.id;redraw();}
        return;
      }
      if(name==='clear') {if(pick(null))focusKey(`act:${ui.view}`);return;}
      if(name==='remove'){if(!arranging()&&M.remove(id)){ui.notice='Placement removed';redraw();focusKey(`act:${ui.view}`);}return;}
      if(name==='cancel'){const inserted=ui.draft?.insert;M.cancel(id);ui.notice='Placement draft canceled';redraw();focusKey(inserted?`act:${ui.view}`:`pick:${ui.selected}`);return;}
      if(name==='pan'){
        if(isOrbit()){ui.orbitPan=!ui.orbitPan;if(ui.orbitPan)ui.orbitMode=false;}
        else ui.pan=!ui.pan;
        drawChrome();return;
      }
      if(name==='orbit-mode'){ui.orbitMode=!ui.orbitMode;if(ui.orbitMode)ui.orbitPan=false;drawChrome();return;}
      const rotation={'orbit-left':[-15,0],'orbit-right':[15,0],'orbit-up':[0,10],'orbit-down':[0,-10]}[name];
      if(rotation){O.turn(camera(),...rotation);drawPose();return;}
      if(['images','dimensions','arbitrary'].includes(name)){ui[name]=!ui[name];redraw();return;}
      if(['plus','minus','reset'].includes(name)){
        if(name==='reset'){
          Object.assign(camera(),isOrbit()?O.initialCamera():{zoom:100,x:0,y:0});
          drawPose();
        }else{
          camera().zoom=Math.max(60,Math.min(180,camera().zoom+(name==='plus'?10:-10)));
          drawCamera();
        }
        drawChrome();return;
      }
      if(name==='close-tool'){const tool=ui.tool;ui.tool=null;drawTool();focusKey(`act:${tool}`);return;}
      toggleTool(name==='catalog-rules'?'rules':name);
    }
    function catalogPick(sku){
      if(arranging())return notice('Close Arrange to edit a single placement.');
      const same=doc.placements.find(p=>p.id===ui.selected&&p.sku===sku);
      const p=same||doc.placements.find(p=>p.sku===sku&&p.shelfId===ui.shelfId)||doc.placements.find(p=>p.sku===sku);
      if(p){
        if(!pick(p.id))return;
        ui.productsOpen=false;
        redraw();focusKey(`pick:${p.id}`);
      }else if(M.insert(id,sku)){
        ui.view='top';ui.productsOpen=false;ui.notice='New placement · Apply to add to shelf';redraw();focusKey('field:x');
      }else notice('Apply or cancel the current placement first.');
    }
    ed.addEventListener('click',event=>{
      const action=event.target.closest('[data-ed-act]'), brand=event.target.closest('[data-ed-group]'), a=event.target.closest('[data-ed-sku]'), shelf=event.target.closest('[data-ed-shelf]');
      if(action)return run(action.dataset.edAct,action);
      const choice=event.target.closest('[data-ed-pick-choice]');
      if(choice){
        if(!pick(choice.dataset.edPickChoice)){
          choice.focus({preventScroll:true});
          pickStatus.textContent=ui.notice;
          return;
        }
        setShelfPicker(false);
        (arranging()?pickerToggle:input('x')).focus();
        return;
      }
      if(a)return catalogPick(a.dataset.edSku);
      if(brand){const key=brand.dataset.edGroup;ui.openGroups=ui.openGroups.includes(key)?ui.openGroups.filter(s=>s!==key):[...ui.openGroups,key];drawCatalog();focusKey(`brand:${key}`);}
      if(shelf){
        const nextId=shelf.dataset.edShelf;
        if(event.detail===0||event.detail===2){show('top',nextId);focusKey('act:front-close');}
        else{ui.shelfId=nextId;scene.querySelectorAll('[data-ed-shelf]').forEach(n=>n.classList.toggle('selected',n.dataset.edShelf===nextId));drawCatalog();}
      }
      const hit=event.target.closest('[data-ed-pick]');
      if(hit&&event.detail===0&&pick(hit.dataset.edPick))focusKey(`pick:${hit.dataset.edPick}`);
    });
    search.addEventListener('input',()=>{ui.query=search.value;drawCatalog();});
    display.addEventListener('change',()=>{ui.display=display.value;drawCatalog();});
    pickScope.addEventListener('change',drawShelfChoices);
    form.addEventListener('submit',event=>{event.preventDefault();commit();});
    form.addEventListener('input',event=>{
      if(!ui.draft||arranging())return;
      if(event.target.name==='shelf'){ui.draft.base.shelfId=event.target.value;ui.shelfId=event.target.value;drawScene();drawCatalog();}
      else if(event.target.name in ui.draft.raw)ui.draft.raw[event.target.name]=event.target.value;
      ui.notice='';drawChrome();drawPlacement();
    });
    dialog.addEventListener('close',()=>dialogOrigin?.focus());
    for(const type of ['focusin','input','select','keyup'])ed.addEventListener(type,captureFocus);
    const fromPointer=(event,matrix)=>new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);
    svg.addEventListener('pointerdown',event=>{
      if(event.button!==0||!event.isPrimary||gesture)return;
      const hit=event.target.closest('.ed-hit')?.closest('[data-ed-pick]'), placementId=hit?.dataset.edPick;
      const pointAtPointer=()=>{const matrix=svg.getScreenCTM().inverse();return {matrix,pt:fromPointer(event,matrix)};};
      if(panMode()||event.altKey){
        gesture={kind:'pan',pointer:event.pointerId,...pointAtPointer(),x:camera().x,y:camera().y};
      } else if(isOrbit()&&(ui.orbitMode||!placementId)){
        const {yaw,pitch}=camera();
        gesture={kind:'orbit',pointer:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch};
      } else if(placementId){
        const plane=isOrbit()&&!arranging()?projector:null;
        const beforePick=plane?pointAtPointer():null;
        const shelfId=plane?hit.dataset.edOrbitShelf:null;
        const start=plane?.pointOnShelf(beforePick.pt.x,beforePick.pt.y,shelfId);
        if(!pick(placementId,!!start))return;
        if(isOrbit())event.preventDefault();
        focusKey(`pick:${placementId}`);
        if(arranging()||(plane&&!start))return;
        const d=ui.draft, placed=current(), p=plane?next()?.p||placed:placed;
        gesture={kind:'move',pointer:event.pointerId,...(beforePick??pointAtPointer()),x:p.x,y:p.y,raw:{...d.raw},moved:false,view:ui.view,plane,start,shelfId};
      }
      if(gesture)svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener('pointermove',event=>{
      const g=gesture;if(!g||g.pointer!==event.pointerId)return;
      if(g.kind==='orbit'){
        Object.assign(camera(),{yaw:g.yaw,pitch:g.pitch});
        O.turn(camera(),(event.clientX-g.x)*.45,(g.y-event.clientY)*.45);scheduleDraw(drawPose);return;
      }
      const pt=fromPointer(event,g.matrix);
      let dx=pt.x-g.pt.x,dy=pt.y-g.pt.y;
      if(g.kind==='pan'){Object.assign(camera(),{x:g.x-dx,y:g.y-dy});drawCamera();return;}
      if(!g.moved&&Math.hypot(dx,dy)<5)return;
      if(g.plane){
        const point=g.plane.pointOnShelf(pt.x,pt.y,g.shelfId);
        if(!point)return;
        dx=point.x-g.start.x;dy=point.y-g.start.y;
      }
      g.moved=true;
      const step=ui.arbitrary?1:10;
      ui.draft.raw.x=mm(g.x+Math.round(dx/step)*step);
      if(g.view!=='front')ui.draft.raw.y=mm(g.y+Math.round(dy/step)*step);
      if(g.plane)scheduleDraw(()=>drawDraft(next()));
      else scheduleDraw(()=>{drawChrome();drawPlacement();});
    });
    function end(event,canceled){
      const g=gesture;if(!g||g.pointer!==event.pointerId)return;
      gesture=null;
      if(queued){cancelAnimationFrame(queued);queued=false;}
      if(g.kind==='move'){
        if(g.moved){
          if(canceled)ui.draft.raw=g.raw;
          else {
            const proposal=next();
            if(proposal?.errors.length)ui.notice='Move rejected · correct or cancel the draft';
            else if(proposal?.changed){commit();return;}
          }
        }
        if(g.plane)drawPickControls();
        else if(g.moved){drawChrome();drawPlacement();}
      }
      if(g.kind==='pan'&&canceled){Object.assign(camera(),{x:g.x,y:g.y});drawCamera();}
      if(g.kind==='orbit'){
        if(canceled)Object.assign(camera(),{yaw:g.yaw,pitch:g.pitch});
        drawPose();
      }
    }
    svg.addEventListener('pointerup',event=>end(event,false));
    svg.addEventListener('pointercancel',event=>end(event,true));
    svg.addEventListener('lostpointercapture',event=>end(event,true));
    ed.addEventListener('keydown',event=>{
      if(event.defaultPrevented)return;
      const node=event.target, a=node.closest('[data-ed-pick]'),s=node.closest('[data-ed-shelf]'), field=node.matches('input,select');
      if(event.key==='Escape'&&!dialog.open){
        if(gesture){const pointerId=gesture.pointer;end({pointerId},true);if(svg.hasPointerCapture(pointerId))svg.releasePointerCapture(pointerId);}
        else if(!picker.hidden){event.preventDefault();closeShelfPicker();}
        else if(arranging()&&(groupPending()||node.closest('.ed-arrange'))){event.preventDefault();arrange.cancel();}
        else if(hasDraft())run('cancel');
        else if(ui.tool)run('close-tool');
        else if(ui.productsOpen){ui.productsOpen=false;drawChrome();focusKey('act:catalog');}
        return;
      }
      if(gesture?.plane){event.preventDefault();return;}
      if(!field&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();run(event.shiftKey?'redo':'undo');return;}
      if(s&&(event.key==='Enter'||event.key===' ')){event.preventDefault();show('top',s.dataset.edShelf);focusKey('act:front-close');return;}
      if(!a)return;
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        if(event.key==='Enter'&&ui.selected===a.dataset.edPick&&hasDraft())commit();
        else if(pick(a.dataset.edPick))focusKey(`pick:${a.dataset.edPick}`);
      }
      if(arranging()||ui.selected!==a.dataset.edPick)return;
      const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if(dir&&(ui.view!=='front'||dir[0])){
        event.preventDefault();
        const p=next()?.p||base(), step=event.shiftKey?1:10;
        ui.draft.raw.x=mm(p.x+dir[0]*step);ui.draft.raw.y=mm(p.y+dir[1]*step);
        drawChrome();drawPlacement();
      }
    });
    arrange=A.mount(el('.ed-arrange'),{
      doc,fixture:f,esc,focus:focusKey,notify:ctx.notify,
      onPreview(result){
        groupPreview=result;
        drawChrome();drawPlacement();
      },
      onCommit(){ui.notice=`Group arrangement applied · revision ${doc.revision}`;redraw();}
    });
    redraw(true);
    if(ui.focus)queueMicrotask(()=>{if(ed.isConnected)restoreFocus();});
    return ()=>{captureFocus();if(gesture)end({pointerId:gesture.pointer},true);clean();};
  };
})();
