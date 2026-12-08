(() => {
  'use strict';
  const root = window.CellBook;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const input = (value = '', type = 'text') => Object.assign(make('input'), {type, value});
  const checkbox = checked => Object.assign(input('', 'checkbox'), {checked});
  const choice = (values, value) => {
    const el = make('select');
    for (const item of values) {
      const [key, label] = Array.isArray(item) ? item : [item, item];
      el.append(new Option(label, key));
    }
    if (value != null) el.value = value;
    return el;
  };
  const field = (name, control) => {
    const label = make('label', null, 'analysis-field');
    label.append(make('span', name), control);
    return label;
  };
  const button = (label, act, opts = {}) => {
    const b = Object.assign(make('button', label, opts.primary ? 'analysis-primary' : ''), {type:'button', disabled:!!opts.disabled});
    b.addEventListener('click', act);
    return b;
  };
  const fail = reason => { throw new Error(reason); };
  const kinds = ['Column', 'Bar', 'Line'];
  const palette = ['#217346','#3074af','#ad6a2f','#774b90','#727639'];
  const topics = {
    'Create a table': ['Insert', 'Select the records including the header, then choose Insert > Table. Confirm the range and whether the first row contains headers. Use the arrows in the table headers to filter.'],
    'Filter overdue invoices': ['Data', 'Choose a Status header filter, clear Select All, check Overdue and apply. Clear that column to show the excluded rows; filtering does not delete them.'],
    'Correct a rejected entry': ['Data', 'A Stop alert means the value is still a draft. Return to the cell, enter a value permitted by the Data Validation rule, and press Enter. Press Escape in the cell editor to keep the previous committed value.'],
    'Build and refresh a PivotTable': ['Insert', 'Choose Insert > PivotTable. Select the source and a destination. In PivotTable Fields, move Status to Rows and Amount to Values. After editing the source, choose Refresh in PivotTable Analyze.'],
    'Change chart data': ['Insert', 'Select the chart to expose Chart Design. Select Data shows the current source and lets you pick a different range without replacing the chart.'],
    'Freeze headings': ['View', 'Select the cell immediately below and to the right of the rows and columns you want pinned. Choose Freeze Panes; return to the same menu to unfreeze them.'],
    'Set a print area': ['Page Layout', 'Select the cells, choose Page Layout > Print Area > Set Print Area, then inspect File > Print. Worksheet zoom does not change the printed size.'],
    'Add a note or comment': ['Review', 'Notes annotate a cell without replies. Comments create a local thread that can be replied to and resolved.'],
    'Draw on the worksheet': ['Draw', 'Select a pen and draw over the cells. Choose Select or press Escape to return to cell selection. Eraser removes ink, not data.']
  };
  root.analysis = api => {
    const {model:m, state, elements:{sidebar,panel,worksheet}} = api;
    const sheet = m.sheet;
    const sessions = new Map();
    const navigationPanes = new Map();
    let scope, modal, gesture;
    const contextNames = {'table':'Table Design','chart':'Chart Design','pivot':'PivotTable Analyze'};
    function session(s = sheet()) {
      const key = `${m.book().id}/${s.id}`;
      if (!sessions.has(key)) sessions.set(key,{key,filters:new Map(),plain:null,selected:null,pane:null,tool:'Select',color:'#1965a7',width:2});
      return sessions.get(key);
    }
    const selection = () => sheet().selection.focus;
    const currentRange = () => span(m.selection());
    const span = refs => refs.length > 1 ? `${refs[0]}:${refs.at(-1)}` : refs[0];
    const ranges = new Map();
    function box(text) {
      const existing=ranges.get(text);
      if(existing)return existing;
      const parts = String(text ?? '').trim().replaceAll('$','').toUpperCase().split(':');
      if (parts.length > 2 || parts.some(a => !m.valid(a))) fail('Enter a range from A1 to Z120, such as A1:E7.');
      const a=m.point(parts[0]), b=m.point(parts.at(-1));
      const top=Math.min(a.r,b.r),left=Math.min(a.c,b.c),bottom=Math.max(a.r,b.r),right=Math.max(a.c,b.c);
      const first=refAt(top,left), last=refAt(bottom,right);
      const result={top,left,bottom,right,text:first===last?first:`${first}:${last}`,get refs(){return m.range(first,last);}};
      if(ranges.size>=128) ranges.delete(ranges.keys().next().value);
      ranges.set(result.text,result);
      return result;
    }
    const refAt = (r,c) => m.address(r,c);
    const inside = (b,pt) => pt.r >= b.top && pt.r <= b.bottom && pt.c >= b.left && pt.c <= b.right;
    const overlaps = (a,b) => a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;
    const id = () => crypto.randomUUID();
    const at = (kind,address = selection(), s = sheet()) => s.objects.find(o => {
      if (o.kind !== kind) return false;
      const area = objectRange(o);
      return area && inside(box(area),m.point(address));
    });
    const objectRange = o => o.kind === 'table' ? o.range : o.kind === 'pivot' ? o.output : null;
    const named = (s, prefix) => {
      let n = 1;
      while (s.objects.some(o => o.name === `${prefix}${n}`)) n++;
      return `${prefix}${n}`;
    };
    const byId = (s,id) => s?.objects.find(o => o.id === id);
    const captured = () => ({bookId:m.book().id,sheetId:sheet().id,returnTo:document.activeElement});
    const matches = t => m.book()?.id === t.bookId && sheet().id === t.sheetId;
    const announce = text => api.say(text);
    function focusAddress(ref, sheetId) {
      if (api.sheetUI?.selectAndReveal) api.sheetUI.selectAndReveal(ref,sheetId);
      else { if (sheetId) m.activateSheet(sheetId); m.select(ref); api.refresh(); api.sheetUI?.restore?.(); }
    }
    function refresh(message) { api.refresh(); if (message) announce(message); }
    function restoreFocus(target) {
      if (sheet()?.draft) { api.sheetUI?.restore?.(); return; }
      if (target?.isConnected) target.focus();
      else api.sheetUI?.focusGrid?.();
    }
    const finishEditMessage='Finish or cancel the cell edit before changing the worksheet.';
    function draftGate(kind) {
      if(kind==='Finish Edit')return api.sheetUI.commitEdit();
      api.sheetUI.cancelEdit();return true;
    }
    function scopedChange(label, action) {
      const s = sheet();
      if (s.protected && label !== 'Unprotect Sheet') fail('This worksheet is protected. Use Review > Unprotect Sheet.');
      if (s.draft) fail(finishEditMessage);
      return m.change(label, action);
    }
    function closeDialog(restore = true) {
      if (!modal) return;
      const {dialog,target} = modal;
      modal = null;
      dialog.close(); dialog.remove();
      if (restore && matches(target)) restoreFocus(target.returnTo);
    }
    function dialog(title, summary, submitLabel, body) {
      closeDialog(false);
      const target = captured();
      const node = make('dialog',null,'analysis-dialog');
      const form = make('form'), titleId = `analysis-title-${id()}`;
      const heading = make('h2',title); heading.id = titleId;
      node.setAttribute('aria-labelledby',titleId);
      const content = make('div',null,'analysis-dialog-body');
      if (summary) content.append(make('p',summary,'analysis-scope'));
      const feedback=make('div',null,'analysis-error');
      const error=make('p');error.setAttribute('role','alert');feedback.hidden=true;
      const editButtons=make('div',null,'analysis-action-row');
      for(const kind of ['Finish Edit','Cancel Cell Edit'])editButtons.append(button(kind,()=>{
        node.close();
        if(!draftGate(kind)||panel.querySelector('dialog[open]')){closeDialog(false);return;}
        node.showModal();
        feedback.hidden=true;
        submit.focus();
      }));
      feedback.append(error,editButtons);
      const footer = make('footer');
      const submit = Object.assign(make('button',submitLabel,'analysis-primary'),{type:'submit'});
      footer.append(button('Cancel',()=>closeDialog()),submit);
      const showError = message => { feedback.hidden=false;error.textContent=message;editButtons.hidden=message!==finishEditMessage; };
      const apply = body(content,showError);
      form.append(heading,content,feedback,footer); node.append(form); panel.append(node);
      modal = {dialog:node,target,showError};
      node.addEventListener('cancel',e=>{ e.preventDefault(); closeDialog(); });
      form.addEventListener('submit',e=>{
        e.preventDefault();
        if (!matches(target)) return closeDialog(false);
        try {
          const outcome = apply();
          closeDialog(false); refresh(typeof outcome === 'string' ? outcome : '');
          if (typeof outcome === 'function') outcome();
          else restoreFocus(target.returnTo);
        } catch (err) { showError(err.message); }
      });
      node.showModal(); content.querySelector('input:not([type=hidden]), select, textarea, button')?.focus();
    }
    function safe(action) {
      try { action(); } catch (error) {
        if(modal){modal.showError(error.message);return;}
        dialog('Cell Book',sheet().name,error.message===finishEditMessage?'Continue':'OK',area=>{
          const message=make('p',error.message);message.setAttribute('role','alert');area.append(message);
          return ()=>{
            if(error.message!==finishEditMessage)return;
            if(sheet().draft)fail(finishEditMessage);
            action();
          };
        });
        if(error.message===finishEditMessage)modal.showError(error.message);
      }
    }
    function dataRegion(s = sheet()) {
      const current = box(currentRange());
      if (current.top!==current.bottom||current.left!==current.right) return current;
      const rows = new Set(Object.keys(s.cells).filter(a => m.read(a,s) !== '').map(a=>m.point(a).r));
      if (!rows.has(current.top)) return current;
      let top=current.top,bottom=current.bottom;
      while (rows.has(top-1)) top--;
      while (rows.has(bottom+1)) bottom++;
      const cols = Object.keys(s.cells).filter(a=>m.read(a,s)!=='').map(a=>m.point(a)).filter(p=>p.r>=top&&p.r<=bottom).map(p=>p.c);
      let left=current.left,right=current.right;
      const occupied = new Set(cols);
      if (!occupied.has(left)) return current;
      while (occupied.has(left-1)) left--;
      while (occupied.has(right+1)) right++;
      return box(`${refAt(top,left)}:${refAt(bottom,right)}`);
    }
    function checkSpace(s,b,{except=null,empty=false} = {}) {
      if (s.objects.some(o=>o.id!==except && objectRange(o) && overlaps(box(objectRange(o)),b))) fail('Choose a range that does not overlap a table or PivotTable.');
      if (empty && b.refs.some(a=>m.read(a,s) !== '' || s.notes[a])) fail('The destination contains data or annotations. Choose an empty range.');
    }
    function createTable() {
      const target = sheet(), original = dataRegion();
      dialog('Create Table',target.name,'OK', area=>{
        const source=input(original.text), headings=checkbox(true);
        area.append(field('Where is the data for your table?',source),field('My table has headers',headings));
        return ()=>{
          const b=box(source.value), added=headings.checked?0:1;
          if (b.bottom-b.top+1+added<2) fail('Select a header and at least one data row.');
          const dest=box(`${refAt(b.top,b.left)}:${refAt(b.bottom+added,b.right)}`);
          checkSpace(target,dest);
          if (added && Array.from({length:b.right-b.left+1},(_,i)=>refAt(dest.bottom,b.left+i)).some(a=>m.read(a,target)!==''||target.notes[a])) fail('An additional row is needed for generated column headings.');
          if (added && (b.refs.some(a => target.notes[a]) || target.validations.some(rule=>rule.addresses.some(a=>b.refs.includes(a))))) fail('The range contains annotations or validation. Supply existing headings to leave these attached.');
          const names=Array.from({length:b.right-b.left+1},(_,i)=>headings.checked?String(m.value(refAt(b.top,b.left+i),target)).trim():`Column${i+1}`);
          if (names.some(n=>!n) || new Set(names.map(n=>n.toLowerCase())).size!==names.length) fail('Table headings must be nonempty and unique.');
          const obj={id:id(),kind:'table',name:named(target,'Table'),range:dest.text,headings:true,banded:true,buttons:true,total:false,style:'Green'};
          scopedChange('Create Table',s=>{
            if (added) for(let r=b.bottom;r>=b.top;r--) for(let c=b.left;c<=b.right;c++) {
              const from=refAt(r,c), to=refAt(r+1,c);
              if(s.cells[from]) s.cells[to]=s.cells[from]; else delete s.cells[to];
              delete s.cells[from];
            }
            if(added) names.forEach((raw,i)=>{s.cells[refAt(b.top,b.left+i)]={raw,style:{}};});
            s.objects.push(obj);
          });
          return ()=>{ focusAddress(dest.refs[0]); announce(`${obj.name} created from ${dest.text}.`); };
        };
      });
    }
    function sourceFor(text,s=sheet()) {
      const tbl=s.objects.find(o=>o.kind==='table'&&o.name.toLowerCase()===text.trim().toLowerCase());
      return tbl ? {sheetId:s.id,tableId:tbl.id,range:tbl.range} : {sheetId:s.id,range:box(text).text};
    }
    function sourceArea(source) {
      const s=m.book()?.sheets.find(x=>x.id===source.sheetId);
      if (!s) return null;
      const table=source.tableId ? byId(s,source.tableId) : null;
      if (source.tableId && !table) return null;
      return {s, b:box(table?.range ?? source.range), table};
    }
    function sourceLabel(src) {
      const found=sourceArea(src);
      return found ? `${found.s.name}!${found.table?.name ?? found.b.text}` : 'Source unavailable';
    }
    function sourceData(source, visible=false) {
      const found=sourceArea(source);
      if (!found) return null;
      const {s,b}=found, width=b.right-b.left+1;
      const headers=Array.from({length:width},(_,c)=>String(m.value(refAt(b.top,b.left+c),s)));
      const values=[];
      for(let r=b.top+1;r<=b.bottom;r++) if (!visible || rowVisible(r,s)) values.push(Array.from({length:width},(_,c)=>m.value(refAt(r,b.left+c),s)));
      return {headers,values};
    }
    function chartAnchor(s, source) {
      const resolved=sourceArea(source);
      const b=resolved.s===s?resolved.b:box(currentRange());
      const scale=s.view.zoom/100, width=Number.parseFloat(getComputedStyle(worksheet).getPropertyValue('--analysis-chart-width'));
      const colSize=c=>s.view.hiddenCols.includes(c)?0:Number(s.widths[refAt(0,c).slice(0,-1)]??80)*scale;
      const rowSize=r=>rowVisible(r,s)?Number(s.heights[r+1]??20)*scale:0;
      const sum=(size,from,to)=>{let pixels=0;for(let i=from;i<to;i++)pixels+=size(i);return pixels;};
      const next=(size,start,end)=>{for(let i=start;i<end;i++)if(size(i)>0)return i;return null;};
      const left=next(colSize,b.left,b.right+1), top=next(rowSize,b.top,b.bottom+1);
      const right=next(colSize,b.right+2,m.cols), below=next(rowSize,b.bottom+2,m.rows);
      const fitsRight=right!==null&&top!==null&&sum(colSize,right,m.cols)>=width;
      if(fitsRight&&sum(colSize,b.left,right)+width+38<=worksheet.clientWidth)return refAt(top,right);
      if(below!==null&&left!==null&&sum(rowSize,below,m.rows)>=225&&sum(colSize,left,m.cols)>=width)return refAt(below,left);
      if(fitsRight)return refAt(top,right);
      const start=next(colSize,0,b.left-1);
      if(start!==null&&top!==null&&sum(colSize,start,b.left-1)>=width)return refAt(top,start);
      const first=next(rowSize,0,b.top-1);
      if(first!==null&&left!==null&&sum(rowSize,first,b.top-1)>=225&&sum(colSize,left,m.cols)>=width)return refAt(first,left);
      fail('There is not enough space beside the data for this chart. Choose a smaller source range.');
    }
    function chooseChart(kind = 'Column', existing = null, sourceOnly = false) {
      const s=sheet(), picked=dataRegion(), t=at('table');
      const seed=existing?.source ?? {sheetId:s.id,range:picked.text,tableId:t&&(s.selection.anchor===s.selection.focus||t.range===picked.text)?t.id:undefined};
      const book=m.book();
      dialog(sourceOnly?'Select Data Source':existing?'Change Chart Type':'Insert Chart',existing?.name ?? s.name,existing?'Apply':'OK',area=>{
        const sourceSheet=choice(book.sheets.map(tab=>[tab.id,tab.name]),seed.sheetId);
        const source=input(sourceArea(seed)?.table?.name ?? seed.range);
        const title=input(existing?.name ?? 'Chart Title');
        const type=choice(kinds,existing?.type ?? kind);
        const visible=checkbox(existing?.visibleOnly ?? true);
        const preview=make('div',null,'analysis-chart-preview');
        const draft=()=>({id:existing?.id,kind:'chart',name:title.value.trim()||'Chart Title',type:type.value,visibleOnly:visible.checked,source:sourceFor(source.value,book.sheets.find(tab=>tab.id===sourceSheet.value))});
        const renderPreview=()=>{
          try { preview.replaceChildren(chartPlot(draft())); }
          catch { preview.replaceChildren(make('p','Enter a valid chart source to preview it.')); }
        };
        area.append(field('Source sheet',sourceSheet),field('Data range or table',source));
        if(!sourceOnly) area.append(field('Chart type',type),field('Chart title',title));
        area.append(field('Show data in visible rows only',visible),preview);
        area.addEventListener('input',renderPreview); renderPreview();
        return ()=>{
          const obj=draft(), data=sourceData(obj.source);
          if(!data?.values.length || !data.values.some(row=>row.some((v,i)=>i>0&&typeof v==='number'))) fail('Select headers and at least one numeric series after the label column.');
          if(!existing)obj.anchor=chartAnchor(s,obj.source);
          scopedChange(existing?'Edit Chart':'Insert Chart', target=>{
            if(existing) Object.assign(byId(target,existing.id),obj);
            else { obj.id=id(); target.objects.push(obj); }
          });
          return ()=>activateObject(obj.id,true);
        };
      });
    }
    function chartPlot(o) {
      const chart=make('div',null,'analysis-chart-plot');
      if(o.showTitle!==false) chart.append(make('strong',o.name));
      const data=sourceData(o.source,o.visibleOnly);
      if(!data) { chart.append(make('p','Chart source is unavailable. Use Select Data to repair it.')); return chart; }
      const {headers,values}=data, series=headers.map((_,i)=>i).filter(i=>i>0&&values.some(row=>typeof row[i]==='number'));
      if(!series.length) { chart.append(make('p','No visible numeric values. Clear the source filter to show more rows.')); return chart; }
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 350 175'); svg.setAttribute('aria-hidden','true');
      function shape(tag,attrs,text) { const n=document.createElementNS(svg.namespaceURI,tag); Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v)); if(text!=null)n.textContent=text; svg.append(n); }
      const bar=o.type==='Bar', lo=Math.min(0,...values.flatMap(r=>series.map(i=>typeof r[i]==='number'?r[i]:0))),hi=Math.max(0,...values.flatMap(r=>series.map(i=>typeof r[i]==='number'?r[i]:0)));
      const x=44,y=12,w=294,h=128;
      const ratio=n=>(n-lo)/(hi-lo||1), horizontal=n=>x+w*ratio(n), vertical=n=>y+h*(1-ratio(n));
      for(let j=0;j<=4;j++) {
        const value=lo+(hi-lo)*j/4, a=horizontal(value), b=vertical(value);
        shape('line',bar?{x1:a,x2:a,y1:y,y2:y+h,stroke:'#dce2e1'}:{x1:x,x2:x+w,y1:b,y2:b,stroke:'#dce2e1'});
        shape('text',bar?{x:a,y:y+h+14,'text-anchor':'middle'}:{x:x-4,y:b+3,'text-anchor':'end'},String(Number(value.toPrecision(4))));
      }
      const step=(bar?h:w)/values.length, size=Math.max(.7,(step*.76)/series.length);
      const points=series.map(()=>[]);
      values.forEach((row,j)=>{
        const offset=j*step;
        if(j%Math.ceil(values.length/8)===0) shape('text',bar?{x:x-4,y:y+offset+step*.62,'text-anchor':'end'}:{x:x+offset+step/2,y:y+h+14,'text-anchor':'middle'},String(row[0]).slice(0,10));
        series.forEach((i,k)=>{
          const v=row[i]; if(typeof v!=='number') { points[k].push(null); return; }
          const fill=palette[(k+(o.palette??0))%palette.length], inset=step*.12+k*size;
          if(o.type==='Line') { points[k].push([x+offset+step/2,vertical(v)]); return; }
          const rect=bar?{x:Math.min(horizontal(v),horizontal(0)),y:y+offset+inset,width:Math.abs(horizontal(v)-horizontal(0)),height:size}:{x:x+offset+inset,y:Math.min(vertical(v),vertical(0)),width:size,height:Math.abs(vertical(v)-vertical(0))};
          shape('rect',{...rect,fill});
        });
      });
      if(o.type==='Line') points.forEach((line,k)=>line.forEach((p,i)=>{if(!p)return;const color=palette[(k+(o.palette??0))%palette.length];const prev=line[i-1];if(prev)shape('line',{x1:prev[0],y1:prev[1],x2:p[0],y2:p[1],stroke:color,'stroke-width':2});shape('circle',{cx:p[0],cy:p[1],r:2.6,fill:color});}));
      chart.append(svg);
      if(o.axisTitle) chart.append(make('small',o.axisTitle,'analysis-axis'));
      if(o.legend!==false) {
        const legend=make('div',null,'analysis-legend');
        series.forEach((i,k)=>{const key=make('span',headers[i]||`Series ${i}`); key.style.setProperty('--series',palette[(k+(o.palette??0))%palette.length]); legend.append(key);}); chart.append(legend);
      }
      return chart;
    }
    function chartDetails(o) {
      const data=sourceData(o.source,o.visibleOnly), details=make('details',null,'analysis-chart-values');
      details.append(make('summary','Chart data'));
      if(data) details.append(dataTable(data.headers,data.values));
      else details.append(make('p','No source data.'));
      return details;
    }
    function dataTable(headers,values) {
      const table=make('table',null,'analysis-data-table'), top=table.createTHead().insertRow(), body=table.createTBody();
      headers.forEach(h=>{const th=make('th',h);th.scope='col';top.append(th);});
      values.forEach(row=>{const line=body.insertRow();row.forEach(v=>{line.insertCell().textContent=v;});});
      return table;
    }
    function chartFormat(o,part) {
      dialog(part,o.name,'Apply',area=>{
        let changes;
        if(part==='Add Chart Element'){
          const title=input(o.name), titleOn=checkbox(o.showTitle!==false), legend=checkbox(o.legend!==false), axis=input(o.axisTitle??'');
          area.append(field('Chart title',title),field('Show title',titleOn),field('Legend',legend),field('Axis title',axis));
          changes=()=>({name:title.value.trim()||'Chart Title',showTitle:titleOn.checked,legend:legend.checked,axisTitle:axis.value.trim()});
        } else if(part==='Alt Text'){
          const alt=make('textarea');alt.value=o.alt??'';
          area.append(field('Describe this chart',alt));changes=()=>({alt:alt.value.trim()});
        } else {
          const colorKey=part==='Shape Fill'?'fill':'outline';
          const color=input(o[colorKey]??(colorKey==='fill'?'#ffffff':'#9aa9a1'),'color');
          area.append(field(part,color));changes=()=>({[colorKey]:color.value});
        }
        return ()=>{scopedChange(part,s=>Object.assign(byId(s,o.id),changes()));return `${part} applied.`;};
      });
    }
    function chartStyle(o,palette,label) {
      scopedChange('Chart Style',s=>{byId(s,o.id).palette=palette;});
      refresh(`Chart style set to ${label}.`);
    }
    function pivotSnapshot(source) {
      const data=sourceData(source);
      if(!data?.values.length || data.headers.some(h=>!h.trim()) || new Set(data.headers.map(h=>h.toLowerCase())).size!==data.headers.length) fail('Select a source with a unique nonblank heading for each column and at least one data row.');
      return data;
    }
    function pivotGrid(o) {
      const {headers,values}=o.snapshot, {Rows,Columns,Values,Filters}=o.layout;
      const index = name=>headers.indexOf(name);
      const records=values.filter(row=>Filters.every(name=>!Object.hasOwn(o.criteria,name)||String(row[index(name)])===o.criteria[name]));
      const keys=(fields,row)=>JSON.stringify(fields.map(f=>row[index(f)]??''));
      const labels=key=>JSON.parse(key).map(value=>String(value)||'(blank)').join(' / ');
      const empty='[]', groupRows=new Map(), groupCols=new Set();
      for(const row of records){const key=keys(Rows,row), col=keys(Columns,row);
        if(!groupRows.has(key))groupRows.set(key,[]);groupRows.get(key).push([col,row]);groupCols.add(col);}
      if(!groupCols.size)groupCols.add(Columns.length?'["(no matches)"]':empty);
      const fields=Values, columns=[...groupCols];
      const addTotalColumn=Columns.length&&o.design?.columnTotals!==false;
      const addTotalRow=o.design?.rowTotals!==false;
      const labelFor=f=>`${o.aggregation[f]??'Sum'} of ${f}`;
      const first=[Rows.join(' / ')||'Row Labels',...columns.flatMap(c=>fields.map(f=>Columns.length?`${labels(c)} · ${labelFor(f)}`:labelFor(f)))];
      if(addTotalColumn) first.push(...fields.map(f=>`Total ${labelFor(f)}`));
      function aggregate(items,f){const nums=items.map(r=>r[index(f)]); return o.aggregation[f]==='Count'?nums.filter(v=>v!=='').length:nums.reduce((n,v)=>n+(typeof v==='number'?v:0),0);}
      function rowLine(label,items) {
        const line=[label,...columns.flatMap(c=>fields.map(f=>aggregate(items.filter(([key])=>key===c).map(([,r])=>r),f)))];
        if(addTotalColumn)line.push(...fields.map(f=>aggregate(items.map(([,r])=>r),f)));
        return line;
      }
      const body=[...groupRows].filter(([key])=>key!==empty).map(([key,items])=>rowLine(labels(key),items));
      const all=[...groupRows.values()].flat();
      if(addTotalRow)body.push(rowLine('Grand Total',all));
      else if(!Rows.length&&fields.length)body.push(rowLine('Total',all));
      return [first,...body];
    }
    function writePivotOutput(o,s) {
      const {r,c}=m.point(o.anchor), grid=pivotGrid(o), bottom=r+grid.length-1,right=c+grid[0].length-1;
      if(bottom>=m.rows||right>=m.cols) fail('The PivotTable output does not fit on this sheet. Move its destination or remove a field.');
      const b=box(`${o.anchor}:${refAt(bottom,right)}`), old=o.output&&box(o.output);
      const source=sourceArea(o.source);
      if(source?.s===s&&overlaps(source.b,b))fail('Choose a destination outside the PivotTable source.');
      checkSpace(s,b,{except:o.id});
      if(b.refs.some(a=>(!old||!inside(old,m.point(a)))&&(m.read(a,s)!==''||s.notes[a]||s.validations.some(v=>v.addresses.includes(a)))))fail('The output would overwrite existing data or settings. Use another destination or remove a field.');
      if(old)for(const a of old.refs)if(!inside(b,m.point(a)))delete s.cells[a];
      const meter=make('canvas').getContext('2d');
      meter.font='600 13px \"Segoe UI\", Arial, sans-serif';
      for(let col=0;col<grid[0].length;col++){
        const cIndex=c+col, label=refAt(0,cIndex).slice(0,-1);
        const before=Number(s.widths[label]??80);
        const width=Math.ceil(Math.max(...grid.map(row=>meter.measureText(String(row[col]??'')).width)))+(col===0?36:16);
        if(width>before)s.widths[label]=width;
      }
      grid.forEach((row,i)=>row.forEach((value,j)=>{
        const addr=refAt(r+i,c+j);
        const raw=typeof value==='string'&&value!==''?`'${value}`:String(value??'');
        s.cells[addr]={raw,style:s.cells[addr]?.style??{}};
      }));
      o.output=b.text;
    }
    const pivotStale=o=>JSON.stringify(sourceData(o.source))!==JSON.stringify(o.snapshot);
    function pivotFields(committed) {
      const s=sheet(), st=session(), deferred=st.pivotDraft?.id===committed.id;
      const o=deferred?st.pivotDraft:committed, search=input(st.fieldSearch??'','search');
      const result=make('div',null,'analysis-fields');
      const draw=()=>{
        const query=search.value.trim().toLowerCase();
        result.replaceChildren(...o.snapshot.headers.filter(name=>name.toLowerCase().includes(query)).map(name=>{
          const active=Object.keys(o.layout).find(z=>o.layout[z].includes(name));
          const add=checkbox(Boolean(active));
          add.addEventListener('change',()=>safe(()=>movePivotField(o,name,add.checked?(o.snapshot.values.some(r=>typeof r[o.snapshot.headers.indexOf(name)]==='number')?'Values':'Rows'):'Unused')));
          const move=choice(['Unused','Filters','Columns','Rows','Values'],active??'Unused'); move.setAttribute('aria-label',`Move ${name} to`);
          move.addEventListener('change',()=>safe(()=>movePivotField(o,name,move.value)));
          const row=make('div',null,'analysis-field-row'); row.append(field(name,add),move);
          row.draggable=true; row.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',name));
          return row;
        }));
      };
      search.setAttribute('aria-label','Search PivotTable fields'); search.addEventListener('input',()=>{session().fieldSearch=search.value;draw();});draw();
      const wells=make('div',null,'analysis-wells');
      for(const [zone,names] of Object.entries(o.layout)) {
        const section=make('section');section.append(make('strong',zone));
        section.addEventListener('dragover',e=>e.preventDefault());
        section.addEventListener('drop',e=>{e.preventDefault();const name=e.dataTransfer.getData('text/plain');if(o.snapshot.headers.includes(name))safe(()=>movePivotField(o,name,zone));});
        names.forEach(name=>{
          if(zone==='Filters') {
            const options=[['value:all','(All)'],...[...new Set(o.snapshot.values.map(row=>String(row[o.snapshot.headers.indexOf(name)])))].map(v=>[`value=${v}`,v||'(blank)'])];
            const select=choice(options,Object.hasOwn(o.criteria,name)?`value=${o.criteria[name]}`:'value:all');select.setAttribute('aria-label',`Filter by ${name}`);
            select.addEventListener('change',()=>safe(()=>mutatePivot(o,copy=>{
              if(select.value==='value:all')delete copy.criteria[name];
              else copy.criteria={...copy.criteria,[name]:select.value.slice(6)};
            },'Filter PivotTable')));
            section.append(field(name,select));
          } else if(zone==='Values') {
            const fn=choice(['Sum','Count'],o.aggregation[name]); fn.setAttribute('aria-label',`Summarize ${name} by`);
            fn.addEventListener('change',()=>safe(()=>mutatePivot(o,copy=>{copy.aggregation={...copy.aggregation,[name]:fn.value};},'Value Field Settings')));
            section.append(field(name,fn));
          } else section.append(make('div',name));
        });
        wells.append(section);
      }
      const from=make('p',sourceLabel(o.source),'analysis-scope');
      if(pivotStale(committed))from.append(make('strong',' · Refresh required','analysis-warning'));
      const defer=checkbox(deferred);
      defer.addEventListener('change',()=>{
        if(defer.checked)st.pivotDraft=structuredClone(committed);else st.pivotDraft=null;
        renderPane();sidebar.querySelector('[data-pivot-defer]')?.focus();
      });
      defer.dataset.pivotDefer='true';
      const update=button('Update',()=>safe(()=>{
        const {design,output}=byId(sheet(),committed.id);
        const pending={...st.pivotDraft,design,output};
        scopedChange('Update PivotTable',target=>{writePivotOutput(pending,target);Object.assign(byId(target,committed.id),pending);});
        st.pivotDraft=structuredClone(byId(sheet(),committed.id));refresh('PivotTable updated.');
        sidebar.querySelector('[data-pivot-update]')?.focus();
      }),{disabled:!deferred});
      update.dataset.pivotUpdate='true';
      const layoutControls=make('div',null,'analysis-action-row');
      layoutControls.append(field('Defer Layout Update',defer),update);
      return [from,search,result,wells,layoutControls,button('Refresh',()=>safe(()=>refreshPivot(committed))),button('Go to PivotTable',()=>focusAddress(o.anchor,s.id))];
    }
    function mutatePivot(o,rewrite,label) {
      const st=session(), pending=st.pivotDraft?.id===o.id;
      if(pending&&label!=='Refresh PivotTable'){
        rewrite(st.pivotDraft);renderPane();
        return;
      }
      if(pending)fail('Update or turn off Defer Layout Update before refreshing the source.');
      const copy=structuredClone(o); rewrite(copy);
      scopedChange(label,s=>{writePivotOutput(copy,s);Object.assign(byId(s,o.id),copy);});refresh(label);
    }
    function pivotAppearance(o,patch,label) {
      scopedChange(label,s=>{const live=byId(s,o.id);live.design={...live.design,...patch};});
      refresh(label);
    }
    const totalOptions=[
      ['On for Rows and Columns',true,true],
      ['On for Rows Only',false,true],
      ['On for Columns Only',true,false],
      ['Off for Rows and Columns',false,false]
    ];
    function pivotTotals(o) {
      const current=totalOptions.find(([,row,col])=>row===(o.design?.rowTotals!==false)&&col===(o.design?.columnTotals!==false));
      dialog('Grand Totals',o.name,'Apply',area=>{
        const mode=choice(totalOptions.map(([label])=>label),current[0]);
        area.append(field('Show Grand Totals',mode));
        return ()=>{
          const [,rowTotals,columnTotals]=totalOptions.find(([label])=>label===mode.value);
          const design={...o.design,rowTotals,columnTotals};
          scopedChange('PivotTable Grand Totals',s=>{
            const live=byId(s,o.id), next={...live,design};writePivotOutput(next,s);Object.assign(live,next);
          });
          return 'PivotTable grand totals updated.';
        };
      });
    }
    function movePivotField(o,name,zone) {
      mutatePivot(o,copy=>{
        for(const list of Object.values(copy.layout)){const i=list.indexOf(name);if(i>=0)list.splice(i,1);}
        if(zone!=='Unused') copy.layout[zone].push(name);
        if(zone==='Values'&&!copy.aggregation[name])copy.aggregation[name]=copy.snapshot.values.some(r=>typeof r[copy.snapshot.headers.indexOf(name)]==='number')?'Sum':'Count';
      },'Change PivotTable Fields');
      sidebar.querySelector(`[aria-label="Move ${CSS.escape(name)} to"]`)?.focus();
    }
    function refreshPivot(o, source=o.source) {
      const next=pivotSnapshot(source);
      const missing=Object.values(o.layout).flat().filter(h=>!next.headers.includes(h));
      if(missing.length)fail(`Source fields are missing: ${missing.join(', ')}. Remove them in PivotTable Fields before refreshing.`);
      mutatePivot(o,copy=>{copy.snapshot=next;copy.source=source;},'Refresh PivotTable');
    }
    function pivotDialog(existing=null,recommended=false) {
      const s=sheet(), book=m.book(), table=at('table');
      dialog(existing?'Change PivotTable Data Source':'PivotTable from Table or Range',s.name,existing?'Apply':'OK',area=>{
        const sourceSheet=choice(book.sheets.map(tab=>[tab.id,tab.name]),existing?.source.sheetId??s.id);
        const source=input(existing?(sourceArea(existing.source)?.table?.name??existing.source.range):(table?.name??dataRegion().text));
        const fresh=Object.assign(input('new','radio'),{name:'pivot-destination',checked:true});
        const reuse=Object.assign(input('existing','radio'),{name:fresh.name});
        const location=input('H3');
        area.append(field('Source worksheet',sourceSheet),field('Table/Range',source));
        if(!existing){
          const destinations=make('fieldset',null,'analysis-pivot-destination');
          destinations.append(make('legend','Choose where to place the PivotTable'),field('New Worksheet',fresh),field('Existing Worksheet',reuse),field('Location',location));
          location.disabled=true;location.required=true;
          destinations.addEventListener('change',e=>{if(e.target===fresh||e.target===reuse)location.disabled=!reuse.checked;});
          area.append(destinations);
        }
        return ()=>{
          const sourceRef=sourceFor(source.value,book.sheets.find(tab=>tab.id===sourceSheet.value));
          if(existing){ refreshPivot(existing,sourceRef); return 'PivotTable source changed.'; }
          const newSheet=fresh.checked, anchor=newSheet?'A3':location.value.trim().toUpperCase();
          if(!m.valid(anchor))fail('Enter a valid destination cell, such as H3.');
          const obj={id:id(),kind:'pivot',name:named(s,'PivotTable'),source:sourceRef,anchor,snapshot:pivotSnapshot(sourceRef),layout:{Filters:[],Columns:[],Rows:[],Values:[]},criteria:{},aggregation:{}};
          if(recommended){
            const {headers,values}=obj.snapshot;
            const numeric=headers.find((_,i)=>values.some(r=>typeof r[i]==='number'));
            const categories=headers.map((h,i)=>({h,distinct:new Set(values.map(row=>row[i])).size}))
              .filter(({h,distinct})=>h!==numeric&&distinct>1).sort((a,b)=>a.distinct-b.distinct);
            if(categories.length)obj.layout.Rows.push(categories[0].h);
            if(numeric){obj.layout.Values.push(numeric);obj.aggregation={[numeric]:'Sum'};}
          }
          let dest=s;
          scopedChange('Insert PivotTable',(_,b)=>{
            if(newSheet)dest=newWorksheet(b);
            writePivotOutput(obj,dest);dest.objects.push(obj);
            if(newSheet){b.sheets.push(dest);b.sheetId=dest.id;}
          });
          return ()=>{focusAddress(anchor,dest.id);openPane({kind:'pivot',id:obj.id});announce(`${obj.name} created from ${sourceLabel(sourceRef)}.`);};
        };
      });
    }
    function newWorksheet(book) {
      let n=1;while(book.sheets.some(s=>s.name===`Sheet${n}`))n++;
      return m.makeSheet(`Sheet${n}`);
    }
    function filterContext(s=sheet(),address=selection()) {
      const table=at('table',address,s);
      if(table)return {id:table.id,range:table.range,table};
      const rule=session(s).plain;
      return rule&&inside(box(rule.range),m.point(address))?rule:null;
    }
    function predicates(scope,s=sheet()) { return session(s).filters.get(scope.id); }
    function accepted(rule,value) {
      if(!rule)return true;
      if(rule.values)return rule.values.includes(String(value));
      const needle=rule.query.toLowerCase(), current=String(value).toLowerCase();
      if(rule.op==='Contains')return current.includes(needle);
      if(rule.op==='Equals')return current===needle;
      return value!==''&&Number.isFinite(Number(value))&&(rule.op==='Greater than'?Number(value)>Number(needle):Number(value)<Number(needle));
    }
    function rowVisible(r,s=sheet()) {
      if(s.view.hiddenRows.includes(r))return false;
      const st=session(s);
      if(!st.filters.size)return true;
      const matches=(o,rules)=>{
        if(!rules)return true;
        const b=box(o.range);
        return r<=b.top||r>b.bottom||Object.entries(rules).every(([col,rule])=>+col>b.right||accepted(rule,m.value(refAt(r,+col),s)));
      };
      for(const o of s.objects)if(o.kind==='table'&&!matches(o,st.filters.get(o.id)))return false;
      return !st.plain||matches(st.plain,st.filters.get(st.plain.id));
    }
    function countRows(ctx) {
      const b=box(ctx.range);let visible=0;
      for(let r=b.top+1;r<=b.bottom;r++)if(rowVisible(r))visible++;
      return `${visible} of ${b.bottom-b.top} data rows visible`;
    }
    function dirtyFilterView() {
      const view=sheet().view;view.filterRevision=(view.filterRevision??0)+1;
    }
    function writeFilter(ctx,col,rule) {
      const filters=session().filters, next={...filters.get(ctx.id)};
      if(rule)next[col]=rule;else delete next[col];
      if(Object.keys(next).length)filters.set(ctx.id,next);else filters.delete(ctx.id);
      dirtyFilterView();
      return countRows(ctx);
    }
    function headerFilter(ctx,col) {
      const b=box(ctx.range), s=sheet(), addr=refAt(b.top,col), title=String(m.value(addr,s)||addr), before=predicates(ctx)?.[col];
      dialog(`Filter ${title}`,`${s.name}!${ctx.range}`,'OK',area=>{
        const controls=make('div',null,'analysis-action-row');
        const sortFromMenu=direction=>{closeDialog(false);sortDialog(direction,ctx,col);};
        controls.append(button('Sort A to Z',()=>sortFromMenu('Ascending')),button('Sort Z to A',()=>sortFromMenu('Descending')),button('Clear This Column',()=>{closeDialog(false);refresh(writeFilter(ctx,col,null));restoreFocus(null);}));
        const search=input('','search'), query=input(before?.query??''), op=choice(['Values','Contains','Equals','Greater than','Less than'],before?.op??'Values');
        const values=[...new Set(Array.from({length:b.bottom-b.top},(_,i)=>String(m.value(refAt(b.top+i+1,col),s))))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
        const selected=new Set(before?.values??values), choices=make('div',null,'analysis-check-list');
        const all=checkbox(false), empty=make('p','No checklist values match.');
        function draw(){
          const list=values.filter(v=>v.toLowerCase().includes(search.value.toLowerCase()));
          all.checked=list.length>0&&list.every(v=>selected.has(v));all.indeterminate=!all.checked&&list.some(v=>selected.has(v));
          all.onchange=()=>{for(const v of list)if(all.checked)selected.add(v);else selected.delete(v);draw();choices.querySelector('input')?.focus();};
          choices.replaceChildren(field('Select All',all),...list.map(v=>{const tick=checkbox(selected.has(v));tick.addEventListener('change',()=>{if(tick.checked)selected.add(v);else selected.delete(v);all.checked=list.every(x=>selected.has(x));all.indeterminate=!all.checked&&list.some(x=>selected.has(x));});return field(v||'(Blanks)',tick);}));
          if(!list.length)choices.append(empty);
        }
        const queryField=field('Value to compare',query), searchField=field('Search values',search);
        function layout(){const mode=op.value==='Values';choices.hidden=!mode;searchField.hidden=!mode;queryField.hidden=mode;}
        op.addEventListener('change',layout);search.addEventListener('input',draw);draw();layout();
        area.append(controls,field('Filter by',op),queryField,searchField,choices);
        return ()=>{
          if(op.value==='Values')return writeFilter(ctx,col,selected.size===values.length?null:{values:[...selected]});
          if(!query.value.trim()||(['Greater than','Less than'].includes(op.value)&&!Number.isFinite(Number(query.value))))fail('Enter a value of the selected condition type.');
          return writeFilter(ctx,col,{op:op.value,query:query.value.trim()});
        };
      });
    }
    function toggleFilter() {
      const s=sheet(), ctx=filterContext(s), first=m.point(selection()).c;
      if(ctx?.table){headerFilter(ctx,first);return;}
      const st=session(s);
      if(ctx){st.filters.delete(ctx.id);st.plain=null;dirtyFilterView();refresh('Range filter removed.');return;}
      const b=dataRegion();if(b.top===b.bottom)fail('Select a header and at least one data row.');
      st.plain={id:'range',range:b.text};st.filters.delete('range');dirtyFilterView();refresh(`Filter enabled for ${b.text}.`);
    }
    function clearFilters() {
      const hit=filterContext(), st=session();
      if(hit)st.filters.delete(hit.id);else st.filters.clear();
      dirtyFilterView();
      refresh(hit?countRows(hit):'Worksheet filters cleared.');
    }
    function sortFilter(){ safe(()=>{const ctx=filterContext();if(ctx)headerFilter(ctx,m.point(selection()).c);else sortDialog();}); }
    function sortDialog(order='Ascending',context=filterContext(),col=m.point(selection()).c) {
      const s=sheet(), b=context?box(context.range):dataRegion();
      dialog('Sort',`${s.name}!${b.text}`,'OK',area=>{
        const columns=Array.from({length:b.right-b.left+1},(_,i)=>[String(b.left+i),String(m.value(refAt(b.top,b.left+i),s)||refAt(b.top,b.left+i))]);
        const key=choice(columns,String(col)), direction=choice(['Ascending','Descending'],order), extra=choice([['','(None)'],...columns]);
        const secondary=choice(['Ascending','Descending']); const headers=checkbox(true);
        let sortArea=b;
        if(!context&&b.left===b.right){const around=box(`${refAt(b.top,Math.max(0,b.left-1))}:${refAt(b.bottom,Math.min(m.cols-1,b.right+1))}`);if(around.refs.some(a=>m.point(a).c!==b.left&&m.read(a,s)!=='')){
          const change=checkbox(true);area.append(make('p','Adjacent cells contain data. Expand the selection to keep records together.','analysis-warning'),field('Expand the selection',change));
          while(sortArea.left>0&&Array.from({length:b.bottom-b.top+1},(_,i)=>m.read(refAt(b.top+i,sortArea.left-1),s)).some(Boolean))sortArea=box(`${refAt(b.top,sortArea.left-1)}:${refAt(b.bottom,sortArea.right)}`);
          while(sortArea.right<m.cols-1&&Array.from({length:b.bottom-b.top+1},(_,i)=>m.read(refAt(b.top+i,sortArea.right+1),s)).some(Boolean))sortArea=box(`${refAt(b.top,sortArea.left)}:${refAt(b.bottom,sortArea.right+1)}`);
          const update=()=>{const opts=Array.from({length:(change.checked?sortArea:b).right-(change.checked?sortArea:b).left+1},(_,i)=>{const c=(change.checked?sortArea:b).left+i;return new Option(String(m.value(refAt(b.top,c),s)||refAt(b.top,c)),String(c));});key.replaceChildren(...opts);key.value=String(col);extra.replaceChildren(new Option('(None)',''),...opts.map(o=>o.cloneNode(true)));};
          change.addEventListener('change',update);update();
          area.append(field('Sort by',key),field('Order',direction),field('Then by',extra),field('Then by order',secondary),field('My data has headers',headers));
          return ()=>{if(!change.checked)fail('Expand the selection or cancel to keep records together.');return sortRecords(s,sortArea,headers.checked,key,direction,extra,secondary);};
        }}
        if(context?.table)headers.disabled=true;
        area.append(field('Sort by',key),field('Order',direction),field('Then by',extra),field('Then by order',secondary),field('My data has headers',headers));
        return ()=>sortRecords(s,sortArea,headers.checked,key,direction,extra,secondary);
      });
    }
    function moveFormula(raw,delta) {
      if(!raw.startsWith('=')||!delta)return raw;
      return raw.replace(/"(?:[^"]|"")*"|(?:'[^']+'|[A-Za-z_][\w ]*)!|(?<![\w.])(\$?[A-Z])(\$?)([1-9]\d{0,2})(?![\w.])/gi,(match,c,absolute,r)=>{
        if(!c||absolute)return match;
        const moved=Number(r)+delta;
        return moved>=1&&moved<=m.rows?`${c}${moved}`:'#REF!';
      });
    }
    function sortRecords(s,b,hasHeader,key,order,extra,secondary) {
      const first=b.top+Number(hasHeader);
      if(first>=b.bottom)fail('Select at least two data rows to sort.');
      if(s.objects.some(o=>o.kind==='pivot'&&o.output&&overlaps(b,box(o.output))))fail('Sort the PivotTable source rather than its generated cells.');
      const records=Array.from({length:b.bottom-first+1},(_,i)=>first+i);
      const compare=(p,q,key,order)=>{
        const a=m.value(refAt(p,Number(key)),s), z=m.value(refAt(q,Number(key)),s);
        if(a===''||z==='')return Number(a==='')-Number(z==='');
        const diff=typeof a==='number'&&typeof z==='number'?a-z:String(a).localeCompare(String(z),undefined,{numeric:true});
        return order==='Ascending'?diff:-diff;
      };
      records.sort((a,z)=>compare(a,z,key.value,order.value)||(extra.value?compare(a,z,extra.value,secondary.value):0));
      const destBySource=new Map(records.map((r,i)=>[r,first+i]));
      const fieldMoves=[];
      for(let old=first;old<=b.bottom;old++)for(let col=b.left;col<=b.right;col++){
        const a=refAt(old,col),dest=destBySource.get(old), cell=s.cells[a];
        fieldMoves.push({a,to:refAt(dest,col),cell:cell&&{...cell,raw:moveFormula(cell.raw,dest-old)},note:s.notes[a]});
      }
      const dests=new Map(fieldMoves.map(item=>[item.a,item.to]));
      scopedChange('Sort Rows',target=>{
        for(const {to,cell,note} of fieldMoves){if(cell)target.cells[to]=cell;else delete target.cells[to];if(note)target.notes[to]=note;else delete target.notes[to];}
        for(const rule of target.validations)rule.addresses=rule.addresses.map(a=>dests.get(a)??a);
      });
      return 'Records sorted.';
    }
    function rowsForImport(txt,separator) {
      if(separator===',')return m.parseCSV(txt.replace(/^\uFEFF/,''));
      const source=txt.replace(/^\uFEFF/,'');let quoted=false, mapped='';
      for(let i=0;i<source.length;i++){const ch=source[i];if(ch==='"'){mapped+=ch;if(quoted&&source[i+1]==='"'){mapped+='"';i++;}else quoted=!quoted;}
        else if(!quoted&&ch===separator)mapped+=',';else if(!quoted&&ch===',')mapped+='\u0000';else mapped+=ch;}
      return m.parseCSV(mapped).map(row=>row.map(v=>v.replaceAll('\u0000',',')));
    }
    function importDialog(existing=null) {
      const s=sheet(); let text=null, filename='', errorMessage='';
      dialog(existing?'Refresh Imported Table':'From Text/CSV',existing?.name??s.name,existing?'Refresh':'Load', (area,showError)=>{
        const file=input('','file');file.accept='.csv,.tsv,.txt,text/csv,text/plain';
        const delimiter=choice([['Comma','Comma'],['Semicolon','Semicolon'],['Tab','Tab']]);
        let columns=[],lastWidth=-1,sequence=0;
        const types=make('div',null,'analysis-action-row');
        const headings=checkbox(true), destination=choice(['New Worksheet','Existing Worksheet'],existing?'Existing Worksheet':'New Worksheet'), at=input(existing?box(existing.range).refs[0]:selection());
        const preview=make('div',null,'analysis-import-preview');
        const parse=()=>{
          if(errorMessage)fail(errorMessage);
          if(text==null)fail('Choose a text or CSV file.');
          const data=rowsForImport(text,{Comma:',',Semicolon:';',Tab:'\t'}[delimiter.value]);
          if(!data.length||data.length>m.rows||data.some(row=>row.length>m.cols))fail('Use up to 120 rows and 26 columns.');
          const count=Math.max(...data.map(row=>row.length));
          const hdr=headings.checked?data.shift():Array.from({length:count},(_,i)=>`Column${i+1}`);
          if(hdr.length!==count||hdr.some(h=>!h.trim())||new Set(hdr.map(h=>h.trim().toLowerCase())).size!==hdr.length)fail('Use a unique, nonblank header for each column or clear First row contains headers.');
          if(!data.length)fail('Include at least one data row.');
          return {hdr,data,count};
        };
        function draw(){
          try{const {hdr,data,count}=parse();if(count!==lastWidth){columns=Array.from({length:count},()=>choice(['Detect type','Text','Number']));lastWidth=count;}
            types.replaceChildren(...columns.map((c,i)=>field(hdr[i],c)));preview.replaceChildren(make('p',`${filename} · ${data.length} rows × ${count} columns`,'analysis-scope'),dataTable(hdr,data.slice(0,8)));
          }catch(err){preview.replaceChildren(make('p',err.message));}
        }
        file.addEventListener('change',async()=>{
          const ticket=++sequence, selected=file.files[0];text=null;errorMessage=selected?'Reading the file…':'';draw();
          try{const next=selected?await selected.text():null;if(ticket!==sequence)return;text=next;filename=selected?.name??'';errorMessage='';}
          catch{if(ticket!==sequence)return;errorMessage='The file could not be read.';showError(errorMessage);}
          draw();
        });
        headings.addEventListener('change',draw);delimiter.addEventListener('change',draw);
        at.disabled=existing||destination.value==='New Worksheet';destination.addEventListener('change',()=>{at.disabled=destination.value==='New Worksheet';});
        area.append(field('Text or CSV file',file),field('Delimiter',delimiter),field('First row contains headers',headings),types,preview);
        if(!existing)area.append(field('Load to',destination),field('Existing worksheet location',at));draw();
        return ()=>{
          const {hdr,data,count}=parse(), newSheet=!existing&&destination.value==='New Worksheet';
          const anchor=newSheet?'A1':at.value.trim().toUpperCase();if(!m.valid(anchor))fail('Enter a destination cell such as A1.');
          const p=m.point(anchor);if(p.r+data.length>=m.rows||p.c+count>m.cols)fail('The imported records do not fit at this location.');
          const b=box(`${anchor}:${refAt(p.r+data.length,p.c+count-1)}`), old=existing?box(existing.range):null;
          if(!newSheet){checkSpace(s,b,{except:existing?.id});const prior=new Set(old?.refs??[]);if(b.refs.some(a=>!prior.has(a)&&(m.read(a,s)!==''||s.notes[a])))fail('Choose an empty import destination.');}
          const needsQuote=v=>/^[=+@'-]/.test(v.trimStart());
          const matrix=[hdr.map(v=>needsQuote(v)?`'${v}`:v),...data.map(row=>Array.from({length:count},(_,i)=>{
            const v=row[i]??'', type=columns[i].value;
            if(v==='')return v;
            if(type==='Text')return `'${v}`;
            const numericSyntax=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim());
            const number=numericSyntax?Number(v):NaN;
            if(Number.isFinite(number))return String(number);
            if(type==='Number')fail(`Column ${hdr[i]} contains a nonnumeric value.`);
            return numericSyntax||needsQuote(v)?`'${v}`:v;
          }))];
          if(!newSheet)matrix.forEach((row,j)=>row.forEach((raw,i)=>m.validate(raw,refAt(p.r+j,p.c+i))));
          let dest=s;
          scopedChange(existing?'Refresh Imported Table':'Import Text/CSV',(_,book)=>{
            if(newSheet)dest=newWorksheet(book);
            if(existing)for(const a of old.refs)if(!b.refs.includes(a))delete dest.cells[a];
            matrix.forEach((row,j)=>row.forEach((raw,i)=>{const addr=refAt(p.r+j,p.c+i); dest.cells[addr]={raw,style:dest.cells[addr]?.style??{}};}));
            if(existing)Object.assign(byId(dest,existing.id),{range:b.text,imported:filename});
            else dest.objects.push({id:id(),kind:'table',name:named(dest,'Table'),range:b.text,headings:true,buttons:true,banded:true,style:'Green',imported:filename});
            if(newSheet){book.sheets.push(dest);book.sheetId=dest.id;}
          });
          return ()=>{focusAddress(anchor,dest.id);announce(`Loaded ${data.length} rows from ${filename}.`);};
        };
      });
    }
    function validateDialog() {
      const s=sheet(), addresses=m.selection(), previous=s.validations.find(rule=>rule.addresses.includes(selection()));
      dialog('Data Validation',`${s.name}!${span(addresses)}`,'OK',area=>{
        const tabs=make('div',null,'analysis-dialog-tabs'); const panels=Array.from({length:3},()=>make('section'));
        const labels=['Settings','Input Message','Error Alert'];
        const show=i=>{panels.forEach((p,k)=>p.hidden=k!==i);[...tabs.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));};
        labels.forEach((label,i)=>tabs.append(button(label,()=>show(i))));
        const allow=choice([['any','Any value'],['whole','Whole number'],['decimal','Decimal'],['list','List']],previous?.type??'any');
        const min=input(previous?.min??0,'number'), max=input(previous?.max??1000,'number');min.step=max.step='any';
        const items=input(previous?.items?.join(', ')??''), message=input(previous?.inputMessage??''), alert=input(previous?.errorMessage??'');
        const lo=field('Minimum',min), hi=field('Maximum',max), list=field('Source (comma-separated)',items);
        const numerical=()=>['decimal','whole'].includes(allow.value);
        const update=()=>{lo.hidden=hi.hidden=!numerical();list.hidden=allow.value!=='list';};
        allow.addEventListener('change',update);update();
        panels[0].append(field('Allow',allow),lo,hi,list); panels[1].append(field('Message when a cell is selected',message));
        panels[2].append(make('p','Style: Stop. Invalid values stay in the active edit until corrected or canceled.'),field('Error message',alert));
        area.append(tabs,...panels);show(0);
        return ()=>{
          const rule={addresses,type:allow.value,inputMessage:message.value.trim(),errorMessage:alert.value.trim()};
          if(numerical()){rule.min=Number(min.value);rule.max=Number(max.value);if(!min.value||!max.value||!Number.isFinite(rule.min)||!Number.isFinite(rule.max)||rule.min>rule.max||(rule.type==='whole'&&![rule.min,rule.max].every(Number.isInteger)))fail('Enter valid bounds with the minimum no greater than the maximum.');}
          if(rule.type==='list'){rule.items=[...new Set(items.value.split(',').map(v=>v.trim()).filter(Boolean))];if(!rule.items.length)fail('Enter at least one list value.');}
          const selected=new Set(addresses);
          scopedChange(rule.type==='any'?'Clear Data Validation':'Apply Data Validation',target=>{
            target.validations=target.validations.map(v=>({...v,addresses:v.addresses.filter(a=>!selected.has(a))})).filter(v=>v.addresses.length);
            if(rule.type!=='any')target.validations.push(rule);
          });
          return rule.type==='any'?'Validation removed.':'Validation applied.';
        };
      });
    }
    function validationList(ref,rule) {
      dialog('Select a List Value',`${sheet().name}!${ref}`,'OK',area=>{
        const values=choice(rule.items,m.read(ref));if(values.selectedIndex<0)values.selectedIndex=0;
        area.append(field(rule.inputMessage||'Allowed value',values));
        return ()=>{
          if(sheet().draft)fail(finishEditMessage);
          m.set(ref,values.value,'Choose Validation Value');
          return ()=>focusAddress(ref);
        };
      });
    }
    function protect() {
      const s=sheet();
      if(s.protected){safe(()=>{scopedChange('Unprotect Sheet',t=>{t.protected=false;});refresh('Worksheet unprotected.');});return;}
      dialog('Protect Sheet',s.name,'Protect',area=>{
        area.append(make('p','Prevent changes to cells, worksheet objects, validation and print settings. You can still navigate, inspect and filter the worksheet. This protection does not encrypt the file.'));
        return ()=>{scopedChange('Protect Sheet',t=>{t.protected=true;});return 'Worksheet protected.';};
      });
    }
    function noteRecord(s,addr){const value=s.notes[addr];return typeof value==='string'?{note:value}:value??{};}
    function updateAnnotation(addr,label,rewrite) {
      scopedChange(label,s=>{const next={...noteRecord(s,addr)};rewrite(next);if(!next.note&&!next.thread)delete s.notes[addr];else s.notes[addr]=next;});
    }
    function openNote(addr=selection()) {
      const s=sheet(), old=noteRecord(s,addr).note;
      dialog(old?'Edit Note':'New Note',`${s.name}!${addr}`,'Save Note',area=>{
        const content=make('textarea');content.value=old??'';area.append(field('Note',content));
        if(old)area.append(button('Delete Note',()=>safe(()=>{updateAnnotation(addr,'Delete Note',n=>{delete n.note;});closeDialog();refresh('Note deleted.');})));
        return ()=>{const text=content.value.trim();if(!text)fail('Enter a note. To remove an existing note choose Delete Note.');updateAnnotation(addr,old?'Edit Note':'New Note',n=>{n.note=text;});return 'Note saved.';};
      });
    }
    function comments(addr=null) { openPane({kind:'comments',address:addr}); }
    function commentItems(st,pane) {
      const s=sheet(), address=pane.address;
      const nodes=[button('New Comment',()=>comments(selection()))];
      for (const ref of Object.keys(s.notes).filter(a=>noteRecord(s,a).thread)) {
        const thread=noteRecord(s,ref).thread;
        if(address!==ref){nodes.push(button(`${ref} · ${thread.posts[0].text}${thread.resolved?' (resolved)':''}`,()=>{if(!rowVisible(m.point(ref).r)){announce(`${ref} is filtered out. Use Data > Clear to reveal it.`);return;}focusAddress(ref);comments(ref);}));continue;}
        const card=make('section',null,'analysis-comment');card.append(make('strong',`${ref}${thread.resolved?' · Resolved':''}`));
        for(const post of thread.posts)card.append(make('small',post.author),make('p',post.text));
        card.append(button(thread.resolved?'Reopen thread':'Resolve thread',()=>safe(()=>{updateAnnotation(ref,thread.resolved?'Reopen Comment':'Resolve Comment',n=>{n.thread={...thread,resolved:!thread.resolved};});refresh();})));
        card.append(button('Delete thread',()=>{
          dialog('Delete Comment',`${s.name}!${ref}`,'Delete',area=>{area.append(make('p','Delete the comment and all replies?'));return ()=>{updateAnnotation(ref,'Delete Comment',n=>{delete n.thread;});pane.address=null;return 'Comment deleted.';};});
        }));nodes.push(card);
      }
      if(address&&!noteRecord(s,address).thread?.resolved){
        st.commentDrafts??={};const composer=make('textarea');composer.value=st.commentDrafts[address]??'';
        const action=noteRecord(s,address).thread?'Reply':'Post';
        const post=()=>safe(()=>{const text=composer.value.trim();if(!text)fail('Enter a comment before posting.');
          updateAnnotation(address,action==='Reply'?'Reply to Comment':'New Comment',n=>{n.thread={resolved:false,posts:[...(n.thread?.posts??[]),{author:'Cell Book user',text}]};});delete st.commentDrafts[address];refresh('Comment posted.');
        });
        composer.addEventListener('input',()=>{st.commentDrafts[address]=composer.value;});
        composer.addEventListener('keydown',e=>{if(!e.isComposing&&e.ctrlKey&&e.key==='Enter'){e.preventDefault();post();}});
        nodes.push(field(`${action==='Reply'?'Reply to':'Comment on'} ${address}`,composer),button(action,post,{primary:true}),button('Cancel edit',()=>{delete st.commentDrafts[address];pane.address=null;renderPane();}));
      } else if(nodes.length===1) nodes.push(make('p','No comments on this worksheet. Select a cell and choose New Comment.'));
      return nodes;
    }
    function nextComment(step) {
      const s=sheet(), refs=Object.keys(s.notes).filter(a=>noteRecord(s,a).thread&&rowVisible(m.point(a).r));
      if(!refs.length){announce('No comments in the visible rows.');return;}
      const i=refs.indexOf(selection()), next=refs[(i===-1&&step<0?refs.length-1:(i+step+refs.length)%refs.length)];focusAddress(next);comments(next);
    }
    function noteItems(){
      const s=sheet(), refs=Object.keys(s.notes).filter(ref=>noteRecord(s,ref).note);
      const entries=refs.map(ref=>button(`${ref} · ${noteRecord(s,ref).note}`,()=>{
        if(!rowVisible(m.point(ref).r)){announce(`${ref} is filtered out. Use Data > Clear to reveal it.`);return;}
        focusAddress(ref);openNote(ref);
      }));
      return entries.length?entries:[make('p','No notes on this worksheet. Choose New Note to annotate the selected cell.')];
    }
    function accessibilityItems() {
      const findings=[];
      for(const s of m.book().sheets){
        if(/^Sheet\d+$/.test(s.name))findings.push(button(`${s.name}: use a descriptive sheet name`,()=>{m.activateSheet(s.id);refresh();const name=input(s.name);dialog('Rename Worksheet',s.name,'Rename',area=>{area.append(field('Worksheet name',name));return ()=>{m.renameSheet(name.value.trim());return 'Worksheet renamed.';};});}));
        for(const o of s.objects)if(o.kind==='chart'&&!o.alt)findings.push(button(`${s.name}: ${o.name} is missing alt text`,()=>{m.activateSheet(s.id);refresh();activateObject(o.id,false);chartFormat(o,'Alt Text');}));
      }
      return [make('p','Inspection Results','analysis-scope'),...(findings.length?findings:[make('p','No missing chart alt text or default sheet names found.')]),button('Recheck',()=>renderPane())];
    }
    function helpItems(st) {
      const search=input(st.helpQuery??'','search');search.setAttribute('aria-label','Search Help topics');
      const list=make('div',null,'analysis-help-topics');
      function draw(){
        const found=Object.entries(topics).filter(([title,[,body]])=>`${title} ${body}`.toLowerCase().includes(search.value.trim().toLowerCase()));
        const selected=st.helpTopic&&topics[st.helpTopic];
        if(selected){list.replaceChildren(button('All topics',()=>{st.helpTopic=null;draw();}),make('h3',st.helpTopic),make('p',selected[1]),button(`Show ${selected[0]} tab`,()=>api.tab(selected[0],true)));}
        else list.replaceChildren(...(found.length?found.map(([title])=>button(title,()=>{st.helpTopic=title;draw();list.querySelector('button')?.focus();})):[make('p','No topics match this search.')]));
      }
      search.addEventListener('input',()=>{st.helpQuery=search.value;st.helpTopic=null;draw();});draw();return [search,list];
    }
    function toggleNavigation() {
      const book=m.book(), s=sheet();
      if(navigationPanes.has(book.id)){dismissPane();return;}
      navigationPanes.set(book.id,{
        kind:'navigation',expanded:new Set([s.id]),returnTo:document.activeElement,
        origin:{sheetId:s.id,address:selection(),objectId:session().selected},jumped:false
      });
      renderPane();api.ribbon();
      sidebar.querySelector('[data-nav-item]')?.focus();
    }
    function navigationItems(pane) {
      const book=m.book(), active=sheet();
      const hierarchy=make('ul',null,'analysis-navigation');
      const names=Object.entries(m.names());
      const kinds={table:'Table',chart:'Chart',pivot:'PivotTable',ink:'Ink'};
      const item=(text,key,action)=>{
        const node=button(text,action);node.dataset.navItem=key;return node;
      };
      function go(tab,address,object,key) {
        if(!m.valid(address))fail('This location is no longer available.');
        const p=m.point(address);
        if(!tab.draft&&(!rowVisible(p.r,tab)||tab.view.hiddenCols.includes(p.c)))fail('The location is hidden. Clear its filter or unhide its row or column first.');
        pane.jumped=true;pane.expanded.add(tab.id);
        focusAddress(address,tab.id);
        if(!tab.draft&&object?.kind==='chart')activateObject(object.id,false);
        else if(!tab.draft&&object?.kind==='ink'){session().inkSelection=new Set([object.id]);refresh();}
        if(tab.draft){announce(`Returned to the parked edit in ${tab.name}!${tab.draft.address}.`);restoreFocus(null);return;}
        renderPane();
        sidebar.querySelector(`[data-nav-item=\"${CSS.escape(key)}\"]`)?.focus({preventScroll:true});
        announce(`${tab.name}!${address}${object?` — ${object.name}`:''}`);
      }
      for(const tab of book.sheets){
        const branch=make('li'), disclosure=make('details'), summary=make('summary',tab.name);
        if(tab===active)summary.setAttribute('aria-current','true');
        disclosure.open=pane.expanded.has(tab.id);
        disclosure.addEventListener('toggle',()=>{
          if(!disclosure.isConnected)return;
          if(disclosure.open)pane.expanded.add(tab.id);else pane.expanded.delete(tab.id);
        });
        const list=make('ul');
        const append=node=>{const leaf=make('li');leaf.append(node);list.append(leaf);};
        const location=tab.selection.focus, locationKey=`sheet-${tab.id}`;
        append(item(`Go to ${location}`,locationKey,()=>safe(()=>go(tab,location,null,locationKey))));
        for(const [name,target] of names){
          if(target.sheetId!==tab.id)continue;
          const address=String(target.ref??target.address??'').split(':')[0].replaceAll('$','');
          if(!m.valid(address))continue;
          const key=`name-${tab.id}-${name}`;
          append(item(`${name} · ${address}`,key,()=>safe(()=>go(tab,address,null,key))));
        }
        for(const object of tab.objects){
          const address=object.anchor??object.range?.split(':')[0];
          if(!m.valid(address??'')||!kinds[object.kind])continue;
          append(item(`${kinds[object.kind]}: ${object.name} · ${address}`,object.id,()=>safe(()=>go(tab,address,object,object.id))));
        }
        const form=make('form',null,'analysis-nav-address'), target=input('');
        target.placeholder='A1';target.setAttribute('aria-label',`Cell address in ${tab.name}`);target.required=true;
        form.append(target,make('button','Go'));
        form.addEventListener('submit',e=>{e.preventDefault();safe(()=>go(tab,target.value.trim().toUpperCase().replaceAll('$',''),null,locationKey));});
        append(form);
        disclosure.append(summary,list);branch.append(disclosure);hierarchy.append(branch);
      }
      const origin=book.sheets.find(s=>s.id===pane.origin.sheetId);
      const back=button(origin?`Back to ${origin.name}!${pane.origin.address}`:'Back to starting cell',()=>safe(()=>{
        if(!origin)return;
        const object=byId(origin,pane.origin.objectId);
        go(origin,pane.origin.address,object,`sheet-${origin.id}`);
        pane.jumped=false;renderPane();restoreFocus(null);
      }),{disabled:!origin||!pane.jumped});
      return [back,hierarchy];
    }
    function openPane(pane) {
      navigationPanes.delete(m.book().id);
      const st=session(); st.pane={...pane,returnTo:document.activeElement}; renderPane();
      (sidebar.querySelector('textarea')??sidebar.querySelector('button'))?.focus();
    }
    function dismissPane() {
      const bookId=m.book().id, navigation=navigationPanes.get(bookId);
      const st=session(), previous=navigation??st.pane;
      if(navigation)navigationPanes.delete(bookId);else st.pane=null;
      renderPane();
      if(navigation){
        api.ribbon();
        const trigger=api.elements.ribbon.querySelector('[data-open-navigation]');
        restoreFocus(trigger??previous.returnTo);
      }else restoreFocus(previous?.returnTo);
    }
    function renderPane() {
      const st=session(), pane=navigationPanes.get(m.book().id)??st.pane;
      const navScroll=pane?.kind==='navigation'&&sidebar.dataset.activePane==='navigation'?sidebar.querySelector('.analysis-pane-content')?.scrollTop:0;
      sidebar.hidden=!pane;
      sidebar.dataset.activePane=pane?.kind??'';
      if(!pane){sidebar.replaceChildren();return;}
      const titles={pivot:'PivotTable Fields',comments:'Comments',notes:'Notes',accessibility:'Accessibility',help:'Help',ink:'Selection Pane',navigation:'Navigation'};
      const header=make('header',null,'analysis-pane-head'); const close=button('×',dismissPane);close.setAttribute('aria-label',`Close ${titles[pane.kind]}`);
      header.append(make('h2',titles[pane.kind]),close);
      const content=make('div',null,'analysis-pane-content');const obj=pane.id&&byId(sheet(),pane.id);
      sidebar.setAttribute('aria-label',titles[pane.kind]);
      if(pane.kind==='pivot'){if(obj)content.append(...pivotFields(obj));else content.append(make('p','Select a PivotTable to view its fields.'));}
      if(pane.kind==='comments')content.append(...commentItems(st,pane));
      if(pane.kind==='notes')content.append(...noteItems());
      if(pane.kind==='accessibility')content.append(...accessibilityItems());
      if(pane.kind==='help')content.append(...helpItems(st));
      if(pane.kind==='navigation')content.append(...navigationItems(pane));
      if(pane.kind==='ink'){
        const ink=sheet().objects.filter(o=>o.kind==='ink');
        if(!ink.length)content.append(make('p','No ink on this worksheet.'));
        const selected=st.inkSelection??new Set();
        if(selected.size)content.append(button(`Delete selected (${selected.size})`,()=>safe(()=>{
          scopedChange('Delete Ink',s=>{s.objects=s.objects.filter(o=>!selected.has(o.id));});st.inkSelection=null;refresh('Selected ink deleted.');
        })));
        for(const o of ink){
          const row=make('div',null,'analysis-action-row');
          const select=button(`${o.name} at ${o.anchor}`,()=>{
            st.inkSelection=new Set([o.id]);focusAddress(o.anchor);refresh(`${o.name} selected.`);
            sidebar.querySelector(`[data-ink-select="${o.id}"]`)?.focus();
          });
          select.dataset.inkSelect=o.id;select.setAttribute('aria-pressed',String(selected.has(o.id)));
          row.append(select,button(`Delete ${o.name}`,()=>safe(()=>{selected.delete(o.id);deleteObject(o);})));content.append(row);
        }
      }
      sidebar.replaceChildren(header,content);
      if(navScroll)content.scrollTop=navScroll;
    }
    function layoutChoice(key,title,values) {
      const s=sheet();
      dialog(title,s.name,'Apply',area=>{const value=choice(values,s.layout[key]);area.append(field(title,value));return ()=>{scopedChange(title,t=>{t.layout[key]=value.value;});return `${title} set to ${value.value}.`;};});
    }
    function setup() {
      const s=sheet(), l=s.layout;
      dialog('Page Setup',s.name,'Apply',area=>{
        const orientation=choice(['Portrait','Landscape'],l.orientation), paper=choice(['Letter','A4','Legal'],l.paper), margins=choice(['Normal','Wide','Narrow'],l.margins);
        const width=input(l.width??'','number'), height=input(l.height??'','number'), scale=input(l.scale??100,'number');width.min=height.min=1;scale.min=10;scale.max=400;
        const titles=input(l.printTitles??''), breaks=input((l.breaks??[]).join(', ')), printArea=input(l.printArea??''), header=input(l.header??''), footer=input(l.footer??'');
        area.append(field('Orientation',orientation),field('Paper size',paper),field('Margins',margins),field('Print area',printArea),field('Fit to pages wide (blank for Automatic)',width),field('Fit to pages tall (blank for Automatic)',height),field('Scale % (when not fit to pages)',scale),field('Rows to repeat at top (e.g. 1:2)',titles),field('Page breaks before rows',breaks),field('Header',header),field('Footer',footer));
        return ()=>{
          const rows=titles.value.trim(), list=breaks.value.trim()?breaks.value.split(',').map(Number):[];
          if(rows&&(!/^\d{1,3}:\d{1,3}$/.test(rows)||rows.split(':').some(n=>+n<1||+n>m.rows)||+rows.split(':')[0]>+rows.split(':')[1]))fail('Enter repeat rows such as 1:2.');
          if(list.some(n=>!Number.isInteger(n)||n<2||n>m.rows))fail('Enter page breaks as row numbers from 2 through 120.');
          const range=printArea.value.trim()?box(printArea.value).text:null;
          scopedChange('Page Setup',t=>{Object.assign(t.layout,{orientation:orientation.value,paper:paper.value,margins:margins.value,printArea:range,width:width.value?+width.value:null,height:height.value?+height.value:null,scale:+scale.value,printTitles:rows,breaks:[...new Set(list)].sort((a,b)=>a-b),header:header.value,footer:footer.value});});
          return 'Page setup applied.';
        };
      });
    }
    function printRange() {
      dialog('Print Area',sheet().name,'Apply',area=>{
        const action=choice(['Set Print Area','Clear Print Area']), range=input(currentRange());area.append(field('Action',action),field('Range',range));
        action.addEventListener('change',()=>{range.disabled=action.value==='Clear Print Area';});
        return ()=>{const next=action.value==='Set Print Area'?box(range.value).text:null;scopedChange(action.value,s=>{s.layout.printArea=next;});return next?`Print area set to ${next}.`:'Print area cleared.';};
      });
    }
    function setView(patch,message) {Object.assign(sheet().view,patch);refresh(message);}
    function viewMode(mode){setView({mode},`${mode} view.`);}
    function freeze() {
      const s=sheet(), pt=m.point(selection()), frozen=s.view.freezeRows||s.view.freezeCols;
      dialog('Freeze Panes',`${s.name} · ${selection()}`,'Apply',area=>{
        const names=[...(pt.r||pt.c?['Freeze Panes']:[]),'Freeze Top Row','Freeze First Column',...(frozen?['Unfreeze Panes']:[])];
        const action=choice(names,frozen?'Unfreeze Panes':names[0]);area.append(field('Action',action));
        return ()=>{const name=action.value;Object.assign(s.view,{freezeRows:name==='Freeze Top Row'?1:name==='Freeze Panes'?pt.r:0,freezeCols:name==='Freeze First Column'?1:name==='Freeze Panes'?pt.c:0,split:null});return `${name} applied.`;};
      });
    }
    function zoom() {
      const percent=input(sheet().view.zoom,'number');percent.min=25;percent.max=200;
      dialog('Zoom',sheet().name,'OK',area=>{area.append(field('Magnification (%)',percent));return ()=>{sheet().view.zoom=+percent.value;return `Zoom ${percent.value}%.`;};});
    }
    function tableOptions(t) {
      dialog('Resize Table',t.name,'Apply',area=>{
        const name=input(t.name), source=input(t.range);area.append(field('Table name',name),field('Table range',source));
        return ()=>{
          const b=box(source.value), s=sheet(), prev=box(t.range), next=name.value.trim();
          if(!/^[A-Za-z_][\w.]*$/.test(next)||m.valid(next.toUpperCase())||s.objects.some(o=>o!==t&&o.kind==='table'&&o.name.toLowerCase()===next.toLowerCase()))fail('Enter a unique table name that is not a cell address.');
          if(b.top!==prev.top||b.left!==prev.left||b.bottom<=b.top)fail('Keep the first header cell and include at least one data row.');
          checkSpace(s,b,{except:t.id});
          const headings=Array.from({length:b.right-b.left+1},(_,i)=>String(m.value(refAt(b.top,b.left+i),s)).trim());
          if(headings.some(h=>!h)||new Set(headings.map(h=>h.toLowerCase())).size!==headings.length)fail('Provide unique, nonblank headings for all columns.');
          scopedChange('Resize Table',target=>Object.assign(byId(target,t.id),{name:next,range:b.text}));
          const rules=predicates(t);if(rules)for(const col of Object.keys(rules))if(Number(col)>b.right)writeFilter(t,col,null);
          return `${next} spans ${b.text}.`;
        };
      });
    }
    function tableProperty(t,key,value,label){safe(()=>{scopedChange(label,s=>{byId(s,t.id)[key]=value;});refresh(label);});}
    function convert(t) {
      dialog('Convert to Range',t.name,'Convert',area=>{
        area.append(make('p','Keep the table data in the worksheet and remove table formatting and filter controls. Linked objects will keep using this cell range.'));
        return ()=>{
          const sourceSheet=sheet();
          scopedChange('Convert Table to Range',(s,b)=>{
            for(const dest of b.sheets)for(const o of dest.objects)if(o.source?.sheetId===sourceSheet.id&&o.source.tableId===t.id)o.source={sheetId:s.id,range:t.range};
            s.objects=s.objects.filter(o=>o.id!==t.id);
          });
          session().filters.delete(t.id);return 'Table converted to range.';
        };
      });
    }
    function aggregateTotal(t,c,s) {
      const b=box(t.range), values=[];
      for(let r=b.top+1;r<=b.bottom;r++)if(rowVisible(r,s)){const n=m.value(refAt(r,c),s);if(typeof n==='number')values.push(n);}
      return c===b.left?'Total':values.length?String(values.reduce((a,b)=>a+b,0)):'';
    }
    const decorationClasses=['analysis-table-cell','analysis-table-header','analysis-table-banded','analysis-table-total','analysis-pivot-cell','analysis-pivot-band','analysis-pivot-stripe','analysis-has-filter','analysis-print-area','analysis-outside-print','analysis-print-break'];
    function decorateCell(el,addr) {
      const s=sheet(), pt=m.point(addr), st=session();
      el.classList.remove(...decorationClasses);
      for(const node of el.querySelectorAll('.analysis-header-filter,.analysis-annotation,.analysis-pivot-refresh,.analysis-derived-value,.analysis-validation-list'))node.remove();
      delete el.dataset.tableStyle;
      delete el.dataset.pivotStyle;
      const table=at('table',addr,s), pivot=at('pivot',addr,s);
      const valueNode=el.querySelector('.ws-value,.cell-value');
      const replaceValue=text=>{if(valueNode)valueNode.textContent=text;else el.prepend(make('span',text,'analysis-derived-value'));};
      if(table){
        const b=box(table.range);el.classList.add('analysis-table-cell');el.dataset.tableStyle=table.style??'Green';
        if(pt.r===b.top&&table.headings)el.classList.add('analysis-table-header');
        else if(table.banded&&(pt.r-b.top)%2)el.classList.add('analysis-table-banded');
      }
      for(const t of s.objects)if(t.kind==='table'&&t.total){const b=box(t.range);if(pt.r===b.bottom+1&&pt.c>=b.left&&pt.c<=b.right&&!m.read(addr,s)){el.classList.add('analysis-table-total');replaceValue(aggregateTotal(t,pt.c,s));}}
      if(pivot){
        const b=box(pivot.output);el.classList.add('analysis-pivot-cell');
        el.dataset.pivotStyle=pivot.design?.style??'Blue';
        const totalRow=pivot.design?.rowTotals!==false&&pt.r===b.bottom&&pt.r>b.top;
        if(pt.r===b.top||totalRow)el.classList.add('analysis-pivot-band');
        else if((pivot.design?.bandedRows&&(pt.r-b.top)%2)||(pivot.design?.bandedColumns&&(pt.c-b.left)%2))el.classList.add('analysis-pivot-stripe');
        if(addr===pivot.anchor&&pivotStale(pivot)){
          const mark=button('↻',e=>{e.stopPropagation();activateObject(pivot.id);});
          mark.className='analysis-pivot-refresh';mark.title='PivotTable source changed; refresh required';
          mark.setAttribute('aria-label',mark.title);mark.addEventListener('pointerdown',e=>e.stopPropagation());el.append(mark);
        }
      }
      const ctx=table?{id:table.id,range:table.range,table}:st.plain&&inside(box(st.plain.range),pt)?st.plain:null;
      if(ctx&&pt.r===box(ctx.range).top&&(!table||(table.headings&&table.buttons))){
        const has=!!predicates(ctx)?.[pt.c], name=String(m.value(addr,s)||addr);
        const filter=button(has?'▼▪':'▾',e=>{e.stopPropagation();headerFilter(ctx,pt.c);});filter.className='analysis-header-filter';
        filter.setAttribute('aria-label',`${has?'Active filter':'Filter'}: ${name}`);filter.title=`${has?'Active filter':'Filter'}: ${name}`;
        filter.addEventListener('pointerdown',e=>e.stopPropagation());el.append(filter);el.classList.add('analysis-has-filter');
      }
      const mark=noteRecord(s,addr);
      for(const [kind,on,click] of [['note',mark.note,()=>openNote(addr)],['comment',mark.thread,()=>comments(addr)]])if(on){
        const pin=button('',e=>{e.stopPropagation();click();});pin.className=`analysis-annotation ${kind}`;pin.setAttribute('aria-label',`${kind} at ${addr}`);pin.title=`${kind} at ${addr}`;pin.addEventListener('pointerdown',e=>e.stopPropagation());el.append(pin);
      }
      if(s.view.mode!=='Normal'&&s.layout.printArea){const b=box(s.layout.printArea); if(inside(b,pt))el.classList.add('analysis-print-area');else if(s.view.mode==='Page Break Preview')el.classList.add('analysis-outside-print');}
      if(s.view.mode!=='Normal'&&s.layout.breaks?.includes(pt.r+1))el.classList.add('analysis-print-break');
      const rule=s.validations.find(r=>r.addresses.includes(addr));
      if(rule?.inputMessage)el.title=rule.inputMessage;
      if(rule?.type==='list'){
        const picker=button('▾',e=>{e.stopPropagation();validationList(addr,rule);});
        picker.className='analysis-validation-list';picker.title=`Select an allowed value for ${addr}`;
        picker.setAttribute('aria-label',picker.title);picker.addEventListener('pointerdown',e=>e.stopPropagation());el.append(picker);
      }
    }
    function contextFor(addr) { const s=sheet(); const selected=byId(s,session().selected);return selected?.kind==='chart'?'Chart Design':at('pivot',addr,s)?'PivotTable Analyze':at('table',addr,s)?'Table Design':null; }
    function selectCell(addr) {
      const st=session();st.selected=null;
      api.context(contextFor(addr));
    }
    function activateObject(objectId, openTab = true) {
      const o=byId(sheet(),objectId);if(!o)return;
      const st=session();st.selected=objectId;
      if(o.kind==='chart'){api.context('Chart Design');if(openTab)api.tab('Chart Design');}
      else if(o.kind==='pivot'){focusAddress(o.anchor);if(openTab)api.tab('PivotTable Analyze');openPane({kind:'pivot',id:o.id});}
      refresh(`${o.name} selected.`);
      worksheet.querySelector(`[data-analysis-object="${objectId}"] .analysis-object-select`)?.focus();
    }
    function deleteObject(o){scopedChange(`Delete ${o.kind==='ink'?'Ink':'Chart'}`,s=>{s.objects=s.objects.filter(item=>item.id!==o.id);});session().selected=null;refresh('Object deleted.');}
    function renderObject(o) {
      if(o.kind==='chart'){
        const node=make('figure',null,`analysis-chart${session().selected===o.id?' selected':''}`);node.dataset.analysisObject=o.id;
        if(o.fill)node.style.backgroundColor=o.fill;
        if(o.outline)node.style.borderColor=o.outline;
        const select=button('',()=>activateObject(o.id)); select.className='analysis-object-select';select.setAttribute('aria-label',`Select chart ${o.name}${o.alt?`: ${o.alt}`:''}`);select.setAttribute('aria-pressed',String(session().selected===o.id));
        node.append(chartPlot(o),select,chartDetails(o));
        node.addEventListener('keydown',e=>{if(e.key==='Delete'&&session().selected===o.id){e.preventDefault();safe(()=>deleteObject(o));}});
        return node;
      }
      if(o.kind==='ink'){
        const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'polyline');
        const p=o.points, w=Math.max(10,...p.map(item=>item[0]))+o.width*2,h=Math.max(10,...p.map(item=>item[1]))+o.width*2;
        const frame=make('div',null,'analysis-ink');frame.dataset.analysisObject=o.id;
        frame.classList.toggle('selected',session().inkSelection?.has(o.id)??false);frame.style.color=o.color;
        svg.setAttribute('width',w);svg.setAttribute('height',h);svg.setAttribute('aria-hidden','true');
        path.setAttribute('points',p.map(v=>v.join(',')).join(' '));path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
        path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-width',o.width);
        path.setAttribute('opacity',o.highlight?'0.4':'1');svg.append(path);frame.append(svg);return frame;
      }
      return null;
    }
    function mode(tool) {const st=session();st.tool=tool;worksheet.dataset.inkMode=tool;api.ribbon();announce(tool==='Select'?'Cell selection.':`${tool}. Press Escape to return to cell selection.`);}
    function inkPointer(e) {
      if(e.button!==0||state.tab!=='Draw'||!sheet()||session().tool==='Select')return;
      const cell=e.target.closest('[data-address],[data-ref]'); const addr=cell?.dataset.address??cell?.dataset.ref;
      if(!addr||!m.valid(addr)||e.target.closest('button,input,textarea'))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(sheet().protected||sheet().draft){announce(sheet().protected?'This worksheet is protected.':'Finish or cancel the cell edit before drawing.');return;}
      const rect=cell.getBoundingClientRect(), st=session(), zoom=sheet().view.zoom/100, x=e.clientX, y=e.clientY;
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('analysis-ink-preview');svg.setAttribute('aria-hidden','true');document.body.append(svg);
      const track=document.createElementNS(svg.namespaceURI,'polyline');track.setAttribute('fill','none');track.setAttribute('stroke',st.tool==='Lasso Select'?'#205ba3':st.color);track.setAttribute('stroke-width',st.tool==='Highlighter'?st.width*4:st.width);svg.append(track);
      const points=[[x,y]];
      const pointer=e.pointerId;
      const move=event=>{if(event.pointerId!==pointer)return;points.push([event.clientX,event.clientY]);track.setAttribute('points',points.map(p=>p.join(',')).join(' '));};
      const cleanup=()=>{svg.remove();window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);gesture=null;};
      const cancel=event=>{if(!event||event.pointerId===pointer)cleanup();};
      const up=event=>{
        if(event.pointerId!==pointer)return;
        cleanup();points.push([event.clientX,event.clientY]);
        if(st!==session()||state.tab!=='Draw')return;
        const hits=[...worksheet.querySelectorAll('.analysis-ink')].filter(el=>{
          const target=byId(sheet(),el.dataset.analysisObject), matrix=el.firstElementChild.getScreenCTM();
          if(!matrix)return false;
          const stroke=target.points.map(([x,y])=>new DOMPoint(x,y).matrixTransform(matrix));
          if(st.tool==='Lasso Select'){
            return stroke.some(({x,y})=>points.reduce((hit,[ax,ay],i)=>{
              const [bx,by]=points[(i+1)%points.length];
              return (ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax?!hit:hit;
            },false));
          }
          const tolerance=4+target.width/2;
          return points.some(([px,py])=>stroke.some(({x,y},i)=>{
            const prev=stroke[i-1]??{x,y}, dx=x-prev.x,dy=y-prev.y;
            const t=Math.max(0,Math.min(1,((px-prev.x)*dx+(py-prev.y)*dy)/(dx*dx+dy*dy||1)));
            return (px-prev.x-t*dx)**2+(py-prev.y-t*dy)**2<=tolerance**2;
          }));
        }).map(el=>el.dataset.analysisObject);
        if(st.tool==='Eraser'){if(hits.length)safe(()=>{scopedChange('Erase Ink',s=>{s.objects=s.objects.filter(o=>!hits.includes(o.id));});refresh('Ink erased.');});return;}
        if(st.tool==='Lasso Select'){if(hits.length){st.inkSelection=new Set(hits);refresh(`${hits.length} ink stroke${hits.length===1?'':'s'} selected.`);openPane({kind:'ink'});}return;}
        const tool=st.tool, ink={id:id(),kind:'ink',name:named(sheet(),'Ink'),anchor:addr,color:st.color,width:tool==='Highlighter'?st.width*4:st.width,highlight:tool==='Highlighter'};
        ink.points=points.map(([px,py])=>[(px-rect.left)/zoom,(py-rect.top)/zoom]);
        safe(()=>{scopedChange('Draw Ink',s=>s.objects.push(ink));refresh('Ink stroke added.');});
      };
      gesture=cancel;window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);
    }
    worksheet.addEventListener('pointerdown',inkPointer,true);
    function ribbon(tab) {
      const s=sheet();if(!s)return [];
      const st=session(), r=s.view;
      const b=(label,action,icon='',opt={})=>api.button(label,()=>safe(action),{icon,...opt});
      const big=(label,action,icon,opt={})=>b(label,action,icon,{big:true,...opt});
      const g=(name,...controls)=>api.group(name,controls);
      const viewToggle=(label,key,checked)=>b(label,()=>setView({[key]:!checked},`${label} ${checked?'off':'on'}.`),'',{pressed:checked});
      const layoutToggle=(label,key)=>b(label,()=>{scopedChange(label,t=>{t.layout[key]=!t.layout[key];});refresh(label);},'',{pressed:!!s.layout[key]});
      const selected=byId(s,st.selected), table=at('table'), pivot=at('pivot');
      const matched=filterContext();
      switch(tab){
        case 'Insert':return [g('Tables',big('PivotTable',()=>pivotDialog(),'▦'),[b('Recommended PivotTables',()=>pivotDialog(null,true),'▤'),b('Table',createTable,'▦')]),g('Charts',big('Recommended Charts',()=>chooseChart(),'▥'),[b('Column Chart',()=>chooseChart('Column'),'▥'),b('Bar Chart',()=>chooseChart('Bar'),'▤'),b('Line Chart',()=>chooseChart('Line'),'⌁')])];
        case 'Table Design':return table?[g('Properties',big('Resize Table',()=>tableOptions(table),'▦'),big('Convert to Range',()=>convert(table),'⊞')),g('Table Style Options',[...[["Header Row","headings"],["Total Row","total"],["Banded Rows","banded"],["Filter Button","buttons"]].map(([label,key])=>b(label,()=>{
          if(key==='total'&&!table.total){const q=box(table.range);if(q.bottom+1>=m.rows||Array.from({length:q.right-q.left+1},(_,i)=>refAt(q.bottom+1,q.left+i)).some(a=>m.read(a,s)!==''||at('pivot',a)||at('table',a)))fail('Leave an empty row below the table for totals.');}
          tableProperty(table,key,!table[key],label);
        },'',{pressed:table[key]}))]),g('Table Styles',...['Green','Blue','Gray'].map(style=>b(style,()=>tableProperty(table,'style',style,'Table Style'),'▦',{pressed:table.style===style})))]:[];
        case 'Chart Design':return selected?.kind==='chart'?[g('Chart Layouts',big('Add Chart Element',()=>chartFormat(selected,'Add Chart Element'),'⊕')),g('Chart Styles',...['Office Green','Blue','Copper'].map((name,i)=>b(name,()=>chartStyle(selected,i,name),'▥',{pressed:(selected.palette??0)===i}))),g('Data',big('Select Data',()=>chooseChart(selected.type,selected,true),'▦')),g('Type',big('Change Chart Type',()=>chooseChart(selected.type,selected),'▥'))]:[];
        case 'Format':return selected?.kind==='chart'?[g('Shape Styles',big('Shape Fill',()=>chartFormat(selected,'Shape Fill'),'◩'),big('Shape Outline',()=>chartFormat(selected,'Shape Outline'),'□')),g('Accessibility',big('Alt Text',()=>chartFormat(selected,'Alt Text'),'◎'))]:[];
        case 'PivotTable Analyze':return pivot?[g('PivotTable',big('Field List',()=>st.pane?.kind==='pivot'?dismissPane():openPane({kind:'pivot',id:pivot.id}),'▤'),big('Value Field Settings',()=>openPane({kind:'pivot',id:pivot.id}),'∑')),g('Data',big('Refresh',()=>refreshPivot(pivot),'↻'),big('Change Data Source',()=>pivotDialog(pivot),'▦'))]:[];
        case 'Design':return pivot?[g('Layout',big('Grand Totals',()=>pivotTotals(pivot),'∑')),g('PivotTable Style Options',[...['Banded Rows','Banded Columns'].map((label,i)=>{
          const key=i?'bandedColumns':'bandedRows';return b(label,()=>pivotAppearance(pivot,{[key]:!pivot.design?.[key]},label),'',{pressed:!!pivot.design?.[key]});
        })]),g('PivotTable Styles',...['Blue','Green','Gray'].map(style=>b(style,()=>pivotAppearance(pivot,{style},`${style} PivotTable Style`),'▦',{pressed:(pivot.design?.style??'Blue')===style})))]:[];
        case 'Data':return [g('Get & Transform Data',big('From Text/CSV',()=>importDialog(),'⇥'),big('Refresh',()=>importDialog(table),'↻',{disabled:!table?.imported,title:'Select a table imported from Text/CSV'})),g('Sort & Filter',[b('Sort A to Z',()=>sortDialog('Ascending'),'↑'),b('Sort Z to A',()=>sortDialog('Descending'),'↓')],big('Sort',()=>sortDialog(),'⇅'),big('Filter',toggleFilter,'▼',{pressed:!!matched}),[b('Clear',clearFilters,'×'),b('Reapply',()=>refresh(matched?countRows(matched):'Worksheet filters reapplied.'),'↻')]),g('Data Tools',big('Data Validation',validateDialog,'✓'))];
        case 'Page Layout':return [g('Page Setup',big('Margins',()=>layoutChoice('margins','Margins',['Normal','Wide','Narrow']),'▣'),big('Orientation',()=>layoutChoice('orientation','Orientation',['Portrait','Landscape']),'▯'),big('Size',()=>layoutChoice('paper','Paper Size',['Letter','A4','Legal']),'▭'),[b('Print Area',printRange,'▧'),b('Breaks',setup,'┄'),b('Print Titles',setup,'▤')],b('Page Setup',setup,'↘')),g('Scale to Fit',[b('Width / Height',setup,'↔'),b('Scale',setup,'%')]),g('Sheet Options',[viewToggle('View Gridlines','gridlines',r.gridlines!==false),layoutToggle('Print Gridlines','printGridlines')],[viewToggle('View Headings','headings',r.headings!==false),layoutToggle('Print Headings','printHeadings')])];
        case 'View': {
          const navigation=big('Navigation',toggleNavigation,'▤',{pressed:navigationPanes.has(m.book().id)});
          navigation.dataset.openNavigation='true';
          return [
            g('Workbook Views',...['Normal','Page Break Preview','Page Layout'].map((name,i)=>big(name,()=>viewMode(name),['▦','▧','▯'][i],{pressed:r.mode===name}))),
            g('Show',navigation,[viewToggle('Gridlines','gridlines',r.gridlines!==false),viewToggle('Headings','headings',r.headings!==false),viewToggle('Formula Bar','formulaBar',r.formulaBar!==false)]),
            g('Zoom',big('Zoom',zoom,'⌕'),[b('100%',()=>setView({zoom:100},'Zoom 100%.')),b('Zoom to Selection',()=>{
              const q=box(currentRange()), factor=Math.min(worksheet.clientWidth/(96*(q.right-q.left+1)),worksheet.clientHeight/(23*(q.bottom-q.top+1)));
              setView({zoom:Math.max(25,Math.min(200,Math.floor(factor*100)))},'Zoomed to selection.');
            })]),
            g('Window',big('Freeze Panes',freeze,'▦',{pressed:!!(r.freezeRows||r.freezeCols)}),[b('Split',()=>{
              const p=m.point(selection());
              setView({split:r.split?null:{rows:p.r||2,cols:p.c||1},freezeRows:0,freezeCols:0},r.split?'Split removed.':'Worksheet split.');
            },'◫',{pressed:!!r.split}),b('Switch Windows',api.switchWindow,'▱')])
          ];
        }
        case 'Review':return [g('Accessibility',big('Check Accessibility',()=>openPane({kind:'accessibility'}),'◎')),g('Comments',big('New Comment',()=>comments(selection()),'⊕'),[b('Previous',()=>nextComment(-1),'‹'),b('Next',()=>nextComment(1),'›'),b('Show Comments',()=>comments(),'▤')]),g('Notes',big(noteRecord(s,selection()).note?'Edit Note':'New Note',()=>openNote(),'▧'),b('Show All Notes',()=>openPane({kind:'notes'}),'▤')),g('Protect',big(s.protected?'Unprotect Sheet':'Protect Sheet',protect,'▣',{pressed:s.protected}))];
        case 'Draw':{
          const color=input(st.color,'color'), width=choice([['1','Thin'],['2','Medium'],['4','Thick']],String(st.width));
          color.setAttribute('aria-label','Pen color');width.setAttribute('aria-label','Pen thickness');
          color.addEventListener('input',()=>{st.color=color.value;});width.addEventListener('change',()=>{st.width=Number(width.value);});
          return [g('Drawing Tools',...['Select','Lasso Select','Eraser'].map((t,i)=>big(t,()=>mode(t),['↖','◌','▱'][i],{pressed:st.tool===t}))),g('Pens',big('Pen',()=>mode('Pen'),'✎',{pressed:st.tool==='Pen'}),big('Highlighter',()=>mode('Highlighter'),'▰',{pressed:st.tool==='Highlighter'}),[color,width]),g('Manage Ink',big('Selection Pane',()=>openPane({kind:'ink'}),'▤'))];
        }
        case 'Help':return [g('Help',big('Help',()=>openPane({kind:'help'}),'?'))];
        default:return [];
      }
    }
    function render() {
      const st=session();
      if(scope!==st.key){closeDialog(false);gesture?.();scope=st.key;}
      if(state.tab!=='Draw')st.tool='Select';
      worksheet.dataset.inkMode=st.tool;
      const current=byId(sheet(),st.selected);if(!current)st.selected=null;
      api.context(contextFor(selection()));
      renderPane();
    }
    function helpSearch(query='') {
      const st=session();st.helpQuery=query;st.helpTopic=null;
      openPane({kind:'help'});
      sidebar.querySelector('input[type=search]')?.focus();
    }
    function key(e) {
      if(e.key==='ArrowDown'&&e.altKey&&worksheet.contains(e.target)&&!e.target.closest('input,textarea,select')){
        const ref=selection(), table=filterContext();
        const rule=sheet().validations.find(v=>v.type==='list'&&v.addresses.includes(ref));
        if(rule){e.preventDefault();validationList(ref,rule);return true;}
        if(table){e.preventDefault();headerFilter(table,m.point(ref).c);return true;}
      }
      if(e.key==='Escape'){
        if(modal){e.preventDefault();closeDialog();return true;}
        if(sheet()&&state.tab==='Draw'&&session().tool!=='Select'){e.preventDefault();gesture?.();mode('Select');return true;}
        if(sidebar.contains(e.target)){e.preventDefault();dismissPane();return true;}
        if(sheet()&&session().selected){e.preventDefault();selectCell(selection());refresh();restoreFocus(null);return true;}
      }
      return false;
    }
    function status() {
      const s=sheet(), st=session(), hit=filterContext(s);
      const ctx=hit&&st.filters.has(hit.id)?hit:[...s.objects,st.plain].find(o=>o&&st.filters.has(o.id));
      const message=s.validations.find(rule=>rule.addresses.includes(selection()))?.inputMessage;
      return [ctx&&countRows(ctx),message].filter(Boolean).join(' · ');
    }
    return {ribbon,render,key,createTable,sortFilter,selectCell,visibleRow:rowVisible,decorateCell,renderObject,activateObject,comments,helpSearch,status,generatedCell:addr=>!!at('pivot',addr)};
  };
})();
