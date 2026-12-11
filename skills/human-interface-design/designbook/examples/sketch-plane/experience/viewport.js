(() => {
  'use strict';
  const geometry = window.SketchGeometry;
  const model = window.SketchModel;
  const modeling = window.SketchModeling;
  const origin = [0,0,18];
  const styles = {'realistic':'Realistic (Fast)',conceptual:'Conceptual',gray:'Shades of Gray',wire:'2D Wireframe'};
  const color = (rgb, shade) => `rgb(${rgb.map(v => Math.round(v*shade)).join(' ')})`;
  const path = points => `M${points.map(point=>point.map(v=>v.toFixed(2)).join(',')).join('L')}Z`;
  const xyzLine = (a,b) => `x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"`;
  const mm = n => `${n} mm`;
  const byId = id => document.getElementById(id);

  function mount({getDrawing,getData,onSelect,onPoint,onPlacement,onGesture,onDistancePreview,onDistanceCommit,onCoordinates,onVisualStyle}) {
    const stage=byId('stage'), viewport=byId('viewport'), cube=byId('cube');
    const coordinates=globalThis.HID.spatial.coordinateViewport(viewport);
    const picker=byId('entity-picker'), rail=byId('select-entity');
    let size={width:0,height:0}, gesture, suppressClick=false, project, basis, currentScale, center;
    let distanceAnchor = null;
    let items=[];
    let pickerKey='';
    for (const [name,[,,title]] of Object.entries(geometry.views)) {
      byId('named-views').append(menuChoice(title, () => aim(name), 'view-options'));
    }
    for (const [name,title] of Object.entries(styles)) {
      byId('named-styles').append(menuChoice(title, () => onVisualStyle(name), 'style-options'));
    }
    function menuChoice(label, action, details) {
      const button = document.createElement('button');
      button.textContent=label;
      button.onclick=()=>{action(); byId(details).open=false; byId(details).firstElementChild.focus();};
      return button;
    }
    function draw(measure=false) {
      const drawing=getDrawing();
      if (measure) size={width:stage.clientWidth,height:stage.clientHeight};
      const {width:w,height:h}=size;
      if (!drawing || !w || !h) return;
      const {view,command,kind}=drawing;
      if (command.phase!=='amount' || distanceAnchor?.command!==command) distanceAnchor=null;
      const data=getData();
      basis=geometry.camera(view.yaw,view.pitch);
      const width=kind==='assembly'?185:157;
      currentScale=Math.min(w/width,h/(kind==='assembly'?164:128),5.0)*view.zoom;
      center=[w*.50+view.panX,h*.51+view.panY];
      project=modeling.project(basis,center,currentScale,origin,view.perspective);
      const wire=view.visualStyle==='wire';
      const preview=data!==drawing.data;
      const faces=model.solids(data,kind);
      if (data.planarSurface) {
        faces.push({id:'planar-surface',label:'Planar surface',layer:'SURFACE',vertices:geometry.footprint(0)});
      }
      const eyeHeight=modeling.eyeHeight(basis,origin,view.perspective);
      const allFaces=modeling.orient(faces,basis,origin,view.perspective);
      const visibleFaces=allFaces.filter(face=>face.facing || face.id==='planar-surface'&&eyeHeight<-.001);
      const facingUp=visibleFaces.some(face=>face.id==='plate'), points=pointEntries(data,kind);
      const faceList=wire?allFaces:visibleFaces;
      const hittable=new Set(visibleFaces.map(face=>face.id));
      const stack={FIXTURE:0,SURFACE:1,SOLID:2};
      const above=Math.sign(eyeHeight);
      faceList.sort((a,b)=>(stack[a.layer]-stack[b.layer])*above || depth(a)-depth(b));
      const amber=view.visualStyle==='conceptual';
      const meshLevel=view.meshLevel;
      const showMesh=meshLevel===0 || meshLevel===1 || meshLevel===2;
      let triangleCount=0;
      const sectionZ=Number.isFinite(view.sectionZ)?view.sectionZ:null;
      let sectionIntersects=false;
      let svg='';
      if (view.grid) {
        svg+='<g class="grid-line">';
        for (let n=-210;n<=210;n+=10) {
          const ink=n===0?null:n%50===0?'#434951':'#333942';
          svg+=`<line ${xyzLine(project([n,-210,0]),project([n,210,0]))} stroke="${ink??'#486455'}"/><line ${xyzLine(project([-210,n,0]),project([210,n,0]))} stroke="${ink??'#69494c'}"/>`;
        }
        svg+='</g>';
      }
      for (const face of faceList) {
        const top=face.id==='top', plate=face.layer==='FIXTURE';
        const selected=view.selection===face.id || command.target===face.id;
        const rgb=selected?[104,170,196]:face.layer==='SURFACE'?[105,165,167]:plate?[105,127,147]:amber?(top?[210,181,120]:[174,153,116]):view.visualStyle==='gray'?[196,202,209]:(top?[176,188,200]:[151,163,177]);
        const light=modeling.shade(face.normal,view.light);
        let fill=color(rgb,light);
        if (!wire && view.visualStyle==='realistic') {
          const id=`finish-${face.id}`;
          svg+=`<defs><linearGradient id="${id}" x2="25%" y2="100%"><stop stop-color="${color(rgb,light*1.13)}"/><stop offset="1" stop-color="${color(rgb,light*.86)}"/></linearGradient></defs>`;
          fill=`url(#${id})`;
        }
        let d=path(face.vertices.map(project));
        if (face.id==='plate' && facingUp) d+=model.rings(data,kind).map(ring=>path(ring.map(project))).join('');
        svg+=`<path data-face="${face.id}" data-layer="${face.layer}" data-z-max="${Math.max(...face.vertices.map(p=>p[2]))}" class="face${selected?' selected':''}${command.target===face.id?' target':''}"${face.id==='planar-surface'?' data-object="planar-surface"':''} d="${d}" fill="${wire?'transparent':fill}" fill-rule="evenodd"${hittable.has(face.id)?'':' pointer-events="none"'}><title>${face.label}</title></path>`;
        if (showMesh && face.layer==='SOLID') {
          const triangles=modeling.triangles(face.vertices,meshLevel);
          triangleCount+=triangles.length;
          const edges=view.meshEdges!==false;
          svg+=`<path data-mesh-face="${face.id}" data-triangles="${triangles.length}" pointer-events="none" d="${triangles.map(triangle=>path(triangle.map(project))).join('')}" ${edges?'fill="none" stroke="#91c6db" stroke-width=".7" opacity=".72"':`fill="${fill}"`}/>`;
        }
      }
      const profileTarget=!drawing.data.solid && data.layers.PROFILE.visible && Math.abs(eyeHeight)>.001;
      if (data.layers.PROFILE.visible) {
        const active=view.selection==='profile'||command.target==='profile';
        svg+=`<path class="profile-line" ${profileTarget?'data-face="profile" data-layer="PROFILE" style="pointer-events:fill;cursor:crosshair"':''} d="${path(geometry.footprint(0).map(project))}" stroke="${active?'#b8eeff':'#84cbac'}" stroke-width="${active?2:1.2}" fill="${profileTarget&&!data.solid?'#84cbac19':'none'}" stroke-dasharray="5 4"><title>Closed source profile</title></path>`;
      }
      if (data.layers.FIXTURE.visible && facingUp) {
        svg+='<g class="center-lines" stroke="#9aa9ba" fill="none">';
        for (const ring of model.rings(data,kind)) svg+=`<path d="${path(ring.map(project))}"/>`;
        for (const [,point] of points.filter(([id])=>id.startsWith('bore'))) {
          const [x,y]=project(point);
          svg+=`<path d="M${x-7} ${y}h14 M${x} ${y-7}v14" stroke-dasharray="3 2"/>`;
        }
        svg+='</g>';
      }
      if (sectionZ!==null) {
        const outline=modeling.cutAt(allFaces,sectionZ);
        sectionIntersects=outline.length>2;
        const plane=[[-68,-54],[68,-54],[68,54],[-68,54]].map(([x,y])=>project([x,y,sectionZ]));
        const region=path(plane);
        const area=Math.abs(plane.reduce((sum,[x,y],i)=>{
          const [u,v]=plane[(i+1)%plane.length]; return sum+x*v-y*u;
        },0));
        svg+=`<g data-section-z="${+sectionZ.toFixed(3)}" data-section-intersects="${sectionIntersects}" pointer-events="none"><path class="section-plane" d="${region}" fill="#61a5bc24" stroke="#8ac1d4" stroke-dasharray="5 4"/>`;
        if (sectionIntersects) svg+=`<path class="section-outline" d="${path(outline.map(project))}" fill="#f0b95d24" stroke="#ffce81" stroke-width="2.2"/>`;
        if (area>1) svg+=`<text x="${plane[2][0]}" y="${plane[2][1]-5}" text-anchor="${plane[2][0]>w/2?'end':'start'}" fill="#ffd798" font-size="11">Z ${mm(+sectionZ.toFixed(3))}</text>`;
        svg+='</g>';
      }
      if (data.extractedVertices?.length>1) {
        const contours=[data.extractedVertices,...(data.extractedContours??[])];
        const source=data.extractedFace?.replace(/[^a-z0-9-]/gi,'')??'';
        svg+=`<path data-extracted-face="${source}" pointer-events="none" d="${contours.map(line=>path(line.map(project))).join('')}" fill="none" stroke="#e3a8fb" stroke-width="2" stroke-dasharray="6 3"><title>Extracted edges</title></path>`;
      }
      if (data.layers.DIMENSIONS.visible) {
        for (const {type,placement} of data.dimensions) svg+=dim(data,type,placement);
        const inspectTop=view.selection==='top' && hittable.has('top') && !command.name;
        if (!data.dimensions.some(d=>d.type==='height') && data.solid && (inspectTop || view.measure || command.name==='PRESSPULL' && command.phase==='amount')) svg+=dim(data,'height',15);
        if (command.phase==='placement' && command.dimension) svg+=dim(data,command.dimension,command.previewPlacement??15);
      }
      if (view.ucs) {
        const x=32,y=h-36, axis=geometry.projection(basis,x,y,22);
        svg+='<g class="ucs">';
        for (const [coord,label,ink] of [[[1,0,0],'X','#ea8994'],[[0,1,0],'Y','#8bccad'],[[0,0,1],'Z','#95b8f0']]) {
          const p=axis(coord);
          if (Math.hypot(p[0]-x,p[1]-y)>5) svg+=`<line ${xyzLine([x,y],p)} stroke="${ink}" stroke-width="2"/><text x="${p[0]+2}" y="${p[1]-2}" fill="${ink}">${label}</text>`;
        }
        svg+='</g>';
      }
      const takePoint=['point1','point2','placement'].includes(command.phase);
      if (takePoint) for (const [id,point,label] of points) {
        const [x,y]=project(point);
        svg+=`<circle class="point-target${command.point===id?' selected':''}" data-point="${id}" cx="${x}" cy="${y}" r="8"><title>${label}</title></circle>`;
      }
      stage.dataset.gesture=view.gesture??'';
      viewport.setAttribute('viewBox',`0 0 ${w} ${h}`);
      viewport.dataset.camera=[view.yaw,view.pitch,view.zoom,view.panX,view.panY].join(',');
      viewport.dataset.height=model.rise(data);
      viewport.dataset.committedHeight=model.rise(drawing.data);
      viewport.dataset.triangleCount=triangleCount;
      viewport.dataset.projection=view.perspective?'perspective':'orthographic';
      viewport.dataset.light=view.light??'front';
      viewport.innerHTML=svg;
      renderCube(view);
      byId('view-label').textContent=`[${geometry.views[view.preset]?.[2]??'Custom View'}]`;
      byId('style-label').textContent=`[${styles[view.visualStyle]}]`;
      const selection=hittable.has(view.selection)?faceList.find(f=>f.id===view.selection):profileTarget&&view.selection==='profile'?{label:'Closed source profile',layer:'PROFILE'}:null;
      byId('selection').textContent=selection?`${selection.label} · ${selection.layer}`:view.selection&&!takePoint?'Selection occluded':'';
      const height=model.rise(data);
      const change=preview&&drawing.data.solid ? +(height-model.rise(drawing.data)).toFixed(3) : null;
      byId('height-readout').textContent=preview
        ? `Preview height: ${mm(height)}${change===null?'':` · ${change>=0?'+':''}${mm(change)}`}`
        : [
          view.measure&&data.solid ? `Height: ${mm(height)}` : '',
          sectionZ!==null ? `Section Z: ${mm(+sectionZ.toFixed(3))}${sectionIntersects?'':' (no intersection)'}` : '',
          showMesh ? `${triangleCount} triangles shown` : '',
        ].filter(Boolean).join(' · ');
      items=takePoint?points.map(([id,,label])=>[id,label]):visibleFaces.map(({id,label})=>[id,label]);
      if (!takePoint && profileTarget) items.push(['profile','Closed source profile']);
      const key=items.map(([id])=>id).join(',');
      if (key!==pickerKey) {
        picker.replaceChildren(...items.map(([id,label])=>new Option(label,id)));
        pickerKey=key;
      }
      if (items.some(([id])=>id===view.selection)) picker.value=view.selection;
      rail.hidden=!takePoint&&!view.accessPicker&&!(command.phase==='target');
      byId('entity-label').textContent=takePoint?'Snap point':'Visible face';
      rail.querySelector('[data-action=offset]').hidden=command.name!=='PRESSPULL'||command.phase!=='target';
      return {triangleCount,sectionZ,sectionIntersects};
    }
    function depth(face) {
      return face.vertices.reduce((sum,p)=>sum+geometry.dot(p,basis.eye),0)/face.vertices.length;
    }
    function pointEntries(data,kind) {
      const inputs=[];
      if (data.solid && data.layers.SOLID.visible) {
        const [low,high]=model.dimension(data,'height').endpoints;
        const [left,right]=model.dimension(data,'width').endpoints;
        inputs.push(['height-low',low,'Base corner'],['height-high',high,'Top corner'],['width-left',left,'Left base edge'],['width-right',right,'Right base edge']);
      }
      if (kind==='assembly' && data.layers.FIXTURE.visible) {
        const [left,right]=model.dimension(data,'pitch').endpoints;
        inputs.push(['bore-left',left,'Left bore center'],['bore-right',right,'Right bore center']);
      }
      return inputs;
    }
    function dim(data,type,placement) {
      const {value,a,b,p,q}=model.dimensionPoints(data,type,placement*currentScale,project);
      if (Math.hypot(q[0]-p[0],q[1]-p[1])<4) return '';
      const x=(p[0]+q[0])/2+3, y=(p[1]+q[1])/2-5;
      return `<g class="model-dimension dimension" data-dimension="${type}" data-value="${value}" fill="#dbecf8"><path d="M${a}L${p}L${q}L${b}" fill="none" stroke="#b5d6e8"/><circle cx="${p[0]}" cy="${p[1]}" r="2"/><circle cx="${q[0]}" cy="${q[1]}" r="2"/><text x="${x}" y="${y}" text-anchor="middle">${mm(value)}</text></g>`;
    }
    function renderCube(view) {
      const to=geometry.projection(basis,60,51,21);
      let svg='<ellipse class="compass" cx="60" cy="73" rx="47" ry="19" fill="none" stroke="#56636a" stroke-width="4"/>';
      for (const [label,angle] of [['N',180],['E',90],['S',0],['W',270]]) {
        const a=(angle-view.yaw)*Math.PI/180;
        svg+=`<text class="compass" x="${60+46*Math.sin(a)}" y="${75+16*Math.cos(a)}" fill="#d0d8df" text-anchor="middle">${label}</text>`;
      }
      const edges = new Map(), corners = new Map();
      for (const face of geometry.visible(geometry.cube(),basis)) {
        const poly=face.vertices.map(to), xy=poly.reduce(([x,y],[u,v])=>[x+u/4,y+v/4],[0,0]);
        svg+=`<path data-view="${face.id}" d="${path(poly)}" fill="${color([215,220,225],.68+.32*Math.max(0,geometry.dot(face.normal,[-.3,-.55,.74])))}" stroke="#69737d" stroke-width=".8"><title>${face.label}</title></path><text class="cube-label" x="${xy[0]}" y="${xy[1]+3}" fill="#26323c" text-anchor="middle">${face.label}</text>`;
        for (let i=0; i<poly.length; i++) {
          const a=face.vertices[i], b=face.vertices[(i+1)%poly.length];
          const midpoint=a.map((v,j)=>(v+b[j])/2);
          edges.set(midpoint.join(','), [to(a),to(b),midpoint]);
          corners.set(a.join(','), [to(a),a]);
        }
      }
      for (const [a,b,dir] of edges.values()) {
        svg+=`<line data-cube-direction="${dir}" ${xyzLine(a,b)} stroke="#87929c" stroke-width="3"><title>Edge view</title></line>`;
      }
      for (const [[x,y],dir] of corners.values()) {
        svg+=`<circle data-cube-direction="${dir}" cx="${x}" cy="${y}" r="4" fill="#aab4bd" stroke="#70808a" stroke-width=".7"><title>Corner view</title></circle>`;
      }
      cube.innerHTML=svg;
    }
    function aimCube([x,y,z]) {
      if (x&&y&&z>0) {
        aim(y<0 ? x<0?'sw':'se' : x<0?'nw':'ne');
        return;
      }
      const view=getDrawing().view;
      const yaw=Math.atan2(x,-y)*180/Math.PI;
      const pitch=Math.atan2(z,Math.hypot(x,y))*180/Math.PI;
      Object.assign(view,{yaw,pitch,preset:''});
      draw();
    }
    function aim(preset) {
      const view=getDrawing().view, [yaw,pitch]=geometry.views[preset];
      Object.assign(view,{yaw,pitch,preset}); draw();
    }
    function rotate(dx,dy) {
      const view=getDrawing().view;
      view.yaw=((view.yaw+dx+540)%360)-180;
      view.pitch=Math.max(-90,Math.min(90,view.pitch+dy));
      view.preset=''; draw();
    }
    function fit() { Object.assign(getDrawing().view,{zoom:1,panX:0,panY:0}); draw(); }
    function endGesture() {
      if (!gesture) return;
      const {surface,id,moved}=gesture;
      gesture=null;
      if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
      stage.classList.remove('dragging');
      suppressClick=moved;
    }
    for (const surface of [viewport,cube]) {
      surface.addEventListener('pointerdown',event=>{
        suppressClick=false;
        const mode=getDrawing()?.view.gesture;
        if (!gesture&&(surface===cube||event.button===1||event.button===2&&!event.ctrlKey||event.button===0&&mode)) {
          gesture={surface,id:event.pointerId,motion:coordinates.begin(event,{space:'client',min:4}),mode:surface===cube?'orbit':event.button===1?'pan':mode||'orbit',moved:false};
        }
      });
      surface.addEventListener('pointermove',event=>{
        if (!gesture?.motion.matches(event)||surface!==gesture.surface) return;
        if (!gesture.moved) {
          if (!gesture.motion.crossed(event)) return;
          surface.setPointerCapture(event.pointerId); stage.classList.add('dragging');
          gesture.moved=true;
        }
        const [dx,dy]=gesture.motion.step(event);
        if (gesture.mode==='pan') { const view=getDrawing().view; view.panX+=dx; view.panY+=dy; draw(); }
        else rotate(dx*.54,dy*.50);
      });
      surface.addEventListener('lostpointercapture',endGesture);
    }
    for (const event of ['pointerup','pointercancel']) addEventListener(event,e=>{if (gesture?.id===e.pointerId) endGesture();});
    function selectGeometry(event, offset) {
      const drawing=getDrawing();
      if (!drawing) return;
      const id=event.target.closest('[data-face]')?.dataset.face??'';
      if (drawing.command.phase==='target' && !id) return;
      const phase=drawing.command.phase;
      onSelect(id,offset);
      if (phase==='target' && drawing.command.phase==='amount') setDistanceAnchor(event,drawing.command);
    }
    viewport.onclick=event=>{
      if (suppressClick || !getDrawing()) return;
      const command=getDrawing().command;
      if (command.phase==='amount') {
        const value=pointerDistance(event);
        if (value!==null) onDistanceCommit(value);
        return;
      }
      if (command.phase==='placement') { onPlacement(placement(event)); return; }
      const point=event.target.closest('[data-point]')?.dataset.point;
      if (point) onPoint(point);
      else selectGeometry(event,event.ctrlKey);
    };
    viewport.oncontextmenu=event=>{
      event.preventDefault();
      if (event.ctrlKey&&!suppressClick&&getDrawing()?.command.phase==='target') selectGeometry(event,true);
    };
    function projectedHeight() {
      const {data,command}=getDrawing();
      const height=['create','box'].includes(command.operation)?0:model.rise(data);
      return project([0,0,height])[1]-project([0,0,height+1])[1];
    }
    function setDistanceAnchor(event, command) {
      distanceAnchor={command,y:event.clientY,pxPerMm:projectedHeight(),moved:false};
    }
    function pointerDistance(event) {
      const drawing=getDrawing(), pxPerMm=projectedHeight();
      if (pxPerMm<.15) return null;
      if (!distanceAnchor || distanceAnchor.pxPerMm!==pxPerMm) {
        setDistanceAnchor(event,drawing.command);
        return null;
      }
      const dy=distanceAnchor.y-event.clientY;
      if (!distanceAnchor.moved && Math.abs(dy)<2) return null;
      distanceAnchor.moved=true;
      const {min,max}=model.distanceRange(drawing.data,drawing.command.operation);
      return Math.max(min, Math.min(max, +(dy/pxPerMm).toFixed(3)));
    }
    function placement(event) {
      const drawing=getDrawing(), type=drawing.command.dimension;
      if (!type) return 15;
      const source=model.dimension(getData(),type).endpoints[0];
      const [x,y]=project(source), [left,top]=coordinates.point(event,{space:'element'});
      const delta=(type==='height'?left-x:top-y)/currentScale;
      return Math.max(-190,Math.min(190,Math.round(delta)));
    }
    viewport.onpointermove=event=>{
      if (gesture||!project||!getDrawing()) return;
      const {command}=getDrawing();
      if (command.phase==='amount') onDistancePreview(pointerDistance(event));
      if (command.phase==='placement') { command.previewPlacement=placement(event); draw(); }
      const [left,top]=coordinates.point(event,{space:'element'});
      const u=(left-center[0])/currentScale, v=(center[1]-top)/currentScale;
      const point=modeling.pointOnPlane(basis,u,v,origin,getDrawing().view.perspective);
      onCoordinates(point?`${point[0].toFixed(3)}, ${point[1].toFixed(3)}, 0.000`:'—, —, —');
    };
    viewport.addEventListener('wheel',event=>{
      event.preventDefault();
      const view=getDrawing().view;
      view.zoom=Math.max(.35,Math.min(3.5,view.zoom*Math.exp(-event.deltaY*.0013))); draw();
    },{passive:false});
    viewport.onkeydown=event=>{
      const turn={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[event.key];
      if (turn) { event.preventDefault(); rotate(...turn); }
    };
    cube.onclick=event=>{
      if (suppressClick || !getDrawing()) return;
      const target=event.target.closest('[data-view], [data-cube-direction]');
      if (target?.dataset.view) aim(target.dataset.view);
      else if (target) aimCube(target.dataset.cubeDirection.split(',').map(Number));
    };
    byId('home-view').onclick=()=>{aim('sw');fit();};
    byId('orbit-left').onclick=()=>rotate(-15,0);
    byId('orbit-right').onclick=()=>rotate(15,0);
    new ResizeObserver(([entry])=>{size=entry.contentRect;draw();}).observe(stage);
    return {draw,aim,fit,endGesture,pick(offset=false) {
      if (!picker.value) return;
      const command=getDrawing().command;
      if (['point1','point2'].includes(command.phase)) onPoint(picker.value);
      else if (command.phase==='placement') onPlacement(command.previewPlacement??15);
      else onSelect(picker.value,offset);
    }, gesture(mode) { endGesture(); onGesture(mode); draw(); }};
  }
  window.SketchViewport={mount};
})();
