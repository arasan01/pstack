'use strict';

const RoomPerspective = (() => {
  const pi = Math.PI;
  const rad = pi / 180;
  const near = 2;
  const far = 24000;
  const boxFaces = [[0,1,2,3],[4,7,6,5],[0,3,7,4],[1,5,6,2],[0,4,5,1],[3,2,6,7]];
  const faceLight = [.60,1.05,.79,.90,.84,.93];
  const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  const paintDefaults = {ground:'#a1aa8f',sky:'#e1e8eb',light:95,transparency:0};
  const wood = ['#c7ac83','#ccb48d','#c3a57b','#d0b68d','#c7aa80','#cbb18a'];
  const fallbackPart = [[0,0,0,1,1,1,'#a89b8b']];
  const catalogColors = new Set(RoomHomes.catalog.map(o => `${o.kind}:${o.color}`));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const at = ({origin,dir}, t) => [origin[0]+dir[0]*t,origin[1]+dir[1]*t,origin[2]+dir[2]*t];
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const round = (n, places = 0) => Number(n.toFixed(places));
  const color = hex => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16)/255, ((n >> 8)&255)/255, (n&255)/255];
  };
  const levelOf = (doc, id) => doc.levels.find(level => level.id === id) ?? doc.levels[0];
  const levelInView = (level, levelId, allLevels) =>
    level.visible!==false && (allLevels || level.id===levelId);
  const displayedLevels = (doc, levelId, allLevels) =>
    doc.levels.filter(level=>levelInView(level,levelId,allLevels));

  function defaults(doc, mode, projectId) {
    const {w,d} = doc.bounds;
    const fixture = RoomHomes.homes.find(home => home.id === projectId)?.initialCamera;
    return mode === 'visit'
      ? {mode,x:w*.69,y:d*.86,z:165,yaw:-.27,pitch:.16,zoom:1}
      : {mode,x:w/2,y:d/2,z:75,yaw:fixture?.yaw ?? -.49,pitch:fixture?.pitch ?? .68,zoom:1};
  }

  function pose({id,document:doc,view}, mode = view.camera.mode, reset = false) {
    const base = defaults(doc, mode, id);
    const saved = reset ? {} : mode === view.camera.mode ? view.camera : view.camera[mode] ?? {};
    return {mode,x:saved.x ?? base.x,y:saved.y ?? base.y,z:saved.z ?? base.z,
      yaw:saved.yaw ?? base.yaw,pitch:saved.pitch ?? base.pitch,zoom:saved.zoom ?? base.zoom};
  }

  function camera(doc, levelId, p, width, height) {
    const {w,d} = doc.bounds;
    const anchor=levelOf(doc,levelId), floor=anchor.elevation;
    const {mode,x,y,z,yaw,pitch,zoom} = p;
    const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const forward = [s*cp,-sp,-c*cp], right = [c,0,s], up = cross(right, forward);
    const origin = [x,floor+z,y];
    let fx = 1 / Math.tan(35*rad), fy = fx * width / height;
    if (mode === 'aerial') {
      const distance = Math.max(650,Math.hypot(w,d)*1.36);
      for (let i = 0; i < 3; i++) origin[i] -= forward[i]*distance;
      const fitOrigin = [w/2,floor+75,d/2].map((n,i) => n-forward[i]*distance);
      let fitX = 0, fitY = 0;
      // Fit the camera's anchor level, independently of which levels are displayed.
      for (const a of [-14,w+14]) for (const b of [-14,d+14]) {
        for (const h of [floor-anchor.thickness,floor+Math.min(anchor.height,140)]) {
          const v = sub([a,h,b],fitOrigin), depth = Math.max(near,dot(v,forward));
          fitX = Math.max(fitX,Math.abs(dot(v,right))/depth);
          fitY = Math.max(fitY,Math.abs(dot(v,up))/depth);
        }
      }
      const aspect=width/height;
      fx=Math.min(.91/fitX,.93/(fitY*aspect));
      fy=fx*aspect;
    }
    fx *= zoom; fy *= zoom;
    const ray = (sx,sy) => {
      const u = (2*sx/width-1)/fx, v = (1-2*sy/height)/fy;
      return {origin,dir:forward.map((n,i) => n+u*right[i]+v*up[i])};
    };
    return {origin,forward,right,up,fx,fy,ray};
  }

  function box(x,h,y,w,height,d,material,rotation=0,entity=null) {
    const hx=w/2, hy=height/2, hz=d/2, c=Math.cos(rotation), s=Math.sin(rotation);
    const center=[x,h,y];
    const vertices=[[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz],[-hx,-hy,hz],
      [-hx,hy,-hz],[hx,hy,-hz],[hx,hy,hz],[-hx,hy,hz]].map(([a,b,e]) => [x+a*c-e*s,h+b,y+a*s+e*c]);
    return {center,vertices,c,s,half:[hx,hy,hz],material,entity};
  }

  function architecture(doc, level, ground, withPlanks, cutaway) {
    const {w,d} = doc.bounds, e = level.elevation, t = level.thickness;
    const solids = [];
    if (level === doc.levels[0]) {
      const border=cutaway || !withPlanks ? 14 : 5000;
      solids.push(box(w/2,e-t-4,d/2,w+border*2,8,d+border*2,ground));
    }
    if (!doc.entities.some(entity => entity.levelId===level.id)) return solids;
    solids.push(box(w/2,e-t/2,d/2,w,t,d,wood[0]));
    if (!withPlanks) return solids;
    const planks = [];
    for (let y=0,j=0;y<d;y+=22,j++) {
      for (let x=-((j*57)%119),i=0;x<w;x+=119,i++) {
        const l = Math.max(0,x), r = Math.min(w,x+118.5);
        if (r <= l) continue;
        const bottom = Math.min(d,y+21.65);
        planks.push({vertices:[[l,e+.2,y],[l,e+.2,bottom],[r,e+.2,bottom],[r,e+.2,y]],
          material:wood[(j*7+i*3)%wood.length]});
      }
    }
    return solids.concat(planks);
  }

  function roomSurface(entity, level, h, material) {
    const {points} = entity;
    const turn = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const winding = points.reduce((sum,a,i) => {
      const b = points[(i+1)%points.length];
      return sum + a[0]*b[1]-a[1]*b[0];
    },0);
    const indices = points.map((_,i)=>i);
    if (winding>0) indices.reverse();
    const faces = [];
    while (indices.length>3) {
      const ear = indices.findIndex((b,i) => {
        const a=indices[(i+indices.length-1)%indices.length],c=indices[(i+1)%indices.length];
        if (turn(points[a],points[b],points[c])>=0) return false;
        return !indices.some(k=>k!==a && k!==b && k!==c &&
          turn(points[a],points[b],points[k])<=0 && turn(points[b],points[c],points[k])<=0 &&
          turn(points[c],points[a],points[k])<=0);
      });
      if (ear<0) return null;
      faces.push([indices[(ear+indices.length-1)%indices.length],indices[ear],indices[(ear+1)%indices.length]]);
      indices.splice(ear,1);
    }
    if (indices.length!==3 || !winding) return null;
    faces.push(indices);
    const vertices=points.map(([x,y])=>[x,level.elevation+h,y]);
    return {vertices,faces,center:vertices[0],entity,material,alpha:.50};
  }

  function movedPosition(item,preview) {
    if (preview?.id===item.id) return preview;
    if (preview?.groupId && preview.groupId===item.groupId) {
      return {x:item.x+preview.dx,y:item.y+preview.dy};
    }
    return item;
  }

  function furnitureBoxes(entity, level, preview) {
    const {w,d,h,elevation,mirrored,kind} = entity;
    const yaw = entity.angle ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const {x,y} = movedPosition(entity,preview);
    const parts = Object.hasOwn(RoomGeometry.parts,kind) ? RoomGeometry.parts[kind] : fallbackPart;
    return parts.map(([px,py,pz,pw,ph,pd,material]) => {
      const a = (px+pw/2-.5)*w*(mirrored ? -1 : 1), b = (pz+pd/2-.5)*d;
      return box(x+a*c-b*s,level.elevation+elevation+(py+ph/2)*h,y+a*s+b*c,
        pw*w,ph*h,pd*d,entity.color && !catalogColors.has(`${kind}:${entity.color}`) ? entity.color : material,yaw,entity);
    });
  }

  function wallBox(entity, level, doc, eye, cutaway) {
    const {x1,x2,y1,y2,thickness} = entity;
    const dx=x2-x1, dy=y2-y1, length=Math.hypot(dx,dy);
    if (!length) return null;
    const x=(x1+x2)/2, y=(y1+y2)/2, {w,d}=doc.bounds;
    const height = entity.height ?? level.height;
    const base = level.elevation+(entity.elevation ?? 0);
    const boundary = Math.abs(dx)<.01 ? (x<=18 && x>=-18 && eye[0]<x || x>=w-18 && x<=w+18 && eye[0]>x)
      : Math.abs(dy)<.01 && (y<=18 && y>=-18 && eye[2]<y || y>=d-18 && y<=d+18 && eye[2]>y);
    const h = cutaway && boundary ? Math.min(height,18) : height;
    return box(x,base+h/2,y,length,h,thickness,entity.color ?? '#e2dfd5',Math.atan2(dy,dx),entity);
  }

  function scene(doc, levels, eye, cutaway, preview, exporting = false) {
    const floorById = new Map(levels.map(level => [level.id,level]));
    const appearance = {...paintDefaults,...doc.appearance};
    const solids = levels.flatMap(level => architecture(doc,level,appearance.ground,!exporting,cutaway));
    for (const entity of doc.entities) {
      const level = floorById.get(entity.levelId);
      if (!level || entity.visible === false) continue;
      if (entity.type === 'furniture') solids.push(...furnitureBoxes(entity,level,preview));
      if (entity.type === 'room' && entity.floorVisible!==false) {
        const floor=roomSurface(entity,level,.36,entity.color ?? wood[0]);
        if (floor) solids.push(floor);
      }
      if (entity.type === 'wall') {
        const wall = wallBox(entity,level,doc,eye,cutaway);
        if (wall) solids.push(wall);
      }
    }
    return {solids,appearance,floorById};
  }

  function partIntersection(ray, solid) {
    const {center,c,s,half} = solid, a = sub(ray.origin,center), b = ray.dir;
    const local = ([x,y,z]) => [x*c+z*s,y,-x*s+z*c];
    const from = local(a), dir = local(b);
    let enter = -Infinity, exit = Infinity;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dir[i]) < 1e-9) {
        if (Math.abs(from[i]) > half[i]) return Infinity;
        continue;
      }
      const lo = (-half[i]-from[i])/dir[i], hi = (half[i]-from[i])/dir[i];
      enter = Math.max(enter, Math.min(lo,hi));
      exit = Math.min(exit, Math.max(lo,hi));
    }
    return enter <= exit && exit >= near ? enter >= near ? enter : exit : Infinity;
  }

  const surfaceFaces = [[0,1,2,3]];
  const facesOf = solid => solid.half ? boxFaces : solid.faces ?? surfaceFaces;

  function surfaceIntersection(ray, solid) {
    const elevation=solid.vertices[0][1], intersection=plane(ray,elevation);
    if (!intersection) return Infinity;
    const inside=facesOf(solid).some(face=>face.every((index,i)=>{
      const a=solid.vertices[index], b=solid.vertices[face[(i+1)%face.length]];
      return (b[0]-a[0])*(intersection[2]-a[2]) - (b[2]-a[2])*(intersection[0]-a[0]) <= 0;
    }));
    return inside ? (elevation-ray.origin[1])/ray.dir[1] : Infinity;
  }

  function hit(frame, x, y) {
    const ray = frame.camera.ray(x,y);
    let distance = far, target;
    for (const solid of frame.solids) {
      if (solid.entity?.type === 'wall' && frame.appearance.transparency === 100) continue;
      const depth = solid.half ? partIntersection(ray,solid) : surfaceIntersection(ray,solid);
      if (depth < distance) { distance=depth; target=solid; }
    }
    return target?.entity?.type === 'furniture' ? {entity:target.entity,point:at(ray,distance)} : null;
  }

  function plane(ray, elevation) {
    if (Math.abs(ray.dir[1]) < 1e-5) return null;
    const distance=(elevation-ray.origin[1])/ray.dir[1];
    return distance >= near && distance < far ? at(ray,distance) : null;
  }

  function makeRenderer(canvas) {
    const gl = canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
    if (!gl) return null;
    const program = gl.createProgram();
    const vertex = `attribute vec3 position; attribute vec4 tint; varying lowp vec4 rgba;
      uniform vec3 eye, right, up, forward; uniform vec2 lens, clip;
      void main(){vec3 delta=position-eye; float d=dot(delta,forward);
      gl_Position=vec4(dot(delta,right)*lens.x,dot(delta,up)*lens.y,d*clip.x-clip.y,d); rgba=tint;}`;
    const fragment = `varying lowp vec4 rgba; void main(){gl_FragColor=rgba;}`;
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniforms = Object.fromEntries(['eye','right','up','forward','lens','clip'].map(name => [name,gl.getUniformLocation(program,name)]));
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for (const [name,size,offset] of [['position',3,0],['tint',4,12]]) {
      const attribute=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,28,offset);
    }
    gl.uniform2f(uniforms.clip,(far+near)/(far-near),2*far*near/(far-near));
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    function batch(data, mode) {
      if (!data.length) return;
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
      gl.drawArrays(mode,0,data.length/7);
    }
    function triangles(data, solid, light, alpha, eye) {
      const {vertices,material}=solid, rgb=color(material);
      facesOf(solid).forEach((face,i) => {
        const [a,b,c,d]=face.map(index => vertices[index]);
        if (alpha < 1 && dot(cross(sub(b,a),sub(c,a)),sub(eye,a)) < 0) return;
        const f=(solid.half ? faceLight[i] : 1)*light;
        const tones=rgb.map(v => clamp(v*f,0,1));
        for (const v of [a,b,c]) data.push(...v,...tones,alpha);
        if (d) for (const v of [a,c,d]) data.push(...v,...tones,alpha);
      });
    }
    return (frame,selected,preview) => {
      const {camera:c,solids,appearance,doc,floorById}=frame;
      const sky=color(appearance.sky);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(...sky,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(uniforms.eye,c.origin); gl.uniform3fv(uniforms.right,c.right);
      gl.uniform3fv(uniforms.up,c.up); gl.uniform3fv(uniforms.forward,c.forward);
      gl.uniform2f(uniforms.lens,c.fx,c.fy);
      const opaque=[], trans=[], light=.25+appearance.light*.0079;
      const wallAlpha=1-appearance.transparency/100;
      const alpha=solid=>solid.entity?.type==='wall' ? wallAlpha : solid.alpha ?? 1;
      for (const solid of solids) {
        const opacity=alpha(solid);
        if (opacity===1) triangles(opaque,solid,light,1,c.origin);
        else if (opacity>0) trans.push(solid);
      }
      batch(opaque,gl.TRIANGLES);
      const shadows=[];
      for (const item of doc.entities) {
        if (item.type!=='furniture' || item.visible===false) continue;
        const floor=floorById.get(item.levelId);
        if (!floor || c.origin[1]<=floor.elevation) continue;
        const {x,y}=movedPosition(item,preview);
        const cs=Math.cos(item.angle??0),sn=Math.sin(item.angle??0);
        const spread=10+item.elevation*.22;
        const opacity=.33/(1+item.elevation/45);
        const tint=[.16,.09,.04];
        const point=(u,v)=>[clamp(x+u*cs-v*sn,0,doc.bounds.w),floor.elevation+.5,clamp(y+u*sn+v*cs,0,doc.bounds.d)];
        const center=point(0,0);
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>point(u*(item.w*.54+spread),v*(item.d*.54+spread)));
        for (let i=0;i<4;i++) shadows.push(...center,...tint,opacity,...corners[i],...tint,0,...corners[(i+1)%4],...tint,0);
      }
      gl.depthMask(false); batch(shadows,gl.TRIANGLES); gl.depthMask(true);
      if (trans.length) {
        trans.sort((a,b) => dot(sub(b.center,a.center),c.forward));
        const transparent=[];
        for (const solid of trans) triangles(transparent,solid,light,alpha(solid),c.origin);
        gl.depthMask(false); batch(transparent,gl.TRIANGLES); gl.depthMask(true);
      }
      const lines=[];
      for (const id of selected) {
        const item=doc.entities.find(o => o.id===id && o.type==='furniture' && o.visible!==false);
        const level=item && floorById.get(item.levelId);
        if (!level) continue;
        const p=movedPosition(item,preview);
        const selectedBox=box(p.x,level.elevation+item.elevation+item.h/2,p.y,item.w+3,item.h+3,item.d+3,'#126dc3',item.angle);
        for (const [a,b] of [...edges,[3,6],[2,7]]) {
          for (const i of [a,b]) lines.push(...selectedBox.vertices[i],.04,.40,.79,.82);
        }
      }
      // The selection cage is an interaction overlay, not pickable scene geometry.
      gl.disable(gl.DEPTH_TEST); batch(lines,gl.LINES); gl.enable(gl.DEPTH_TEST);
    };
  }

  function frameFor(project,width,height,preview,p=pose(project),levelId=project.view.levelId) {
    const doc=project.document, levels=displayedLevels(doc,levelId,project.view.allLevels);
    const c=camera(doc,levelId,p,width,height);
    return {camera:c,doc,...scene(doc,levels,c.origin,p.mode==='aerial',preview)};
  }

  function exportObj(project, onlySelection, mtlName) {
    const {document:doc,view}=project;
    const levels=displayedLevels(doc,view.levelId,view.allLevels);
    const {solids}=scene(doc,levels,[],false,null,true);
    const selection=new Set(view.selection);
    const obj=['# Room Plan study | X east, Y up, Z south | coordinates in meters',
      `mtllib ${mtlName}`];
    const mtl=['# Room Plan study | solid colors; no texture maps'];
    const materials=new Map();
    let object, material, offset=1;
    for (const solid of solids) {
      const entity=solid.entity;
      if (onlySelection && !selection.has(entity?.id)) continue;
      const id=(entity?.id ?? 'floor').replace(/[^\w.-]/g,'_');
      if (object!==id) { obj.push(`o ${id}`); object=id; material=null; }
      let name=materials.get(solid.material);
      if (!name) {
        name=`color_${materials.size+1}`;
        materials.set(solid.material,name);
        const diffuse=color(solid.material);
        mtl.push('',`newmtl ${name}`,
          `Ka ${diffuse.map(channel=>round(channel*.2,5)).join(' ')}`,
          `Kd ${diffuse.map(channel=>round(channel,5)).join(' ')}`,'illum 1');
      }
      if (material!==name) { obj.push(`usemtl ${name}`); material=name; }
      for (const v of solid.vertices) obj.push(`v ${v.map(n=>round(n/100,6)).join(' ')}`);
      for (const face of facesOf(solid)) obj.push(`f ${face.map(i=>offset+i).join(' ')}`);
      offset+=solid.vertices.length;
    }
    return {obj:obj.join('\n')+'\n',mtl:mtl.join('\n')+'\n'};
  }

  const panelTitle={camera:'Modify camera',settings:'Modify 3D view',store:'Store point of view',
    recall:'Go to point of view',remove:'Delete points of view',photo:'Create photo',
    batchPhoto:'Create photos at points of view',route:'Camera route preview',obj:'Export to OBJ'};
  const button = (label,action) => `<button type="button" data-action="${action}">${label}</button>`;
  const field = (label,name,attrs,type='number') => `<label>${label}<input type="${type}" name="${name}" ${attrs}></label>`;
  const group = (label,body) => `<fieldset><legend>${label}</legend>${body}</fieldset>`;
  const sizeFields = field('Width (px)','width','required min="160" max="1920"')+field('Height (px)','height','required min="120" max="1440"');
  const outputScope='<p class="rp-view-output-scope" data-output-scope></p>';
  const photoFields = outputScope+`<canvas class="rp-view-thumb" data-thumb aria-label="Photo preview"></canvas>${group('PNG image',sizeFields)}<p>Uses the 3D view renderer. No photorealistic rendering, lighting simulation or textures are generated.</p>`;
  const batchPhotoFields=group('Saved points of view','<div class="rp-view-camera-list" data-batch-cameras></div>')+
    outputScope+
    '<p>Generate 640 × 360 PNGs using the current home and your saved cameras. Save each image separately.</p>'+
    '<output data-batch-status aria-live="polite"></output><ul class="rp-view-photo-results" data-batch-results></ul>';

  function mount({viewport,store,edit,status,register,resumeDraftFocus,onRouteDismiss}) {
    viewport.classList.add('rp-perspective');
    viewport.insertAdjacentHTML('beforeend',`<canvas class="rp-view-canvas" tabindex="0" data-focus-key="perspective" aria-describedby="rp-view-scope rp-view-hint"></canvas>
      <div class="rp-view-tools" role="group" aria-label="3D navigation">
        ${[['up','▲','Above / forward'],['left','◀','Turn left'],['right','▶','Turn right'],['down','▼','Below / backward']].map(([direction,glyph,label])=>
          `<button type="button" data-action="${direction}" aria-label="${label}" title="${label}">${glyph}</button>`).join('')}
      </div>
      <output class="rp-view-scope" id="rp-view-scope" aria-live="polite"></output>
      <div class="rp-view-mode">
        <span class="rp-view-hint" id="rp-view-hint"></span>
        <button type="button" data-action="move" aria-pressed="false">Edit furniture</button>
      </div>
      <div class="rp-view-unavailable" hidden>WebGL is unavailable. The plan and furniture list remain editable.</div>
      <dialog class="rp-view-sheet" aria-labelledby="rp-view-title"><form>
        <h2 id="rp-view-title"></h2><div class="rp-view-fields"></div>
        <footer>${button('Close','close')}<button type="submit" data-accept></button></footer>
      </form></dialog>`);
    const canvas=viewport.querySelector('.rp-view-canvas'), hint=viewport.querySelector('.rp-view-hint');
    const editMode=viewport.querySelector('[data-action=move]');
    const viewScope=viewport.querySelector('.rp-view-scope');
    const dialog=viewport.querySelector('dialog'), form=dialog.querySelector('form');
    const fields=dialog.querySelector('.rp-view-fields'), accept=dialog.querySelector('[data-accept]');
    const image = document.createElement('canvas');
    let draw=makeRenderer(canvas), drawImage=null;
    let frame, frameWidth, frameHeight, drawRequest=0, gesture=null, presented=null, timer=0, playing=false, opener;
    const abandonedPreviews=new Set();
    const active=()=>store.active();
    function describeScope(project=active(),levelId=project?.view.levelId) {
      if (!project) return '';
      const {document:doc,view}=project;
      const levels=displayedLevels(doc,levelId,view.allLevels);
      if (!view.allLevels) return `Current level · ${levels[0]?.name ?? 'not viewable'}`;
      return `All viewable levels · ${levels.length} ${levels.length===1?'floor':'floors'}`;
    }
    const preview = () => active()?.view.previewMove;
    const isEditing=()=>active() && draw && store.preferences().editIn3d && active().view.camera.editing!==false;
    const locked = item => item?.basePlan === true && active().view.plan.locked;
    const membersOf = item => item.groupId
      ? active().document.entities.filter(o=>o.type==='furniture' && o.groupId===item.groupId)
      : [item];
    const selectedItem=()=>{
      const project=active();
      if (project?.view.selection.length!==1) return null;
      const [id]=project.view.selection;
      const item=project.document.entities.find(o=>o.id===id && o.type==='furniture');
      return item && item.visible!==false && !item.groupId && !locked(item) &&
        levelInView(levelOf(project.document,item.levelId),project.view.levelId,project.view.allLevels) ? item : null;
    };
    const presets=()=>active()?.document.cameraPresets ?? [];
    let materialDownload=null;
    let batch=null;
    const batchUrls=new Set();
    const points=()=>active()?.view.cameraRoute ?? [];
    const capability=()=>Boolean(draw && active());
    const setCamera=(values,level)=>store.changeView(v=>{
      if (values.mode && values.mode!==v.camera.mode) v.camera[v.camera.mode]=pose(active());
      Object.assign(v.camera,values);
      if (level) v.levelId=level;
    });
    const setMode = mode => {
      if (active().view.camera.mode!==mode) setCamera(pose(active(),mode));
    };
    const select = (target,append=false,center=false) => store.changeView(v=>{
      const item=target?.entity;
      if (!item) { if (!append) v.selection=[]; return; }
      const ids=target.members.map(member=>member.id).filter(id=>id!==item.id);
      ids.push(item.id);
      v.selection=!append ? ids
        : ids.every(id=>v.selection.includes(id)) ? v.selection.filter(id=>!ids.includes(id))
        : [...v.selection.filter(id=>!ids.includes(id)),...ids];
      if (item && center && v.camera.mode==='aerial' && store.preferences().centerSelectionIn3d) {
        // Center a deliberate click, not the start of a horizontal drag.
        Object.assign(v.camera,{x:item.x,y:item.y});
      }
    });
    const editItem = () => {
      const item=selectedItem();
      if (item) edit(item.id,'x');
    };

    function paint() {
      drawRequest=0;
      const project=active();
      if (!project || !draw || !canvas.clientWidth || !canvas.clientHeight) { frame=null; return; }
      const width=canvas.clientWidth,height=canvas.clientHeight;
      const dpr=Math.min(devicePixelRatio,2);
      const pixelW=Math.round(width*dpr),pixelH=Math.round(height*dpr);
      if (canvas.width!==pixelW) canvas.width=pixelW;
      if (canvas.height!==pixelH) canvas.height=pixelH;
      frameWidth=width; frameHeight=height;
      const p=preview();
      frame=frameFor(project,width,height,p);
      draw(frame,project.view.selection,p);
    }
    function syncFrame() {
      if (drawRequest) { cancelAnimationFrame(drawRequest); paint(); }
      return frame;
    }
    function render() {
      const project=active();
      if (!project || !draw) frame=null;
      canvas.hidden=!project;
      viewport.querySelector('.rp-view-tools').hidden=!capability() || !store.preferences().navigationArrows;
      viewport.querySelector('.rp-view-unavailable').hidden=Boolean(draw) || !project;
      if (gesture && (!capability() || gesture.project!==project.id || gesture.level!==project.view.levelId ||
          gesture.document!==project.document || gesture.p.mode!==project.view.camera.mode ||
          gesture.touched?.members.some(locked))) stopGesture(false);
      if (project && abandonedPreviews.delete(project.id) && preview()) {
        store.changeView(v=>{v.previewMove=null;});
        return;
      }
      const visit=project?.view.camera.mode==='visit', item=selectedItem();
      const mode=visit?'Virtual visit':'Aerial view';
      viewScope.hidden=!project;
      const label=project ? `${mode} — ${describeScope(project)}` : '';
      if (project) viewport.style.setProperty('--view-north',`${(project.document.compass?.angle??0)-pose(project).yaw}rad`);
      if (viewScope.textContent!==label) viewScope.textContent=label;
      for (const [direction,label] of [['up',visit?'Walk forward':'Tilt down'],['down',visit?'Walk backward':'Tilt up']]) {
        const control=viewport.querySelector(`[data-action=${direction}]`);
        control.title=label;
        control.setAttribute('aria-label',label);
      }
      const editing=Boolean(isEditing());
      canvas.dataset.editing=editing;
      editMode.hidden=!capability() || !store.preferences().editIn3d;
      editMode.setAttribute('aria-pressed',String(editing));
      hint.hidden=!capability();
      hint.textContent=project && !hasDisplayedLevel(project) ? 'No visible level in this view'
        : visit ? 'Arrows to walk and turn' : editing ? 'Drag background to orbit' : 'Drag to orbit';
      const count=project?.view.selection.length;
      canvas.setAttribute('aria-label',`3D view${item ? `, ${item.name} selected` :
        count ? `, ${count} ${count===1?'object':'objects'} selected` : ''}`);
      if (capability() && !drawRequest) drawRequest=requestAnimationFrame(paint);
      syncPanel();
    }
    new ResizeObserver(render).observe(canvas);
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();draw=null;render();});
    canvas.addEventListener('webglcontextrestored',()=>{draw=makeRenderer(canvas);render();});

    function localPosition(event) {
      const rect=canvas.getBoundingClientRect();
      return [(event.clientX-rect.left)*frameWidth/rect.width,(event.clientY-rect.top)*frameHeight/rect.height];
    }
    function editableHit(event) {
      const hitPart=hit(frame,...localPosition(event));
      if (!hitPart) return null;
      const members=membersOf(hitPart.entity);
      return members.some(locked) ? null : {...hitPart,members};
    }
    canvas.addEventListener('pointerdown',event=>{
      if (event.button!==0 || gesture || !syncFrame()) return;
      canvas.focus({preventScroll:true});
      const project=active(), start=localPosition(event);
      const touched=isEditing() && !event.altKey ? editableHit(event) : null;
      gesture={pointer:event.pointerId,project:project.id,level:project.view.levelId,start,
        document:project.document,p:pose(project),camera:frame.camera,touched,shift:event.shiftKey,alt:event.altKey,moved:false};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
      const g=gesture;
      if (!g || g.pointer!==event.pointerId) return;
      const position=localPosition(event), [dx,dy]=position.map((n,i)=>n-g.start[i]);
      if (!g.moved && Math.hypot(dx,dy)<4) return;
      if (!g.moved && g.touched && !g.shift) select(g.touched);
      g.moved=true;
      canvas.dataset.dragging=g.touched && !g.shift ? 'move' : 'look';
      if (g.touched && !g.shift) {
        const {entity,point}=g.touched;
        // Rays meet the plane parallel to the floor at the contacted part's height.
        // Using its height keeps the same point under the pointer after an orbit.
        const p=plane(g.camera.ray(...position),point[1]);
        if (!p) return;
        const dx=round(p[0]-point[0],1),dy=round(p[2]-point[2],1);
        store.changeView(v=>{v.previewMove={id:entity.id,groupId:entity.groupId,
          x:entity.x+dx,y:entity.y+dy,dx,dy};});
      } else {
        const visit=g.p.mode==='visit';
        setCamera({yaw:angle(g.p.yaw+dx*(visit ? .009 : -.009)),pitch:clamp(g.p.pitch-dy*.008,visit ? -1.35 : .09,1.48)});
      }
    });
    function stopGesture(commit,event) {
      if (!gesture) return;
      const g=gesture;
      gesture=null;
      delete canvas.dataset.dragging;
      if (canvas.hasPointerCapture(g.pointer)) canvas.releasePointerCapture(g.pointer);
      if (active()?.id!==g.project) {
        if (g.touched && !g.shift && g.moved) abandonedPreviews.add(g.project);
        return;
      }
      if (g.touched && !g.shift && g.moved) {
        const moved=preview();
        if (commit && moved && (moved.dx || moved.dy)) {
          const members=new Set(g.touched.members.map(item=>item.id));
          const changed=store.commit(members.size>1?'Move furniture group':'Move furniture',doc=>{
            for (const item of doc.entities) {
              if (!members.has(item.id)) continue;
              const {x,y}=movedPosition(item,moved);
              Object.assign(item,{x,y});
            }
          });
          if (changed) status(members.size>1 ? `${members.size} grouped items moved.`
            : `${g.touched.entity.name} moved to ${round(moved.x,1)}, ${round(moved.y,1)} cm.`);
        }
        if (moved) store.changeView(v=>{v.previewMove=null;});
      } else if (commit && !g.moved && isEditing() && !g.alt) {
        select(g.touched,event.shiftKey,!event.shiftKey);
      }
    }
    canvas.addEventListener('pointerup',event=>{if (gesture?.pointer===event.pointerId) stopGesture(true,event);});
    canvas.addEventListener('pointercancel',()=>stopGesture(false));
    canvas.addEventListener('lostpointercapture',()=>stopGesture(false));
    canvas.addEventListener('dblclick',event=>{
      if (!isEditing()) return;
      const touched=syncFrame() && editableHit(event);
      if (touched?.members.length===1) edit(touched.entity.id,'x');
    });
    function walk(p, step, side=0) {
      const {w,d}=active().document.bounds;
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
      setCamera({x:clamp(p.x+step*s+side*c,-30,w+30),y:clamp(p.y-step*c+side*s,-30,d+30)});
    }
    function zoom(factor) { setCamera({zoom:clamp(pose(active()).zoom*factor,.45,3)}); }
    function navigate(index,shift=false) {
      const p=pose(active()), visit=p.mode==='visit', move=index<2 ? 1 : -1;
      if (visit && index%2===0 && !shift) walk(p,move*20);
      else if (visit && index%2===1 && shift) walk(p,0,move*20);
      else if (index%2) setCamera({yaw:angle(p.yaw+move*(visit ? 1 : -1)*.12)});
      else setCamera({pitch:clamp(p.pitch+move*.1,visit ? -1.35 : .09,1.48)});
    }
    canvas.addEventListener('wheel',event=>{
      if (!capability() || gesture) return;
      event.preventDefault();
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?180:1);
      const p=pose(active());
      if (p.mode==='visit' && !event.ctrlKey) walk(p,-clamp(delta*.23,-85,85));
      else zoom(Math.exp(-clamp(delta,-400,400)*.002));
    },{passive:false});
    canvas.addEventListener('keydown',event=>{
      if (event.metaKey || event.ctrlKey || !capability()) return;
      const arrows=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'];
      const index=arrows.indexOf(event.key);
      if (gesture) {
        if (event.key!=='Escape') return;
        stopGesture(false);
      }
      else if (event.key==='Enter' && selectedItem()) editItem();
      else if (event.key==='+' || event.key==='=') zoom(1.12);
      else if (event.key==='-') zoom(1/1.12);
      else if (index!==-1) navigate(index,event.shiftKey);
      else return;
      event.preventDefault(); event.stopPropagation();
    });

    function showPanel(kind) {
      const project=active(), p=pose(project), values={};
      if (kind==='camera') Object.assign(values,p,{yaw:round(p.yaw/rad,2),pitch:round(p.pitch/rad,2),zoom:round(p.zoom*100)});
      if (kind==='settings') Object.assign(values,paintDefaults,project.document.appearance);
      if (kind==='store') values.name=p.mode==='visit'?'Virtual visit':'Aerial view';
      if (kind==='recall' || kind==='remove') values.preset=presets()[0]?.id;
      if (kind==='photo') Object.assign(values,{width:960,height:round(clamp(960*canvas.clientHeight/Math.max(1,canvas.clientWidth),120,1440))});
      if (kind==='batchPhoto') values.cameraIds=presets().map(p=>p.id);
      if (kind==='obj') values.scope='visible';
      opener=document.activeElement;
      store.changeView(v=>{v.perspectivePanel={kind,values};});
    }

    function panelBody(kind,p) {
      switch (kind) {
        case 'settings': return group('Ground and sky',field('Ground color','ground','','color')+field('Sky color','sky','','color'))+
          group('Rendering',field('Light brightness (%)','light','required min="0" max="100"')+field('Wall transparency (%)','transparency','required min="0" max="100"'));
        case 'camera': return group(p.mode==='visit'?'Visitor position':'Orbit center',field('X (cm)','x','required step="any"')+field('Y (cm)','y','required step="any"')+
          field(p.mode==='visit'?'Eye elevation (cm)':'Height (cm)','z','required min="1" max="600" step="any"'))+
          group('Direction',field('Heading (°)','yaw','required step="any"')+field('Tilt (°)','pitch',`required min="${p.mode==='visit'?-77:6}" max="84" step="any"`)+field('Zoom (%)','zoom','required min="45" max="300"'));
        case 'store': return group('Point of view',field('Name','name','required maxlength="64"','text'));
        case 'recall': case 'remove': return group('Stored views','<label>Point of view<select required name="preset"></select></label>');
        case 'photo': return photoFields;
        case 'batchPhoto': return batchPhotoFields;
        case 'route': return `<div class="rp-view-route-preview">
          <canvas class="rp-view-thumb" data-thumb aria-label="Route preview"></canvas>
          <p class="rp-view-route-note" data-route-note role="status"></p>
          </div>
          <div class="rp-view-route-tools">${button('Add current view','capture')}${button('Remove last point','pop')}${button('Play','play')}</div>
          <label>Route position<input name="scrub" type="range" min="0" max="0" step=".01" value="0"></label>
          <output data-route-count></output><p>Record views as you move in the 3D pane. Changes of mode or level are cuts. Playback is local; there is no video file export.</p>`;
        case 'obj': return outputScope+group('Geometry','<label>Objects<select name="scope"><option value="visible">All objects in displayed scope</option><option value="selection">Selected furniture in displayed scope</option></select></label>')+
          '<p>Wavefront OBJ in meters. Includes full walls of the exported levels. Save the matching MTL for solid colors; keep both files together with their original names. Texture maps and cameras are not exported.</p>'+
          `<div data-material hidden>${button('Save matching MTL…','downloadMtl')}</div>`;
      }
    }

    function hidePanel() {
      stopPlayback();
      if (dialog.open) dialog.close();
      clearBatch();
      materialDownload=null;
      presented=null;
    }
    function closePanel() {
      const dismissingRoute=active()?.view.perspectivePanel?.kind==='route';
      store.changeView(v=>{v.perspectivePanel=null;});
      (opener?.isConnected && opener!==document.body && !dialog.contains(opener) ? opener : canvas).focus({preventScroll:true});
      if (dismissingRoute) onRouteDismiss?.();
    }
    function syncPanel() {
      const project=active(), panel=project?.view.perspectivePanel;
      if (!panel) { if (presented) hidePanel(); return; }
      if (presented?.project!==project.id || presented?.panel!==panel.kind) {
        hidePanel();
        presented={project:project.id,panel:panel.kind};
        dialog.dataset.kind=panel.kind;
        dialog.querySelector('h2').textContent=panelTitle[panel.kind];
        fields.innerHTML=panelBody(panel.kind,panel.values);
        accept.hidden=panel.kind==='route';
        accept.textContent=({photo:'Save PNG…',batchPhoto:'Generate PNG Previews',obj:'Save OBJ…',
          store:'Store',remove:'Delete',recall:'Go to'})[panel.kind] ?? 'OK';
        if (panel.kind==='recall' || panel.kind==='remove') {
          const options=form.elements.namedItem('preset');
          for (const p of presets()) options.add(new Option(p.name,p.id));
          accept.disabled=!options.length;
        } else accept.disabled=false;
        if (panel.kind==='batchPhoto') renderBatchChoices(panel.values.cameraIds);
        for (const [name,value] of Object.entries(panel.values)) {
          const control=form.elements.namedItem(name);
          if (control) control.value=value;
        }
        dialog.show();
      }
      const outputLabel=fields.querySelector('[data-output-scope]');
      if (outputLabel) {
        const scope=panel.kind==='batchPhoto' && !project.view.allLevels
          ? 'Current level of each saved view' : describeScope(project);
        outputLabel.textContent=`Output: ${scope}. Visible furniture only.`;
      }
      if (panel.kind==='obj') {
        const scope=form.elements.namedItem('scope'), canExportSelection=hasExportSelection();
        scope.options[1].disabled=!canExportSelection;
        accept.disabled=!hasDisplayedLevel(project) || (scope.value==='selection' && !canExportSelection);
      }
      if (panel.kind==='photo') drawPhoto();
      if (panel.kind==='batchPhoto') {
        renderBatchChoices(panel.values.cameraIds);
        accept.disabled=Boolean(batch) || !capability() || !fields.querySelector('[name=cameraId]:checked');
      }
      if (panel.kind==='route' && !playing) routeControls();
    }
    form.addEventListener('input',event=>{
      const {name,value}=event.target;
      if (!name) return;
      if (name==='cameraId') {
        clearBatch();
        const cameraIds=new FormData(form).getAll('cameraId');
        store.changeView(v=>{v.perspectivePanel.values.cameraIds=cameraIds;});
        return;
      }
      if (name==='scope') {
        materialDownload=null;
        fields.querySelector('[data-material]').hidden=true;
      }
      if (name==='scrub') {
        stopPlayback();
        showRoute(Number(value));
      } else store.changeView(v=>{v.perspectivePanel.values[name]=value;});
    });
    dialog.addEventListener('keydown',event=>{
      if (event.key!=='Escape') return;
      event.preventDefault(); event.stopPropagation(); closePanel();
    });

    function drawOutput(project,width,height,p,levelId,destination=image) {
      drawImage ??= makeRenderer(image);
      if (!drawImage) return false;
      if (image.width!==width) image.width=width;
      if (image.height!==height) image.height=height;
      drawImage(frameFor(project,width,height,null,p,levelId),[],null);
      if (destination!==image) {
        if (destination.width!==width) destination.width=width;
        if (destination.height!==height) destination.height=height;
        destination.getContext('2d').drawImage(image,0,0);
      }
      return true;
    }
    function dimensions() { return ['width','height'].map(name=>Number(form.elements.namedItem(name).value)); }
    function drawPhoto() {
      const target=fields.querySelector('[data-thumb]'), [w,h]=dimensions();
      if (!(w>=160 && w<=1920 && h>=120 && h<=1440)) return;
      const scale=320/Math.max(w,h);
      drawOutput(active(),Math.round(w*scale),Math.round(h*scale),undefined,undefined,target);
    }
    const filename=(project,ext)=>`${project.name.replace(/[\\/:*?"<>|]/g,'-')}.${ext}`;
    function savePhoto(project) {
      if (!drawOutput(project,...dimensions())) { status('PNG rendering is unavailable without WebGL.'); return; }
      const name=filename(project,'png');
      image.toBlob(blob=>{
        if (!blob) { status('The browser could not encode the PNG.'); return; }
        store.download(name,blob,'image/png'); status(`Downloaded ${name}.`);
      },'image/png');
      closePanel();
    }
    function renderBatchChoices(ids) {
      const choices=fields.querySelector('[data-batch-cameras]'), cameras=presets(), labels=choices.children;
      if (labels.length===cameras.length && cameras.every((preset,i)=>
        labels[i].firstChild.value===preset.id && labels[i].textContent===preset.name)) return;
      choices.replaceChildren();
      if (!cameras.length) choices.textContent='No saved points of view.';
      for (const preset of cameras) {
        const label=document.createElement('label'), check=document.createElement('input');
        check.type='checkbox'; check.name='cameraId'; check.value=preset.id;
        check.checked=ids.includes(preset.id);
        label.append(check,document.createTextNode(preset.name));
        choices.append(label);
      }
    }
    function clearBatch() {
      batch=null;
      for (const url of batchUrls) URL.revokeObjectURL(url);
      batchUrls.clear();
      fields.querySelector('[data-batch-results]')?.replaceChildren();
      const message=fields.querySelector('[data-batch-status]');
      if (message) message.textContent='';
    }
    function addBatchResult(list,point,name,blob,scope) {
      const result=document.createElement('li'), thumbnail=document.createElement('img');
      const caption=document.createElement('div'), title=document.createElement('strong');
      const bounds=document.createElement('small'), save=document.createElement('button');
      const src=URL.createObjectURL(blob);
      batchUrls.add(src);
      thumbnail.src=src; thumbnail.alt=''; thumbnail.width=640; thumbnail.height=360;
      title.textContent=point.name;
      bounds.textContent=scope;
      caption.append(title,bounds);
      save.type='button'; save.textContent='Save PNG…';
      save.setAttribute('aria-label',`Save PNG: ${point.name}`);
      save.addEventListener('click',()=>{
        store.download(name,blob,'image/png');
        status(`Saved ${name}.`);
      });
      result.append(thumbnail,caption,save);
      list.append(result);
    }
    async function generateBatch(project,ids) {
      const selected=new Set(ids), cameras=project.document.cameraPresets.filter(p=>selected.has(p.id));
      if (!cameras.length || batch) return;
      clearBatch();
      const run={};
      batch=run;
      accept.disabled=true;
      const list=fields.querySelector('[data-batch-results]'), message=fields.querySelector('[data-batch-status]');
      let count=0;
      for (const [index,point] of cameras.entries()) {
        message.textContent=`Rendering ${index+1} of ${cameras.length}…`;
        const levelId=levelOf(project.document,point.levelId).id;
        if (!drawOutput(project,640,360,point.camera,levelId)) break;
        const blob=await new Promise(resolve=>image.toBlob(resolve,'image/png'));
        if (batch!==run) return;
        if (!blob) continue;
        const name=`${project.name} - ${index+1} - ${point.name}`.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-')+'.png';
        addBatchResult(list,point,name,blob,describeScope(project,levelId));
        count++;
      }
      batch=null;
      message.textContent=count===cameras.length ? `${count} PNG ${count===1?'preview':'previews'} ready.`
        : `${count} of ${cameras.length} previews could be generated.`;
      accept.disabled=!capability() || !fields.querySelector('[name=cameraId]:checked');
    }
    function hasDisplayedLevel({document:doc,view}) {
      return doc.levels.some(level=>levelInView(level,view.levelId,view.allLevels));
    }
    function hasExportSelection() {
      const {document:doc,view}=active();
      const levels=new Set(displayedLevels(doc,view.levelId,view.allLevels).map(level=>level.id));
      return doc.entities.some(o=>o.type==='furniture' && o.visible!==false && view.selection.includes(o.id) && levels.has(o.levelId));
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const project=active(), panel=project?.view.perspectivePanel;
      if (!panel) return;
      const {kind}=panel;
      const data=new FormData(form);
      if (kind==='batchPhoto') { void generateBatch(project,data.getAll('cameraId')); return; }
      const values=Object.fromEntries(data);
      if (kind==='photo') { savePhoto(project); return; }
      if (kind==='settings') store.commit('Modify 3D view',doc=>Object.assign(doc.appearance,{
        ground:values.ground,sky:values.sky,light:Number(values.light),transparency:Number(values.transparency)}));
      if (kind==='camera') setCamera({mode:panel.values.mode,x:Number(values.x),y:Number(values.y),z:Number(values.z),
        yaw:angle(Number(values.yaw)*rad),pitch:Number(values.pitch)*rad,zoom:Number(values.zoom)/100});
      if (kind==='store') {
        const name=values.name.trim();
        const input=form.elements.namedItem('name');
        if (!name || presets().some(p=>p.name.toLowerCase()===name.toLowerCase())) {
          input.setCustomValidity(name?'Choose a unique view name.':'Enter a view name.'); input.reportValidity();
          input.addEventListener('input',()=>input.setCustomValidity(''),{once:true}); return;
        }
        store.commit('Store point of view',doc=>doc.cameraPresets.push({id:crypto.randomUUID(),name,levelId:project.view.levelId,camera:pose(project)}));
      }
      if (kind==='recall') {
        const point=presets().find(p=>p.id===values.preset);
        if (point) setCamera(point.camera,levelOf(project.document,point.levelId).id);
      }
      if (kind==='remove') store.commit('Delete point of view',doc=>{
        doc.cameraPresets=doc.cameraPresets.filter(p=>p.id!==values.preset);
      });
      if (kind==='obj') {
        if (!hasDisplayedLevel(project)) return;
        const scoped=values.scope==='selection';
        if (scoped && !hasExportSelection()) { status('Select visible furniture before exporting the selection.'); return; }
        // A portable single-token filename works with OBJ readers that split mtllib on spaces.
        const stem=project.name.replace(/[^A-Za-z0-9_.-]+/g,'-').replace(/^[.-]+|[.-]+$/g,'') || 'Room-Plan';
        const objName=`${stem}.obj`, mtlName=`${stem}.mtl`;
        const {obj,mtl}=exportObj(project,scoped,mtlName);
        materialDownload={name:mtlName,mtl};
        store.download(objName,obj,'text/plain');
        fields.querySelector('[data-material]').hidden=false;
        status(`Saved ${objName}. Save the matching MTL to keep its colors.`);
        return;
      }
      closePanel();
    });

    function routeControls() {
      const route=points(), count=route.length, slider=form.elements.namedItem('scrub');
      fields.querySelector('[data-route-count]').textContent=`${count} ${count===1?'point':'points'}`;
      fields.querySelector('[data-action=pop]').disabled=!count;
      fields.querySelector('[data-action=play]').disabled=count<2;
      slider.max=Math.max(0,count-1); slider.disabled=count<2;
      showRoute(Number(slider.value));
    }
    function showRoute(index) {
      const project=active(), route=points();
      const a=route[Math.floor(index)], b=route[Math.ceil(index)], fraction=index%1;
      const level=a ? levelOf(project.document,a.levelId).id : project.view.levelId;
      let p=a?.camera ?? pose(project);
      if (a && b && a.levelId===b.levelId && p.mode===b.camera.mode && fraction) {
        const next=b.camera, lerp=key=>p[key]+(next[key]-p[key])*fraction;
        p={mode:p.mode,x:lerp('x'),y:lerp('y'),z:lerp('z'),pitch:lerp('pitch'),zoom:lerp('zoom'),
          yaw:angle(p.yaw+angle(next.yaw-p.yaw)*fraction)};
      }
      const target=fields.querySelector('[data-thumb]');
      if (!target) return;
      drawOutput(project,320,180,p,level,target);
      const note=fields.querySelector('[data-route-note]');
      const message=a && !project.view.allLevels && levelOf(project.document,level).visible===false
        ? 'No geometry: this route point is on a hidden level.' : '';
      if (note.textContent!==message) note.textContent=message;
    }
    function stopPlayback() {
      if (timer) cancelAnimationFrame(timer);
      timer=0; playing=false;
      const play=fields.querySelector('[data-action=play]');
      if (play) play.textContent='Play';
    }
    function playRoute() {
      if (playing) { stopPlayback(); return; }
      if (points().length<2) return;
      const slider=form.elements.namedItem('scrub'), end=Number(slider.max), project=active().id;
      const initial=Number(slider.value)<end?Number(slider.value):0, start=performance.now();
      playing=true; fields.querySelector('[data-action=play]').textContent='Pause';
      const tick=time=>{
        if (active()?.id!==project || active().view.perspectivePanel?.kind!=='route') { stopPlayback(); return; }
        const index=Math.min(end,initial+(time-start)/1500);
        slider.value=index; showRoute(index);
        if (index<end) timer=requestAnimationFrame(tick); else stopPlayback();
      };
      timer=requestAnimationFrame(tick);
    }

    function setLevelScope(allLevels) {
      store.changeView(v=>{v.allLevels=allLevels;});
      resumeDraftFocus?.();
    }

    const actions={
      aerial:()=>setMode('aerial'),visit:()=>setMode('visit'),reset:()=>setCamera(pose(active(),active().view.camera.mode,true)),
      move:()=>store.changeView(v=>{v.camera.editing=v.camera.editing===false;}), edit:editItem,
      allLevels:()=>setLevelScope(true), selectedLevel:()=>setLevelScope(false),
      up:()=>navigate(0),right:()=>navigate(1),down:()=>navigate(2),left:()=>navigate(3),
      ...Object.fromEntries(Object.keys(panelTitle).map(name=>[name,()=>showPanel(name)])),
      presets:()=>showPanel(presets().length?'recall':'store'),
      close:closePanel,
      downloadMtl:()=>{
        if (!materialDownload) return;
        const {name,mtl}=materialDownload;
        store.download(name,mtl,'text/plain');
        status(`Saved ${name}. Keep it next to the OBJ file.`);
      },
      capture:()=>{
        stopPlayback();
        const project=active(), point={levelId:project.view.levelId,camera:pose(project)};
        store.changeView(v=>{v.cameraRoute=[...points(),point];});
        const slider=form.elements.namedItem('scrub'); slider.value=slider.max; showRoute(Number(slider.value));
      },
      pop:()=>{stopPlayback();store.changeView(v=>{v.cameraRoute=points().slice(0,-1);});},play:playRoute
    };
    viewport.addEventListener('click',event=>{
      const name=event.target.closest('[data-action]')?.dataset.action;
      if (name && actions[name]) actions[name]();
    });
    for (const name of ['aerial','visit','reset','camera','settings','store','presets','recall','remove',
      'allLevels','selectedLevel','photo','batchPhoto','route','obj','move','edit']) {
      const enabled=name==='move' ? ()=>capability() && store.preferences().editIn3d
        : name==='edit' ? ()=>Boolean(selectedItem())
        : ['recall','remove','batchPhoto'].includes(name) ? ()=>capability() && presets().length>0
        : name==='obj' ? ()=>Boolean(active() && hasDisplayedLevel(active())) : capability;
      register(`view.${name}`,actions[name],enabled);
    }
    render();
    return {
      render,describeScope,
      contextTarget(event) {
        if (event.target!==canvas || !isEditing() || !syncFrame()) return null;
        const touched=editableHit(event);
        if (!touched) return null;
        const ids=active().view.selection, id=touched.entity.id;
        if (!touched.members.every(item=>ids.includes(item.id))) select(touched);
        else if (ids.at(-1)!==id) store.changeView(v=>{v.selection=[...ids.filter(item=>item!==id),id];});
        return touched.entity.id;
      },
      printSource(project=active()) {
        return project && drawOutput(project,1000,650) ? image.toDataURL('image/png') : null;
      }
    };
  }

  return {mount};
})();
