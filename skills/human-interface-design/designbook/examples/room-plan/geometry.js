'use strict';

const RoomGeometry = (() => {
  const parts = {
    sofa: [[0,0,0,1,.28,1,'#9b9080'],[0,.28,0,1,.72,.19,'#b2a28d'],[0,.28,.19,.115,.54,.81,'#a89b8b'],[.885,.28,.19,.115,.54,.81,'#a89b8b'],[.119,.28,.21,.376,.24,.76,'#c3b199'],[.505,.28,.21,.376,.24,.76,'#c3b199'],[.16,.52,.18,.29,.30,.19,'#6c8165'],[.58,.52,.19,.25,.30,.16,'#d6c9ab']],
    table: [[0,.77,0,1,.23,1,'#ad7644'],[.05,0,.08,.07,.77,.10,'#634735'],[.88,0,.08,.07,.77,.10,'#634735'],[.05,0,.82,.07,.77,.10,'#634735'],[.88,0,.82,.07,.77,.10,'#634735']],
    chair: [[.06,0,.09,.08,.38,.08,'#76563e'],[.86,0,.09,.08,.38,.08,'#76563e'],[.06,0,.84,.08,.38,.08,'#76563e'],[.86,0,.84,.08,.38,.08,'#76563e'],[0,.38,0,1,.21,1,'#86967a'],[0,.59,.01,1,.41,.24,'#95a588'],[0,.59,.25,.14,.21,.66,'#89977d'],[.86,.59,.25,.14,.21,.66,'#89977d']],
    cabinet: [[0,0,0,1,.08,1,'#5d4939'],[0,.08,0,1,.90,.94,'#8c6348'],[0,.98,0,1,.02,1,'#a88364'],[.04,.12,.94,.285,.80,.06,'#987153'],[.355,.12,.94,.29,.80,.06,'#987153'],[.67,.12,.94,.285,.80,.06,'#987153'],[.26,.55,1,.028,.05,.02,'#c3b189'],[.57,.55,1,.028,.05,.02,'#c3b189'],[.875,.55,1,.028,.05,.02,'#c3b189']],
    dining: [[0,.91,0,1,.09,1,'#a27e59'],[.05,0,.07,.09,.91,.09,'#735746'],[.86,0,.07,.09,.91,.09,'#735746'],[.05,0,.84,.09,.91,.09,'#735746'],[.86,0,.84,.09,.91,.09,'#735746']],
    seat: [[.08,0,.08,.10,.48,.10,'#8d7152'],[.82,0,.08,.10,.48,.10,'#8d7152'],[.08,0,.82,.10,.48,.10,'#8d7152'],[.82,0,.82,.10,.48,.10,'#8d7152'],[0,.48,0,1,.08,1,'#b5946d'],[0,.56,0,1,.44,.13,'#ac8762']],
    shelf: [[0,0,0,.06,1,1,'#6e5141'],[.94,0,0,.06,1,1,'#6e5141'],[.06,0,0,.88,1,.13,'#664837'],...[0,.25,.50,.75,.97].map(y=>[.06,y,.13,.88,.03,.87,'#82604b']),[.12,.28,.32,.15,.17,.52,'#7f9386'],[.30,.53,.21,.11,.18,.54,'#c3a76b'],[.42,.53,.19,.07,.21,.52,'#765651'],[.62,.78,.31,.26,.05,.47,'#d8ccad']],
    plant: [[.20,0,.20,.60,.39,.60,'#9f633f'],[.29,.39,.29,.42,.025,.42,'#644c38'],[.47,.39,.47,.06,.56,.06,'#4b694b'],[.13,.55,.36,.35,.16,.20,'#6e8a56'],[.54,.67,.46,.36,.13,.20,'#5a7d54'],[.42,.78,.19,.17,.13,.35,'#7b925d'],[.42,.92,.43,.19,.08,.18,'#6a8953']]
  };
  const wallColor = '#e1ddd1';
  const box = (x,h,y,w,H,d,color,id=null) => ({lo:[x,h,y],hi:[x+w,h+H,y+d],color,id});
  function layout({w,d,windowX,windowW,doorX,rug,floor}) {
    const opening=90, windowEnd=windowX+windowW, doorEnd=doorX+opening;
    const wallGroups = [
      [c=>c.eye[2]>0, [box(-12,0,-12,windowX+12,215,12,wallColor),box(windowX,0,-12,windowW,78,12,wallColor),box(windowX,193,-12,windowW,22,12,wallColor),box(windowEnd,0,-12,w+12-windowEnd,215,12,wallColor),box(windowX,77,-13,windowW,5,16,'#9b9e94'),box(windowX,188,-13,windowW,5,16,'#9b9e94'),... [windowX,windowX+windowW/2,windowEnd-4].map(x=>box(x,82,-12,4,106,12,'#9b9e94')),box(windowX+4,82,-10,windowW-8,105,4,'#a8bac0')]],
      [c=>c.eye[2]<d, [box(-12,0,d,doorX+12,215,12,wallColor),box(doorEnd,0,d,w+12-doorEnd,215,12,wallColor),box(doorX,199,d,opening,16,12,wallColor)]],
      [c=>c.eye[0]>0, [box(-12,0,0,12,215,d,'#d9d8cd')]],
      [c=>c.eye[0]<w, [box(w,0,0,12,215,d,'#e4e1d6')]]
    ];
    const planWalls = [[-12,-12,w+24,12],[-12,0,12,d],[w,0,12,d],[-12,d,doorX+12,12],[doorEnd,d,w+12-doorEnd,12]];
    return {w,d,windowX,windowEnd,doorX,doorEnd,rug,floor,planWalls,walls:c=>wallGroups.flatMap(([visible,boxes])=>visible(c)?boxes:[])};
  }
  const clamp = (n, min, max) => Math.max(min, Math.min(max,n));
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const unit = a => {const n=Math.hypot(...a);return a.map(v=>v/n);};
  const connectors = [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
  const vertices = ({lo:[x,h,y],hi:[X,H,Y]}) => [[x,h,y],[X,h,y],[X,h,Y],[x,h,Y],[x,H,y],[X,H,y],[X,H,Y],[x,H,Y]];
  const bounds = o => box(o.x-o.w/2,o.elevation,o.y-o.d/2,o.w,o.h,o.d,o.color,o.id);
  const mesh = o => parts[o.kind].map(([x,z,y,w,h,d,color])=>box(o.x+(x-.5)*o.w,o.elevation+z*o.h,o.y+(y-.5)*o.d,w*o.w,h*o.h,d*o.d,color,o.id));

  function camera(state, {w,d}, width, height) {
    const {yaw,pitch,zoom}=state;
    const target=[w/2,70,d/2];
    const orbit=[Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch)];
    const eye=target.map((v,i)=>v+orbit[i]*1280);
    const f=unit(sub(target,eye)), r=unit(cross(f,[0,1,0])), u=cross(r,f);
    const raw = p=>{const q=sub(p,eye), z=dot(q,f);return [dot(q,r)/z,-dot(q,u)/z,z];};
    const fit=vertices(box(-15,-13,-15,w+30,228,d+30,'')).map(raw);
    const xMin=Math.min(...fit.map(p=>p[0])), xMax=Math.max(...fit.map(p=>p[0]));
    const yMin=Math.min(...fit.map(p=>p[1])), yMax=Math.max(...fit.map(p=>p[1]));
    const scale=Math.min((width-27)/(xMax-xMin),(height-25)/(yMax-yMin))*zoom;
    const cx=(width-(xMin+xMax)*scale)/2, cy=(height-(yMin+yMax)*scale)/2;
    const project=p=>{const [x,y,z]=raw(p);return [cx+x*scale,cy+y*scale,z];};
    const ray=(x,y)=>{const a=(x-cx)/scale,b=(cy-y)/scale;return {from:eye,dir:f.map((v,i)=>v+a*r[i]+b*u[i])};};
    return {eye,project,ray};
  }

  function intersect({from,dir}, {lo,hi}) {
    let near=0, far=Infinity;
    for(let i=0;i<3;i++) {
      if(Math.abs(dir[i])<1e-8) {
        if(from[i]<lo[i]||from[i]>hi[i]) return Infinity;
      } else {
        const a=(lo[i]-from[i])/dir[i], b=(hi[i]-from[i])/dir[i];
        near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
        if(near>far) return Infinity;
      }
    }
    return near;
  }

  function hit(ray, boxes) {
    let picked=null, nearest=Infinity;
    for(const b of boxes) {
      const t=intersect(ray,b);
      if(t<nearest) {nearest=t;picked=b;}
    }
    return picked?.id==null ? null : {id:picked.id,height:ray.from[1]+nearest*ray.dir[1]};
  }
  function plane({from,dir}, h) {
    const t=(h-from[1])/dir[1];
    return t>0 && Number.isFinite(t) ? [from[0]+dir[0]*t,from[2]+dir[2]*t] : null;
  }
  function shade(hex,factor){const v=parseInt(hex.slice(1),16);return `rgb(${[16,8,0].map(s=>Math.min(255,Math.round(((v>>s)&255)*factor))).join(',')})`;}
  const light=[.86,1.05,.87,.76,.88,.95];
  function polygon(ctx, points, fill, stroke, weight=1) {
    ctx.beginPath();ctx.moveTo(...points[0].slice(0,2));
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i].slice(0,2));
    ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function line(ctx, x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
  function floorRect(c,ctx,x,y,w,d,h,fill,stroke){polygon(ctx,[[x,h,y],[x+w,h,y],[x+w,h,y+d],[x,h,y+d]].map(c.project),fill,stroke,.55);}
  function paintFaces(ctx,c,faces){
    if(!faces.length)return;
    const {axis,k}=faces[0];
    const lower=[],higher=[],coplanar=[];
    for(const face of faces){
      const {lo,hi}=face;
      if(lo[axis]===k&&hi[axis]===k)coplanar.push(face);
      else if(hi[axis]<=k)lower.push(face);
      else if(lo[axis]>=k)higher.push(face);
      else {
        const splitHi=hi.slice(),splitLo=lo.slice();
        splitHi[axis]=splitLo[axis]=k;
        lower.push({...face,hi:splitHi});higher.push({...face,lo:splitLo});
      }
    }
    const near=c.eye[axis]<k?lower:higher,far=near===lower?higher:lower;
    paintFaces(ctx,c,far);
    for(const face of coplanar){
      const points=vertices(face);
      polygon(ctx,connectors[face.side].map(i=>c.project(points[i])),face.fill,face.fill,.65);
    }
    paintFaces(ctx,c,near);
  }
  function scene(ctx,c,room,objects,boxes,selected,width,height){
    const ground=ctx.createLinearGradient(0,0,0,height);ground.addColorStop(0,'#d7e3e6');ground.addColorStop(.63,'#e8ece6');ground.addColorStop(1,'#d6dcd1');
    ctx.fillStyle=ground;ctx.fillRect(0,0,width,height);
    const {w,d,rug,floor}=room;
    floorRect(c,ctx,-15,-15,w+30,d+30,-13,'#a2a598','#93998f');
    floorRect(c,ctx,-12,-12,w+24,d+24,-1,'#927a5f');
    const planks=floor ? ['#b69d8f','#b5a498','#ae988a','#c3ac99','#baa192','#b49f8e'] : ['#c6aa84','#cbb18b','#bea17b','#cdb18b','#c5a680','#c8ae89'];
    for(let y=0,j=0;y<room.d;y+=19,j++){
      for(let x=-((j*53)%121),i=0;x<room.w;x+=121,i++){
        const start=Math.max(0,x),end=Math.min(room.w,x+121);
        floorRect(c,ctx,start,y,end-start,Math.min(19,room.d-y),0,planks[(2*i+7*j)%planks.length],'#b79873');
      }
    }
    floorRect(c,ctx,...rug,.4,'#afac9e','#8c8980');
    floorRect(c,ctx,rug[0]+5,rug[1]+5,rug[2]-10,rug[3]-10,.42,'#b7b5a8','#a19e90');
    for(let i=10;i<rug[3]-8;i+=8)floorRect(c,ctx,rug[0]+7,rug[1]+i,rug[2]-14,.55,.45,'#aaa89b');
    for(const o of objects)floorRect(c,ctx,o.x-o.w/2,o.y-o.d/2,o.w+4,o.d+4,.6,'#55483f28');
    const faces=[];
    for(const b of boxes){
      for(let side=0;side<6;side++){
        const axis=[1,0,2][side>>1],upper=side%2===1,k=(upper?b.hi:b.lo)[axis];
        if(upper?c.eye[axis]<=k:c.eye[axis]>=k)continue;
        const lo=b.lo.slice(),hi=b.hi.slice();
        lo[axis]=hi[axis]=k;
        faces.push({axis,k,lo,hi,side,fill:shade(b.color,light[side])});
      }
    }
    paintFaces(ctx,c,faces);
    if(!selected)return;
    const corners=vertices(bounds(selected)).map(c.project);
    for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])line(ctx,...corners[a].slice(0,2),...corners[b].slice(0,2),'#1676cdbb',1.5);
    for(const [a,b] of [[3,6],[2,7]])line(ctx,...corners[a].slice(0,2),...corners[b].slice(0,2),'#1981dade',1.5);
  }

  return {layout,parts,bounds,camera,mesh,hit,scene,line,clamp};
})();
