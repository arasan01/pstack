(() => {
  'use strict';
  const root = window.CellBook ??= {};
  const cols = 26, rows = 120;
  const address = (r,c) => String.fromCharCode(65 + c) + (r + 1);
  const point = ref => ({r:Number(ref.slice(1))-1,c:ref.charCodeAt(0)-65});
  const valid = ref => /^[A-Z](?:[1-9]\d?|1[01]\d|120)$/.test(ref);
  const range = (first,last) => {
    const a = point(first), b = point(last), out = [];
    for (let r = Math.min(a.r,b.r); r <= Math.max(a.r,b.r); r++)
      for (let c = Math.min(a.c,b.c); c <= Math.max(a.c,b.c); c++) out.push(address(r,c));
    return out;
  };
  function resolveRange(text) {
    const [first,last=first,extra]=text.toUpperCase().split(':');
    return extra===undefined && valid(first) && valid(last) ? range(first,last) : [];
  }
  const clone = structuredClone;
  const makeSheet = (name, grid = []) => {
    const cells = {};
    grid.forEach((line,r) => line.forEach((raw,c) => {
      if (raw !== '') cells[address(r,c)] = {raw:String(raw), style:{}};
    }));
    return {id: crypto.randomUUID(), name, cells, selection:{anchor:'A1',focus:'A1'}, draft:null,
      view:{zoom:100,gridlines:true,headings:true,freezeRows:0,freezeCols:0,mode:'Normal',scrollTop:0,scrollLeft:0,hiddenRows:[],hiddenCols:[]},
      objects:[], notes:{}, validations:[], conditionalFormats:[], layout:{orientation:'Portrait',paper:'Letter',margins:'Normal',printArea:null},
      trace:{mode:null,levels:0,root:null}, widths:{}, heights:{}, protected:false};
  };
  const templates = {
    workshop: [['Estimate',[
      ['Workshop Estimate'],[],['Venue','Units','Quote per unit','Extended','Status'],
      ['Loading bay',6,125,'=B4*C4','Approved'],['Main studio',5,170,'=B5*C5','Quoted'],
      ['Lighting package',2,42.5,'=B6*C6','Approved'],['Safety kit',2,85,'=B7*C7','Quoted'],
      ['Labour reserve',1,'=C6+C7','=B8*C8','Quoted'],['Receipts','=SUM(D4:D7)', '', '=B9+D8','Review'],
      ['Purchase ceiling',2400,'','=ROUND(SUM(B9,C8),2)','Approval total'],
      ['Balance available','','','=B10-D10'],
    ]],['Quotes', [['Vendor','Date','Quote','Routing'],['North Workshop','12/05/2026',170,'Studio'],['Ravel Safety','12/06/2026',85,'Safety']]]],
    invoice: [['Invoices',[
      ['Invoice','Supplier','Due','Amount','Status'],['LW-021','Linden Works','11/21/2026',480,'Overdue'],
      ['RV-014','Ravel Safety','12/01/2026',175,'Overdue'],['NB-105','North Workshop','12/08/2026',620,'Due'],
      ['PA-203','Palisade Audio','12/09/2026',310,'Paid'],['FB-087','Fern & Birch','12/10/2026',225,'Due'],
      ['RV-016','Ravel Safety','12/14/2026',95,'Paid'],
    ]],['Reconciliation', [['Invoice Review'],[],['Gross total', '=SUM(Invoices!D2:D7)'],['Received','1753.00'],['Variance','=B3-B4']]]],
    budget: [['Budget', [['Category','Plan','Actual','Difference'],['Supplies',400,356,'=B2-C2'],['Travel',200,164.80,'=B3-C3'],['Total','=SUM(B2:B3)','=SUM(C2:C3)','=B4-C4']]]],
    blank: [['Sheet1',[]]],
  };
  function presentation(s) {
    const style=(refs,patch)=>{
      for (const ref of refs) {
        const cell=s.cells[ref] ??= {raw:'',style:{}};
        Object.assign(cell.style,patch);
      }
    };
    const header={fill:'#d9e8e1',color:'#214939',bold:true,border:'bottom'};
    const currency={number:'Currency',decimals:2};
    if (s.name==='Estimate') {
      Object.assign(s.widths,{A:188,B:96,C:103,D:116,E:112});
      s.heights[1]=26;
      style(['A1'],{fontSize:14,bold:true,color:'#1d3831'});
      style(range('A3','E3'),header);
      style(range('C4','D11'),currency);
      style(['B9','B10'],currency);
      style(range('A10','E10'),{fill:'#edf4f0',bold:true,border:'top'});
      style(['D11'],{bold:true});
    } else if (s.name==='Invoices') {
      Object.assign(s.widths,{A:93,B:155,C:97,D:108,E:91});
      style(range('A1','E1'),header);
      style(range('D2','D7'),currency);
      style(['E2','E3'],{fill:'#fff0d9',color:'#75461e'});
    } else if (s.name==='Reconciliation') {
      Object.assign(s.widths,{A:138,B:127});
      style(['A1'],{fontSize:15,bold:true,color:'#1d3831'});
      style(range('B3','B5'),currency);
      style(range('A5','B5'),{bold:true,border:'top'});
    } else if (s.name==='Quotes' || s.name==='Budget') {
      Object.assign(s.widths,{A:154,B:97,C:100,D:104});
      style(range('A1','D1'),header);
      style(s.name==='Quotes' ? ['C2','C3'] : range('B2','D4'),currency);
    }
  }
  const makeBook = (title, t, id = crypto.randomUUID()) => {
    const sheets = t.map(([name,data]) => makeSheet(name,data));
    for (const tab of sheets) if (Object.keys(tab.cells).length) presentation(tab);
    return {id,title,sheets,sheetId:sheets[0].id,version:0,savedVersion:0,undo:[],redo:[]};
  };
  const document = (b, openedAt = Date.now(), pinned = false) => ({id:b.id,title:b.title,sheets:clone(b.sheets),sheetId:b.sheetId,names:clone(b.names ?? {}),version:b.version,openedAt,pinned});
  const bodyKeys = ['cells','objects','notes','validations','conditionalFormats','layout','widths','heights','protected','name'];
  const capture = b => ({
    sheetId:b.sheetId,
    names:clone(b.names ?? {}),
    sheets:b.sheets.map(s => ({id:s.id, data:Object.fromEntries(bodyKeys.map(k => [k,clone(s[k])]))})),
  });
  const restore = (b,image) => {
    const present = new Map(b.sheets.map(s => [s.id,s]));
    b.names = clone(image.names);
    b.sheets = image.sheets.map(({id,data}) => Object.assign(present.get(id) ?? {...makeSheet(data.name),id}, clone(data)));
    if (!b.sheets.some(s => s.id === b.sheetId)) b.sheetId=image.sheetId ?? b.sheets[0].id;
  };
  const storageKey='pearl.cell-book.experience.2';
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(storageKey)); }
  catch { /* File hosts can deny browser storage. Open books still work in the session. */ }
  const records=new Map((stored?.library ?? []).map(item=>[item.id,item]));
  const recovery=new Map((stored?.recovery ?? []).map(item=>[item.id,item]));
  if (!records.has('workshop')) records.set('workshop',document(makeBook('Workshop Estimate',templates.workshop,'workshop'),Date.now(),true));
  if (!records.has('invoice')) records.set('invoice',document(makeBook('Supplier Invoices',templates.invoice,'invoice'),Date.now()-86400000));
  const openBooks = new Map();
  const lastActive=new Set();
  let activeId = null, revision = 0;
  const frozen = new Map();
  const markForCalculation=b=>{
    const cache=frozen.get(b.id);
    if (cache) for (const s of b.sheets) cache.pending.add(s.id);
  };
  const keep = () => {
    try { localStorage.setItem(storageKey,JSON.stringify({library:[...records.values()],recovery:[...recovery.values()]})); return true; }
    catch { return false; }
  };
  const book = () => openBooks.get(activeId);
  const activate=id=>{ lastActive.delete(id); lastActive.add(id); activeId=id; return book(); };
  const sheet = () => book()?.sheets.find(s => s.id === book().sheetId);
  const read = (ref, s = sheet()) => s?.cells[ref]?.raw ?? '';
  const change = (label, fn) => {
    const b = book();
    if (!b) return;
    const before = capture(b), version = b.version;
    try { fn(sheet(),b); }
    catch (error) { restore(b,before); throw error; }
    const after = capture(b);
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    b.version = `${Date.now()}:${++revision}`;
    b.undo.push({before,after,version,next:b.version,label});
    b.redo.length = 0;
    markForCalculation(b);
    return label;
  };
  const goHistory = direction => {
    const b = book(), entry = b?.[direction].pop();
    if (!entry) return;
    const undo = direction === 'undo';
    restore(b,undo ? entry.before : entry.after);
    b.version = undo ? entry.version : entry.next;
    b[undo ? 'redo' : 'undo'].push(entry);
    markForCalculation(b);
    return entry.label;
  };
  const day=86400000, excelEpoch=Date.UTC(1899,11,30);
  const asDate=n=>new Date(excelEpoch+day*Number(n));
  const list=x=>Array.isArray(x) ? x : [x];
  const expression = /\s*(?:(?:([A-Za-z_][\w ]*!|'[^']+'!))?(\$?[A-Za-z]\$?(?:[1-9]\d{0,2}))(?![A-Za-z\d_])|(\d+(?:\.\d*)?|\.\d+)|("(?:[^"]|"")*")|([A-Za-z_][\w.]*)|(#(?:REF!|DIV\/0!|VALUE!|NAME\?|NUM!|N\/A|NULL!))|([+\-*/^%(),:=<>]))\s*/gy;
  const functions = {
    SUM: a => a.reduce((sum,n) => sum + n,0), AVERAGE: a => a.length ? functions.SUM(a)/a.length : fail('#DIV/0!'),
    COUNT: a => a.length, MIN: a => a.length ? Math.min(...a) : 0, MAX: a => a.length ? Math.max(...a) : 0,
    ABS: ([n]) => Math.abs(n), ROUND: ([n,d=0]) => Math.round((n + Number.EPSILON)*10**d) / 10**d,
  };
  const scalarFunctions = {
    LEN:([v=''])=>String(v).length,
    UPPER:([v=''])=>String(v).toUpperCase(),
    LOWER:([v=''])=>String(v).toLowerCase(),
    TRIM:([v=''])=>String(v).trim().replace(/ +/g,' '),
    LEFT:([v='',n=1])=>n<0 ? fail('#VALUE!') : String(v).slice(0,n),
    RIGHT:([v='',n=1])=>n<0 ? fail('#VALUE!') : n===0 ? '' : String(v).slice(-n),
    CONCAT:args=>args.flat().join(''),
    DATE:([y,m,d])=>Math.round((Date.UTC(y,m-1,d)-excelEpoch)/day),
    TODAY:()=>Math.floor((Date.now()-excelEpoch)/day),
    YEAR:([v])=>asDate(v).getUTCFullYear(),
    MONTH:([v])=>asDate(v).getUTCMonth()+1,
    DAY:([v])=>asDate(v).getUTCDate(),
    MATCH:([target,values,mode=0])=>mode!==0 ? fail('#N/A') : list(values).findIndex(value=>value===target)+1 || fail('#N/A'),
    INDEX:([values,row])=>list(values)[row-1] ?? fail('#REF!'),
    XLOOKUP:([target,keys,values,missing])=>list(values)[list(keys).findIndex(value=>value===target)] ?? missing ?? fail('#N/A'),
    PMT:([rate,periods,present,future=0,type=0])=>{
      if (!periods) fail('#DIV/0!');
      if (!rate) return -(present+future)/periods;
      const factor=(1+rate)**periods;
      return -(present*factor+future)*rate/((factor-1)*(1+rate*type));
    },
  };
  function fail(reason) { throw new Error(reason); }
  function tokenize(src) {
    const tokens = [];
    for (let i = 0; i < src.length;) {
      expression.lastIndex = i;
      const t = expression.exec(src);
      if (!t) fail('Check the syntax of this formula.');
      const [, prefix,cell,number,text,name,error,op]=t;
      tokens.push(cell ? {ref:cell.toUpperCase().replaceAll('$',''),tab:prefix?.slice(0,-1).replace(/^'|'$/g,'')} :
        number ? Number(number) : text ? {text:text.slice(1,-1).replaceAll('""','"')} : name ? name.toUpperCase() : error ? {error} : op);
      i = expression.lastIndex;
    }
    return tokens;
  }
  function formula(src,resolve,resolveName=()=>fail('#NAME?'),probe=false) {
    const tokens = tokenize(src), take = () => tokens[i++];
    let i = 0;
    const match = token => tokens[i] === token && (++i,true);
    const need = token => { if (!match(token)) fail('Check the syntax of this formula.'); };
    const number = n => {
      if (probe) return 1;
      if (typeof n === 'string' && n.startsWith('#')) fail(n);
      const value = Number(n === '' ? 0 : n);
      return Number.isFinite(value) ? value : fail('#VALUE!');
    };
    function atom() {
      if (match('(')) { const value = compare(); need(')'); return value; }
      if (match('+')) return number(atom());
      if (match('-')) return -number(atom());
      const t = take();
      if (typeof t === 'number') return t;
      if (t?.text !== undefined) return t.text;
      if (t?.error) return probe ? 1 : t.error;
      if (t?.ref) {
        if (!match(':')) return resolve(t);
        const end = take();
        if (!end?.ref) fail('Select a valid cell range.');
        if (!valid(t.ref) || !valid(end.ref)) fail('#REF!');
        return range(t.ref,end.ref).map(ref => resolve({ref,tab:t.tab ?? end.tab}));
      }
      if (t === 'TRUE' || t === 'FALSE') return t === 'TRUE';
      if (typeof t !== 'string' || !/^[A-Z]/.test(t)) return fail('Check the syntax of this formula.');
      if (tokens[i] !== '(') return resolveName(t);
      need('(');
      const args = [];
      if (!match(')')) {
        do args.push(compare()); while (match(','));
        need(')');
      }
      if (probe) return 1;
      if (t === 'IF') return args[0] ? args[1] ?? 0 : args[2] ?? 0;
      const scalar = args.flat();
      const error = scalar.find(n => typeof n === 'string' && n.startsWith('#'));
      if (error) fail(error);
      if (Object.hasOwn(scalarFunctions,t)) return scalarFunctions[t](args);
      if (!Object.hasOwn(functions,t)) fail('#NAME?');
      return functions[t](scalar.filter(n => typeof n === 'number'));
    }
    function arithmetic(min = 0) {
      let n = atom();
      if (match('%')) n=number(n)/100;
      const rank = {'+':1,'-':1,'*':2,'/':2,'^':3};
      let op;
      while ((op = tokens[i]) && rank[op] > min) {
        i++;
        const a = number(n), b = number(arithmetic(rank[op] - (op === '^' ? 1 : 0)));
        if (op === '+') n = a + b;
        else if (op === '-') n = a - b;
        else if (op === '*') n = a * b;
        else if (op==='/') n=b ? a/b : probe ? 1 : fail('#DIV/0!');
        else n = a ** b;
      }
      return n;
    }
    function compare() {
      const a = arithmetic();
      let op = tokens[i];
      if (!['=','<','>'].includes(op)) return a;
      i++;
      if (op !== '=' && tokens[i] === '=') op += take();
      else if (op === '<' && tokens[i] === '>') op += take();
      const b = arithmetic();
      if (op === '=') return a === b;
      if (op === '<>') return a !== b;
      if (op === '<') return a < b;
      if (op === '>') return a > b;
      return op === '<=' ? a <= b : a >= b;
    }
    const value = compare();
    if (i !== tokens.length) fail('Check the syntax of this formula.');
    return value;
  }
  const tabOf=(s,name,b=book())=>name ? b?.sheets.find(tab=>tab.name.toLowerCase()===name.toLowerCase()) ?? null : s;
  const named=(name,b=book())=>b?.names?.[name.toUpperCase()];
  function value(ref, s = sheet(), path) {
    const snapshot=frozen.get(book()?.id)?.values, key=`${s?.id}/${ref}`;
    if (!path && read(ref,s).startsWith('=') && snapshot?.has(key)) return snapshot.get(key);
    return calculate(ref,s,path ?? new Set());
  }
  function calculate(ref,s,path,b=book()) {
    if (!s || !valid(ref)) return '#REF!';
    const raw = read(ref,s);
    if (!raw.startsWith('=')) {
      if (raw.startsWith("'")) return raw.slice(1);
      return raw !== '' && /^[-+]?(\d*\.)?\d+(?:[eE][-+]?\d+)?$/.test(raw.trim()) ? Number(raw) : raw;
    }
    const key = `${s.id}/${ref}`;
    if (path.has(key)) return '#CIRC!';
    path.add(key);
    try {
      const result=formula(raw.slice(1),a=>calculate(a.ref,tabOf(s,a.tab,b),path,b),name=>{
        const item=named(name,b);
        if (!item) fail('#NAME?');
        const target=b.sheets.find(tab=>tab.id===item.sheetId);
        const matches=resolveRange(item.address).map(ref=>calculate(ref,target,path,b));
        return matches.length===1 ? matches[0] : matches;
      });
      return Array.isArray(result) ? result[0] : Number.isNaN(result) ? '#NUM!' : result;
    } catch (error) { return error.message.startsWith('#') ? error.message : '#VALUE!'; }
    finally { path.delete(key); }
  }
  function dependencySources(ref,s=sheet()) {
    const raw=read(ref,s), sources=new Map();
    if (!raw.startsWith('=')) return [];
    const collect=(target,address,tab) => {
      if (target && valid(address)) sources.set(`${target.id}/${address}`,{sheetId:target.id,address,tab});
      return 1;
    };
    try {
      formula(raw.slice(1), a => collect(tabOf(s,a.tab),a.ref,a.tab), name => {
        const item=named(name);
        if (item) for (const address of resolveRange(item.address)) collect(book().sheets.find(tab=>tab.id===item.sheetId),address);
        return 1;
      },true);
    } catch { /* Keep source addresses even if their expression evaluates to an error. */ }
    return [...sources.values()];
  }
  const edges=(ref,s=sheet())=>dependencySources(ref,s).filter(source=>source.sheetId===s.id).map(source=>source.address);
  function calculateWorkbook(b,only) {
    const cache=frozen.get(b.id);
    if (!cache) return;
    const tabs=only ? b.sheets.filter(s=>s.id===only.id) : b.sheets;
    for (const tab of tabs) {
      for (const [ref,cell] of Object.entries(tab.cells))
        if (cell.raw.startsWith('=')) cache.values.set(`${tab.id}/${ref}`,calculate(ref,tab,new Set(),b));
      cache.pending.delete(tab.id);
    }
  }
  function recalculate(only) {
    if (only) {
      const target=typeof only==='string' ? book()?.sheets.find(s=>s.id===only || s.name===only) : only;
      if (target) calculateWorkbook(book(),target);
    } else for (const b of openBooks.values()) calculateWorkbook(b);
  }
  function validate(text, ref) {
    const s = sheet();
    if (s.protected) fail('This worksheet is protected.');
    if (!valid(ref)) fail('Enter an address from A1 to Z120.');
    const p=point(ref);
    const generated=s.objects.some(object=>{
      if (object.kind!=='pivot' || !object.output) return false;
      const [start,end=start]=object.output.split(':').map(point);
      return p.r>=start.r && p.r<=end.r && p.c>=start.c && p.c<=end.c;
    });
    if (generated) fail('Use PivotTable Fields to change an item in the PivotTable.');
    if (text.startsWith('=')) {
      try { formula(text.slice(1),()=>1,()=>1,true); }
      catch (error) { if (!error.message.startsWith('#')) throw error; }
    }
    const rule = s.validations.find(rule => rule.addresses?.includes(ref));
    if (rule && text !== '') {
      const numeric = Number(text);
      if (['whole','decimal'].includes(rule.type) && (!Number.isFinite(numeric) || numeric < rule.min || numeric > rule.max || (rule.type === 'whole' && !Number.isInteger(numeric)))) {
        fail(rule.errorMessage || `Enter ${rule.type === 'whole'?'a whole number':'a number'} between ${rule.min} and ${rule.max}.`);
      }
      if (rule.type === 'list' && !rule.items.includes(text)) fail(rule.errorMessage || `Choose one of: ${rule.items.join(', ')}.`);
    }
  }
  function display(ref, s = sheet()) {
    const n = value(ref,s), style = s?.cells[ref]?.style ?? {};
    if (typeof n === 'boolean') return n ? 'TRUE' : 'FALSE';
    if (typeof n !== 'number') return String(n ?? '');
    const format = (style.number ?? style.format ?? 'General').toLowerCase();
    if (format === 'text') return String(n);
    if (format === 'general' && style.decimals == null) return String(Number(n.toPrecision(12)));
    if (format === 'date') return new Date(Date.UTC(1899,11,30) + 86400000*n).toLocaleDateString('en-US',{timeZone:'UTC'});
    const decimal = style.decimals ?? (format.includes('percent') || format === '%' ? 0 : 2);
    const decimalOptions = {minimumFractionDigits:decimal,maximumFractionDigits:decimal};
    if (format.includes('percent') || format === '%') return n.toLocaleString('en-US',{style:'percent',...decimalOptions});
    if (format === 'currency' || format === 'accounting') return n.toLocaleString('en-US',{style:'currency',currency:'USD',...decimalOptions});
    return n.toLocaleString('en-US',decimalOptions);
  }
  const occupied=(name,except)=>[...records.values(),...openBooks.values()].some(item=>item.id!==except && item.title.toLowerCase()===name.toLowerCase());
  const uniqueTitle=(title,except)=>{
    const base=title.trim();
    if (!base) fail('Enter a workbook name.');
    if (occupied(base,except)) fail('A workbook with that name already exists.');
    return base;
  };
  function copyTitle(base,kind) {
    if (!base) return `Untitled (${kind})`;
    const root=`${base} (${kind}`;
    let name=`${root})`;
    for (let n=2;occupied(name);n++) name=`${root} ${n})`;
    return name;
  }
  const open = id => {
    if (!openBooks.has(id)) {
      const source = records.get(id);
      if (!source) fail('The workbook is not in this location.');
      const {openedAt,pinned,...saved} = clone(source);
      openBooks.set(id,{...saved,savedVersion:saved.version,undo:[],redo:[]});
    }
    if (records.has(id)) { records.get(id).openedAt = Date.now(); keep(); }
    return activate(id);
  };
  const saveRecord = b => {
    const prior=records.get(b.id);
    const saved=document(b,Date.now(),prior?.pinned ?? false);
    for (const s of saved.sheets) { s.draft=null; s.trace={mode:null,levels:0,root:null}; }
    records.set(b.id,saved);
    if (!keep()) {
      if (prior) records.set(b.id,prior); else records.delete(b.id);
      fail('Browser storage is unavailable. Download a copy to keep these changes.');
    }
    b.savedVersion=b.version;
  };
  const save = () => {
    const b=book();
    if (!b) return false;
    if (b.sheets.some(s=>s.draft)) fail('Commit or cancel the active cell edit before saving.');
    saveRecord(b);
    return true;
  };
  const register = b => { openBooks.set(b.id,b); return activate(b.id); };
  const csv = lines => lines.map(line => line.map(x => `"${String(x ?? '').replaceAll('"','""')}"`).join(',')).join('\r\n');
  function parseCSV(text) {
    const out = []; let line = [], cell = '', quote = false;
    const push = () => { line.push(cell); cell = ''; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quote && text[i+1] === '"') { cell += c; i++; }
        else if (quote || !cell) quote = !quote;
        else cell += c;
      } else if (!quote && c === ',') push();
      else if (!quote && /[\r\n]/.test(c)) {
        if (c === '\r' && text[i+1] === '\n') i++;
        push(); out.push(line); line = [];
      } else cell += c;
    }
    if (quote) fail('The CSV file has an unclosed quoted field.');
    if (line.length || cell) { push(); out.push(line); }
    return out;
  }
  root.model = {
    cols,rows,address,point,valid,range,sheet,book,read,value,display,change,validate,csv,parseCSV,dependencySources,recalculate,makeSheet,
    calculation(mode) {
      const b=book();
      if (!b) return 'Automatic';
      if (mode === 'Automatic') frozen.delete(b.id);
      else if (mode==='Manual' && !frozen.has(b.id)) { frozen.set(b.id,{values:new Map(),pending:new Set()}); calculateWorkbook(b); }
      return frozen.has(b.id) ? 'Manual' : 'Automatic';
    },
    calculationPending(s) {
      const pending=frozen.get(book()?.id)?.pending;
      return s ? Boolean(pending?.has(typeof s==='string' ? s : s.id)) : Boolean(pending?.size);
    },
    evaluateSteps(ref,s=sheet()) {
      const sources=dependencySources(ref,s);
      return [{expression:read(ref,s),value:null}, ...sources.map(source => {
        const target=book().sheets.find(tab => tab.id === source.sheetId);
        return {expression:source.sheetId===s.id ? source.address : `${target.name}!${source.address}`,value:value(source.address,target)};
      }),{expression:read(ref,s),value:value(ref,s)}];
    },
    names:()=>clone(book()?.names ?? {}),
    defineName(name,ref) {
      const key=name.toUpperCase().trim();
      if (!/^[A-Z_][A-Z0-9_.]*$/.test(key) || valid(key)) fail('Enter a name that is not a cell address.');
      if (!resolveRange(ref).length) fail('Enter a valid reference.');
      return change('Define Name',(s,b)=>{ (b.names ??= {})[key]={sheetId:s.id,address:ref}; });
    },
    library: () => [...records.values()].map(({id,title,pinned,openedAt,sheets}) => ({
      id,title,pinned,openedAt, sheetNames:sheets.map(sheet=>sheet.name)
    })).sort((a,b) => b.openedAt-a.openedAt),
    books: () => [...openBooks.values()], open,
    create(t = 'blank') {
      let n = 1; const title = t === 'budget' ? 'Budget' : 'Book';
      while ([...records.values(), ...openBooks.values()].some(b => b.title === `${title}${n}`)) n++;
      const b=makeBook(`${title}${n}`,templates[t] ?? templates.blank);
      b.savedVersion=null;
      return register(b);
    },
    close(id,{discard=false,recover=true}={}) {
      const b = openBooks.get(id);
      if (!b) return;
      if (!discard && (b.version !== b.savedVersion || b.sheets.some(s => s.draft))) return false;
      if (discard && recover && b.version !== b.savedVersion) {
        const saved=document(b);
        for (const s of saved.sheets) { s.draft=null; s.trace={mode:null,levels:0,root:null}; }
        recovery.set(id,saved);
        keep();
      }
      openBooks.delete(id);
      lastActive.delete(id);
      if (id === activeId) activeId=[...lastActive].at(-1) ?? null;
      frozen.delete(id);
      return true;
    },
    recoveryList: () => [...recovery.values()].map(({id,title,openedAt})=>({id,title,openedAt})).sort((a,b)=>b.openedAt-a.openedAt),
    recover(id) {
      const candidate=recovery.get(id);
      if (!candidate) fail('There is no recovery copy for this workbook.');
      const copy=clone(candidate);
      copy.id=crypto.randomUUID();
      const title=copyTitle(candidate.title,'Recovered');
      recovery.delete(id); keep();
      return register({...copy,title,savedVersion:null,undo:[],redo:[]});
    },
    save,
    saveAs(title,{firstSave=false}={}) {
      const current=book();
      if (current.sheets.some(s=>s.draft)) fail('Commit or cancel the cell edit before saving a copy.');
      const name=uniqueTitle(title,firstSave ? current.id : null);
      if (firstSave) {
        const old=current.title;
        current.title=name;
        try { saveRecord(current); }
        catch (error) { current.title=old; throw error; }
        return current;
      }
      const {openedAt,pinned,...saved}=document(current);
      const copy={...saved,id:crypto.randomUUID(),title:name,undo:[],redo:[]};
      saveRecord(copy);
      return register(copy);
    },
    pin(id) {
      const b=records.get(id);
      if (b) { b.pinned=!b.pinned; keep(); }
    },
    importRows(title, data) {
      if (!data.length || data.length > rows || data.some(line => line.length > cols)) fail('Use a CSV with 1–120 rows and up to 26 columns.');
      const pureData = data.map(line => line.map(v => /^[=+@]/.test(v) ? `'${v}` : v));
      const b = register(makeBook(uniqueTitle(title),[['Sheet1',pureData]]));
      b.savedVersion = null;
      return b;
    },
    exportBook() {
      const saved = document(book());
      for (const s of saved.sheets) { s.draft = null; s.trace = {mode:null,levels:0,root:null}; }
      return JSON.stringify({kind:'Cell Book workbook',title:saved.title,sheets:saved.sheets,names:saved.names},null,2);
    },
    importBook(text) {
      let data;
      try { data=JSON.parse(text); } catch { fail('This file is not a Cell Book workbook.'); }
      if (data?.kind !== 'Cell Book workbook' || !Array.isArray(data.sheets) || !data.sheets.length || typeof data.title !== 'string' || data.sheets.some(s=>typeof s?.name !== 'string')) fail('This file is not a Cell Book workbook.');
      const title=data.title.trim();
      const b=makeBook(occupied(title) ? copyTitle(title,'Copy') : uniqueTitle(title),data.sheets.map(s=>[s.name,[]]));
      data.sheets.forEach((s,i) => {
        const target=b.sheets[i];
        for (const [k,v] of Object.entries(s.cells ?? {})) if (valid(k) && typeof v?.raw === 'string') target.cells[k]={raw:v.raw,style:v.style ?? {}};
        for (const key of bodyKeys.slice(1,-1)) if (s[key] !== undefined) target[key]=s[key];
      });
      const sheetIds=new Map(data.sheets.map((s,i)=>[s.id,b.sheets[i].id]));
      for (const tab of b.sheets) for (const object of tab.objects) {
        const id=object.source?.sheetId;
        if (sheetIds.has(id)) object.source.sheetId=sheetIds.get(id);
      }
      for (const [key,ref] of Object.entries(data.names ?? {})) {
        const target=b.sheets[data.sheets.findIndex(s=>s.id===ref?.sheetId)];
        if (target && typeof ref.address==='string' && resolveRange(ref.address).length) (b.names ??= {})[key]={sheetId:target.id,address:ref.address};
      }
      b.savedVersion=null; return register(b);
    },
    selection() {
      const {anchor,focus,ranges=[]}=sheet().selection;
      const first=range(anchor,focus);
      return ranges.length ? [...new Set([...first,...ranges.flatMap(part=>range(part.anchor,part.focus))])] : first;
    },
    select(anchor,focus=anchor) { if (valid(anchor) && valid(focus)) sheet().selection={anchor,focus}; },
    set(ref,text,label='Edit Cell') {
      validate(text,ref);
      return change(label,s => {
        const previous=s.cells[ref];
        if (text === '' && !previous) return;
        s.cells[ref]={raw:text,style:previous?.style ?? {}};
        if (previous?.raw !== text) s.trace={mode:null,levels:0,root:null};
      });
    },
    format(refs,patch) {
      if (sheet().protected) fail('This worksheet is protected.');
      return change('Format Cells',s => refs.forEach(ref => { const old=s.cells[ref] ?? {raw:'',style:{}}; s.cells[ref]={raw:old.raw,style:{...old.style,...patch}}; }));
    },
    newSheet(name) {
      return change('Insert Sheet',(_,b) => {
        let n=1;
        while (b.sheets.some(s => s.name === `Sheet${n}`)) n++;
        const s=makeSheet(name || `Sheet${n}`);
        b.sheets.push(s); b.sheetId=s.id;
      });
    },
    renameSheet(name) {
      if (!name || name.length > 31 || /[\[\]:*?/\\]/.test(name) || book().sheets.some(s => s !== sheet() && s.name.toLowerCase() === name.toLowerCase())) fail('Enter a unique sheet name of up to 31 characters.');
      return change('Rename Sheet',(s,b) => {
        const old=s.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        const replace=new RegExp(`(?:'${old}'|(?<![\\w ])${old})!`,'gi');
        s.name=name;
        for (const tab of b.sheets) for (const cell of Object.values(tab.cells)) if (cell.raw.startsWith('=')) cell.raw=cell.raw.replace(replace,() => `'${name}'!`);
      });
    },
    deleteSheet() {
      if (book().sheets.length < 2) fail('A workbook must contain one visible worksheet.');
      return change('Delete Sheet',(s,b) => { b.sheets.splice(b.sheets.indexOf(s),1); b.sheetId=b.sheets[0].id; });
    },
    moveSheet(id) { return change('Move Sheet',(s,b) => { const to=b.sheets.findIndex(t => t.id===id); if (to>=0) b.sheets.splice(to,0,b.sheets.splice(b.sheets.indexOf(s),1)[0]); }); },
    activateSheet(id) { if (book().sheets.some(s => s.id === id)) book().sheetId=id; },
    precedents: edges, dependents(ref,s=sheet()) { return Object.keys(s.cells).filter(r => edges(r,s).includes(ref)); },
    undo: () => goHistory('undo'), redo: () => goHistory('redo'),
  };
})();
