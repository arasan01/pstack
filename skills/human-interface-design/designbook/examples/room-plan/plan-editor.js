'use strict';

const RoomPlanEditor = (() => {
  const xml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const cm = n => Number(n.toFixed(1));
  const perUnit = {cm:1,m:100,in:2.54};
  const measurementText = (n,unit) => `${Number((n/perUnit[unit]).toFixed(unit==='m'?3:1))} ${unit}`;
  const color = (s, fallback) => /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
  const rad = Math.PI / 180;
  const uid = type => `${type}-${crypto.randomUUID()}`;
  const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const points = p => p.map(pair => pair.join(',')).join(' ');
  const ends = e => [[e.x1, e.y1], [e.x2, e.y2]];
  const flat = ([a,b]) => ({x1:a[0], y1:a[1], x2:b[0], y2:b[1]});
  const line = (a,b,attrs = '') => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" ${attrs}/>`;
  const label = (p,msg,attrs = '') => `<text x="${p[0]}" y="${p[1]}" ${attrs}>${xml(msg)}</text>`;
  const circle = (p,r,attrs = '') => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" ${attrs}/>`;
  const rect = (x,y,w,h,attrs = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${attrs}/>`;
  const fill = (e,fallback) => color(e.color,fallback);
  const isBase = e => e.type === 'wall' || e.type === 'room' || (e.type==='furniture'&&e.basePlan===true);
  const title = e => e.name || (e.type === 'text' ? e.text : ({wall:'Wall',room:'Room',polyline:'Polyline',dimension:'Dimension'}[e.type]));
  const round = (n, step) => Math.round(n/step) * step;
  const polar = (p, r, theta) => [p[0]+r*Math.cos(theta), p[1]+r*Math.sin(theta)];
  const position = (e,dx,dy) => e.points ? {points:e.points.map(([x,y]) => [cm(x+dx),cm(y+dy)])} : 'x1' in e ? flat(ends(e).map(([x,y])=>[cm(x+dx),cm(y+dy)])) : {x:cm(e.x+dx),y:cm(e.y+dy)};

  function corners(e) {
    const a = e.angle || 0, c = Math.cos(a), s = Math.sin(a);
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => [e.x + u*e.w*c/2 - v*e.d*s/2, e.y + u*e.w*s/2 + v*e.d*c/2]);
  }

  function extent(items,axis) {
    let min=Infinity,max=-Infinity;
    for(const e of items) {
      const vertices=e.points||(e.type==='furniture'?corners(e):'x1' in e?ends(e):[[e.x,e.y]]);
      for(const [x,y] of vertices) {
        const along=x*axis[0]+y*axis[1];
        min=Math.min(min,along);
        max=Math.max(max,along);
      }
    }
    return {min,max};
  }

  function reflected(e,axis,center) {
    const point=p=>axis===0?[2*center-p[0],p[1]]:[p[0],2*center-p[1]];
    if(e.points) return {points:e.points.map(point)};
    if('x1' in e) {
      const delta=flat(ends(e).map(point));
      if(e.type==='dimension') delta.offset=-e.offset;
      if(e.opening==='door') delta.swing=e.swing===-1?1:-1;
      return delta;
    }
    const [x,y]=point([e.x,e.y]);
    return e.type==='furniture'?{x,y,angle:(axis===0?0:Math.PI)-(e.angle||0),mirrored:!e.mirrored}:{x,y};
  }

  function wallJoint(a,b,others) {
    const left=ends(a),right=ends(b);
    let best, distance=Infinity;
    if(left.some(p=>right.some(q=>length(p,q)<.01))) return null;
    const occupied=p=>others.some(w=>ends(w).some(q=>length(p,q)<.01));
    for(let i=0;i<2;i++) for(let j=0;j<2;j++) {
      const p=left[i],q=right[j],gap=length(p,q);
      if(gap>=distance||occupied(p)||occupied(q)) continue;
      const midpoint=[(p[0]+q[0])/2,(p[1]+q[1])/2];
      if(length(midpoint,left[1-i])<.1||length(midpoint,right[1-j])<.1) continue;
      const A=left.slice(),B=right.slice();
      A[i]=midpoint;B[j]=midpoint;
      best=[flat(A),flat(B)];distance=gap;
    }
    return best;
  }

  function closest(p,a,b) {
    const x = b[0]-a[0], y = b[1]-a[1];
    const t = Math.min(1, Math.max(0, ((p[0]-a[0])*x + (p[1]-a[1])*y) / (x*x+y*y || 1)));
    return [a[0]+x*t,a[1]+y*t];
  }

  function clearance(a,b) {
    const A = corners(a), B = corners(b);
    let penetration = Infinity;
    for (const polygon of [A,B]) for (let i=0; i<2; i++) {
      const p = polygon[i], q = polygon[i+1], n = length(p,q);
      const project = ([x,y]) => ((q[1]-p[1])*x-(q[0]-p[0])*y)/n;
      const u = A.map(project), v = B.map(project);
      penetration = Math.min(penetration, Math.max(...u)-Math.min(...v), Math.max(...v)-Math.min(...u));
    }
    if (penetration >= -1e-9) return {distance:0, overlap:Math.max(0,penetration), from:[a.x,a.y], to:[b.x,b.y]};
    let distance = Infinity, from, to;
    for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
      const p = closest(A[i],B[j],B[(j+1)%4]), q = closest(B[i],A[j],A[(j+1)%4]);
      const ab = length(A[i],p), ba = length(q,B[i]);
      if (ab < distance) { distance=ab; from=A[i]; to=p; }
      if (ba < distance) { distance=ba; from=q; to=B[i]; }
    }
    return {distance,overlap:0,from,to};
  }

  function modelDrawing(o) {
    const w=o.w, d=o.d, c=fill(o,'#baa885'), stroke='#655b50';
    const rim = `fill="${c}" stroke="${stroke}" stroke-width="1.6" rx="${Math.min(w,d)*.07}"`;
    const base = rect(-w/2,-d/2,w,d,rim);
    const seam = `fill="none" stroke="${stroke}" stroke-width="1" opacity=".64"`;
    if (o.id==='rocking-chair'||o.modelId==='rocking-chair') {
      return rect(-w*.36,-d*.37,w*.72,d*.74,rim)+rect(-w*.43,-d/2,w*.09,d,seam)+rect(w*.34,-d/2,w*.09,d,seam)+
        [-.22,-.03,.16].map(f=>line([-w*.3,f*d],[w*.3,f*d],seam)).join('');
    }
    if (o.kind === 'sofa' || o.kind === 'chair' || o.kind === 'seat') {
      const cushion = `fill="#ffffff" fill-opacity=".19" rx="${Math.min(w,d)*.05}" stroke="${stroke}" stroke-width="1.6"`;
      return base + line([-w/2,-d*.31],[w/2,-d*.31],seam) +
        (o.kind==='sofa'
          ? rect(-w*.38,-d*.29,w*.376,d*.76,cushion)+rect(w*.004,-d*.29,w*.376,d*.76,cushion)+
            rect(-w*.34,-d*.32,w*.29,d*.19,'fill="#6c8165" rx="3"')+rect(w*.08,-d*.31,w*.25,d*.16,'fill="#d6c9ab" rx="3"')
          : rect(-w*.37,-d*.29,w*.74,d*.73,cushion));
    }
    if (o.kind === 'plant') {
      return circle([0,0],Math.min(w,d)*.47,`fill="${c}" stroke="${stroke}"`) + [0,1,2,3,4].map(i => line([0,0],polar([0,0],Math.min(w,d)*.38,i*1.257),seam)).join('');
    }
    if (o.kind === 'cabinet' || o.kind === 'shelf') {
      return base + line([-w/2,-d*.35],[w/2,-d*.35],seam) + [1,2].map(i => line([(i/3-.5)*w,-d*.35],[(i/3-.5)*w,d/2],seam)).join('');
    }
    return base + rect(-w*.44,-d*.39,w*.88,d*.78,seam);
  }
  function thumbnail(e) {
    const {w,d,h,kind}=e;
    const parts=Object.hasOwn(RoomGeometry.parts,kind) && RoomGeometry.parts[kind];
    if (!parts || !h) return `<svg aria-hidden="true" viewBox="${-w/2-6} ${-d/2-6} ${+w+12} ${+d+12}">${modelDrawing(e)}</svg>`;
    const custom=!RoomHomes.catalog.some(model=>model.kind===kind && model.color===e.color);
    const point=(x,y,z)=>`${cm(x*w+(1-z)*d*.53)},${cm((1-y)*h+x*w*.17+z*d*.34)}`;
    const boxes=parts.map(([x,y,z,a,b,c,material])=>{
      const top=point(x,y+b,z+c),right=point(x+a,y+b,z+c),bottom=point(x+a,y,z+c);
      return `<g fill="${custom?fill(e,material):material}"><path d="M${top}L${right} ${point(x+a,y+b,z)} ${point(x,y+b,z)}Z"/>
        <path d="M${right}L${point(x+a,y+b,z)} ${point(x+a,y,z)} ${bottom}Z" style="filter:brightness(.66)"/>
        <path d="M${top}L${right} ${bottom} ${point(x,y,z+c)}Z" style="filter:brightness(.85)"/></g>`;
    });
    return `<svg aria-hidden="true" viewBox="0 0 ${w+d*.53} ${h+w*.17+d*.34}">${boxes.join('')}</svg>`;
  }

  function enclosedRoom(walls, point) {
    const adjacency=new Map(), visited=new Set();
    for(const wall of walls) {
      const a=[wall.x1,wall.y1].join(','),b=[wall.x2,wall.y2].join(',');
      if(a===b) continue;
      for(const [u,v] of [[a,b],[b,a]]) {
        if(!adjacency.has(u)) adjacency.set(u,new Set());
        adjacency.get(u).add(v);
      }
    }
    const xy=id=>id.split(',').map(Number);
    for(const [key,neighbors] of adjacency) {
      const [x,y]=xy(key);
      const angle=id=>{const [a,b]=xy(id);return Math.atan2(b-y,a-x);};
      adjacency.set(key,[...neighbors].sort((a,b)=>angle(a)-angle(b)));
    }
    let best, bestArea=Infinity;
    for(const [start,neighbors] of adjacency) for(const first of neighbors) {
      const path=[];
      let a=start,b=first;
      while(!visited.has(`${a}/${b}`)) {
        visited.add(`${a}/${b}`);path.push(a);
        const ways=adjacency.get(b), previous=ways.indexOf(a);
        [a,b]=[b,ways[(previous+ways.length-1)%ways.length]];
      }
      if(a!==start||b!==first||path.length<3||new Set(path).size!==path.length) continue;
      const corners=path.map(xy);
      let inside=false, area=0;
      for(let i=0;i<corners.length;i++) {
        const [x,y]=corners[i], [r,s]=corners[(i+1)%corners.length], [px,py]=point;
        area+=x*s-r*y;
        if((y>py)!==(s>py)&&px<(r-x)*(py-y)/(s-y)+x) inside=!inside;
      }
      if(inside&&area>0&&area<bestArea) {best=corners;bestArea=area;}
    }
    return best;
  }

  function entitySvg(e,unit='cm') {
    if (e.type === 'furniture') {
      if (e.visible === false) return '';
      return `<g transform="translate(${e.x} ${e.y}) rotate(${(e.angle || 0)/rad})${e.mirrored ? ' scale(-1 1)' : ''}">${modelDrawing(e)}</g>`+(e.showName?label([e.x,e.y],e.name,'text-anchor="middle" font-size="12" fill="#323943" stroke="#fff" stroke-width="3" paint-order="stroke"'):'');
    }
    if (e.type === 'wall') {
      const [a,b] = ends(e), t=e.thickness || 12;
      const opening = e.opening;
      if (opening === 'door') {
        const swing=e.swing===-1?-1:1, angle=Math.atan2(b[1]-a[1],b[0]-a[0]), end=polar(a,length(a,b),angle+swing*Math.PI/2);
        return line(a,end,'stroke="#6e6b62" stroke-width="1.5"') + `<path d="M${b.join(' ')} A${length(a,b)} ${length(a,b)} 0 0 ${swing===1?1:0} ${end.join(' ')}" fill="none" stroke="#807d73" stroke-width="1"/>` + line(a,b,`stroke="transparent" stroke-width="${t}"`);
      }
      const paint = opening === 'window' ? '#6093ac' : '#454443';
      const wall = line(a,b,`stroke="${paint}" stroke-width="${t}"`);
      return wall + line(a,b,`stroke="${opening === 'window' ? '#e8f4fa' : fill(e,'#c0bbb1')}" stroke-width="${Math.max(1,t-2.5)}"`) + (opening ? '' : line(a,b,`stroke="url(#rp-hatch)" stroke-width="${Math.max(1,t-3)}"`));
    }
    if (e.type === 'room') {
      let area=0, cx=0, cy=0;
      for (let i=0;i<e.points.length;i++) {
        const [x,y]=e.points[i], [u,v]=e.points[(i+1)%e.points.length], cross=x*v-u*y;
        area+=cross; cx+=(x+u)*cross; cy+=(y+v)*cross;
      }
      const center = area ? [cx/(3*area),cy/(3*area)] : e.points[0];
      return `<polygon points="${points(e.points)}" fill="${fill(e,'#f4ede1')}" fill-opacity=".83" stroke="#a99d8d" stroke-width="1"/>` +
        label([center[0],center[1]-4],e.name,'text-anchor="middle" font-size="15" fill="#514b44"') + label([center[0],center[1]+13],unit==='in'?`${(Math.abs(area)/(2*30.48**2)).toFixed(1)} ft²`:`${(Math.abs(area)/20000).toFixed(2)} m²`,'text-anchor="middle" font-size="12" fill="#6d655b"');
    }
    if (e.type === 'polyline') return `<polyline points="${points(e.points)}" fill="none" stroke="${fill(e,'#4b6077')}" stroke-width="${Number(e.thickness)||2}" stroke-linejoin="round"/>`;
    if (e.type === 'dimension') {
      const [a,b] = ends(e), dist=length(a,b);
      if (!dist) return '';
      const nx=-(b[1]-a[1])/dist, ny=(b[0]-a[0])/dist, o=e.offset;
      const p=[a[0]+nx*o,a[1]+ny*o], q=[b[0]+nx*o,b[1]+ny*o];
      const ink='stroke="#42464c" stroke-width="1.15"';
      return line(a,p,ink)+line(b,q,ink)+line(p,q,ink)+[p,q].map(([x,y])=>line([x-3,y+3],[x+3,y-3],ink)).join('') +
        label([(p[0]+q[0])/2,(p[1]+q[1])/2-5],measurementText(dist,unit),'text-anchor="middle" font-size="12" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round" fill="#42464c"');
    }
    return label([e.x,e.y],e.text,`font-size="${e.size || 16}" fill="${fill(e,'#363b41')}" ${e.bold ? 'font-weight="bold"' : ''} ${e.italic ? 'font-style="italic"' : ''}`);
  }

  const catalogEntries = [
    ['rocking-chair','Rocking chair','seat',65,80,109,'#60635e','Living room'],
    ['loveseat','Loveseat','sofa',149,83,79,'#7c8a88','Living room'],
    ['round-table','Round side table','table',46,46,52,'#886452','Living room'],
    ['media-console','Media console','cabinet',153,44,52,'#9c7958','Living room'],
    ['display-shelf','Display shelf','shelf',73,29,142,'#896a57','Living room'],
    ['ottoman','Ottoman','chair',57,48,42,'#ad8476','Living room'],
    ['buffet','Kitchen buffet','cabinet',113,48,91,'#a1947a','Kitchen'],
    ['island','Kitchen island','dining',132,75,93,'#ae9578','Kitchen'],
    ['stool','Counter stool','seat',41,40,91,'#9f7b57','Kitchen'],
    ['low-chest','Chest of drawers','cabinet',103,50,83,'#a78664','Bedroom'],
    ['single-bed','Single bed','sofa',100,204,84,'#a6a9a2','Bedroom'],
    ['wardrobe','Wardrobe','cabinet',121,58,205,'#aa8f76','Bedroom'],
    ['nightstand','Nightstand','cabinet',43,38,52,'#8b6a4e','Bedroom'],
    ['filing','Filing cabinet','cabinet',42,63,106,'#8a9398','Study'],
    ['printer-stand','Printer stand','table',54,47,72,'#9b8c7a','Study'],
    ['vanity','Bathroom vanity','cabinet',87,48,87,'#a2a6a3','Bathroom'],
    ['linen','Linen tower','shelf',47,40,185,'#b4afaa','Bathroom'],
    ['bench','Entry bench','table',97,36,47,'#a58762','Miscellaneous'],
    ['planter','Indoor planter','plant',64,63,102,'#7a9056','Miscellaneous']
  ].map(([id,name,kind,w,d,h,color,category])=>({id,name,kind,w,d,h,color,category,elevation:0}));
  const fallbackCatalog = [
    ['sofa','Sofa','sofa',218,88,84,'#b8a98f','Living room'],
    ['coffee-table','Coffee table','table',110,58,42,'#ad7644','Living room'],
    ['armchair','Armchair','chair',81,79,83,'#86967a','Living room'],
    ['sideboard','Sideboard','cabinet',133,47,91,'#987153','Living room'],
    ['bookcase','Filled bookcase','shelf',85,35,180,'#82604b','Living room'],
    ['console','Oak console','cabinet',90,38,76,'#aa845c','Living room'],
    ['plant','Potted plant','plant',50,50,82,'#6a8953','Living room'],
    ['dining-table','Dining table','dining',124,82,75,'#a27e59','Kitchen'],
    ['chair','Dining chair','seat',46,46,87,'#b5946d','Kitchen'],
    ['work-table','Work table','dining',142,68,74,'#a27e59','Study'],
    ['desk-chair','Desk chair','chair',58,58,86,'#86967a','Study']
  ].map(([id,name,kind,w,d,h,color,category])=>({id,name,kind,w,d,h,color,category,elevation:0}));
  const builtins = [...(typeof RoomHomes === 'undefined' ? fallbackCatalog : RoomHomes.catalog),...catalogEntries];
  const tools = {select:'Select objects. Drag to move; double-click to modify.',pan:'Drag the plan to pan. Use the wheel to zoom.',wall:'Place wall endpoints. Double-click or press Enter to finish.',room:'Place room corners, or double-click inside a closed wall outline.',polyline:'Place vertices. Double-click or press Enter to finish.',dimension:'Place the start, end and offset of the dimension line.',text:'Choose a point to place text.'};
  const tables = [['name','Name'],['w','Width'],['d','Depth'],['h','Height'],['visible','Item visible'],['elevation','Elev.'],['x','X'],['y','Y'],['angle','Angle'],['levelId','Level']];
  const number = (name,label,min) => ({name,label,type:'number',min});
  const text = (name,label) => ({name,label,type:'text'});
  const check = (name,label) => ({name,label,type:'checkbox'});
  const tint = {name:'color',label:'Color',type:'color'};
  const xy = [number('x','X (cm)'),number('y','Y (cm)')];
  const endFields = [number('x1','Start X (cm)'),number('y1','Start Y (cm)'),number('x2','End X (cm)'),number('y2','End Y (cm)')];
  const geometryFields = {
    furniture:[text('name','Name'),{name:'description',label:'Description',type:'text',optional:true},check('showName','Display name in plan'),...xy,number('elevation','Elevation (cm)',0),check('mirrored','Mirror model'),check('basePlan','Part of base plan'),number('angle','Angle (°)'),number('w','Width (cm)',.1),number('d','Depth (cm)',.1),number('h','Height (cm)',.1),check('proportional','Keep proportions'),tint,check('visible','Visible')],
    wall:[...endFields,number('thickness','Thickness (cm)',.1),number('height','Height (cm)',.1),tint],
    room:[text('name','Name'),{name:'points',label:'Vertices (X, Y in cm; one pair per line)',type:'textarea'},tint],
    polyline:[{name:'points',label:'Vertices (X, Y in cm; one pair per line)',type:'textarea'},number('thickness','Line weight (cm)',.1),tint],
    dimension:[...endFields,number('offset','Offset (cm)')],
    text:[text('text','Text'),...xy,number('size','Size (cm)',1),tint,check('bold','Bold'),check('italic','Italic')]
  };
  const levelFields=[text('name','Name'),number('elevation','Elevation (cm)'),number('height','Room height (cm)',.1),number('thickness','Floor thickness (cm)',.1)];
  const compassFields=[...xy,number('angle','North direction (°)'),check('visible','Show compass')];
  const compassDefaults={x:-42,y:-34,angle:0,visible:true};
  const styleKeys={furniture:['color'],wall:['color'],room:['color'],polyline:['color','thickness'],text:['color','size','bold','italic']};

  function compassSvg(c) {
    if(c.visible===false) return '';
    const a=+c.angle/rad;
    return `<g role="img" aria-label="North ${cm(a)}°" data-compass="true" transform="translate(${+c.x} ${+c.y}) rotate(${a})" pointer-events="none"><circle r="22" fill="#fff" stroke="#76787a" stroke-width="1.5"/><path d="M0-16 8 6 0 2-8 6Z" fill="#41474e"/><text x="0" y="17" text-anchor="middle" font-size="10" fill="#41474e">N</text></g>`;
  }
  const imageFields=[number('startX','Scale start X (px)',0),number('startY','Scale start Y (px)',0),number('endX','Scale end X (px)',0),number('endY','Scale end Y (px)',0),number('known','Length of line (cm)',.1),number('originX','Image origin X (px)',0),number('originY','Image origin Y (px)',0),number('opacity','Opacity (%)',0)];
  const placeFields=[...xy,number('angle','Angle (°)')];
  const importFields=[text('name','Name'),text('category','Catalog category'),{name:'kind',label:'Built-in shape',type:'select',options:['sofa','table','chair','cabinet','dining','seat','shelf','plant']},number('w','Width (cm)',.1),number('d','Depth (cm)',.1),number('h','Height (cm)',.1),number('elevation','Elevation (cm)',0),tint];
  const furnitureGroups = [
    ['Name','identity',['name','showName','description']],
    ['Location','location',['x','y','elevation','mirrored','basePlan']],
    ['Orientation','orientation',['angle']],
    ['Size','size',['w','d','h','proportional']],
    ['Appearance','appearance',['color']],
    ['Display','visibility',['visible']]
  ];

  function mount({catalog,furniture,plan,store,status,register}) {
    const active=()=>store.active();
    const doc=()=>active().document;
    const view=()=>active().view;
    const pv=()=>view().plan;
    const level=()=>doc().levels.find(l=>l.id===view().levelId) || doc().levels[0];
    const isLevelVisible=id=>doc().levels.some(l=>l.id===id&&l.visible!==false);
    const visibleLevel=()=>level().visible!==false;
    const objects=()=>visibleLevel()?doc().entities.filter(e=>e.levelId===level().id):[];
    const compass=()=>({...compassDefaults,...doc().compass});
    const basePlan=e=>isBase(e)||Boolean(e.groupId&&doc().entities.some(o=>o.groupId===e.groupId&&isBase(o)));
    const unlocked=e=>!(pv().locked&&basePlan(e));
    const selected=()=>view().selection.map(id=>find(doc(),id)).filter(e=>e&&isLevelVisible(e.levelId));
    const editable=()=>selected().filter(unlocked);
    const single=()=>editable().length===1 ? editable()[0] : null;
    const furn=()=>editable().filter(e=>e.type==='furniture');
    const mode=()=>pv().mode || 'select';
    const prefs=()=>store.preferences();
    const units=()=>prefs().unit || 'cm';
    const lengthText=n=>measurementText(n,units());
    const magnet=()=>pv().magnetism ?? prefs().magnetism;
    const rulers=()=>pv().rulers ?? prefs().rulers;
    const feedback=(msg)=>status(msg);
    const find=(d,id)=>d.entities.find(e=>e.id===id);
    function selectionUnit(id) {
      const e=find(doc(),id);
      if(!e||!unlocked(e)||!isLevelVisible(e.levelId)) return [];
      return e.groupId ? [...doc().entities.filter(o=>o.levelId===e.levelId&&o.groupId===e.groupId&&o.id!==id).map(o=>o.id),id] : [id];
    }
    const select=ids=>{
      const set=new Set(ids.flatMap(selectionUnit));
      const last=ids.at(-1);
      if(set.delete(last)) set.add(last);
      store.changeView(v=>{v.selection=[...set];});
    };
    const filteredCatalog=()=>[...builtins,...(doc().catalog || [])];
    const catalogState=new Map(), focusReturns=new Map();
    let drag, preview, pointer, clipboard=[], transform, lastProject, lastLevel, screenGeometry;
    let formKey, writingDraft=false;

    catalog.innerHTML = `<div class="rp-catalog-controls"><label class="rp-sr" for="rp-category">Furniture category</label><select id="rp-category"></select><label class="rp-sr" for="rp-query">Search furniture</label><input type="search" id="rp-query" placeholder="Search furniture" autocomplete="off"><button type="button" data-rp-add title="Add selected furniture" aria-label="Add selected furniture">＋</button></div><div class="rp-catalog-tree" aria-label="Furniture catalog" data-rp-tree></div>`;
    furniture.innerHTML = `<div class="rp-furniture-scope"><strong data-furniture-level></strong><span>Visibility per item</span></div><div class="rp-furniture-scroll" aria-label="Furniture on the current level"><table class="rp-furniture-table"><thead><tr></tr></thead><tbody></tbody></table></div><p class="rp-furniture-count"></p>`;
    plan.innerHTML = `<div class="rp-plan"><div class="rp-levels" role="tablist" aria-label="Plan levels"></div><div class="rp-map" data-rulers="true"><div class="rp-ruler-corner" aria-hidden="true">cm</div><svg class="rp-ruler rp-ruler-x" aria-hidden="true"></svg><svg class="rp-ruler rp-ruler-y" aria-hidden="true"></svg><svg class="rp-canvas" tabindex="0" role="group" aria-label="Measured plan"></svg></div><output class="rp-plan-readout" aria-live="polite"></output><div class="rp-editor" data-room-plan-draft hidden></div><input type="file" accept="image/png,image/jpeg,image/gif,image/bmp,image/webp" data-rp-image hidden><input type="file" accept="application/json,.json" data-rp-model hidden></div>`;
    const q = (el,s)=>el.querySelector(s);
    const tree=q(catalog,'[data-rp-tree]'), category=q(catalog,'select'), query=q(catalog,'input'), addButton=q(catalog,'[data-rp-add]');
    const table=q(furniture,'table'), map=q(plan,'.rp-map'), svg=q(plan,'.rp-canvas'), levels=q(plan,'.rp-levels'), readout=q(plan,'.rp-plan-readout');
    svg.classList.add('hid-coordinate-viewport');
    const coordinateViewport=globalThis.HID.spatial.coordinateViewport;
    const coordinates=coordinateViewport(svg);
    const drawer=q(plan,'.rp-editor'), imagePicker=q(plan,'[data-rp-image]'), modelPicker=q(plan,'[data-rp-model]');
    const cat=()=>{
      if (!catalogState.has(active().id)) catalogState.set(active().id,{category:'',query:'',item:null,open:new Set(['Living room']),sort:'name',descending:false});
      return catalogState.get(active().id);
    };
    const item=()=>filteredCatalog().find(e=>e.id===cat().item);
    const ownDraft=()=>view().draft?.owner === 'plan-editor' ? view().draft : null;
    const setDraft=draft=>{ writingDraft=true; try {store.setDraft(draft);} finally {writingDraft=false;} };
    const focusKey=key=>{ writingDraft=true; try {store.setFocus(key);} finally {writingDraft=false;} };
    const addEntities=(data,message)=>{
      store.commit(message,d=>d.entities.push(...data)); select(data.map(e=>e.id)); feedback(message);
    };

    function renderCatalog() {
      const state=cat(), entries=filteredCatalog(), grouped=new Map(), search=prefs().catalogMode==='search';
      const categories=[...new Set(entries.map(o=>o.category))].sort();
      q(catalog,'.rp-catalog-controls').hidden=!search;
      tree.toggleAttribute('data-search',search);
      category.innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option>${xml(c)}</option>`).join('');
      category.value=state.category;
      if (query.value!==state.query) query.value=state.query;
      const tokens=search?state.query.toLowerCase().trim().split(/\s+/).filter(Boolean):[];
      for (const o of entries) {
        if (search&&state.category&&state.category!==o.category || !tokens.every(t=>`${o.name} ${o.category}`.toLowerCase().includes(t))) continue;
        if (!grouped.has(o.category)) grouped.set(o.category,[]);
        grouped.get(o.category).push(o);
      }
      const itemMarkup=o=>`<button type="button" class="rp-catalog-item" data-model="${xml(o.id)}" draggable="true" aria-pressed="false" title="${xml(`${lengthText(o.w)} × ${lengthText(o.d)} × ${lengthText(o.h)} · Double-click to add`)}">${thumbnail(o)}<span>${xml(o.name)}</span></button>`;
      const content=(search?[...grouped.values()].flat().map(itemMarkup).join(''):categories.map(c=>`<section><button type="button" class="rp-category" data-category="${xml(c)}" aria-expanded="${state.open.has(c)}"><span aria-hidden="true">${state.open.has(c)?'▾':'▸'}</span><span class="rp-folder" aria-hidden="true"></span>${xml(c)}</button>${state.open.has(c)?grouped.get(c).map(itemMarkup).join(''):''}</section>`).join(''))||'<p class="rp-empty">No furniture matches this search.</p>';
      if (tree.rpContent!==content) {tree.innerHTML=content;tree.rpContent=content;}
      for(const node of tree.querySelectorAll('[data-model]')) node.setAttribute('aria-pressed',node.dataset.model===state.item);
      addButton.disabled=!item();
    }

    const furnitureColumns=()=>cat().details?tables:tables.slice(0,5);
    function furnitureRows() {
      const {sort,descending}=cat(), rows=objects().filter(e=>e.type==='furniture');
      if(sort) {
        const value=e=>sort==='visible' ? +(e.visible!==false) : e[sort] ?? 0;
        rows.sort((a,b)=>(descending?-1:1)*(typeof value(a)==='string'?value(a).localeCompare(value(b)):value(a)-value(b)));
      }
      return rows;
    }
    function furnitureValue(e,k) {
      switch(k) {
        case 'name': return e.name;
        case 'visible': return e.visible!==false?'true':'false';
        case 'angle': return `${cm((e.angle||0)/rad)}°`;
        case 'levelId': return level().name;
        default: return lengthText(e[k]??0);
      }
    }
    function exportFurniture() {
      const cols=furnitureColumns();
      const quote=(value,textField=false)=>{
        if(textField&&/^[\s'"\\]*[=+\-@]/.test(value)) value=`'${value}`;
        return /[\t\r\n"]/.test(value)?`"${value.replaceAll('"','""')}"`:value;
      };
      const lines=[cols.map(([,title])=>title).join('\t')];
      for(const e of furnitureRows()) lines.push(cols.map(([k])=>quote(furnitureValue(e,k),k==='name'||k==='levelId')).join('\t'));
      store.download(`${active().name} - ${level().name} - Furniture.csv`,`${lines.join('\r\n')}\r\n`,'text/tab-separated-values;charset=utf-8');
      feedback(`Exported ${level().name} furniture table`);
    }
    function renderFurniture() {
      const state=cat(), rows=furnitureRows(), selection=view().selection;
      table.toggleAttribute('data-extra-columns',Boolean(state.details));
      const columns=furnitureColumns();
      const td=(e,k)=>k==='name' ? `<button type="button" data-row="${xml(e.id)}" aria-pressed="false" title="${xml(e.name)} · ${e.groupId?'Group member · Double-click to modify this piece':'Double-click to modify'}">${thumbnail(e)}<span>${xml(e.name)}</span>${e.groupId?'<svg class="rp-group-sign" viewBox="0 0 16 16" role="img" aria-label="Group member"><path d="M2 6h8v8H2zM6 2h8v8h-2M6 2v2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>':''}</button>` : k==='visible' ? `<input type="checkbox" aria-label="Show ${xml(e.name)}" data-visible="${xml(e.id)}" ${e.visible!==false?'checked':''}>` : xml(furnitureValue(e,k));
      const markup=`<thead><tr>${columns.map(([k,v])=>`<th scope="col" aria-sort="${state.sort===k?(state.descending?'descending':'ascending'):'none'}"><button type="button" data-sort="${k}">${v}${state.sort===k?(state.descending?' ▾':' ▴'):''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(e=>`<tr data-id="${xml(e.id)}" data-hidden="${e.visible===false}">${columns.map(([k])=>`<td>${td(e,k)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      if (table.rpContent!==markup) {
        const focused=document.activeElement;
        const key=['row','sort','visible'].find(k=>table.contains(focused)&&focused.dataset[k]);
        table.innerHTML=markup;table.rpContent=markup;
        if (key) q(table,`[data-${key}="${CSS.escape(focused.dataset[key])}"]`)?.focus({preventScroll:true});
      }
      for(const row of table.tBodies[0].rows) {
        const pressed=selection.includes(row.dataset.id);
        row.dataset.selected=pressed;
        row.cells[0].firstElementChild.setAttribute('aria-pressed',pressed);
      }
      const levelName=q(furniture,'[data-furniture-level]'), selectedHere=rows.filter(e=>selection.includes(e.id)).length;
      const caption=`Level: ${level().name}`;
      if(levelName.textContent!==caption) {
        levelName.textContent=caption;
        levelName.title=caption;
      }
      q(furniture,'.rp-furniture-count').textContent=`${rows.length} ${rows.length===1?'item':'items'}${selectedHere?` · ${selectedHere} selected`:''}`;
    }

    const drawDefs = `<defs><pattern id="rp-grid-small" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#dededb" stroke-width=".75"/></pattern><pattern id="rp-grid" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="url(#rp-grid-small)"/><path d="M50 0H0V50" fill="none" stroke="#c4c4bc" stroke-width="1.15"/></pattern><pattern id="rp-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V4" stroke="#6e6960" stroke-width=".7" opacity=".6"/></pattern></defs>`;
    const typeOrder=['room','wall','polyline','furniture','dimension','text'];
    const ordered=items=>typeOrder.flatMap(t=>items.filter(e=>e.type===t));
    const imageData=()=>doc().background;
    const approvedImage=b=>b&&/^data:image\/(?:png|jpeg|gif|bmp|webp|x-ms-bmp);base64,[a-z0-9+/=]+$/i.test(b.src);
    const imageVisible=b=>visibleLevel()&&b&&b.visible!==false&&b.levelId===level().id;
    const imageGeometry=b=>({x:+b.x,y:+b.y,width:+b.w,height:+b.h,opacity:+b.opacity});
    const underlay=()=>{
      const b=imageData();
      return imageVisible(b)&&approvedImage(b)?`<image href="${b.src}" ${Object.entries(imageGeometry(b)).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`:'';
    };
    svg.innerHTML=drawDefs+'<image/><g data-plan-drawing></g>';
    const mapImage=q(svg,'image'), drawing=q(svg,'[data-plan-drawing]');
    let lastBackground;
    function renderUnderlay() {
      const b=imageData();
      if(b!==lastBackground) {
        lastBackground=b;
        if(approvedImage(b)) {
          mapImage.setAttribute('href',b.src);
          for(const [key,value] of Object.entries(imageGeometry(b))) mapImage.setAttribute(key,value);
        } else mapImage.removeAttribute('href');
      }
      mapImage.setAttribute('visibility',imageVisible(b)?'visible':'hidden');
    }
    function visitor() {
      const {camera}=view();
      if (camera.mode!=='visit') return '';
      const p=[camera.x,camera.y], angle=camera.yaw-Math.PI/2, blue='#2261a0';
      const half=Math.atan(Math.tan(35*rad)/(camera.zoom||1));
      return `<g data-visitor="true" aria-label="Virtual visitor"><polygon points="${points([p,polar(p,70,angle-half),polar(p,70,angle+half)])}" fill="#397bbc" fill-opacity=".11" stroke="${blue}" stroke-width="1.2" stroke-dasharray="4 3"/>${line(p,polar(p,32,angle),`stroke="${blue}" stroke-width="2"`)}${circle(p,9,`fill="#eff7ff" stroke="${blue}" stroke-width="1.8"`)}${circle(p,3,`fill="${blue}"`)}${circle(polar(p,32,angle),4/transform.scale,`data-visitor-turn="true" fill="#fff" stroke="${blue}"`)}</g>`;
    }
    const outline='fill="none" stroke="#1769b5" stroke-width="1.6" vector-effect="non-scaling-stroke" pointer-events="none"';
    function selectionSvg(e, handles) {
      const vertex=(p,k)=>circle(p,4.5/transform.scale,`fill="#fff" stroke="#1769b5" stroke-width="1.4" vector-effect="non-scaling-stroke" data-handle="${k}" data-id="${xml(e.id)}"`);
      if (e.type==='furniture' && e.visible!==false) {
        const p=corners(e), n=polar([e.x,e.y],e.d/2+22/transform.scale,(e.angle||0)-Math.PI/2);
        const mid=[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2];
        return `<polygon points="${points(p)}" ${outline}/>`+(handles?line(mid,n,outline)+vertex(n,'rotate')+vertex(p[1],'elevation')+vertex(p[2],'resize')+vertex(p[3],'height'):'');
      }
      if (e.type==='wall' || e.type==='dimension') {
        const p=ends(e);
        const [a,b]=p, angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        const tip=[(a[0]+b[0])/2,(a[1]+b[1])/2], size=Math.min(6/transform.scale,length(a,b)/4);
        const arrow=e.type==='wall'?`<polygon points="${points([tip,polar(tip,size,angle+2.5),polar(tip,size,angle-2.5)])}" fill="#1769b5" pointer-events="none"/>`:'';
        return line(a,b,outline)+arrow+(handles?p.map((point,i)=>vertex(point,i)).join(''):'');
      }
      if (e.points) return `<${e.type==='room'?'polygon':'polyline'} points="${points(e.points)}" ${outline}/>`+(handles?e.points.map((a,i)=>vertex(a,i)).join(''):'');
      return e.type==='text' ? circle([e.x,e.y],6/transform.scale,outline) : '';
    }
    function measurement(items,sel) {
      const a=items.find(e=>e.type==='furniture'&&e.id===sel.at(-1)&&e.visible!==false);
      if (!a) return null;
      const other=items.filter(e=>e.type==='furniture'&&e.id!==a.id&&e.visible!==false);
      const preferred=other.find(e=>e.id===sel.at(-2));
      let result=preferred ? {...clearance(a,preferred),other:preferred} : null;
      if (!result) for (const b of other) {
        const gap=clearance(a,b);
        if (!result || gap.distance<result.distance || gap.distance===0&&gap.overlap>result.overlap) result={...gap,other:b};
      }
      return {a,result};
    }
    function gapSvg({from,to,distance,overlap}) {
      const mid=[(from[0]+to[0])/2,(from[1]+to[1])/2];
      const font=Math.max(11,Math.min(21,12/transform.scale));
      const ink=overlap?'#a13e23':'#135f9f';
      return `<g pointer-events="none" data-clearance="${cm(distance)}">${line(from,to,`stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"`)}${circle(from,2.5/transform.scale,`fill="${ink}"`)}${circle(to,2.5/transform.scale,`fill="${ink}"`)}${label([mid[0],mid[1]-font*.6],overlap?`Overlap ${lengthText(overlap)}`:lengthText(distance),`font-size="${font}" text-anchor="middle" font-weight="bold" fill="${ink}" stroke="white" stroke-width="3" paint-order="stroke"`)}</g>`;
    }

    function renderPlan() {
      if(!active()) return;
      map.dataset.rulers=rulers();
      q(map,'.rp-ruler-corner').textContent=units();
      svg.dataset.mode=mode();
      svg.dataset.selectedId=view().selection.at(-1)||'';
      const {clientWidth:w,clientHeight:h}=svg;
      if (!w || !h) return;
      const bounds=doc().bounds;
      const base=Math.min(w/(bounds.w+150),h/(bounds.d+140));
      const s=base*(pv().zoom||1), ox=w/2-bounds.w*s/2+(pv().dx||0)*s, oy=h/2-bounds.d*s/2+(pv().dy||0)*s;
      transform={scale:s,base,ox,oy,w,h};
      const left=-ox/s, top=-oy/s;
      const linked=view().previewMove;
      const items=objects();
      const movingGroup=linked&&items.find(e=>e.id===linked.id)?.groupId;
      const visibleItems=items.map(e=>preview?.has(e.id)?{...e,...preview.get(e.id)}:
        linked?.id===e.id?{...e,x:linked.x,y:linked.y}:
        movingGroup&&e.groupId===movingGroup&&Number.isFinite(linked.dx)&&Number.isFinite(linked.dy)?{...e,x:e.x+linked.dx,y:e.y+linked.dy}:e);
      const ids=view().selection;
      const previous=visibleLevel()?doc().levels.filter(l=>l.visible!==false&&l.elevation<level().elevation).sort((a,b)=>b.elevation-a.elevation)[0]:null;
      const measurementState=measurement(visibleItems,ids);
      const unit=units(), draw=e=>entitySvg(e,unit);
      const ghost=previous ? `<g opacity=".22" pointer-events="none">${doc().entities.filter(e=>e.levelId===previous.id&&isBase(e)).map(draw).join('')}</g>` : '';
      const entities=ordered(visibleItems).map(e=>`<g data-id="${xml(e.id)}" ${unlocked(e)?'':'pointer-events="none"'}>${draw(e)}</g>`).join('');
      const outlines=visibleItems.filter(e=>ids.includes(e.id)&&unlocked(e)).map(e=>selectionSvg(e,ids.length===1&&mode()==='select')).join('');
      const path=pv().path || [];
      const current=pointer && mode()!=='select' && mode()!=='pan' ? snap(pointer,path.at(-1)) : null;
      let sketch='';
      if (path.length) {
        if (mode()==='dimension' && path.length===2) sketch=draw({type:'dimension',...flat(path),offset:offset(path,current||path[1])});
        else {
          const all=current?[...path,current]:path;
          sketch=`<polyline points="${points(all)}" ${outline} stroke-dasharray="5 4"/>`+path.map(p=>circle(p,3/s,'fill="#1769b5"')).join('');
          if (all.length>1) {
            const a=all.at(-2),b=all.at(-1);
            sketch+=label([(a[0]+b[0])/2,(a[1]+b[1])/2-7/s],lengthText(length(a,b)),`font-size="${12/s}" fill="#1769b5" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3"`);
          }
        }
      }
      if (current) sketch+=line([current[0]-7/s,current[1]],[current[0]+7/s,current[1]],outline)+line([current[0],current[1]-7/s],[current[0],current[1]+7/s],outline);
      svg.setAttribute('viewBox',`${left} ${top} ${w/s} ${h/s}`);
      const overlay=compassSvg(compass());
      renderUnderlay();
      drawing.innerHTML=(prefs().grid?rect(left,top,w/s,h/s,'fill="url(#rp-grid)" pointer-events="none"'):'')+ghost+entities+outlines+(visibleLevel()?visitor():'')+(measurementState?.result?gapSvg(measurementState.result):'')+`<g pointer-events="none">${sketch}</g>`+overlay;
      renderRulers();
      const a=measurementState?.a, result=measurementState?.result;
      const msg = mode()!=='select' || !a ? tools[mode()]+(!['select','pan'].includes(mode())?' Space places a point at the center.':'') : `${a.name} · X ${lengthText(a.x)} / Y ${lengthText(a.y)} · ${lengthText(a.w)} × ${lengthText(a.d)} · ${cm((a.angle||0)/rad)}°${result?` · ${result.overlap?`Overlap ${lengthText(result.overlap)}`:`Edge clearance ${lengthText(result.distance)}`} to ${result.other.name}`:''}`;
      if(!visibleLevel()) {readout.textContent=`${level().name} is not viewable. Use Plan → Levels to show it.`;return;}
      if (readout.textContent!==msg) readout.textContent=msg;
    }

    function renderRulers() {
      const {scale:s,ox,oy,w,h}=transform, u=perUnit[units()];
      const step=(units()==='cm'?[10,25,50,100,250,500,1000,2500,5000]:units()==='m'?[.1,.25,.5,1,2,5,10,20,50]:[3,6,12,24,36,72,144,288]).find(n=>n*u*s>=14)||500;
      for (const horizontal of [true,false]) {
        const node=q(map,horizontal?'.rp-ruler-x':'.rp-ruler-y');
        const origin=horizontal?ox:oy, extent=horizontal?w:h;
        node.setAttribute('viewBox',horizontal?`0 0 ${w} 22`:`0 0 25 ${h}`);
        let marks='';
        for(let tick=Math.ceil(-origin/(s*step*u));tick*step*u*s+origin<extent;tick++) {
          const p=tick*step*u*s+origin, major=tick%2===0, n=Number((tick*step).toFixed(2));
          marks+=horizontal ? line([p,22],[p,major?11:17],'stroke="#626970"') : line([25,p],[major?14:20,p],'stroke="#626970"');
          if(major) marks+=horizontal ? label([p+2,10],n,'font-size="9"') : label([12,p+3],n,'font-size="8" text-anchor="middle"');
        }
        node.innerHTML=marks;
      }
    }

    function renderLevels() {
      const content=doc().levels.map(l=>`<button type="button" role="tab" aria-selected="${l.id===level().id}" data-level="${xml(l.id)}" data-viewable="${l.visible!==false}" title="Elevation ${lengthText(l.elevation)} · ${l.visible===false?'Not viewable · ':''}Double-click to modify">${xml(l.name)}</button>`).join('')+'<button type="button" data-level-add title="Add level" aria-label="Add level">＋</button>';
      if (levels.rpContent!==content) {
        const focused=document.activeElement, id=levels.contains(focused)&&focused.dataset.level;
        levels.innerHTML=content;levels.rpContent=content;
        if(id) q(levels,`[data-level="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
      }
    }

    function render() {
      if (writingDraft || !active()) return;
      if (lastProject!==active().id || lastLevel!==level().id) {
        drag=null;preview=null;pointer=null;
        lastProject=active().id;lastLevel=level().id;
      }
      renderCatalog();renderFurniture();renderLevels();renderPlan();renderDraft();
    }

    function snap(p,anchor,disable=false) {
      if (!magnet() || disable) return p.map(cm);
      const tolerance=8/transform.scale;
      let nearest, gap=tolerance;
      for (const o of objects()) {
        const vertices=o.points || (o.type==='wall'?ends(o):[]);
        for(const v of vertices) {
          const d=length(v,p);
          if (d<gap) {gap=d;nearest=v;}
        }
      }
      if(nearest) return nearest;
      if(anchor) {
        const a=Math.atan2(p[1]-anchor[1],p[0]-anchor[0]);
        const straight=polar(anchor,round(length(anchor,p),5),round(a,Math.PI/12));
        if(length(straight,p)<tolerance) return straight.map(cm);
      }
      return p.map(x=>round(x,5));
    }

    function wallPose(model,p,disable=false) {
      if(!magnet()||disable) return {x:cm(p[0]),y:cm(p[1])};
      let edge;
      let distance=Math.min(25,12/transform.scale);
      for(const wall of objects().filter(o=>o.type==='wall'&&!o.opening)) {
        const [a,b]=ends(wall), on=closest(p,a,b), gap=length(p,on);
        if(gap<distance) {edge={a,b,on,wall};distance=gap;}
      }
      if(!edge) {
        const [x,y]=p.map(n=>round(n,5));return {x,y};
      }
      const {a,b,on,wall}=edge;
      let angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const normal=[-Math.sin(angle),Math.cos(angle)];
      if((p[0]-on[0])*normal[0]+(p[1]-on[1])*normal[1]<0) angle+=Math.PI;
      const depth=model.d/2+(wall.thickness||12)/2;
      return {x:cm(on[0]-depth*Math.sin(angle)),y:cm(on[1]+depth*Math.cos(angle)),angle};
    }

    function place(model,p,angle,disable,groupId) {
      if(!visibleLevel()) {feedback('Show this level before adding furniture.');return;}
      const pose=wallPose(model,p,disable);
      addEntities([{...model,groupId,modelId:model.id,id:uid('furniture'),type:'furniture',levelId:level().id,visible:true,angle:angle??pose.angle??0,x:pose.x,y:pose.y}],groupId?`Added ${model.name} to group`:`Added ${model.name}`);
    }
    function changeLevel(id) {
      if(id===level().id) return;
      if(ownDraft()) {feedback('Apply or cancel the open editor before changing level.');return;}
      store.changeView(v=>{v.levelId=id;v.selection=[];v.plan.path=[];if(!isLevelVisible(id))v.plan.mode='select';});
    }
    function activateMode(value) {
      pointer=null;preview=null;drag=null;
      store.changeView(v=>{v.plan.mode=value;v.plan.path=[];});
      if (svg.clientWidth) svg.focus({preventScroll:true});
      feedback(tools[value]);
    }
    const offset=([a,b],p)=>((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/(length(a,b)||1);
    function finishPath() {
      if(!visibleLevel()) return;
      const p=pv().path||[], type=mode(), l=level();
      let out=[];
      if(type==='wall'&&p.length>=2) {
        for(let i=1;i<p.length;i++) out.push({type,...flat([p[i-1],p[i]]),thickness:prefs().wallThickness,height:l.height,color:'#c0bbb1'});
      } else if(type==='room'&&p.length>=3) out=[{type,points:p,name:'Room',color:'#f4ede1'}];
      else if(type==='polyline'&&p.length>=2) out=[{type,points:p,thickness:2,color:'#4b6077'}];
      else if(type==='dimension'&&p.length>=2) out=[{type,...flat(p),offset:cm(offset(p,pointer||p[1]))}];
      if(!out.length) return;
      addEntities(out.map(e=>({...e,id:uid(type),levelId:l.id})),`Draw ${title(out[0]).toLowerCase()}`);
      store.changeView(v=>{v.plan.path=[];});
    }

    function drawPoint(p,detail=1) {
      if(!visibleLevel()) return;
      const type=mode(), path=pv().path||[];
      if(type==='text') {openDraft('newText',null,{x:p[0],y:p[1],size:16,color:'#363b41',text:'',bold:false},'text');return;}
      if(type==='dimension'&&path.length===2) {pointer=p;finishPath();return;}
      if(type==='room'&&detail>1&&path.length===1) {
        const boundary=enclosedRoom(objects().filter(e=>e.type==='wall'),p);
        if(boundary) {
          addEntities([{id:uid('room'),type:'room',levelId:level().id,points:boundary,name:'Room',color:'#f4ede1'}],'Draw enclosed room');
          store.changeView(v=>{v.plan.path=[];});
          return;
        }
      }
      if(type==='room'&&path.length>=3&&length(path[0],p)<.1) {finishPath();return;}
      if(!path.length||length(path.at(-1),p)>=.1) store.changeView(v=>{v.plan.path=[...path,p];});
      if(detail>1&&type!=='dimension') finishPath();
    }

    function zoom(factor,focus) {
      const t=transform, before=pv().zoom||1;
      const next=Math.min(10,Math.max(.2,before*factor));
      store.changeView(v=>{
        if(focus&&t) {
          const {w,d}=doc().bounds;
          v.plan.dx=(focus[0]-t.w/2)/(t.base*next)+w/2-(focus[0]-t.ox)/t.scale;
          v.plan.dy=(focus[1]-t.h/2)/(t.base*next)+d/2-(focus[1]-t.oy)/t.scale;
        }
        v.plan.zoom=next;
      });
    }

    function fit() {
      if(!transform) return;
      const {w,d}=doc().bounds, limits=[0,0,w,d];
      for(const o of objects()) {
        if(o.visible===false) continue;
        for(const [x,y] of o.points || (o.type==='furniture'?corners(o):'x1' in o?ends(o):[[o.x,o.y]])) {
          limits[0]=Math.min(limits[0],x); limits[1]=Math.min(limits[1],y);
          limits[2]=Math.max(limits[2],x); limits[3]=Math.max(limits[3],y);
        }
      }
      const c=compass();
      if(c.visible!==false) {
        limits[0]=Math.min(limits[0],c.x-22);limits[1]=Math.min(limits[1],c.y-22);
        limits[2]=Math.max(limits[2],c.x+22);limits[3]=Math.max(limits[3],c.y+22);
      }
      const [x,y,r,b]=limits;
      const scale=Math.min(transform.w/(r-x+150),transform.h/(b-y+140));
      store.changeView(v=>Object.assign(v.plan,{zoom:scale/transform.base,dx:w/2-(x+r)/2,dy:d/2-(y+b)/2}));
    }

    function remove(list) {
      if (!list.length) return;
      const ids=new Set(list.map(e=>e.id));
      store.commit('Delete selection',d=>{d.entities=d.entities.filter(e=>!ids.has(e.id));});
      select(view().selection.filter(id=>!ids.has(id)));
    }
    function copy(list) { clipboard=structuredClone(list);feedback(`Copied ${list.length} ${list.length===1?'object':'objects'} to the Room Plan clipboard`); }
    function paste(list,destination) {
      const id=level().id, groups=new Map();
      let offset=[15,15];
      if(destination) {
        const peers=objects().filter(e=>e.groupId===destination);
        const x=extent(peers,[1,0]), y=extent(peers,[0,1]);
        const contentX=extent(list,[1,0]),contentY=extent(list,[0,1]);
        offset=[x.max+15-contentX.min,(y.min+y.max-contentY.min-contentY.max)/2];
      }
      const cloneMembership=group=>{
        if(!group) return undefined;
        if(!groups.has(group)) groups.set(group,uid('group'));
        return groups.get(group);
      };
      addEntities(list.map(e=>({...e,...position(e,...offset),id:uid(e.type),levelId:id,groupId:destination||cloneMembership(e.groupId)})),destination?'Paste to group':'Paste selection');
    }
    function edit(id,field) {
      const e=find(doc(),id);
      if(!e||!unlocked(e)) return;
      const prior=ownDraft();
      if(prior?.kind==='entity'&&prior.id===id) { focusField(field||prior.field); return; }
      if(prior) {feedback('Apply or cancel the open editor first.');return;}
      if(e.levelId!==level().id) changeLevel(e.levelId);
      select([id]);
      const values={...e,color:fill(e,'#aaa298'),visible:e.visible!==false};
      if(e.type==='furniture') Object.assign(values,{angle:cm((e.angle||0)/rad),elevation:e.elevation||0});
      if(e.type==='dimension') values.offset=e.offset||0;
      if(e.type==='text') values.size=e.size||16;
      if(e.type==='wall') Object.assign(values,{height:e.height||level().height,thickness:e.thickness||12});
      if(e.type==='polyline') values.thickness=e.thickness||2;
      if(e.points) values.points=e.points.map(p=>p.join(', ')).join('\n');
      openDraft('entity',id,values,field||geometryFields[e.type][0].name);
    }

    function openDraft(kind,id,values,field) {
      if(ownDraft()) {feedback('Apply or cancel the open editor first.');return;}
      focusReturns.set(active().id,{element:document.activeElement,id:view().selection.at(-1)});
      const draft={owner:'plan-editor',kind,id,values,field,unit:kind==='import'?'cm':units()};
      const lengths=new Set((formInfo(draft)?.[2]||[]).filter(f=>f.label.includes('(cm)')).map(f=>f.name));
      const unitSize=perUnit[draft.unit];
      draft.values=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,typeof value==='number'?String(lengths.has(key)?Number((value/unitSize).toFixed(4)):value):value]));
      if(typeof values.points==='string'&&unitSize!==1) draft.values.points=values.points.replace(/-?\d+(?:\.\d+)?/g,n=>Number((Number(n)/unitSize).toFixed(4)));
      setDraft(draft);
      focusKey(`plan-editor:${field}`);
      renderDraft();
    }

    function focusField(field,range) {
      const input=q(drawer,`[name="${CSS.escape(field||'')}"]`);
      if(!input) return;
      input.focus({preventScroll:true});
      input.scrollIntoView({block:'nearest'});
      if(range&&input.selectionStart!==null) input.setSelectionRange(...range);
    }
    function recordDraft(input,rangeOnly=false) {
      const draft=ownDraft();
      if(!draft||!input.name||input.form?.dataset.project!==active().id) return;
      const range=input.selectionStart===null ? null : [input.selectionStart,input.selectionEnd];
      const value=input.type==='checkbox'?input.checked:input.value;
      const values=rangeOnly ? draft.values : {...draft.values,[input.name]:value};
      let edited=draft.edited||[];
      if(!rangeOnly) {
        const changed=new Set([...edited,input.name]);
        if(draft.values.proportional&&['w','d','h'].includes(input.name)) {
          const original=find(doc(),draft.id), n=Number(value.replace(',','.')), k=n/(original[input.name]/perUnit[draft.unit]);
          if(Number.isFinite(k)&&k>0) for(const key of ['w','d','h'].filter(v=>v!==input.name)) {
            values[key]=String(Number((original[key]*k/perUnit[draft.unit]).toFixed(4)));
            q(drawer,`[name="${key}"]`).value=values[key];
            changed.add(key);
          }
        }
        edited=[...changed];
      }
      setDraft({...draft,values,edited,field:input.name,range});
      focusKey(`plan-editor:${input.name}`);
    }
    function formInfo(draft) {
      const e=draft.kind==='entity'?find(doc(),draft.id):null;
      if(draft.kind==='entity') return e ? [`Modify ${e.type==='furniture'?'furniture':e.type}`,title(e),geometryFields[e.type]] : null;
      if(draft.kind==='sameLevel') return ['Add level at same elevation','New plan on this floor',levelFields.map(f=>f.name==='elevation'?{...f,readOnly:true}:f)];
      if(draft.kind==='level') return [draft.id?'Modify level':'Add level',draft.id?level().name:'New story',levelFields];
      if(draft.kind==='compass') return ['Modify compass','Plan coordinate and north direction',compassFields];
      if(draft.kind==='levelDelete') return ['Delete level',level().name,[]];
      if(draft.kind==='newText') return ['Add text','Plan annotation',geometryFields.text];
      if(draft.kind==='blueprint') return ['Background image',draft.values.filename,imageFields];
      if(draft.kind==='place') return [draft.values.groupId?'Add to group':'Add furniture',itemForDraft(draft)?.name || 'Catalog item',placeFields];
      return ['Import furniture',draft.values.filename,importFields];
    }
    const itemForDraft=d=>filteredCatalog().find(o=>o.id===d.id);

    function formControl(f,value,unit) {
      const caption=f.label.replace('(cm)',`(${unit})`).replace('in cm;','in '+unit+';');
      const attrs=`name="${f.name}" ${f.type==='number'?'inputmode="decimal" autocomplete="off"':''} ${f.readOnly?'readonly':''}`;
      if(f.type==='checkbox') return `<label class="rp-check"><input type="checkbox" ${attrs} ${value?'checked':''}>${xml(caption)}</label>`;
      if(f.type==='textarea') return `<label class="rp-wide">${xml(caption)}<textarea ${attrs} rows="4">${xml(value)}</textarea></label>`;
      if(f.type==='select') return `<label>${xml(caption)}<select ${attrs}>${f.options.map(o=>`<option ${o===value?'selected':''}>${xml(o)}</option>`).join('')}</select></label>`;
      return `<label>${xml(caption)}<input type="${f.type==='number'?'text':f.type}" ${attrs} value="${xml(value)}"></label>`;
    }
    function renderDraft() {
      const draft=ownDraft(), info=draft&&formInfo(draft);
      if(!info) {drawer.hidden=true;drawer.replaceChildren();formKey=null;return;}
      const key=[active().id,draft.kind,draft.id].join(':');
      if(formKey===key) return;
      formKey=key;
      const [heading,target,fields]=info;
      drawer.hidden=false;
      const isFurniture=draft.kind==='entity'&&find(doc(),draft.id).type==='furniture';
      const controls=fields.map(f=>formControl(f,draft.values[f.name],draft.unit));
      const byName=new Map(fields.map((f,i)=>[f.name,controls[i]]));
      const axes=`<svg class="rp-orientation" viewBox="0 0 100 63" aria-label="Orientation axes"><path d="M30 44 52 32 72 44 52 57Z" fill="#d5cec2" stroke="#8c7c65"/><path d="M52 43V8" stroke="#537b51" stroke-width="2"/><path d="M52 43 86 53" stroke="#a54836" stroke-width="2"/><path d="M52 43 17 55" stroke="#396c9b" stroke-width="2"/><text x="48" y="9" fill="#416543" font-size="10">Z</text><text x="87" y="58" fill="#953d30" font-size="10">X</text><text x="9" y="61" fill="#336086" font-size="10">Y</text></svg>`;
      const fieldsMarkup=isFurniture?furnitureGroups.map(([name,key,names])=>`<fieldset data-${key}><legend>${name}</legend>${names.map(n=>byName.get(n)).join('')}${key==='orientation'?axes:''}</fieldset>`).join(''):controls.join('');
      drawer.innerHTML=`<form aria-label="${xml(heading)}" data-project="${xml(active().id)}"><header><strong>${xml(heading)}</strong><button type="button" data-draft-close aria-label="Close editor">×</button></header><p class="rp-draft-target">${xml(target)}</p><div class="rp-editor-body">${draft.kind==='blueprint'?'<figure class="rp-calibration"><svg data-calibration role="img" aria-label="Blueprint scale and origin"></svg><figcaption><select aria-label="Reference to set" data-calibration-mode><option value="start">Scale start</option><option value="end">Scale end</option><option value="origin">Origin</option></select> Click the image to set the chosen reference.</figcaption></figure>':''}${draft.kind==='levelDelete'?`<p>Delete this level and its ${objects().length} plan objects? Undo restores them.</p>`:''}<div class="rp-form-fields" ${isFurniture?'data-furniture':''}>${fieldsMarkup}</div><p class="rp-form-error" role="alert" hidden></p></div><footer><button type="button" data-draft-close>Cancel</button><button type="submit">${draft.kind==='levelDelete'?'Delete':'OK'}</button></footer></form>`;
      if(draft.kind==='blueprint') paintCalibration(draft.values);
      const expected=key;
      requestAnimationFrame(()=>{if(formKey===expected) focusField(draft.field,draft.range);});
    }
    function closeDraft() {
      setDraft(null);focusKey(null);renderDraft();
      const focusReturn=focusReturns.get(active().id);
      focusReturns.delete(active().id);
      if(focusReturn) {
        const {element,id}=focusReturn;
        if(element?.isConnected&&element.getClientRects().length) element.focus({preventScroll:true});
        else if(id&&furniture.getClientRects().length) q(table,`[data-row="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
        else svg.focus({preventScroll:true});
      }
    }
    function parseFields(fields,values,unit='cm') {
      const result={};
      for(const f of fields) {
        const value=values[f.name];
        if(f.type==='number') {
          const raw=String(value??'').trim().replace(',','.');
          const isLength=f.label.includes('(cm)'), n=Number(raw)*(isLength?perUnit[unit]:1);
          if(!raw||!Number.isFinite(n)||(f.min!==undefined&&n<f.min)) throw new Error(`${f.label.replace('(cm)',`(${unit})`)}: enter ${f.min===undefined?'a number':'a number in the allowed range'}.`);
          result[f.name]=n;
        } else if(f.type==='text') {
          if(!f.optional&&(typeof value!=='string'||!value.trim())) throw new Error(`${f.label} is required.`);
          result[f.name]=value?.trim()||'';
        } else result[f.name]=value;
      }
      return result;
    }
    function submitDraft() {
      const draft=ownDraft(), info=formInfo(draft);
      const data=parseFields(info[2],draft.values,draft.unit);
      if (draft.kind==='entity') {
        const e=find(doc(),draft.id);
        if(!draft.edited?.some(key=>key!=='proportional')) {closeDraft();return;}
        if(e.type==='furniture') data.angle*=rad;
        if('x1' in data && length(...ends(data))<.1) throw new Error('Start and end points must be different.');
        if('points' in data) {
          const rows=data.points.trim().split(/\n/).filter(s=>s.trim());
          data.points=rows.map(s=>s.trim().split(/\s*,\s*|\s+/).map(n=>Number(n)*perUnit[draft.unit]));
          if(data.points.length<(e.type==='room'?3:2)||data.points.some(p=>p.length!==2||p.some(n=>!Number.isFinite(n)))) throw new Error('Enter at least the required number of valid X, Y vertex pairs.');
        }
        const delta=Object.fromEntries(draft.edited.filter(key=>key!=='proportional').map(key=>[key,data[key]]));
        store.commit(`Modify ${title(e)}`,d=>Object.assign(find(d,e.id),delta));
        feedback(`Modified ${delta.name||title(e)}`);
      } else if(draft.kind==='newText') {
        addEntities([{...data,type:'text',id:uid('text'),levelId:level().id}],'Add text');
      } else if(draft.kind==='compass') {
        if(draft.edited?.length) {
          const delta=Object.fromEntries(draft.edited.map(k=>[k,k==='angle'?data.angle*rad:data[k]]));
          store.commit('Modify compass',d=>{d.compass={...compass(),...delta};});
        }
      } else if(draft.kind==='level'||draft.kind==='sameLevel') {
        const id=draft.id||uid('level');
        store.commit(draft.id?'Modify level':draft.kind==='sameLevel'?'Add level at same elevation':'Add level',d=>{
          if(draft.id) Object.assign(d.levels.find(l=>l.id===id),data);
          else d.levels.push({...data,elevation:draft.kind==='sameLevel'?Number(draft.values.originalElevation):data.elevation,id});
          d.levels.sort((a,b)=>a.elevation-b.elevation);
        });
        closeDraft();changeLevel(id);return;
      } else if(draft.kind==='levelDelete') {
        const id=draft.id,l=doc().levels.find(l=>l.id!==id&&l.visible!==false);
        store.commit('Delete level',d=>{d.levels=d.levels.filter(l=>l.id!==id);d.entities=d.entities.filter(e=>e.levelId!==id);if(d.background?.levelId===id)d.background=null;});
        closeDraft();store.changeView(v=>{v.levelId=l.id;v.selection=[];v.plan.path=[];});return;
      } else if(draft.kind==='blueprint') {
        const {src,filename,pixelW,pixelH,visible}=draft.values;
        const {startX,startY,endX,endY,known,originX,originY,opacity}=data;
        const pixels=Math.hypot(endX-startX,endY-startY);
        if(!pixels) throw new Error('Choose two different scale reference points.');
        if(Math.max(startX,endX,originX)>Number(pixelW)||Math.max(startY,endY,originY)>Number(pixelH)) throw new Error('Reference points must be within the image.');
        if(opacity>100) throw new Error('Opacity must be 100% or less.');
        const scale=known/pixels,id=level().id;
        store.commit('Set background image',d=>{d.background={...data,src,filename,pixelW:Number(pixelW),pixelH:Number(pixelH),visible,levelId:id,x:-originX*scale,y:-originY*scale,w:pixelW*scale,h:pixelH*scale,opacity:opacity/100};});
        feedback(`Background scaled to ${cm(scale)} cm per pixel`);
      } else if(draft.kind==='place') {
        const groupId=draft.values.groupId;
        if(groupId&&!objects().some(e=>e.groupId===groupId&&unlocked(e))) throw new Error('The original group is no longer available.');
        place(itemForDraft(draft),[data.x,data.y],data.angle*rad,true,groupId);
      } else {
        const newItem={...data,id:uid('model')};
        store.commit('Import catalog furniture',d=>(d.catalog??=[]).push(newItem));
        Object.assign(cat(),{item:newItem.id,category:newItem.category,query:''});
        cat().open.add(newItem.category);
        renderCatalog();feedback(`Imported ${newItem.name} into ${newItem.category}`);
      }
      closeDraft();
    }

    function paintCalibration(values) {
      const node=q(drawer,'[data-calibration]');
      node.setAttribute('viewBox',`0 0 ${values.pixelW} ${values.pixelH}`);
      const a=[values.startX,values.startY], b=[values.endX,values.endY], origin=[values.originX,values.originY];
      const r=Math.max(values.pixelW,values.pixelH)/75;
      node.innerHTML=`<image href="${xml(values.src)}" width="${values.pixelW}" height="${values.pixelH}"/>`+line(a,b,'stroke="#ffbc32" stroke-width="2" vector-effect="non-scaling-stroke"')+circle(a,r,'fill="#ffbc32"')+circle(b,r,'fill="#ffbc32"')+circle(origin,r,'fill="#38a7ff" stroke="#052a51" vector-effect="non-scaling-stroke"');
    }

    function printSource() {
      const b=doc().bounds, box=[-35,-35,b.w+35,b.d+35];
      const c=compass();
      if(c.visible!==false) {
        box[0]=Math.min(box[0],c.x-26);box[1]=Math.min(box[1],c.y-26);
        box[2]=Math.max(box[2],c.x+26);box[3]=Math.max(box[3],c.y+26);
      }
      for (const e of objects()) {
        if(e.visible===false) continue;
        for (const [x,y] of (e.points || (e.type==='furniture'?corners(e):'x1' in e?ends(e):[[e.x,e.y]]))) {
          const padding=(e.type==='dimension'?Math.abs(e.offset||0):0)+35;
          box[0]=Math.min(box[0],x-padding);box[1]=Math.min(box[1],y-padding);box[2]=Math.max(box[2],x+padding);box[3]=Math.max(box[3],y+padding);
        }
      }
      const [x,y,r,bottom]=box, w=r-x, h=bottom-y;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}cm" height="${h}cm" viewBox="${x} ${y} ${w} ${h}" font-family="Arial,sans-serif" preserveAspectRatio="xMidYMid meet"><title>${xml(active().name)} – ${xml(level().name)}</title>${drawDefs}${rect(x,y,w,h,'fill="white"')}${underlay()}${ordered(objects()).map(e=>entitySvg(e,units())).join('')}${compassSvg(c)}</svg>`;
    }

    const currentImage=()=>doc().background?.levelId===level().id ? doc().background : null;
    const pickFile=input=>{input.value='';input.click();};
    const rememberCatalogItem=(id,node)=>{
      cat().item=id;renderCatalog();q(tree,`[data-model="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
      if(node) store.changeView(v=>{v.plan.catalogSelection=id;});
    };
    const openPlacement=(groupId=null)=>{
      if(!visibleLevel()) {feedback('Show this level before adding furniture.');return;}
      const model=item();
      if(!model) return;
      const b=doc().bounds,a=single(), peers=groupId?objects().filter(e=>e.groupId===groupId):a?.type==='furniture'?[a]:[];
      const limitX=extent(peers,[1,0]),limitY=extent(peers,[0,1]);
      const x=peers.length?limitX.max+model.w/2+20:b.w/2;
      const y=peers.length?(limitY.min+limitY.max)/2:b.d/2;
      openDraft('place',model.id,{x:cm(x),y:cm(y),angle:0,groupId},'x');
    };
    const changeBoolean=(prop)=>{
      const before=prop==='rulers'?rulers():prop==='magnetism'?magnet():Boolean(pv().locked);
      store.changeView(v=>{
        v.plan[prop]=!before;
        if(prop==='locked'&&v.plan.locked) {
          v.selection=v.selection.filter(id=>!basePlan(find(doc(),id)||{}));
          if(['wall','room'].includes(mode())) Object.assign(v.plan,{mode:'select',path:[]});
        }
      });
    };

    function patchEntities(message,changes) {
      if(!changes.size) return;
      const dirty=store.commit(message,d=>{
        for(const e of d.entities) if(changes.has(e.id)) Object.assign(e,changes.get(e.id));
      });
      if(dirty) feedback(message);
    }
    function furnitureUnits() {
      const groups=new Map();
      for(const e of furn()) {
        const key=e.groupId||e.id, members=groups.get(key)||[];
        members.push(e);
        groups.delete(key);
        groups.set(key,members);
      }
      return [...groups.values()];
    }
    function activeGroup() {
      const bag=furn(), groupId=bag[0]?.groupId;
      return groupId&&bag.length===selected().length&&bag.every(e=>e.groupId===groupId&&e.levelId===level().id)?groupId:null;
    }
    const anyGroup=()=>furn().some(e=>e.groupId);
    function canGroup() {
      if(ownDraft()||furnitureUnits().length<2) return false;
      const pieces=furn(), levelId=pieces[0].levelId;
      return pieces.every(e=>e.levelId===levelId);
    }
    function group(merge) {
      const members=furn(), changes=new Map();
      const key=merge?uid('group'):undefined;
      for(const e of members) if(merge||e.groupId) changes.set(e.id,{groupId:key});
      patchEntities(merge?'Group furniture':'Ungroup furniture',changes);
    }

    function translateUnit(changes,members,axis,distance) {
      if(Math.abs(distance)<1e-8) return;
      for(const e of members) {
        const prior=changes.get(e.id);
        changes.set(e.id,{x:(prior?.x??e.x)+distance*axis[0],y:(prior?.y??e.y)+distance*axis[1]});
      }
    }
    function align(message,axis,edge,relative=false) {
      const ordered=furnitureUnits(), anchor=ordered.pop(), angle=anchor.at(-1).angle||0;
      const direction=relative?[
        axis[0]*Math.cos(angle)-axis[1]*Math.sin(angle),
        axis[0]*Math.sin(angle)+axis[1]*Math.cos(angle)
      ]:axis;
      const target=extent(anchor,direction)[edge], changes=new Map();
      for(const members of ordered) translateUnit(changes,members,direction,target-extent(members,direction)[edge]);
      patchEntities(message,changes);
    }
    function unitsByEdge(units,axis) {
      return units.map(members=>({members,...extent(members,axis)})).sort((a,b)=>a.min-b.min);
    }
    function distribute(message,axis) {
      const sorted=unitsByEdge(furnitureUnits(),axis);
      const total=sorted.reduce((sum,p)=>sum+p.max-p.min,0);
      const gap=(sorted.at(-1).max-sorted[0].min-total)/(sorted.length-1);
      let cursor=sorted[0].max+gap;
      const changes=new Map();
      for(const p of sorted.slice(1,-1)) {
        translateUnit(changes,p.members,axis,cursor-p.min);
        cursor+=p.max-p.min+gap;
      }
      patchEntities(message,changes);
    }
    function sideBySide() {
      const units=furnitureUnits(), anchor=units.at(-1), yaw=anchor.at(-1).angle||0;
      const across=[Math.cos(yaw),Math.sin(yaw)], depth=[-across[1],across[0]];
      const entries=unitsByEdge(units,across), at=entries.findIndex(p=>p.members===anchor);
      const back=extent(anchor,depth).min, changes=new Map();
      for(const sign of [-1,1]) {
        let cursor=entries[at][sign>0?'max':'min'];
        for(let i=at+sign;i>=0&&i<entries.length;i+=sign) {
          const {members,min,max}=entries[i], shift=cursor-(sign>0?min:max);
          translateUnit(changes,members,across,shift);
          translateUnit(changes,members,depth,back-extent(members,depth).min);
          cursor+=(max-min)*sign;
        }
      }
      patchEntities('Align side by side',changes);
    }
    const selectedWalls=()=>editable().filter(e=>e.type==='wall');
    function joinableWalls() {
      const walls=selectedWalls();
      if(walls.length!==2||walls.some(w=>w.opening||w.levelId!==walls[0].levelId)) return null;
      const joint=wallJoint(...walls,doc().entities.filter(w=>w.type==='wall'&&w.levelId===walls[0].levelId&&!walls.includes(w)));
      return joint?new Map(walls.map((w,i)=>[w.id,joint[i]])):null;
    }
    function flipSelection(axis,message) {
      const list=editable(), {min,max}=extent(list,axis===0?[1,0]:[0,1]), center=(min+max)/2;
      patchEntities(message,new Map(list.map(e=>[e.id,reflected(e,axis,center)])));
    }
    const annotations=()=>editable().filter(e=>e.type==='text');
    function alterText(message,modify) {
      const list=annotations();
      patchEntities(message,new Map(list.map(e=>[e.id,modify(e,list)])));
    }
    const changeFurniture=(label,fn)=>{
      const ids=furn().map(e=>e.id);
      store.commit(label,d=>ids.forEach(id=>fn(find(d,id))));
    };
    const doModify=()=>{const e=single();if(e)edit(e.id);};
    const canOpen=()=>!ownDraft();
    const scopeItems=(items,source)=>source?.pane==='furniture'?items.filter(e=>e.type==='furniture'):items;
    function contextTarget(e) {
      const target=e.target.closest('[data-level], [data-model], [data-id]');
      if(!target||!active()) return;
      if(levels.contains(target)&&target.dataset.level) {changeLevel(target.dataset.level);return;}
      if(tree.contains(target)) rememberCatalogItem(target.dataset.model,target);
      else if(table.contains(target)||svg.contains(target)) {
        const id=target.dataset.id, object=find(doc(),id);
        if(object&&unlocked(object)&&!view().selection.includes(id)) select([id]);
      }
    }
    register('catalog.search',()=>{
      store.changePreferences(p=>{p.catalogMode='search';});
      query.focus({preventScroll:true});
    });
    register('furniture.columns',()=>{cat().details=!cat().details;if(!cat().details&&!tables.slice(0,5).some(([k])=>k===cat().sort))cat().sort='name';renderFurniture();});
    register('furniture.exportCsv',exportFurniture);
    register('catalog.add',()=>openPlacement(),()=>visibleLevel()&&!!item()&&canOpen());
    register('catalog.import',()=>pickFile(modelPicker),canOpen);
    register('furniture.modify',doModify,()=>single()?.type==='furniture'&&canOpen());
    register('furniture.flip',()=>changeFurniture('Mirror furniture',e=>{e.mirrored=!e.mirrored;}),()=>furn().length>0);
    register('furniture.visibility',()=>{const show=furn().every(e=>e.visible===false);changeFurniture(show?'Show furniture':'Hide furniture',e=>{e.visible=show;});},()=>furn().length>0);
    register('furniture.group',()=>group(true),canGroup);
    register('furniture.ungroup',()=>group(false),()=>canOpen()&&anyGroup());
    register('furniture.addToGroup',()=>openPlacement(activeGroup()),()=>canOpen()&&!!item()&&!!activeGroup());
    register('furniture.resetElevation',()=>changeFurniture('Reset elevation',e=>{e.elevation=0;}),()=>canOpen()&&furn().some(e=>e.elevation!==0));
    const alignments=[
      ['Top','Align on top',[0,1],'min'],['Bottom','Align on bottom',[0,1],'max'],
      ['Left','Align on left',[1,0],'min'],['Right','Align on right',[1,0],'max'],
      ['Front','Align on front side',[0,1],'max',true],['Back','Align on back side',[0,1],'min',true],
      ['LeftSide','Align on left side',[1,0],'min',true],['RightSide','Align on right side',[1,0],'max',true]
    ];
    const canAlign=()=>canOpen()&&furnitureUnits().length>=2;
    for(const [id,...definition] of alignments) register(`furniture.align${id}`,()=>align(...definition),canAlign);
    register('furniture.alignSideBySide',sideBySide,canAlign);
    for(const [id,axis] of [['Horizontal',[1,0]],['Vertical',[0,1]]]) {
      register(`furniture.distribute${id}`,()=>distribute(`Distribute ${id.toLowerCase()}ly`,axis),()=>canOpen()&&furnitureUnits().length>=3);
    }
    register('edit.copy',s=>copy(scopeItems(editable(),s)),s=>scopeItems(editable(),s).length>0);
    register('edit.cut',s=>{const list=scopeItems(editable(),s);copy(list);remove(list);},s=>scopeItems(editable(),s).length>0);
    const pasteItems=s=>scopeItems(clipboard,s).filter(unlocked);
    register('edit.paste',s=>paste(pasteItems(s)),s=>visibleLevel()&&pasteItems(s).length>0);
    register('edit.delete',s=>remove(scopeItems(editable(),s)),s=>scopeItems(editable(),s).length>0);
    const groupClipboard=()=>clipboard.filter(e=>e.type==='furniture'&&unlocked(e));
    register('edit.pasteToGroup',()=>paste(groupClipboard(),activeGroup()),()=>canOpen()&&!!activeGroup()&&groupClipboard().length>0);
    const selectables=(s,all=false)=>scopeItems(all?doc().entities.filter(e=>isLevelVisible(e.levelId)):objects(),s).filter(unlocked);
    register('edit.selectAll',s=>select(selectables(s).map(e=>e.id)),s=>selectables(s).length>0);
    register('edit.selectAllLevels',s=>select(selectables(s,true).map(e=>e.id)),s=>doc().levels.length>1&&selectables(s,true).length>0);
    function styleChanges(source) {
      const byType=new Map();
      for(const e of clipboard) if(styleKeys[e.type]) byType.set(e.type,e);
      return new Map(scopeItems(editable(),source).flatMap(e=>{
        const exemplar=byType.get(e.type);
        if(!exemplar||exemplar.id===e.id) return [];
        const delta=Object.fromEntries(styleKeys[e.type].filter(key=>exemplar[key]!==e[key]).map(key=>[key,exemplar[key]]));
        return Object.keys(delta).length?[[e.id,delta]]:[];
      }));
    }
    register('edit.pasteStyle',s=>patchEntities('Paste style',styleChanges(s)),s=>canOpen()&&styleChanges(s).size>0);
    for(const tool of Object.keys(tools)) register(`plan.${tool}`,()=>activateMode(tool),()=>['select','pan'].includes(tool)||visibleLevel()&&!(pv().locked&&(tool==='wall'||tool==='room')));
    register('plan.wallSplit',()=>{
      const wall=single(),[a,b]=ends(wall),middle=[(a[0]+b[0])/2,(a[1]+b[1])/2],id=uid('wall');
      store.commit('Split wall',d=>{Object.assign(find(d,wall.id),flat([a,middle]));d.entities.push({...wall,...flat([middle,b]),id});});
      select([wall.id,id]);
    },()=>single()?.type==='wall'&&!single().opening);
    register('plan.modify',doModify,()=>!!single()&&canOpen());
    register('plan.finish',finishPath,()=>visibleLevel()&&(pv().path?.length||0)>=(mode()==='room'?3:2));
    register('plan.wallReverse',()=>patchEntities('Reverse wall direction',new Map(selectedWalls().map(e=>[e.id,flat(ends(e).reverse())]))),()=>canOpen()&&selectedWalls().length>0);
    register('plan.wallJoin',()=>patchEntities('Join walls',joinableWalls()),()=>canOpen()&&!!joinableWalls());
    register('plan.flipHorizontal',()=>flipSelection(0,'Flip horizontally'),()=>canOpen()&&editable().length>0);
    register('plan.flipVertical',()=>flipSelection(1,'Flip vertically'),()=>canOpen()&&editable().length>0);
    register('plan.textIncrease',()=>alterText('Increase text size',e=>({size:(e.size||16)+2})),()=>canOpen()&&annotations().length>0);
    register('plan.textDecrease',()=>alterText('Decrease text size',e=>({size:Math.max(1,(e.size||16)-2)})),()=>canOpen()&&annotations().some(e=>(e.size||16)>1));
    for(const [key,id] of [['bold','Bold'],['italic','Italic']]) {
      register(`plan.text${id}`,()=>alterText(`Toggle ${key} text`,(_e,list)=>({[key]:list.some(e=>!e[key])})),()=>canOpen()&&annotations().length>0);
    }
    register('plan.cancel',()=>{
      if(ownDraft())closeDraft();else if(drag){drag=null;preview=null;renderPlan();}else if(pv().path?.length)store.changeView(v=>{v.plan.path=[];});else activateMode('select');
    },()=>Boolean(ownDraft()||drag||pv().path?.length||mode()!=='select'));
    register('plan.zoomIn',()=>zoom(1.25));register('plan.zoomOut',()=>zoom(.8));register('plan.fit',fit);
    register('plan.rulers',()=>changeBoolean('rulers'));register('plan.magnetism',()=>changeBoolean('magnetism'));register('plan.lock',()=>changeBoolean('locked'));
    function addLevel(same=false) {
      const top=doc().levels.reduce((a,b)=>b.elevation>a.elevation?b:a);
      const base=level(), elevation=same?base.elevation:top.elevation+top.height+top.thickness;
      openDraft(same?'sameLevel':'level',null,{name:`Level ${doc().levels.length+1}`,elevation,originalElevation:base.elevation,height:same?base.height:prefs().wallHeight,thickness:same?base.thickness:prefs().floorThickness},'name');
    }
    register('plan.levelAdd',()=>addLevel(),canOpen);
    register('plan.levelAddSameElevation',()=>addLevel(true),canOpen);
    const modifyLevel=id=>{const l=doc().levels.find(o=>o.id===id);if(canOpen()) openDraft('level',id,l,'name');};
    register('plan.levelModify',()=>modifyLevel(level().id),canOpen);
    const otherVisibleLevels=()=>doc().levels.filter(l=>l.id!==level().id&&l.visible!==false);
    register('plan.levelDelete',()=>openDraft('levelDelete',level().id,{},null),()=>otherVisibleLevels().length>0&&canOpen());
    function setLevelVisibility(message,next) {
      const current=level();
      const replacement=otherVisibleLevels().sort((a,b)=>Math.abs(a.elevation-current.elevation)-Math.abs(b.elevation-current.elevation))[0];
      store.commit(message,d=>{for(const l of d.levels) l.visible=next(l);});
      if(!visibleLevel()&&replacement) changeLevel(replacement.id);
      else select(view().selection);
      feedback(message);
    }
    register('plan.levelHide',()=>{const id=level().id;setLevelVisibility('Hide level',l=>l.id!==id&&l.visible!==false);},()=>canOpen()&&visibleLevel()&&otherVisibleLevels().length>0);
    register('plan.levelOnly',()=>{const id=level().id;setLevelVisibility('Show only this level',l=>l.id===id);},()=>canOpen()&&(!visibleLevel()||otherVisibleLevels().length>0));
    register('plan.levelShowAll',()=>setLevelVisibility('Show all levels',()=>true),()=>canOpen()&&doc().levels.some(l=>l.visible===false));
    register('plan.compassModify',()=>{
      const c=compass();
      openDraft('compass',null,{...c,angle:cm(c.angle/rad)},'x');
    },canOpen);
    register('plan.backgroundImport',()=>{
      if(doc().background&&!currentImage()) {feedback('The preview supports one background per project. Modify or remove it on its original level.');return;}
      pickFile(imagePicker);
    },canOpen);
    register('plan.backgroundModify',()=>{const b=currentImage();openDraft('blueprint',null,{...b,opacity:cm(b.opacity*100)},'known');},()=>!!currentImage()&&canOpen());
    register('plan.backgroundToggle',()=>store.commit('Toggle background image',d=>{d.background.visible=d.background.visible===false;}),()=>!!currentImage());
    register('plan.backgroundDelete',()=>store.commit('Remove background image',d=>{d.background=null;}),()=>!!currentImage());
    register('plan.exportSvg',()=>{store.download(`${active().name} - ${level().name}.svg`,printSource(),'image/svg+xml');feedback(`Exported ${level().name} as SVG`);});

    query.addEventListener('input',()=>{cat().query=query.value;cat().item=null;renderCatalog();store.changeView(v=>{v.plan.catalogSelection=null;});});
    category.addEventListener('change',()=>{cat().category=category.value;cat().item=null;renderCatalog();store.changeView(v=>{v.plan.catalogSelection=null;});});
    addButton.addEventListener('click',()=>openPlacement());
    tree.addEventListener('click',e=>{
      const model=e.target.closest('[data-model]'), group=e.target.closest('[data-category]');
      if(model) rememberCatalogItem(model.dataset.model,model);
      else if(group) {
        const {category:c}=group.dataset, open=cat().open;
        if(!open.delete(c)) open.add(c);
        renderCatalog();q(tree,`[data-category="${CSS.escape(c)}"]`)?.focus({preventScroll:true});
      }
    });
    tree.addEventListener('dblclick',e=>{const model=e.target.closest('[data-model]');if(model){cat().item=model.dataset.model;openPlacement();}});
    tree.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-model]')){e.preventDefault();cat().item=e.target.dataset.model;openPlacement();}});
    tree.addEventListener('dragstart',e=>{const model=e.target.closest('[data-model]');if(model){e.dataTransfer.setData('application/x-room-furniture',model.dataset.model);e.dataTransfer.effectAllowed='copy';}});
    svg.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('application/x-room-furniture')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
    svg.addEventListener('drop',e=>{
      const id=e.dataTransfer.getData('application/x-room-furniture'),model=filteredCatalog().find(o=>o.id===id);
      if(!model) return;
      e.preventDefault(); if(!canOpen()) {feedback('Apply or cancel the open editor first.');return;}
      cat().item=id;place(model,coordinates.point(e),undefined,e.altKey);svg.focus({preventScroll:true});
    });
    const toggleSelection=(id,multi)=>{
      const unit=selectionUnit(id);
      if(!unit.length) return;
      const sel=view().selection;
      select(multi?(sel.includes(id)?sel.filter(x=>!unit.includes(x)):[...sel,...unit]):unit);
    };
    table.addEventListener('click',e=>{
      if(e.target.matches('[data-visible]')) return;
      const sort=e.target.closest('[data-sort]');
      if(sort) {const c=cat(),k=sort.dataset.sort;c.descending=c.sort===k&&!c.descending;c.sort=k;renderFurniture();return;}
      const row=e.target.closest('tr[data-id]');
      if(row) toggleSelection(row.dataset.id,e.shiftKey||e.metaKey||e.ctrlKey);
    });
    table.addEventListener('dblclick',e=>{const row=e.target.closest('tr[data-id]');if(row&&!e.target.matches('[data-visible]'))edit(row.dataset.id);});
    table.addEventListener('keydown',e=>{
      const row=e.target.closest('[data-row]'); if(!row)return;
      if(e.key==='Enter'&&view().selection.includes(row.dataset.row)) {e.preventDefault();edit(row.dataset.row);}
      if(e.key==='ArrowDown'||e.key==='ArrowUp') {
        const tr=row.closest('tr'), next=e.key==='ArrowDown'?tr.nextElementSibling:tr.previousElementSibling;
        if(next) {e.preventDefault();const id=next.dataset.id;toggleSelection(id,e.shiftKey);q(table,`[data-row="${CSS.escape(id)}"]`)?.focus();}
      }
    });
    table.addEventListener('change',e=>{
      const id=e.target.dataset.visible;
      if(!id) return;
      const {checked}=e.target, {name}=find(doc(),id);
      if(store.commit(checked?'Show furniture item':'Hide furniture item',d=>{find(d,id).visible=checked;})) {
        feedback(`${checked?'Showing':'Hiding'} ${name} on ${level().name}`);
      }
    });
    levels.addEventListener('click',e=>{
      const id=e.target.closest('[data-level]')?.dataset.level;
      if(id) changeLevel(id);
      else if(e.target.closest('[data-level-add]')&&canOpen()) addLevel();
    });
    levels.addEventListener('dblclick',e=>{const id=e.target.closest('[data-level]')?.dataset.level;if(id)modifyLevel(id);});
    svg.addEventListener('wheel',e=>{
      e.preventDefault();zoom(Math.exp(-e.deltaY*.002),coordinates.point(e,{space:'element'}));
    },{passive:false});
    svg.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==1) return;
      svg.focus({preventScroll:true});
      const id=e.target.closest('[data-id]')?.dataset.id, handle=e.target.dataset.handle;
      const pan=e.button===1||mode()==='pan';
      let kind=pan?'pan':mode()==='select'?'empty':'draw';
      const visitorTarget=e.target.closest('[data-visitor]');
      if(!pan&&mode()==='select') {
        if(visitorTarget) kind=e.target.closest('[data-visitor-turn]')?'visitor-turn':'visitor';
        else if(id) {
          const multi=e.shiftKey||e.metaKey||e.ctrlKey;
          if(multi||!view().selection.includes(id)) toggleSelection(id,multi);
          kind=handle!==undefined?'handle':view().selection.includes(id)?'move':'empty';
        } else if(!e.shiftKey&&!e.metaKey&&!e.ctrlKey) select([]);
      }
      drag={id,handle,kind,motion:coordinates.begin(e,{min:3}),dx:pv().dx||0,dy:pv().dy||0,camera:[view().camera.x,view().camera.y],pointer:e.pointerId,moved:false,multi:e.shiftKey};
      svg.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    svg.addEventListener('pointermove',e=>{
      pointer=coordinates.point(e);
      if(!drag?.motion.matches(e)) {if(mode()!=='select'&&mode()!=='pan')renderPlan();return;}
      if(!drag.moved&&!drag.motion.crossed(e)) return;
      const [dx,dy]=drag.motion.delta(e);
      drag.moved=true;
      if(drag.kind==='pan') {store.changeView(v=>Object.assign(v.plan,{dx:drag.dx+dx,dy:drag.dy+dy}));return;}
      if(drag.kind==='visitor') {store.changeView(v=>Object.assign(v.camera,{x:cm(drag.camera[0]+dx),y:cm(drag.camera[1]+dy)}));return;}
      if(drag.kind==='visitor-turn') {store.changeView(v=>{v.camera.yaw=Math.atan2(pointer[0]-v.camera.x,v.camera.y-pointer[1]);});return;}
      if(drag.kind==='draw') {renderPlan();return;}
      if(drag.kind==='empty') return;
      const list=editable(), o=list.find(a=>a.id===drag.id);
      if(!o) return;
      preview=new Map();
      if(drag.kind==='handle') {
        const p=snap(pointer,null,e.altKey), h=drag.handle;
        let changes;
        if(h==='rotate') {
          let angle=Math.atan2(pointer[1]-o.y,pointer[0]-o.x)+Math.PI/2;
          if(magnet()&&!e.altKey) angle=round(angle,Math.PI/12);
          changes={angle};
        } else if(h==='height'||h==='elevation') {
          const key=h==='height'?'h':'elevation';
          changes={[key]:Math.max(key==='h'?1:0,round(o[key]-dy,magnet()&&!e.altKey?5:.1))};
        } else if(h==='resize') {
          const c=Math.cos(o.angle||0),s=Math.sin(o.angle||0), x=p[0]-o.x,y=p[1]-o.y;
          changes={w:Math.max(1,cm(2*Math.abs(x*c+y*s))),d:Math.max(1,cm(2*Math.abs(y*c-x*s)))};
        } else {
          const ps=(o.points||ends(o)).slice();ps[Number(h)]=p;
          const other=ps[Number(h)===0?1:Number(h)-1];
          if(length(p,other)<.1) return;
          changes=o.points?{points:ps}:flat(ps);
        }
        preview.set(o.id,changes);
      } else if(list.length===1&&o.type==='furniture') preview.set(o.id,wallPose(o,[o.x+dx,o.y+dy],e.altKey));
      else for(const entity of list) preview.set(entity.id,position(entity,magnet()&&!e.altKey?round(dx,5):dx,magnet()&&!e.altKey?round(dy,5):dy));
      renderPlan();
    });
    svg.addEventListener('pointerup',e=>{
      if(!drag?.motion.matches(e)) return;
      const action=drag,data=preview;
      drag=null;preview=null;
      if(action.kind==='draw') {
        const now=performance.now(), previous=screenGeometry, point=action.motion.clientStart;
        const detail=previous?.project===active().id&&previous.mode===mode()&&now-previous.time<450&&length(previous.point,point)<6?2:1;
        screenGeometry={project:active().id,mode:mode(),point,time:now};
        drawPoint(snap(coordinates.point(e),pv().path?.at(-1),e.altKey),detail);
        return;
      }
      if(data?.size) {
        store.commit(action.kind==='handle'?'Reshape selection':'Move selection',d=>data.forEach((delta,id)=>Object.assign(find(d,id),delta)));
      } else renderPlan();
      if(!action.moved&&action.kind==='move'&&!action.multi) {
        const now=performance.now(), previous=screenGeometry, point=action.motion.clientStart;
        screenGeometry={project:active().id,id:action.id,point,time:now};
        if(previous?.project===active().id&&previous.id===action.id&&now-previous.time<450&&length(previous.point,point)<6) edit(action.id);
      }
    });
    svg.addEventListener('pointercancel',()=>{drag=null;preview=null;pointer=null;renderPlan();});
    svg.addEventListener('pointerleave',()=>{if(drag&&!svg.hasPointerCapture(drag.pointer)){drag=null;preview=null;}pointer=null;if(mode()!=='select'&&mode()!=='pan'||!drag)renderPlan();});
    svg.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey)return;
      if(e.key==='Enter') {e.preventDefault();e.stopPropagation();if(mode()==='select')doModify();else finishPath();return;}
      if(e.key==='Escape'&&(drag||pv().path?.length)) {
        e.preventDefault();e.stopPropagation();drag=null;preview=null;pointer=null;
        store.changeView(v=>{v.plan.path=[];});renderPlan();return;
      }
      if(e.code==='Space'&&!['select','pan'].includes(mode())) {
        e.preventDefault();e.stopPropagation();
        const b=doc().bounds;
        pointer=[b.w/2-(pv().dx||0),b.d/2-(pv().dy||0)];
        drawPoint(snap(pointer,pv().path?.at(-1),e.altKey));renderPlan();return;
      }
      const shift=e.shiftKey?10:1, dir={ArrowUp:[0,-shift],ArrowDown:[0,shift],ArrowLeft:[-shift,0],ArrowRight:[shift,0]}[e.key];
      if(dir) {
        e.preventDefault();e.stopPropagation();
        const list=editable();
        if(mode()==='select'&&list.length) store.commit('Nudge selection',d=>{for(const o of list)Object.assign(find(d,o.id),position(o,...dir));});
        else store.changeView(v=>{v.plan.dx=(v.plan.dx||0)-dir[0]*5;v.plan.dy=(v.plan.dy||0)-dir[1]*5;});
      }
    });
    drawer.addEventListener('input',e=>{
      recordDraft(e.target);
      if(ownDraft()?.kind==='blueprint') paintCalibration(ownDraft().values);
    });
    drawer.addEventListener('focusin',e=>recordDraft(e.target,true));
    drawer.addEventListener('focusout',e=>{if(e.relatedTarget&&!drawer.contains(e.relatedTarget)&&e.target.isConnected)recordDraft(e.target,true);});
    drawer.addEventListener('select',e=>recordDraft(e.target,true));
    drawer.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDraft();}
    });
    drawer.addEventListener('click',e=>{
      if(e.target.closest('[data-draft-close]')){closeDraft();return;}
      const image=e.target.closest('[data-calibration]');if(!image)return;
      const [px,py]=coordinateViewport(image).point(e), draft=ownDraft(), key=q(drawer,'[data-calibration-mode]').value;
      const x=q(drawer,`[name="${key}X"]`),y=q(drawer,`[name="${key}Y"]`);
      x.value=round(Math.min(Number(draft.values.pixelW),Math.max(0,px)),1);y.value=round(Math.min(Number(draft.values.pixelH),Math.max(0,py)),1);
      recordDraft(x);recordDraft(y);paintCalibration(ownDraft().values);
    });
    drawer.addEventListener('submit',e=>{
      e.preventDefault();
      try {submitDraft();}
      catch(err) {const error=q(drawer,'.rp-form-error');error.textContent=err.message;error.hidden=false;}
    });
    imagePicker.addEventListener('change',()=>{
      const file=imagePicker.files[0];if(!file)return;
      const project=active().id,id=level().id;
      if(!/^image\/(png|jpeg|gif|bmp|webp|x-ms-bmp)$/.test(file.type)||file.size>8*1024*1024) {feedback('Choose a PNG, JPEG, GIF, BMP, or WebP image up to 8 MB.');return;}
      const reader=new FileReader();
      reader.onerror=()=>feedback('The background image could not be read.');
      reader.onload=()=>{
        const image=new Image();
        image.onerror=()=>feedback('The background image could not be decoded.');
        image.onload=()=>{
          if(active()?.id!==project||level().id!==id)return;
          const pixelW=image.naturalWidth,pixelH=image.naturalHeight, span=Math.round(pixelW*.7), startX=Math.round(pixelW*.15), startY=Math.round(pixelH*.5);
          openDraft('blueprint',null,{src:reader.result,filename:file.name,pixelW,pixelH,startX,startY,endX:startX+span,endY:startY,known:doc().bounds.w*.7,originX:0,originY:0,opacity:55,visible:true},'known');
        };
        image.src=reader.result;
      };
      reader.readAsDataURL(file);
    });
    modelPicker.addEventListener('change',async()=>{
      const file=modelPicker.files[0];if(!file)return;
      const project=active().id;
      if(file.size>64*1024) {feedback('Furniture descriptions must be JSON files up to 64 KB.');return;}
      try {
        const value=JSON.parse(await file.text());
        if(active()?.id!==project)return;
        const source={elevation:0,color:'#a88d76',category:'Imported',...value};
        if(!importFields[2].options.includes(source.kind)) throw new Error('Set kind to sofa, table, chair, cabinet, dining, seat, shelf, or plant. Native OBJ, DAE and SH3F models are not supported.');
        const data=parseFields(importFields,source);
        data.color=color(data.color,'#a88d76');
        openDraft('import',null,{...data,filename:file.name},'name');
      } catch(err) {feedback(`Furniture import: ${err.message}`);}
    });
    new ResizeObserver(renderPlan).observe(svg);
    function resumeDraftFocus() {
      const draft=active()&&ownDraft();
      if(draft) focusField(draft.field,draft.range);
    }
    return {render,edit,printSource,contextTarget,resumeDraftFocus};
  }
  return {mount};
})();
