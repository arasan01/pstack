(() => {
  const stores = [
    {id:'north',name:'North Market',format:'Supermarket',manager:'Jamie Park',active:true},
    {id:'harbor',name:'Harbor Market',format:'Neighborhood',manager:'Morgan Reed',active:true}
  ];
  const levels = count => Array.from({length:count},(_,i)=>({id:String(i+1),name:`Shelf ${i+1}`,height:360}));
  const fixtures = [
    {id:'sparkling',storeId:'north',name:'Sparkling water',width:1000,depth:400,shelves:levels(5),zone:'Drinks',x:40,y:40},
    {id:'pantry',storeId:'north',name:'Dry pantry',width:920,depth:380,shelves:levels(4),zone:'Pantry',x:236,y:110},
    {id:'harbor',storeId:'harbor',name:'Harbor beverages',width:840,depth:360,shelves:levels(4),zone:'Drinks',x:92,y:86}
  ];
  const products = [
    {id:'cola',name:'Cola Original',brand:'Redbank',category:'Beverages',width:53,height:136,depth:51,color:'#b22521',form:'can',code:'A1',stock:40,price:1.1},
    {id:'zero',name:'Cola Zero 500 ml',brand:'Redbank',category:'Beverages',width:64,height:220,depth:64,color:'#772227',form:'bottle',code:'A2',stock:19,price:1.35},
    {id:'green',name:'Citrus Sparkler',brand:'Vale',category:'Beverages',width:65,height:112,depth:65,color:'#168453',form:'can',code:'B2',stock:18,price:1.15},
    {id:'orange',name:'Orange Soda',brand:'Sunfield',category:'Beverages',width:56,height:145,depth:56,color:'#d87015',form:'can',code:'C3',stock:87,price:1.15},
    {id:'blue',name:'Blueberry Fizz',brand:'Highline',category:'Beverages',width:64,height:112,depth:64,color:'#126eb1',form:'can',code:'D4',stock:174,price:1.25},
    {id:'gold',name:'Orange Soda 500 ml',brand:'Sunfield',category:'Beverages',width:64,height:232,depth:64,color:'#d78506',form:'bottle',code:'C5',stock:22,price:1.55},
    {id:'tall',name:'Blueberry Fizz 1 L',brand:'Highline',category:'Beverages',width:80,height:278,depth:80,color:'#1b5a91',form:'bottle',code:'D6',stock:30,price:1.95},
    {id:'lime',name:'Lime Tonic',brand:'Vale',category:'Beverages',width:66,height:142,depth:62,color:'#527235',form:'can',code:'B7',stock:31,price:1.45},
    {id:'oats',name:'Rolled Oats 500 g',brand:'Fieldmill',category:'Pantry',width:105,height:214,depth:66,color:'#a66d30',form:'box',code:'E1',stock:45,price:3.4},
    {id:'rice',name:'Long Grain Rice',brand:'Fieldmill',category:'Pantry',width:115,height:199,depth:70,color:'#8b3146',form:'box',code:'E2',stock:27,price:3.2},
    {id:'tea',name:'Breakfast Tea',brand:'Bramble',category:'Pantry',width:76,height:109,depth:65,color:'#643c82',form:'box',code:'F1',stock:24,price:2.95},
    {id:'mint',name:'Mint Infusion',brand:'Bramble',category:'Pantry',width:76,height:109,depth:65,color:'#327773',form:'box',code:'F2',stock:15,price:2.95}
  ].map(item=>({archived:false,...item}));
  const product = id => products.find(item=>item.id===id);
  const fixture = id => fixtures.find(item=>item.id===id);
  const seed = (id,sku,shelfId,x,y,facings=1,rows=1) => ({id,sku,shelfId:String(shelfId),x,y,facings,rows,turned:false});
  const initial = {
    sparkling:[seed('front-cola','cola',5,0,247,4,3),seed('zero-05','zero',5,22,165),seed('citrus-top','green',5,212,10,4,6),seed('orange-top','orange',5,472,8,4,7),seed('blue-top','blue',5,696,16,4,6),seed('gold-04','gold',4,0,336,15),seed('zero-03','zero',3,0,336,4),seed('blue-03','blue',3,256,336,6),seed('citrus-03','green',3,640,335,5),seed('gold-02','gold',2,0,336,15),seed('zero-01','zero',1,0,336,7),seed('blue-01','tall',1,448,320,6)],
    pantry:[seed('oats-04','oats',4,15,170,3,3),seed('rice-04','rice',4,360,163,4,3),seed('tea-03','tea',3,13,245,6,2),seed('mint-03','mint',3,490,180,5,3),seed('oats-02','oats',2,15,240,7,2),seed('rice-01','rice',1,33,236,7,2)],
    harbor:[seed('green-04','green',4,25,80,5,4),seed('blue-04','blue',4,382,84,6,4),seed('gold-03','gold',3,25,225,10,2),seed('zero-02','zero',2,16,232,10,2),seed('tall-01','tall',1,18,197,10,2)]
  };
  const docs = new Map(fixtures.map(f=>[f.id,{
    placements:initial[f.id],revision:1,serial:1,saved:snapshot(1,initial[f.id]),past:[],future:[],
    ui:{view:'front',shelfId:f.shelves.at(-1).id,selected:null,draft:null,cameras:{front:{zoom:100,x:0,y:0},top:{zoom:100,x:0,y:0}},focus:null,query:'',display:'all',openGroups:['Redbank'],tool:null,productsOpen:false,images:true,dimensions:false,arbitrary:false,notice:''}
  }]));
  const doc = id => docs.get(id);
  function snapshot(revision,placements) {
    return Object.freeze({revision,placements:Object.freeze(placements.map(p=>Object.freeze({...p})))});
  }
  function footprint(p) {
    const a = product(p.sku);
    const unitWidth = p.turned ? a.depth : a.width;
    const unitDepth = p.turned ? a.width : a.depth;
    return {x:p.x,y:p.y,w:unitWidth*p.facings,d:unitDepth*p.rows,h:a.height,unitWidth,unitDepth};
  }
  function intersect(a,b) {
    const x=Math.max(a.x,b.x), y=Math.max(a.y,b.y);
    return {x,y,w:Math.min(a.x+a.w,b.x+b.w)-x,d:Math.min(a.y+a.d,b.y+b.d)-y};
  }
  function evaluate(id,p,placements=doc(id).placements) {
    const f=fixture(id), shelf=f.shelves.find(s=>s.id===p.shelfId), box=footprint(p);
    const clearance={left:box.x,right:f.width-box.x-box.w,back:box.y,front:f.depth-box.y-box.d};
    const errors=[],overhang=[],overlaps=[];
    for (const [side,gap] of Object.entries(clearance)) {
      if (gap>=0) continue;
      errors.push(`${decimal(-gap)} mm past ${side} edge`);
      overhang.push({side,mm:-gap});
    }
    if (box.h>shelf.height) errors.push(`${decimal(box.h-shelf.height)} mm above shelf allowance`);
    for (const other of placements) {
      if (other.id===p.id || other.shelfId!==p.shelfId) continue;
      const hit=intersect(box,footprint(other));
      if (hit.w<=1e-7 || hit.d<=1e-7) continue;
      overlaps.push({...hit,id:other.id,sku:other.sku});
    }
    overlaps.sort((a,b)=>b.w*b.d-a.w*a.d);
    if (overlaps.length) {
      const contact=overlaps[0];
      errors.push(`Overlap: ${decimal(contact.w)} × ${decimal(contact.d)} mm with ${product(contact.sku).name}${overlaps.length>1 ? ` (+${overlaps.length-1} more)` : ''}`);
    }
    return {box,clearance,overhang,overlaps,errors};
  }
  function decimal(value) { return String(Math.round(value*1000)/1000); }
  function parse(raw, integer=false) {
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(raw).trim())) return null;
    const n=Number(raw);
    if (!Number.isFinite(n)||Math.abs(n)>1e7||(integer&&!Number.isSafeInteger(n))) return null;
    return integer?n:Math.round(n*1000)/1000;
  }
  const parseOffset=raw=>parse(String(raw).trim().replace(/^\+(?=[\d.])/,''));
  function fields(p) {
    return {x:decimal(p.x),y:decimal(p.y),facings:String(p.facings),rows:String(p.rows)};
  }
  function proposal(id) {
    const current=doc(id), d=current.ui.draft;
    if (!d) return null;
    const x=parse(d.raw.x),y=parse(d.raw.y),facings=parse(d.raw.facings,true),rows=parse(d.raw.rows,true);
    if ([x,y,facings,rows].includes(null)||facings<1||rows<1) return {errors:['Enter a position in millimetres and positive whole facings and depth rows.']};
    const p={...d.base,x,y,facings,rows};
    const changed=d.insert || ['shelfId','x','y','facings','rows','turned'].some(k=>p[k]!==d.origin[k]);
    return {p,changed,...evaluate(id,p)};
  }
  function pendingPlacement(current) {
    const d=current.ui.draft;
    if (!d) return false;
    return d.insert || d.base.shelfId!==d.origin.shelfId || d.base.turned!==d.origin.turned || Object.entries(fields(d.origin)).some(([key,raw])=>d.raw[key]!==raw);
  }
  function pendingGroup(current) {
    const group=current.ui.arrangement;
    return !!group?.open&&(parseOffset(group.dx)!==0||parseOffset(group.dy)!==0);
  }
  const pending=current=>pendingPlacement(current)||pendingGroup(current);
  function firstGap(id,p) {
    const f=fixture(id), {w,d}=footprint(p);
    const taken=doc(id).placements.filter(q=>q.shelfId===p.shelfId).map(footprint);
    const xs=[0,...taken.map(b=>b.x+b.w)].sort((a,b)=>a-b);
    const ys=[0,...taken.map(b=>b.y+b.d)].sort((a,b)=>a-b);
    for (const y of ys) for (const x of xs) {
      if (x+w>f.width||y+d>f.depth) continue;
      const next={x,y,w,d};
      if (!taken.some(b=>{const hit=intersect(next,b);return hit.w>0&&hit.d>0;})) return {...p,x,y};
    }
    return p;
  }
  function select(id,placementId) {
    const current=doc(id), ui=current.ui;
    if (ui.selected===placementId) return true;
    if (pending(current)) return false;
    setSelection(ui,current.placements.find(item=>item.id===placementId));
    return true;
  }
  function setSelection(ui,p) {
    ui.selected=p?.id ?? null;
    ui.draft=p ? {origin:p,base:{...p},raw:fields(p),insert:false} : null;
    if (p) ui.shelfId=p.shelfId;
  }
  let sequence=0;
  function insert(id,sku) {
    const current=doc(id), a=product(sku);
    if (!a||a.archived||pending(current)) return false;
    const p=firstGap(id,seed(`insert-${++sequence}`,sku,current.ui.shelfId,0,0));
    current.ui.selected=p.id;
    current.ui.draft={origin:null,base:p,raw:fields(p),insert:true};
    return true;
  }
  function cancel(id) {
    const current=doc(id), ui=current.ui;
    setSelection(ui,current.placements.find(p=>p.id===ui.selected));
  }
  function record(current,placements) {
    current.past.push({revision:current.revision,placements:current.placements});
    current.future.length=0;
    current.placements=placements;
    current.revision=++current.serial;
  }
  function apply(id) {
    const current=doc(id);
    if (pendingGroup(current)) return null;
    const next=proposal(id);
    if (!next||next.errors.length||!next.changed) return null;
    const p=next.p;
    record(current,current.ui.draft.insert?[...current.placements,p]:current.placements.map(q=>q.id===p.id?p:q));
    cancel(id);
    return p;
  }
  function groupCandidate(id,{ids,dx,dy}) {
    const current=doc(id);
    const reject=message=>({result:{ok:false,changed:false,items:[],errors:[message]}});
    if (!current) return reject('Choose a fixture to arrange.');
    if (pendingPlacement(current)) return reject('Apply or cancel the single-placement draft first.');
    if (!Array.isArray(ids) || ids.length<2) return reject('Check at least two placements on this shelf.');
    const selected=new Set(ids);
    if (selected.size!==ids.length) return reject('Check at least two different placements.');
    const originals=current.placements.filter(p=>selected.has(p.id));
    if (originals.length!==selected.size) return reject('A checked placement no longer exists in this fixture.');
    if (originals.some(p=>p.shelfId!==originals[0].shelfId)) return reject('Checked placements must be on the same shelf.');
    const x=parseOffset(dx), y=parseOffset(dy);
    if (x===null || y===null) return reject('Enter signed distances in millimetres for both axes.');
    const changed=x!==0 || y!==0;
    const items=[];
    const placements=current.placements.map(p=>{
      if (!selected.has(p.id)) return p;
      const next={...p,x:Number(decimal(p.x+x)),y:Number(decimal(p.y+y))};
      items.push(next);
      return next;
    });
    const errors=[];
    for (const p of items) {
      for (const error of evaluate(id,p,placements).errors) errors.push(`${product(p.sku).name} (${p.id}): ${error}`);
    }
    return {result:{ok:errors.length===0,changed,items,errors},placements};
  }
  function previewGroup(id,spec) {
    return groupCandidate(id,spec).result;
  }
  function applyGroup(id,spec) {
    const {result,placements}=groupCandidate(id,spec);
    if (result.ok && result.changed) {
      const current=doc(id);
      record(current,placements);
      if (result.items.some(p=>p.id===current.ui.selected)) {
        const shelfId=current.ui.shelfId;
        cancel(id);
        current.ui.shelfId=shelfId;
      }
    }
    return result;
  }
  function remove(id) {
    const current=doc(id), selected=current.ui.selected;
    if (pending(current)||!current.placements.some(p=>p.id===selected)) return false;
    record(current,current.placements.filter(p=>p.id!==selected));
    cancel(id);
    return true;
  }
  function history(id,redo=false) {
    const current=doc(id);
    if (pending(current)) return false;
    const from=redo?current.future:current.past;
    const version=from.pop();
    if (!version) return false;
    (redo?current.past:current.future).push({revision:current.revision,placements:current.placements});
    const selected=current.ui.selected;
    const shelfId=current.ui.shelfId;
    current.placements=version.placements;
    current.revision=version.revision;
    cancel(id);
    if (!current.ui.selected && redo && current.placements.some(p=>p.id===selected)) select(id,selected);
    current.ui.shelfId=shelfId;
    return true;
  }
  function save(id) {
    const current=doc(id);
    if (!current||pending(current)) return null;
    if (current.dirty) current.saved=snapshot(current.revision,current.placements);
    return current.saved;
  }
  function layout(sku) {
    return fixtures.flatMap(f=>doc(f.id).placements.filter(p=>p.sku===sku).map(p=>({fixtureId:f.id,shelfId:p.shelfId,facings:p.facings,stock:p.facings*p.rows,usedWidth:footprint(p).w})));
  }
  function frontShelves(fixture) {
    let baseline=0;
    return fixture.shelves.map(shelf=>{
      const level={...shelf,baseline};
      baseline+=shelf.height;
      return level;
    });
  }
  function metrics(id,placements=doc(id).placements) {
    const f=fixture(id);
    return placements.reduce((sum,p)=>{
      const box=footprint(p);
      sum.facings+=p.facings; sum.stock+=p.facings*p.rows; sum.area+=box.w*box.d;
      return sum;
    },{facings:0,stock:0,area:0,capacity:f.width*f.depth*f.shelves.length});
  }
  const archive = new Map();
  function inUse(sku) {
    return archive.has(sku)||Array.from(docs.values()).some(current=>current.ui.draft?.base.sku===sku||
      [current,current.saved,...current.past,...current.future].some(version=>version.placements.some(p=>p.sku===sku)));
  }
  function archiveProduct(sku) {
    const a=product(sku);
    if (!a||a.archived) return {ok:false,blocked:[]};
    const targets=fixtures.filter(f=>{
      const current=doc(f.id);
      return current.placements.some(p=>p.sku===sku)||current.saved.placements.some(p=>p.sku===sku)||current.ui.draft?.base.sku===sku;
    });
    const blocked=targets.filter(f=>{const current=doc(f.id);return current.dirty||pending(current);}).map(f=>f.id);
    if (blocked.length) return {ok:false,blocked};
    const removed=[];
    for (const f of targets) {
      const current=doc(f.id);
      const placements=current.placements.filter(p=>p.sku===sku);
      current.placements=current.placements.filter(p=>p.sku!==sku);
      current.revision=++current.serial;
      if (current.ui.draft?.base.sku===sku) cancel(f.id);
      save(f.id);
      removed.push({id:f.id,serial:current.serial,revision:current.revision,placements});
    }
    for (const current of docs.values()) for (const branch of [current.past,current.future]) {
      for (const version of branch) version.placements=version.placements.filter(p=>p.sku!==sku);
      let next=current.placements;
      for (let i=branch.length-1;i>=0;i--) {
        const prior=branch[i].placements;
        if (prior.length===next.length&&prior.every((p,k)=>p===next[k])) branch.splice(i,1);
        else next=prior;
      }
    }
    a.archived=true;
    archive.set(sku,removed);
    return {ok:true,affected:removed.map(item=>item.id)};
  }
  function unarchiveProduct(sku,{restore=false}={}) {
    const a=product(sku), restored=[], skipped=[];
    if (!a?.archived) return {restored,skipped};
    a.archived=false;
    if (restore) for (const item of archive.get(sku)||[]) {
      const current=doc(item.id);
      if (current.serial!==item.serial||current.revision!==item.revision||pending(current)||item.placements.some(p=>evaluate(item.id,p).errors.length)) {
        skipped.push(item.id);
      } else {
        record(current,[...current.placements,...item.placements]);
        save(item.id);
        restored.push(item.id);
      }
    }
    archive.delete(sku);
    return {restored,skipped};
  }
  for (const current of docs.values()) Object.defineProperty(current,'dirty',{get(){return current.revision!==current.saved.revision;}});
  window.ShelfModel={stores,fixtures,products,product,fixture,doc,save,layout,metrics,frontShelves,footprint,evaluate,proposal,pending,pendingPlacement,pendingGroup,select,insert,cancel,apply,previewGroup,applyGroup,remove,history,decimal,inUse,archiveProduct,unarchiveProduct};
})();
