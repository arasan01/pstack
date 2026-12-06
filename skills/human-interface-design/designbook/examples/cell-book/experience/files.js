(() => {
  'use strict';
  const root = window.CellBook ??= {};
  const preferencesKey = 'pearl.cell-book.documents.1';
  const extension = '.cellbook.json';
  const paperSizes = {Letter:[612,792], A4:[595,842], Legal:[612,1008]};
  const scopeLabels = {active:'Print Active Sheets',all:'Print Entire Workbook',selection:'Print Selection',table:'Print Selected Table'};
  const templates = [
    {id:'blank',name:'Blank workbook',headers:['','',''],rows:[['','',''],['','',''],['','','']]},
    {id:'budget',name:'Simple budget',headers:['Category','Plan','Actual'],rows:[['Supplies','400','356'],['Travel','200','164.80'],['Total','600','520.80']]},
    {id:'workshop',name:'Workshop estimate',headers:['Venue','Units','Quote'],rows:[['Loading bay','6','125'],['Main studio','5','170'],['Lighting','2','42.50']]},
    {id:'invoice',name:'Supplier invoices',headers:['Invoice','Supplier','Due'],rows:[['LW-021','Linden Works','11/21'],['RV-014','Ravel Safety','12/01'],['NB-105','North Workshop','12/08']]}
  ];
  const icons = {
    Home:'M2 10 12 2l10 8M5 9v12h5v-7h4v7h5V9', New:'M5 2h9l5 5v15H5zM14 2v6h5', Open:'M3 6h7l2 2h9v3M2 20V6m0 14h17l4-9H6z',
    Info:'M12 10v7m0-10v1m10 4a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', Save:'M3 3h15l3 3v15H3zM7 3v6h10V3M7 21v-7h10v7',
    Print:'M6 8V2h12v6M6 17H2V8h20v9h-4M6 14h12v8H6zM5 11h2', Share:'M13 3l8 7-8 7v-5C8 12 5 14 3 19c0-7 3-11 10-11Z',
    Export:'M3 4h9m-9 0v16h16v-7M10 13l10-10m-6 0h6v6', Close:'M5 5l14 14M19 5 5 19', Back:'M15 5l-7 7 7 7M8 12h12',
    Search:'M15 15l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    Pin:'M8 3h8l-1 6 3 4v2H6v-2l3-4zm4 12v7', Folder:'M2 6h8l2 2h10v12H2z',
    PC:'M2 3h20v13H2zM9 21h6m-3-5v5', Menu:'M4 6h16M4 12h16M4 18h16',
    Warning:'M12 3 2 21h20ZM12 9v5m0 3v1'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    const path = document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','doc-icon');
    path.setAttribute('d',icons[name] ?? icons.New);
    svg.append(path);
    return svg;
  }
  function el(tag, className='', ...children) {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...children.filter(child => child != null));
    return node;
  }
  function button(label,action,{glyph,className='',title,disabled=false}={}) {
    const node = el('button',className,glyph && icon(glyph),label);
    node.type = 'button';
    node.disabled = disabled;
    if (title) {node.title=title; node.setAttribute('aria-label',title);}
    node.addEventListener('click',action);
    return node;
  }
  function field(label,control) {return el('label','doc-field',el('span','',label),control);}
  function textInput(value='', type='text') {
    const node = el('input','doc-input');
    node.type=type; node.value=value; node.autocomplete='off';
    return node;
  }
  function select(values,current,onChange) {
    const node = el('select','doc-input');
    for (const [value,label] of values) {const opt=el('option','',label); opt.value=value; node.append(opt);}
    node.value=current;
    if (onChange) node.addEventListener('change',() => onChange(node.value));
    return node;
  }
  function alertText() {const node = el('p','doc-error'); node.setAttribute('role','alert'); return node;}
  function showError(node,error) {node.textContent=error instanceof Error ? error.message : String(error);}
  function persisted(key,fallback) {
    try {return JSON.parse(localStorage.getItem(key)) ?? fallback;}
    catch {return fallback;}
  }
  function store(key,value) {
    try {localStorage.setItem(key,JSON.stringify(value)); return true;}
    catch {return false;}
  }
  const dateText = value => new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  const lower = value => value.trim().toLocaleLowerCase();
  const filename = name => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/\.+$/,'') || 'Workbook';
  function download(name,blob) {
    const key=URL.createObjectURL(blob);
    const link=el('a'); link.href=key; link.download=name;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(key),30000);
  }
  function bounds(model,references) {
    let left=model.cols,right=-1,top=model.rows,bottom=-1;
    for (const ref of references) {
      if (!model.valid(ref)) continue;
      const {r,c}=model.point(ref);
      left=Math.min(left,c);right=Math.max(right,c);top=Math.min(top,r);bottom=Math.max(bottom,r);
    }
    return right<0 ? null : {left,right,top,bottom};
  }
  function scopeRange(model,range) {
    if (Array.isArray(range)) return bounds(model,range);
    if (typeof range==='string') return bounds(model,range.replaceAll('$','').split(':'));
    if (range?.anchor && range.focus) return bounds(model,[range.anchor,range.focus]);
    if (range?.start && range.end) return bounds(model,[range.start,range.end]);
    return null;
  }
  function rangeName(model,area) {
    const a=model.address(area.top,area.left),z=model.address(area.bottom,area.right);
    return a===z ? a : `${a}:${z}`;
  }
  function scopeData(model,book,sheet,scope,ignore,snapshot,visibleRow) {
    const sheets = scope==='all' ? book.sheets : [sheet];
    return sheets.flatMap(s => {
      const fixed = scope==='selection' ? snapshot.selection : scope==='table' ? snapshot.table : null;
      const area = fixed ?? (!ignore && (scope==='active'||scope==='all') && scopeRange(model,s.layout.printArea)) ?? null;
      const selected = area || bounds(model,Object.entries(s.cells).filter(([,cell]) => cell.raw!=='').map(([ref]) => ref));
      if (!selected || ((scope==='selection'||scope==='table') && !fixed)) return [];
      const {left,right,top,bottom}=selected;
      const columns=[], rows=[];
      for (let c=left;c<=right;c++) {
        if (s.view.hiddenCols?.includes(c)) continue;
        const letter=model.address(0,c)[0];
        columns.push({c,size:Math.max(24,Number(s.widths[letter] ?? s.widths[c]) || 96)*0.75});
      }
      for (let r=top;r<=bottom;r++) {
        if (!visibleRow(r,s)) continue;
        rows.push({r,size:Math.max(16,Number(s.heights[r+1] ?? s.heights[r]) || 22)*0.75});
      }
      return columns.length && rows.length ? [{sheet:s,columns,rows,range:rangeName(model,selected)}] : [];
    });
  }
  function sum(axis) {return axis.reduce((size,item) => size+item.size,0);}
  function chunks(axis,limit,breakBefore=()=>false,repeated=[]) {
    const groups=[];
    let group=[],used=0;
    for (const item of axis) {
      if (group.length && (used+item.size>limit || breakBefore(item))) {
        groups.push(group);
        group=repeated.filter(row=>row.r<item.r);
        used=sum(group);
      }
      group.push(item);used+=item.size;
    }
    if (group.length) groups.push(group);
    return groups;
  }
  function pagesFor(data,settings) {
    return data.flatMap(item => {
      const layout=item.sheet.layout;
      const paper=paperSizes[settings.paper||layout.paper] ?? paperSizes.Letter;
      const [width,height]=(settings.orientation||layout.orientation)==='Landscape' ? [paper[1],paper[0]] : paper;
      const margin={Narrow:24,Normal:42,Wide:60}[settings.margins||layout.margins] ?? 42;
      const headings=layout.printHeadings===true;
      const maxWidth=width-margin*2-(headings?24:0),maxHeight=height-margin*2-43-(headings?16:0);
      const x=sum(item.columns),y=sum(item.rows);
      const sheetScale=Math.max(0.1,Number(layout.scale??100)/100);
      const scaleOption={actual:1,width:Math.min(1,maxWidth/x),sheet:Math.min(1,maxWidth/x,maxHeight/y)};
      const fitScale=Math.min(1,layout.width?maxWidth*layout.width/x:1,layout.height?maxHeight*layout.height/y:1);
      const requestedScale=scaleOption[settings.scaling] ?? (layout.width||layout.height?fitScale:sheetScale);
      const titleRange=/^(\d+):(\d+)$/.exec(layout.printTitles??'');
      const titles=titleRange?item.rows.filter(({r})=>r+1>=Number(titleRange[1])&&r+1<=Number(titleRange[2])):[];
      const scale=Math.min(requestedScale,maxWidth/Math.max(...item.columns.map(c=>c.size)),
        maxHeight/(Math.max(...item.rows.map(r=>r.size))+sum(titles)));
      const breakBefore=({r})=>Array.isArray(layout.breaks)&&layout.breaks.includes(r+1)&&!titles.some(title=>title.r===r);
      const bands=chunks(item.rows,maxHeight/scale,breakBefore,titles);
      const slices=chunks(item.columns,maxWidth/scale);
      return bands.flatMap(rows=>slices.map(columns=>({...item,rows,columns,width,height,margin,scale,headings})));
    });
  }
  function pageCanvas(model,book,page,number,quality=1) {
    const {width,height,margin,rows,columns,sheet,scale,headings}=page;
    const canvas=el('canvas','doc-paper');
    canvas.width=width*quality; canvas.height=height*quality;
    canvas.style.aspectRatio=`${width} / ${height}`;
    canvas.setAttribute('role','img'); canvas.setAttribute('aria-label',`${sheet.name}, ${page.range}, page ${number}`);
    const ctx=canvas.getContext('2d');
    ctx.scale(quality,quality); ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#242424';ctx.font='11px sans-serif';
    ctx.fillText(sheet.layout.header || `${book.title} · ${sheet.name}`,margin,margin,width-margin*2);
    ctx.font='9px sans-serif';ctx.textAlign='center';
    ctx.fillText(sheet.layout.footer ? `${sheet.layout.footer} · ${number}` : `Page ${number}`,width/2,height-margin/2,width-margin*2);
    ctx.translate(margin+(headings?24:0),margin+(headings?32:16));ctx.scale(scale,scale);
    ctx.textBaseline='middle';
    if(headings) {
      ctx.textAlign='center';
      let x=0,y=0;
      for(const {c,size} of columns) {ctx.fillText(model.address(0,c)[0],x+size/2,-8);x+=size;}
      for(const {r,size} of rows) {ctx.fillText(String(r+1),-12,y+size/2);y+=size;}
    }
    let y=0;
    for (const {r,size:h} of rows) {
      let x=0;
      for (const {c,size:w} of columns) {
        const ref=model.address(r,c), style=sheet.cells[ref]?.style ?? {};
        const content=model.display(ref,sheet);
        if(sheet.layout.printGridlines||style.border) {
          ctx.lineWidth=style.border?0.8:0.4;ctx.strokeStyle=style.borderColor||'#aeb5b1';ctx.strokeRect(x,y,w,h);
        }
        ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
        if (style.fill || style.background) {ctx.fillStyle=style.fill || style.background;ctx.fillRect(x+0.5,y+0.5,w-1,h-1);}
        ctx.fillStyle=style.color || '#222';
        const fontSize=Math.min(15,Number(style.size ?? style.fontSize) || 9);
        ctx.font=`${style.italic?'italic ':''}${style.bold?'bold ':''}${fontSize}px sans-serif`;
        const align=style.align || (typeof model.value(ref,sheet)==='number'?'right':'left');
        ctx.textAlign=['center','right'].includes(align)?align:'left';
        ctx.fillText(content,x+(align==='right'?w-4:align==='center'?w/2:4),y+h/2,Math.max(1,w-8));
        ctx.restore();x+=w;
      }
      y+=h;
    }
    return canvas;
  }
  async function pdfBlob(model,book,pages,first) {
    const bytes=new TextEncoder(),parts=[];
    const offsets=[0]; let length=0;
    function push(...data) {
      for (const item of data) {
        const part=typeof item==='string'?bytes.encode(item):item;
        length+=part instanceof Blob ? part.size : part.byteLength;
        parts.push(part);
      }
    }
    function object(id,...body) {offsets[id]=length;push(`${id} 0 obj\n`,...body,'\nendobj\n');}
    push('%PDF-1.4\n');
    object(1,'<< /Type /Catalog /Pages 2 0 R >>');
    object(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
    for (const [i,page] of pages.entries()) {
      const id=3+i*3, {width,height}=page;
      const canvas=pageCanvas(model,book,page,first+i,2);
      const jpeg=await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',0.94));
      if (!jpeg) throw new Error('Could not create the PDF page.');
      object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /PageImage ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
      object(id+1,`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`,jpeg,'\nendstream');
      const paint=`q ${width} 0 0 ${height} 0 0 cm /PageImage Do Q`;
      object(id+2,`<< /Length ${paint.length} >>\nstream\n${paint}\nendstream`);
    }
    const last=length;
    push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`,...offsets.slice(1).map(offset=>`${String(offset).padStart(10,'0')} 00000 n \n`),`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${last}\n%%EOF\n`);
    return new Blob(parts,{type:'application/pdf'});
  }
  root.documents = function(api) {
    const {elements:{files,panel},model,state,view,say}=api;
    let prefs={start:true,recent:25,recovery:true,...persisted(preferencesKey,{})};
    const filters={Home:{query:'',tab:'Recent'},New:{query:''},Open:{query:'',tab:'Recent',location:'Recent'}};
    const positions=new Map();
    let displayed='',output=null,saveIntent=null,browseError='',browseBusy=false,openSerial=0,sawBook=false;
    let firstRender=true;
    const workTitle=() => model.book()?.title;
    function go(name,target) {
      const body=files.querySelector('.doc-body');
      if (body) positions.set(displayed,body.scrollTop);
      view(name);
      if (target && !document.body.classList.contains('studio-inactive')) {
        [...files.querySelectorAll(target)].find(node=>node.getClientRects().length)?.focus();
      }
    }
    function enter(book) {go(null); say(`Opened ${book.title}`);}
    function dialog(title,content,actions,{initial,restore=true,onCancel,report}={}) {
      const former=document.activeElement;
      const modal=el('dialog','doc-dialog');
      const heading=el('h2','',title); heading.id='doc-dialog-title';
      modal.setAttribute('aria-labelledby',heading.id);
      const finish=(cancel=false)=>{
        if (!modal.open) return;
        modal.close();modal.remove();
        if (cancel) onCancel?.();
        if (restore && former instanceof HTMLElement && former.isConnected) former.focus();
      };
      const close=button('',()=>finish(true),{glyph:'Close',title:'Close dialog'});
      modal.append(el('header','doc-dialog-head',heading,close),el('div','doc-dialog-content',content,report),el('footer','doc-dialog-actions',...actions(finish)));
      modal.addEventListener('cancel',e=>{e.preventDefault();finish(true);});
      modal.addEventListener('keydown',e=>{
        if((e.ctrlKey||e.metaKey) && ['n','o','p','s','w'].includes(e.key.toLowerCase())) {e.preventDefault();e.stopPropagation();}
      });
      panel.append(modal);modal.showModal();
      if (initial) (typeof initial==='string'?modal.querySelector(initial):initial)?.focus();
      return modal;
    }
    function open(id) {
      try {enter(model.open(id));}
      catch(error) {browseError=error.message;go('Open','.doc-error');}
    }
    function back() {go(model.book()?null:'Home',model.book()?null:'.doc-heading');}
    function rail(page,started) {
      const primary=['Home','New','Open'];
      const additional=['Info','Save','Save As','Print','Share','Export','Close'];
      const actions={Save:save,'Save As':()=>saveAs(),Close:close,Options:options};
      const navigation=el('nav','doc-rail');navigation.setAttribute('aria-label','File destinations');navigation.id='doc-destinations';
      const control=(name)=>{
        const item=button(name,()=> (actions[name] ?? (()=>go(name,'.doc-heading')))(),{glyph:icons[name]?name:name==='Save As'?'Save':null,className:'doc-route'});
        if(name===page) item.setAttribute('aria-current','page');
        return item;
      };
      navigation.append(el('div','doc-rail-top',...primary.map(control)));
      if(!started) navigation.append(el('div','doc-rail-rest',...additional.map(control)));
      navigation.append(el('div','doc-rail-foot',control('Options')));
      return navigation;
    }
    function search(label,value,onInput) {
      const input=textInput(value,'search');input.placeholder=label;input.setAttribute('aria-label',label);
      input.addEventListener('input',()=>onInput(input.value));
      return el('label','doc-search',icon('Search'),input);
    }
    function templatePreview(t) {
      return el('div','doc-template-preview',el('table','',el('thead','',el('tr','',...t.headers.map(h=>el('th','',h||' ')))),
        el('tbody','',...t.rows.map(row=>el('tr','',...row.map(v=>el('td','',v||' ')))))));
    }
    function createFrom(t) {
      if (t.id==='blank') {enter(model.create()); return;}
      dialog(t.name,el('div','doc-template-detail',templatePreview(t),el('p','','Create a new workbook with editable sample data and formulas.')),finish=>[
        button('Create',()=>{finish();enter(model.create(t.id));},{className:'doc-primary'}),button('Cancel',()=>finish(true))
      ],{initial:'.doc-primary'});
    }
    function gallery(items) {
      const cards=items.map(t=>{
        const choice=button('',()=>createFrom(t),{className:'doc-template'});
        const thumbnail=templatePreview(t);thumbnail.setAttribute('aria-hidden','true');
        choice.append(thumbnail,el('span','',t.name));
        return choice;
      });
      return el('div','doc-gallery',...cards);
    }
    function libraryList(section,{all=false}={}) {
      const {tab,query}=filters[section];
      const target=el('div','doc-list');
      if(!all&&tab==='Shared with Me') return el('p','doc-muted','No shared workbooks. Connecting an account is not available in this local window.');
      let books=model.library();
      if(!all) books=tab==='Pinned'?books.filter(book=>book.pinned):books.slice(0,prefs.recent);
      const q=lower(query);
      if(q) books=books.filter(book=>lower(`${book.title} Cell Book workspace`).includes(q));
      if(!books.length) return el('p','doc-muted',q?'No workbooks match your search.':tab==='Pinned'&&!all?'No pinned workbooks. Pin one from Recent.':'No recent workbooks.');
      const heading=el('div','doc-list-head',el('span','','Name'),el('span','',books.every(b=>b.modifiedAt)?'Date modified':'Last opened'));
      target.append(heading);
      for(const book of books) {
        const title=el('span','doc-file-name',book.title);title.title=book.title;
        const openButton=button('',()=>open(book.id),{className:'doc-file-open'});
        openButton.append(el('span','doc-xls','X'),el('span','doc-file-text',title,el('small','','Cell Book workspace')));
        openButton.setAttribute('aria-label',`Open ${book.title}, Cell Book workspace`);
        const pin=button('',()=>{
          if(model.pin(book.id)===false) {say('The pin could not be saved.');return;}
          const pinned=model.library().find(item=>item.id===book.id).pinned;
          if(tab==='Pinned'&&!pinned&&!all) {
            const row=pin.closest('.doc-file-row');const sibling=row.nextElementSibling??row.previousElementSibling;
            row.remove();
            if(!target.querySelector('.doc-file-row')) {target.replaceWith(el('p','doc-muted','No pinned workbooks. Pin one from Recent.'));files.querySelector('.doc-search input')?.focus();}
            else (sibling?.querySelector('.doc-pin')??files.querySelector('.doc-search input'))?.focus();
          } else {pin.setAttribute('aria-pressed',String(pinned));pin.title=`${pinned?'Unpin':'Pin'} ${book.title}`;}
          say(`${pinned?'Pinned':'Unpinned'} ${book.title}`);
        },{glyph:'Pin',className:'doc-pin',title:`${book.pinned?'Unpin':'Pin'} ${book.title}`});
        pin.setAttribute('aria-label',`Pin ${book.title}`);pin.setAttribute('aria-pressed',String(book.pinned));
        const stamp=books.every(b=>b.modifiedAt)?book.modifiedAt:book.openedAt;
        const time=el('time','doc-date',dateText(stamp));time.dateTime=new Date(stamp).toISOString();
        target.append(el('div','doc-file-row',openButton,time,pin));
      }
      return target;
    }
    function fileList(section,{all=false}={}) {
      const current=filters[section];
      const items=el('div','doc-list-items');
      const update=()=>items.replaceChildren(libraryList(section,{all}));
      const filter=search('Search workbooks',current.query,value=>{current.query=value;update();});
      const navigation=el('div','doc-subnav');navigation.setAttribute('role','group');navigation.setAttribute('aria-label','Workbook lists');
      if(!all) {
        for(const name of ['Recent','Pinned','Shared with Me']) {
          const tab=button(name,()=>{
            current.tab=name;
            for(const item of navigation.children) item.setAttribute('aria-pressed',String(item===tab));
            update();
          });
          tab.setAttribute('aria-pressed',String(name===current.tab));navigation.append(tab);
        }
      }
      update();
      return el('section','doc-library',filter,all?null:navigation,items);
    }
    function home() {
      return [el('section','doc-home-new',el('h2','','New'),gallery(templates),button('More templates →',()=>go('New','.doc-heading'),{className:'doc-link doc-more'})),fileList('Home')];
    }
    function newPage() {
      const result=el('div');
      const update=()=>{
        const list=templates.filter(t=>lower(t.name).includes(lower(filters.New.query)));
        result.replaceChildren(list.length?gallery(list):el('p','doc-muted','No templates match your search.'));
      };
      update();
      return [search('Search templates',filters.New.query,value=>{filters.New.query=value;update();}),result];
    }
    function titleFromFile(name) {return name.replace(/(?:\.cellbook)?\.(?:csv|json)$/i,'');}
    async function importFile(file,status,trigger) {
      const serial=++openSerial,origin=model.book()?.id;
      browseError='';browseBusy=true;trigger.disabled=true;status.textContent=`Opening ${file.name}…`;
      try {
        const text=(await file.text()).replace(/^\uFEFF/,'');
        if (serial!==openSerial||state.fileView!=='Open'||origin!==model.book()?.id) return;
        let book;
        if(/\.csv$/i.test(file.name)) book=model.importRows(titleFromFile(file.name),model.parseCSV(text));
        else if(/\.json$/i.test(file.name)) book=model.importBook(text);
        else throw new Error('Choose a Cell Book JSON or CSV file.');
        enter(book);
      } catch(error) {
        if(serial!==openSerial||state.fileView!=='Open'||origin!==model.book()?.id) return;
        browseError=`Couldn't open ${file.name}. ${error.message}`;showError(status,browseError);status.focus();
      } finally {if(serial===openSerial) {browseBusy=false;trigger.disabled=false;}}
    }
    function browseControl() {
      const pick=el('input');pick.type='file';pick.accept='.csv,.json,text/csv,application/json';pick.hidden=true;
      const status=alertText();status.tabIndex=-1;status.textContent=browseError;
      const trigger=button('Browse…',()=>pick.click(),{glyph:'Folder',disabled:browseBusy});
      pick.addEventListener('change',()=>{const file=pick.files[0];pick.value='';if(file) void importFile(file,status,trigger);});
      pick.addEventListener('cancel',()=>trigger.focus());
      return [trigger,pick,el('p','doc-muted','Open a Cell Book workbook (.cellbook.json) or a CSV file. Excel .xlsx files are not supported here.'),status];
    }
    function recover() {
      const source=model.recoveryList(), error=alertText(), list=el('div','doc-recover');
      dialog('Recover Unsaved Workbooks',list,finish=>{
        for(const item of source) {
          const recoverButton=button('',()=>{
            try {
              const book=model.recover(item.id);
              finish();enter(book);
              dialog('Recovered workbook',el('p','',`${book.title} is open. Use Save As to keep it as a new file.`),dismiss=>[
                button('Save As…',()=>{dismiss();saveAs(false,'Save the recovered workbook under a new name.');},{className:'doc-primary'}),
                button('Continue Editing',()=>{dismiss();api.sheetUI.restore?.();})
              ],{initial:'.doc-primary',onCancel:()=>api.sheetUI.restore?.()});
            } catch(failure) {showError(error,failure);}
          },{className:'doc-recover-item'});
          recoverButton.append(item.title,el('small','doc-muted',dateText(item.openedAt)));
          list.append(recoverButton);
        }
        if(!source.length)list.append(el('p','doc-muted','No recovery copies are available on this device.'));
        return [button('Close',()=>finish(),{className:'doc-primary'})];
      },{initial:source.length?'.doc-recover-item':'.doc-primary',report:error});
    }
    function locationLayout(current,entries,choose,content) {
      const labels=entries.map(([name])=>[name,name]);
      const locations=el('div','doc-location',...entries.map(([name,glyph])=>{
        const item=button(name,()=>choose(name),{glyph,className:'doc-location-button'});
        if(name===current)item.setAttribute('aria-current','true');
        return item;
      }));
      const compact=el('div','doc-location-compact',field('Location',select(labels,current,choose)));
      return el('div','doc-split',el('div','doc-locations',locations,compact),el('section','doc-location-content',...content));
    }
    function openPage() {
      const current=filters.Open;
      const basics=[['Recent','Open'],['Shared with Me','Share'],['This PC','PC'],['Browse','Folder']];
      const choose=name=>{current.location=name;go('Open','.doc-location-content :is(input,button):not([hidden])');};
      return [locationLayout(current.location,basics,choose,[
        current.location==='Browse'?el('div','doc-browse',...browseControl())
          :current.location==='Shared with Me'?el('p','doc-muted','No shared workbooks. A connected account is not available in this local window.')
          :fileList('Open',{all:current.location==='This PC'}),
        button('Recover Unsaved Workbooks',()=>recover(),{glyph:'Folder',className:'doc-recovery-link'})
      ])];
    }
    function hasDraft(book) {return book.sheets.some(s=>s.draft);}
    function finishEdit(book) {
      const draftSheet=book.sheets.find(s=>s.draft);
      if(!draftSheet)return true;
      model.activateSheet(draftSheet.id);go(null);
      if(!document.body.classList.contains('studio-inactive'))api.sheetUI.restore?.();
      say('Commit the cell edit with Enter or cancel it with Escape, then save again.');
      return false;
    }
    function prepareClose(id,discard=false) {
      if(model.close(id,{discard,recover:prefs.recovery})!==true) return;
      const remaining=model.book();
      go(remaining?null:'Home',remaining?null:'.doc-template');
      say('Workbook closed');
    }
    function saveAs(closeAfter=false,message='') {
      const book=model.book();
      if(!book||!finishEdit(book)) return;
      const firstSave=book.savedVersion==null;
      saveIntent={id:book.id,firstSave,closeAfter,message,name:book.title,location:'This PC',error:''};
      go('Save As','.doc-save-name');
      files.querySelector('.doc-save-name')?.select();
    }
    function save() {
      const book=model.book();
      if(!book||!finishEdit(book)) return;
      if(book.savedVersion==null) {saveAs();return;}
      try {
        model.save();
        go(null);say(`Saved ${book.title} to Cell Book workspace`);
      } catch(error) {saveError(error);}
    }
    function saveError(error) {
      const message=alertText();showError(message,error);
      dialog('Could not save the workbook',message,finish=>[button('OK',()=>finish(),{className:'doc-primary'})],{initial:'.doc-primary'});
    }
    function validFileName(value) {
      const name=value.trim().replace(/\.cellbook\.json$/i,'');
      if(!name||name.length>120||/[<>:"/\\|?*\u0000-\u001f]/.test(name)||/[. ]$/.test(name))throw new Error('Enter a workbook name of 1–120 characters without a trailing dot or invalid file characters.');
      return name;
    }
    function savePage() {
      const book=model.book();
      if(!saveIntent||saveIntent.id!==book.id) saveIntent={id:book.id,firstSave:book.savedVersion==null,closeAfter:false,name:book.title,location:'This PC',error:''};
      const intent=saveIntent;
      const location=intent.location;
      const name=textInput(intent.name);name.classList.add('doc-save-name');name.maxLength=134;
      const kind=select([['workbook',`Cell Book Workbook (*${extension})`]],'workbook');
      const error=alertText();error.id='doc-save-error';showError(error,intent.error);
      name.setAttribute('aria-describedby',error.id);
      name.addEventListener('input',()=>{intent.name=name.value;intent.error='';error.textContent='';name.removeAttribute('aria-invalid');});
      const form=el('form','doc-form');
      const submit=el('button','doc-primary',location==='Browse'?'Download a Copy':'Save');submit.type='submit';
      form.append(el('div','doc-location-label',icon(location==='Browse'?'Folder':'PC'),location==='Browse'?'Browser downloads':'Cell Book workspace'));
      if(intent.message) form.append(el('p','doc-muted',intent.message));
      form.append(field('File name',name),field('Save as type',kind),error,
        el('p','doc-muted',location==='Browse'?'The browser chooses the download location. This file does not mark the original workbook as saved.':'Preserves worksheets, formulas and formatting in the local workspace.'),
        el('div','doc-actions',submit,button('Cancel',()=>{saveIntent=null;back();})));
      form.addEventListener('submit',e=>{
        e.preventDefault();
        if(model.book()?.id!==intent.id)return;
        try {
          const title=validFileName(name.value);
          if(location==='Browse') {
            const data=JSON.parse(model.exportBook());
            download(`${title}${extension}`,new Blob([JSON.stringify({...data,title},null,2)],{type:'application/json'}));
            say(`Download requested for ${title}${extension}`);return;
          }
          if(!finishEdit(book))return;
          const saved=model.saveAs(title,{firstSave:intent.firstSave});
          saveIntent=null;
          if(intent.closeAfter) prepareClose(saved.id);
          else go(null);
          say(`Saved ${saved.title} to Cell Book workspace`);
        } catch(failure) {intent.error=failure.message;showError(error,failure);name.setAttribute('aria-invalid','true');name.focus();}
      });
      return [locationLayout(location,[['Recent','Open'],['This PC','PC'],['Browse','Folder']],current=>{intent.location=current;go('Save As','.doc-save-name');},[form])];
    }
    function close() {
      const book=model.book();
      if(!book)return;
      if(book.version===book.savedVersion&&!hasDraft(book)) {prepareClose(book.id);return;}
      if(state.fileView) go(null);
      const message=el('div','doc-close-warning',icon('Warning'),el('p','',`Want to save your changes to '${book.title}'?`));
      dialog('Cell Book',message,finish=>[
        button('Save',()=>{
          finish();
          if(!finishEdit(book))return;
          if(book.savedVersion==null) {saveAs(true);return;}
          try {
            model.save();
            prepareClose(book.id);
          } catch(error) {saveError(error);}
        },{className:'doc-primary'}),
        button("Don't Save",()=>{finish();prepareClose(book.id,true);}),
        button('Cancel',()=>finish(true))
      ],{initial:'.doc-primary',onCancel:()=>go(null)});
    }
    function info() {
      const book=model.book();
      const saved=model.library().find(item=>item.id===book.id);
      const title=el('h2','doc-info-title',book.title);
      return [title,el('p','doc-muted',saved?'Cell Book workspace':'Not yet saved'),el('div','doc-info-actions',
        el('div','doc-info-block',button('Share',()=>go('Share','.doc-heading'),{glyph:'Share'}),el('p','','Make a local copy of this workbook.')),
        el('div','doc-info-block',button('Manage Workbook',()=>recover(),{glyph:'Folder'}),el('p','','Open a local recovery copy without overwriting the saved workbook.')),
        el('dl','doc-properties',el('dt','','Properties'),el('dd','',`${book.sheets.length} ${book.sheets.length===1?'worksheet':'worksheets'}`),
          el('dt','','Save status'),el('dd','',book.version===book.savedVersion&&!hasDraft(book)?'No unsaved changes':'Unsaved changes'),
          el('dt','','Saved revision'),el('dd','',saved&&book.savedVersion!=null?String(book.savedVersion):'Not saved')) )];
    }
    function options() {
      const draft={...prefs}, categories=['General','Save','Advanced'];
      const body=el('div','doc-options-settings'),nav=el('div','doc-options-nav'),error=alertText();
      function check(label,key) {const input=el('input');input.type='checkbox';input.checked=draft[key];input.addEventListener('change',()=>{draft[key]=input.checked;});return el('label','doc-check',input,label);}
      function category(name) {
        for(const item of nav.children)item.setAttribute('aria-pressed',String(item.textContent===name));
        for(const option of picker.querySelectorAll('option')) option.selected=option.value===name;
        body.replaceChildren(el('h3','',name));
        if(name==='General') body.append(check('Show the Start screen when this application starts','start'));
        if(name==='Save') body.append(check('Keep a local recovery copy when closing without saving','recovery'),el('p','doc-muted','Recovery copies include committed cells, not uncommitted cell edits.'));
        if(name==='Advanced') {
          const number=textInput(draft.recent,'number');number.min='0';number.max='50';
          number.addEventListener('input',()=>{draft.recent=number.value;});
          body.append(field('Show this number of Recent Workbooks',number));
        }
      }
      for(const name of categories) nav.append(button(name,()=>category(name)));
      const picker=select(categories.map(name=>[name,name]),'General',category);
      category('General');
      dialog('Cell Book Options',el('div','doc-options',nav,el('div','doc-options-picker',field('Category',picker)),body),finish=>[
        button('OK',()=>{
          if(draft.recent===''||!Number.isInteger(Number(draft.recent))||draft.recent<0||draft.recent>50) {category('Advanced');showError(error,'Enter a whole number between 0 and 50.');body.querySelector('input')?.focus();return;}
          draft.recent=Number(draft.recent);
          if(!store(preferencesKey,draft)){showError(error,'Settings could not be written to local storage.');return;}
          prefs=draft;finish();const previousFocus=document.activeElement?.textContent;render();
          if(previousFocus==='Options') [ ...files.querySelectorAll('.doc-route') ].find(item=>item.textContent==='Options'&&item.getClientRects().length)?.focus();
          say('Options applied');
        },{className:'doc-primary'}),button('Cancel',()=>finish(true))
      ],{initial:'.doc-primary',report:error});
    }
    function outputState() {
      const book=model.book(),sheet=model.sheet();
      const selection=scopeRange(model,sheet.selection);
      if(output?.id===book.id&&output.sheetId===sheet.id&&output.selectionName===rangeName(model,selection))return output;
      const tables=sheet.objects.filter(item=>item.kind==='table'||item.type==='table');
      const table=tables.map(t=>scopeRange(model,t.range??t.addresses??t.source)).filter(Boolean).find(area=>
        selection.top>=area.top&&selection.bottom<=area.bottom&&selection.left>=area.left&&selection.right<=area.right);
      return output={id:book.id,sheetId:sheet.id,selectionName:rangeName(model,selection),selection,table,
        scope:'active',ignore:false,orientation:'',paper:'',margins:'',scaling:'layout',page:1,first:'',last:'',zoom:false,format:'pdf'};
    }
    function currentOutput(book,sheet,settings) {
      const data=scopeData(model,book,sheet,settings.scope,settings.ignore,settings,api.analysisUI.visibleRow);
      const pages=pagesFor(data,settings);
      const first=settings.first===''?1:Number(settings.first),last=settings.last===''?pages.length:Number(settings.last);
      const valid=Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last<=pages.length&&first<=last;
      return {data,pages,first,last,valid};
    }
    function outputScope(settings,change) {
      return field('Print scope',select(Object.entries(scopeLabels).filter(([key])=>key!=='table'||settings.table),settings.scope,value=>{settings.scope=value;settings.page=1;settings.first='';settings.last='';change();}));
    }
    function printedRange(settings,change) {
      const controls=['first','last'].map((key,i)=>{
        const fieldNode=textInput(settings[key],'number');fieldNode.min='1';fieldNode.placeholder=i?'Last page':'First page';
        fieldNode.addEventListener('input',()=>{settings[key]=fieldNode.value;change();});
        return field(i?'To':'From',fieldNode);
      });
      return el('fieldset','doc-page-range',el('legend','','Pages'),...controls);
    }
    function browserPrint(book,result) {
      const style=el('style'), selected=result.pages.slice(result.first-1,result.last), sizes=new Map();
      for(const page of selected) {
        const size=`${page.width}pt ${page.height}pt`;
        if(!sizes.has(size))sizes.set(size,`cell-book-paper-${sizes.size}`);
      }
      style.textContent=[...sizes].map(([size,name])=>`@page ${name} { size:${size}; margin:0; }`).join('\n');
      const sheets=el('div','doc-print-only',...selected.map((page,i)=>{
        const canvas=pageCanvas(model,book,page,result.first+i,2);
        canvas.style.page=sizes.get(`${page.width}pt ${page.height}pt`);
        return canvas;
      }));
      document.body.append(style,sheets);document.body.classList.add('doc-printing');
      try {window.print();}
      finally {document.body.classList.remove('doc-printing');style.remove();sheets.remove();}
    }
    function printPage() {
      const book=model.book(),sheet=model.sheet(),settings=outputState();
      const preview=el('div','doc-print-paper');
      const description=el('p','doc-paper-caption');description.setAttribute('aria-live','polite');
      const note=el('p','doc-muted',hasDraft(book)?'The uncommitted cell edit is excluded from this output.':'');
      const rangeError=el('p','doc-error');rangeError.setAttribute('role','status');
      const current=textInput('1','number');current.min='1';current.setAttribute('aria-label','Preview page number');
      const total=el('span');
      let result;
      const print=button('Print',()=>browserPrint(book,result),{glyph:'Print',className:'doc-print-button'});
      const prev=button('◀',()=>{settings.page--;update();},{title:'Previous page'});
      const next=button('▶',()=>{settings.page++;update();},{title:'Next page'});
      const zoom=button('Fit to width',()=>{settings.zoom=!settings.zoom;preview.classList.toggle('doc-zoom',settings.zoom);zoom.setAttribute('aria-pressed',String(settings.zoom));});
      zoom.setAttribute('aria-pressed',String(settings.zoom));preview.classList.toggle('doc-zoom',settings.zoom);
      const ignore=el('input');ignore.type='checkbox';ignore.checked=settings.ignore;ignore.addEventListener('change',()=>{settings.ignore=ignore.checked;settings.page=1;update();});
      const config=(label,key,values)=>field(label,select(values.map(value=>Array.isArray(value)?value:[value,value]),settings[key],value=>{settings[key]=value;settings.page=1;update();}));
      function update() {
        result=currentOutput(book,sheet,settings);
        const count=result.pages.length;
        settings.page=Math.min(Math.max(1,settings.page),Math.max(count,1));
        print.disabled=!result.valid;current.disabled=!count;current.max=String(count);current.value=count?settings.page:'';
        prev.disabled=settings.page<=1;next.disabled=settings.page>=count;
        total.textContent=`of ${count}`;
        rangeError.textContent=!count?'There are no printable cells in this scope.':!result.valid?`Enter a page range from 1 to ${count}.`:'';
        description.textContent=`${book.title}${result.data.length?` · ${result.data.map(item=>`${item.sheet.name}!${item.range}`).join(', ')}`:''}`;
        const page=result.pages[settings.page-1];
        preview.replaceChildren(page?pageCanvas(model,book,page,settings.page):el('p','doc-muted','No printable preview'));
      }
      current.addEventListener('change',()=>{settings.page=Number(current.value)||1;update();});
      const summary=el('summary','','More print settings');
      const details=el('details','doc-print-details',summary,
        printedRange(settings,update),el('label','doc-check',ignore,'Ignore Print Area'),
        config('Orientation','orientation',[['',`Page Setup (${sheet.layout.orientation})`],'Portrait','Landscape']),
        config('Paper Size','paper',[['',`Page Setup (${sheet.layout.paper})`],...Object.keys(paperSizes)]),
        config('Margins','margins',[['',`Page Setup (${sheet.layout.margins})`],'Normal','Narrow','Wide']),
        config('Scaling','scaling',[['layout','Use Page Setup'],['actual','No Scaling'],['width','Fit All Columns on One Page'],['sheet','Fit Sheet on One Page']]));
      details.open=!matchMedia('(max-width: 680px)').matches;
      update();
      return [el('div','doc-print-grid',el('section','doc-print-settings',el('div','doc-print-top',print,el('div','',el('h2','','Printer'),el('p','','Browser print dialog'),el('p','doc-muted','Choose printer, copies and collation in the browser dialog.'))),
        el('h2','','Settings'),outputScope(settings,update),note,rangeError,details,
        button('Save as PDF…',()=>go('Export','.doc-heading'),{className:'doc-link'})),
        el('section','doc-print-preview',description,preview,el('div','doc-pager',prev,current,total,next,zoom)))];
    }
    function outputDialog(kind) {
      const book=model.book(),sheet=model.sheet();
      const settings={...outputState()};
      if(kind==='csv'&&settings.scope!=='selection')settings.scope='active';
      const stem=textInput(book.title),status=alertText(),caption=el('p','doc-muted');
      const ext=kind==='pdf'?'.pdf':kind==='csv'?'.csv':extension;
      const outputName=field('File name',el('div','doc-filename',stem,el('span','',ext)));
      const draftNote=hasDraft(book)?el('p','doc-muted','The uncommitted cell edit is excluded from this output.'):null;
      let result, action;
      function update() {
        if(kind==='workbook')return;
        result=kind==='csv'?{data:scopeData(model,book,sheet,settings.scope,true,settings,api.analysisUI.visibleRow)}:currentOutput(book,sheet,settings);
        caption.textContent=result.data.length?result.data.map(item=>`${item.sheet.name}!${item.range}`).join(', '):'No cells in this scope.';
        if(kind==='pdf'&&result.pages.length) caption.textContent+=result.valid?` · Pages ${result.first}–${result.last} of ${result.pages.length}`:` · Enter pages from 1 to ${result.pages.length}.`;
        if(action)action.disabled=kind==='pdf'?!result.valid:!result.data.length;
      }
      const pdfSettings=kind==='pdf'?[outputScope(settings,update),printedRange(settings,update)]:[];
      const csvSettings=kind==='csv'?[field('Export scope',select([['active','Active worksheet'],['selection','Selection']],settings.scope,value=>{settings.scope=value;update();})),el('p','doc-muted','CSV stores evaluated values only. It does not preserve formulas, styles, or other sheets.')]:[];
      update();
      dialog(kind==='pdf'?'Publish as PDF':kind==='csv'?'Export CSV':'Download a Workbook Copy',el('div','doc-form',el('p','','Workbook: '+book.title),outputName,...pdfSettings,...csvSettings,caption,draftNote),finish=>{
        action=button(kind==='pdf'?'Publish':'Download',async()=>{
          try {
            const name=validFileName(stem.value);
            if(model.book()?.id!==book.id)throw new Error('Return to the original workbook to export this file.');
            action.disabled=true;
            let blob;
            if(kind==='pdf') blob=await pdfBlob(model,book,result.pages.slice(result.first-1,result.last),result.first);
            else if(kind==='csv') {
              const item=result.data[0];
              const values=item.rows.map(({r})=>item.columns.map(({c})=>model.value(model.address(r,c),item.sheet)));
              blob=new Blob(['\uFEFF',model.csv(values)],{type:'text/csv;charset=utf-8'});
            } else blob=new Blob([model.exportBook()],{type:'application/json'});
            if(!action.isConnected)return;
            download(`${name}${ext}`,blob);finish();say(`Download requested for ${name}${ext}`);
          } catch(error) {showError(status,error);action.disabled=false;stem.focus();}
        },{className:'doc-primary'});
        update();
        return [action,button('Cancel',()=>finish(true))];
      },{initial:stem,report:status});
      stem.select();
    }
    function exportPage() {
      const settings=outputState(), description=el('div');
      const pdf=button('Create PDF',()=>choose('pdf'),{glyph:'Export'});
      const type=button('Change File Type',()=>choose('types'),{glyph:'New'});
      function choose(format) {
        settings.format=format;
        pdf.setAttribute('aria-pressed',String(format==='pdf'));type.setAttribute('aria-pressed',String(format==='types'));
        description.replaceChildren(...(format==='pdf'?[el('h2','','Create PDF'),el('p','','Keep the printed layout in a file you can open independently of Cell Book.'),button('Create PDF…',()=>outputDialog('pdf'),{glyph:'Export',className:'doc-primary'})]:[
          el('h2','','Change File Type'),el('p','doc-muted','Download without changing the source workbook.'),
          el('div','doc-export-formats',button('CSV UTF-8…',()=>outputDialog('csv'),{glyph:'New'}),button('Cell Book Workbook…',()=>outputDialog('workbook'),{glyph:'Save'}))]));
      }
      choose(settings.format);
      return [el('div','doc-split doc-export',el('div','doc-location',pdf,type),el('div','doc-location-content',description))];
    }
    function sharePage() {
      return [el('h2','doc-info-title',workTitle()),el('div','doc-share-layout',
        el('section','doc-share-section',el('h2','','Share a link'),el('p','doc-muted','Sharing a link requires a connected account and a cloud location. Your local workbook has not been uploaded or shared.')),
        el('section','doc-share-section',el('h2','','Send a Copy'),el('p','','Download a copy to attach or share outside Cell Book.'),
          el('div','doc-actions',button('Workbook…',()=>outputDialog('workbook'),{glyph:'Save',className:'doc-primary'}),button('PDF…',()=>outputDialog('pdf'),{glyph:'Export'}))))];
    }
    function render() {
      if(firstRender) {
        firstRender=false;
        if(!prefs.start&&!model.book()) {enter(model.create());return;}
      }
      const book=model.book();
      if(book)sawBook=true;
      if(displayed==='Open'&&state.fileView!=='Open'&&browseBusy){openSerial++;browseBusy=false;}
      const supported=['Open','New','Home','Info','Save As','Print','Share','Export'];
      const page=supported.includes(state.fileView)&&(book||['Home','Open','New'].includes(state.fileView))?state.fileView:'Home';
      if(page!=='Save As')saveIntent=null;
      const started=!book;
      const title=el('div','doc-title',el('span','cell-book-mark','X'),el('span','doc-title-name',book?`${book.title} — Cell Book`:'Cell Book'));
      const navigation=rail(page,started);
      const caption=el('h1','doc-heading',page==='Home'?(started?'Welcome to Cell Book':'Home'):page);caption.tabIndex=-1;
      const body=el('section','doc-body',caption);
      const menu=button('',()=>{
        const open=files.classList.toggle('doc-menu-open');menu.setAttribute('aria-expanded',String(open));
        if(open) navigation.querySelector('[aria-current]')?.focus();
      },{glyph:'Menu',className:'doc-nav-toggle',title:'File destinations'});
      menu.setAttribute('aria-controls',navigation.id);menu.setAttribute('aria-expanded','false');
      const backButton=button('',back,{glyph:'Back',className:'doc-back',title:'Back to workbook'});
      title.append(menu,el('span','doc-narrow-path',page));
      if(!started) title.prepend(backButton);
      const pages={Home:home,New:newPage,Open:openPage,Info:info,'Save As':savePage,Print:printPage,Share:sharePage,Export:exportPage};
      body.append(...pages[page]());
      files.className=`doc-surface${started?' doc-start':''}${page==='Print'?' doc-print':''}`;
      if(!started) {
        const wideBack=button('',back,{glyph:'Back',className:'doc-back-wide',title:'Back to workbook'});
        navigation.prepend(wideBack);
      }
      files.replaceChildren(title,navigation,body);
      body.scrollTop=positions.get(page)??0;
      displayed=page;
      if(!started && !document.body.classList.contains('studio-inactive') && !panel.querySelector('[open]') && !files.contains(document.activeElement)) {
        if(page==='Save As') {files.querySelector('.doc-save-name')?.focus();files.querySelector('.doc-save-name')?.select();}
        else caption.focus({preventScroll:true});
      } else if(started&&page==='Home'&&!sawBook&&!document.body.classList.contains('studio-inactive')) {
        files.querySelector('.doc-template')?.focus({preventScroll:true});
      }
    }
    function key(event) {
      if(event.key!=='Escape')return false;
      if(files.classList.contains('doc-menu-open')) {
        files.classList.remove('doc-menu-open');const toggle=files.querySelector('.doc-nav-toggle');
        toggle.setAttribute('aria-expanded','false');toggle.focus();event.preventDefault();return true;
      }
      if(!model.book()&&displayed!=='Home') {go('Home','.doc-heading');event.preventDefault();return true;}
      return false;
    }
    return {render,save,saveAs,close,key};
  };
})();
