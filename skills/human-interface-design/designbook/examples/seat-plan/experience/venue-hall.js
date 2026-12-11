window.createVenueHall = physicalSeats => {
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>scale(a,1/(Math.hypot(...a)||1));
  const lamp=unit([-.45,.86,.25]), stageAim=[0,1.28,-8.1];
  const floorSpecs={
    'main-floor':{w:9.8,start:-5.45,depth:10.6,height:0,rise:.86,arc:1.8},
    'box-level':{w:10.8,start:-4.6,depth:2.5,height:2.52,rise:.72,arc:1.9},
    'lower-balcony':{w:11.45,start:5.7,depth:4.35,height:4.4,rise:1.37,arc:4.5},
    'upper-balcony':{w:12.05,start:9.7,depth:4,height:7.05,rise:1.41,arc:4.8},
    'gallery':{w:12.4,start:13.45,depth:3.3,height:9.62,rise:1.45,arc:4.6},
    'terrace':{w:10.05,start:-11.8,depth:2.6,height:2.97,rise:.75,arc:2.4,reverse:true}
  };
  const layout=(id,u,v)=>{
    const f=floorSpecs[id], a=(u*2-1);
    if(id==='box-level'){
      const angle=a*1.57,r=f.w+v*f.depth;
      return [r*Math.sin(angle),f.height+f.rise*v,f.start+r*.92*Math.cos(angle)];
    }
    return [f.w*a,f.height+f.rise*v,f.start+(f.reverse?-1:1)*f.depth*v-f.arc*a*a];
  };
  const eyePosition=seat=>{
    const p=layout(seat.sectionId,seat.position.x,seat.position.y);
    const ahead=unit([stageAim[0]-p[0],0,stageAim[2]-p[2]]);
    return add(add(p,scale(ahead,.17)),[0,seat.kind==='wheelchair'?1.04:1.22,0]);
  };
  const marker=seat=>add(layout(seat.sectionId,seat.position.x,seat.position.y),[0,.82,.05]);
  const sections={
    'main-floor':[-1,1,-1.9], 'box-level':[-10.5,3.2,1.0], 'lower-balcony':[4.1,5.8,7.4],
    'upper-balcony':[2.2,8.5,11.3], 'gallery':[0,11.3,15.4], 'terrace':[3.4,4.2,-12.6]
  };
  const buffers=new Map(), shades=new Map();
  let layer='structure';
  function face(a,b,c,hex){
    if(!shades.has(hex))shades.set(hex,[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255));
    if(!buffers.has(layer))buffers.set(layer,[]);
    const normal=unit(cross(sub(b,a),sub(c,a))), shade=.60+.44*Math.abs(dot(normal,lamp));
    const [r,g,blue]=shades.get(hex), out=buffers.get(layer);
    for(const p of [a,b,c]){
      const radius=p[0]**2+(p[2]+8)**2;
      const spot=.38/(1+radius*.024);
      const light=shade*(.75+spot);
      out.push(...p,r*light,g*light*(.92+spot*.2),blue*light*(.87+spot*.28));
    }
  }
  function surface(points,color){for(let i=1;i<points.length-1;i++)face(points[0],points[i],points[i+1],color)}
  function strip(a,b,count,color){for(let i=0;i<count;i++)surface([a(i/count),a((i+1)/count),b((i+1)/count),b(i/count)],color)}
  function prism(base,h,top,side=top){
    const lid=base.map(p=>add(p,[0,h,0]));surface(lid,top);
    for(let i=0;i<base.length;i++){const j=(i+1)%base.length;surface([base[i],base[j],lid[j],lid[i]],side)}
  }
  function box([x,y,z],w,h,d,top,side=top){
    prism([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],h,top,side);
  }
  function beam(a,b,r,color){
    const n=unit(sub(b,a)), s=unit(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])), t=scale(cross(n,s),r), u=scale(s,r);
    const edge=p=>[add(p,add(u,t)),add(p,sub(u,t)),sub(p,add(u,t)),add(p,sub(t,u))], l=edge(a),q=edge(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;surface([l[i],l[j],q[j],q[i]],color)}
    surface(q,color);
  }
  function chair(p, yaw, width, color, kind){
    const c=Math.cos(yaw),s=Math.sin(yaw), at=(x,y,z)=>add(p,[x*c+z*s,y,z*c-x*s]);
    if(kind==='wheelchair'){
      const [x,y,z]=p;box([x,y+.022,z],width*1.02,.011,.73,'50606a');
      for(const u of [-1,1])beam([x+u*width*.48,y+.042,z-.32],[x+u*width*.48,y+.042,z+.32],.014,'aec3cf');
      return;
    }
    const w=width*.46;
    prism([at(-w,.27,-.23),at(w,.27,-.23),at(w,.27,.14),at(-w,.27,.14)],.11,color,'331215');
    const lo=[at(-w,.33,.12),at(w,.33,.12),at(w,.33,.23),at(-w,.33,.23)];
    const hi=[at(-w,.75,.17),at(w,.75,.17),at(w,.75,.28),at(-w,.75,.28)];
    surface(hi,'93464a');
    for(let i=0;i<4;i++){const j=(i+1)%4;surface([lo[i],lo[j],hi[j],hi[i]],i===0?color:'37201f')}
    for(const x of [-w-.024,w+.024]){
      beam(at(x,.025,.14),at(x,.48,.14),.021,'30201d');
      beam(at(x,.46,-.22),at(x,.46,.17),.025,kind==='swing-arm'?'937253':'5e4b3d');
    }
  }
  const cloth=['701b22','801e25','671921','741b20','642328'];
  function curvedTier(id){
    const f=floorSpecs[id], count=id==='main-floor'?8:id==='terrace'?3:5;
    for(let i=0;i<count;i++){
      const floor=(u,t)=>{const [x,y,z]=layout(id,u,t);return [x,y-f.rise*(t-i/count),z]};
      const a=u=>floor(u,i/count-.06), b=u=>floor(u,(i+1)/count);
      strip(a,b,48,cloth[i%cloth.length]);strip(a,u=>add(a(u),[0,-f.rise/count-.055,0]),48,'511618');
      strip(u=>add(a(u),[0,.005,.025]),u=>add(a(u),[0,.005,.085]),48,'9c4a45');
    }
    if(id==='main-floor'||id==='terrace')return;
    const rim=(u,y,z)=>add(layout(id,u,-.07),[0,y,z]);
    strip(u=>rim(u,-.76,-.04),u=>rim(u,.56,-.04),48,'b38f71');
    for(const [h,color] of [[-.62,'dfc3a4'],[.36,'7d2928'],[.48,'9c3632']])strip(u=>rim(u,h,-.075),u=>rim(u,h+.12,-.09),48,color);
    strip(u=>rim(u,.56,-.085),u=>rim(u,.56,.086),48,'8f302b');
    for(let i=0;i<48;i++)beam(rim(i/48,.64,-.04),rim((i+1)/48,.64,-.04),.018,'342622');
    for(let i=0;i<=19;i++)beam(rim(i/19,.54,-.04),rim(i/19,.65,-.04),.013,'352721');
  }
  function boxLevel(){
    // Three separated fan-shaped boxes. Low dividers radiate from the same point as the seats.
    for(const [start,end] of [[0,4/14],[5/14,9/14],[10/14,1]]){
      const u=t=>start+(end-start)*t, at=(t,v)=>layout('box-level',u(t),v);
      for(let r=0;r<3;r++){
        const a=t=>at(t,r/3), b=t=>add(at(t,(r+1)/3),[0,-.24,0]);
        strip(a,b,14,cloth[r]);strip(a,t=>add(a(t),[0,-.33,0]),14,'af8c72');
      }
      for(const t of [0,1])strip(v=>at(t,v),v=>add(at(t,v),[0,.66,0]),6,'b99a7e');
      strip(t=>at(t,0),t=>add(at(t,0),[0,.55,0]),14,'ba9879');
      for(let i=0;i<14;i++)beam(add(at(i/14,0),[0,.57,0]),add(at((i+1)/14,0),[0,.57,0]),.039,'dec5a8');
    }
  }
  for(const id of Object.keys(floorSpecs)){
    layer=id;
    if(id==='box-level')boxLevel();
    else curvedTier(id);
    const seats=physicalSeats.filter(s=>s.sectionId===id);
    for(const [i,seat] of seats.entries()){
      const p=layout(id,seat.position.x,seat.position.y);
      const neighbor=seat.adjacent.map(id=>seats.find(s=>s.id===id)).find(Boolean);
      const w=neighbor?Math.min(.58,Math.hypot(...sub(p,layout(id,neighbor.position.x,neighbor.position.y)))*.86):.56;
      chair(p,Math.atan2(p[0],p[2]+8),Math.max(.3,w),cloth[i%cloth.length],seat.kind);
    }
  }
  layer='aisle';
  // A thin aisle return crosses the D14 ray near the front of the balcony. D15 has its own eye, not an alternate image.
  const railSeat=physicalSeats.find(s=>s.sectionId==='lower-balcony'&&s.row==='D'&&String(s.number)==='14');
  if(railSeat){
    const eye=eyePosition(railSeat), ray=add(eye,scale(sub(stageAim,eye),.19));
    const low=add(ray,[-.18,-.28,-.16]), high=add(ray,[.12,.17,.17]);
    beam(low,high,.012,'332720');
    for(const p of [low,high])beam([p[0],Math.min(p[1]-.18,4.45),p[2]],p,.009,'382a24');
  }
  layer='structure';
  for(const [i,inset] of [0,1.95,3.16,4.24].entries()){
    const w=10.09-inset*.43,h=.48+i*.27, z=x=>-4.7-2.7*(x/10.1)**2-inset;
    for(let l=0;l<53;l++){
      const x=-w+2*w*l/53,u=-w+2*w*(l+1)/53;
      const front=[x,h,z(x)], edge=[u,h,z(u)], a=[x,h,-14.1],b=[u,h,-14.1];
      surface([front,edge,b,a],['dfb58c','e8c49c','d5a980','e0b890'][l%4]);
      surface([front,add(front,[0,-.275,0]),add(edge,[0,-.275,0]),edge],'a97957');
      beam(add(front,[0,.006,0]),add(a,[0,.006,0]),.006,'ae8967');
    }
  }
  const piano=[[-1.05,.72,-7.4],[.78,.72,-7.4],[1.15,.72,-8.3],[.96,.72,-9.32],[.27,.72,-9.7],[-.53,.72,-9.55],[-1.05,.72,-8.65]];
  prism(piano,.41,'29211c','1b1615');
  surface(piano.map(([x,y,z])=>[x,y+.46+(x+1.05)*.43,z]),'4a3325');
  for(const [x,z] of [[-.8,-7.53],[.65,-7.6],[.17,-9.31]])beam([x,.48,z],[x,.83,z],.065,'211918');
  box([-.12,.86,-7.34],1.36,.08,.17,'e0ceb4','27201d');
  for(let i=0;i<51;i++)if([0,1,3,4,5].includes(i%7))box([-.775+i*.026,.94,-7.37],.014,.024,.10,'171316');
  beam([.74,1.1,-7.6],[.74,1.9,-7.6],.019,'9d8655');
  box([-.22,.83,-6.85],.78,.09,.38,'3d2b25','2c211e');
  for(const x of [-.55,.11])for(const z of [-6.98,-6.72])box([x,.48,z],.045,.36,.045,'2c211e');
  layer='walls';
  box([0,0,-14.7],24,14.5,1,'a88e79','857362');
  for(const [i,y] of [2.4,2.68,6.6,6.88,10.32,12.05].entries())box([0,y,-14.02],23.7,.125,.43,i%2?'b49a7e':'dbc0a2');
  for(let i=-5;i<=5;i++){
    const x=i*2.12;
    box([x,2.65,-14.19],1.82,3.75,.25,i%2?'a68d76':'a48a74');
    for(const u of [-.94,.94]){
      box([x+u,2.66,-13.84],.17,7.84,.38,'d8bda0','c6ac92');
      for(const y of [2.8,6.61,10.33])box([x+u,y,-13.8],.29,.12,.44,'d4b498');
    }
    const arch=(j)=>[x+.81*Math.cos(j*Math.PI/16),8.19+1.12*Math.sin(j*Math.PI/16),-14.07];
    surface([[x-.81,7.13,-14.07],[x+.81,7.13,-14.07],...Array.from({length:17},(_,j)=>arch(j))],'55473a');
    for(let j=0;j<16;j++)beam(arch(j),arch(j+1),.043,'c5ac90');
    for(let j=-6;j<=6;j++)box([x+j*.109,7.15,-13.98],.071,1.03+1.11*Math.sqrt(1-(j*.109/.82)**2),.097,j%2?'a99681':'c3ae97');
  }
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const z=-13.1+i*2.83,x=side*(11.55+Math.max(z+4,0)*.117);
    box([x,0,z],.41,12.3,2.85,'b09882',i%2?'a68973':'aa927d');
    box([x-side*.26,1.1,z-1.32],.31,11.03,.25,'ccb49b');
    for(const y of [3.2,6.45,9.7]){
      box([x-side*.7,y,z],1.52,.26,2.7,'793333','b39980');
      box([x-side*1.43,y+.10,z],.19,.56,2.64,'d0b58e','b8977a');
      box([x-side*1.44,y+.62,z],.24,.08,2.7,'e5cba8');
      for(const q of [-1,0,1])box([x-side*1.55,y+.28,z+q*.70],.042,.14,.19,'e4cfb2');
    }
  }
  layer='ceiling';
  const vault=(u,z)=>{const x=(2*u-1)*13.4;return [x,14.28-3.62*(x/13.4)**2,z]};
  for(let r=0;r<13;r++){
    const z=-15+r*2.65;
    strip(u=>vault(u,z),u=>vault(u,z+2.65),32,r%2?'9c8470':'a58d76');
    for(let j=0;j<32;j++)beam(vault(j/32,z),vault((j+1)/32,z),.044,'d4ba9b');
    for(let j=2;j<=18;j+=2)beam(vault(j/20,z),vault(j/20,z+2.65),.020,'b99c83');
  }
  const geometry=Array.from(buffers,([id,flat])=>[id,new Float32Array(flat)]);
  buffers.clear();

  function camera(eye,aim,width,height,{span,orthographic=false,shift=[0,0]}={}){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
    return {eye,forward,right,up,sx:1/span,sy:width/(height*span),orthographic,shift};
  }
  function project(point,c){
    const v=sub(point,c.eye),z=dot(v,c.forward),q=c.orthographic?1:z;
    return [dot(v,c.right)*c.sx/q+c.shift[0],dot(v,c.up)*c.sy/q+c.shift[1],z];
  }
  function mapCamera(width,height,level,move){
    const compact=width<680, focus=level?floorSpecs[level]:null;
    const terrace=level==='terrace';
    const center=terrace?-10.4:focus?focus.start+focus.depth*.53-focus.arc*.22:-1.8;
    const y=focus?focus.height+.55:2.4;
    const tilt=terrace?-18:level?12:20;
    // Frame vertically as well as horizontally so all six levels survive a very wide viewport.
    const span=(compact?(level?13.35:15.6):(level?18:25))/move.zoom;
    const c=camera([0,y+47,center+tilt],[0,y,center],width,height,{span,orthographic:true,shift:[move.x*2/width,-move.y*2/height]});
    c.sy=Math.min(c.sy,(level?.101:.062)*move.zoom);
    return c;
  }
  function seatCamera(width,height,seat,move){
    const p=eyePosition(seat), aim=unit(sub(stageAim,p));
    const az=Math.atan2(aim[0],-aim[2])+move.yaw,el=Math.asin(aim[1])+move.pitch;
    const dir=[Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)];
    const eye=add(p,[move.x*Math.cos(az),move.y,move.x*Math.sin(az)]);
    return camera(eye,add(eye,dir),width,height,{span:Math.max(.67,width/height*.52)/move.zoom});
  }
  function visibleLayer(id, level){
    if(level===undefined)return true;
    if(level===null)return !['walls','ceiling','aisle'].includes(id);
    return ['structure','main-floor',level].includes(id)||(id==='aisle'&&level==='lower-balcony');
  }
  function renderer(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
    if(!gl){
      const ctx=canvas.getContext('2d');
      return (c,level)=>{
        ctx.fillStyle='#050303';ctx.fillRect(0,0,canvas.width,canvas.height);
        const triangles=[];
        for(const [id,data] of geometry){
          if(!visibleLayer(id,level))continue;
          for(let i=0;i<data.length;i+=18){
            const ps=[i,i+6,i+12].map(j=>project([data[j],data[j+1],data[j+2]],c));
            if(ps.some(p=>p[2]<.1)||[0,1].some(k=>ps.every(p=>p[k]<-1)||ps.every(p=>p[k]>1)))continue;
            triangles.push([ps,(ps[0][2]+ps[1][2]+ps[2][2])/3,data,i]);
          }
        }
        triangles.sort((a,b)=>b[1]-a[1]);
        for(const [ps,,data,i] of triangles){
          ctx.fillStyle=`rgb(${data[i+3]*255},${data[i+4]*255},${data[i+5]*255})`;ctx.beginPath();
          for(const [x,y] of ps)ctx.lineTo((x+1)*.5*canvas.width,(1-y)*.5*canvas.height);
          ctx.closePath();ctx.fill();
        }
      };
    }
    const program=gl.createProgram();
    const vertex=`attribute vec3 pos,col; uniform vec3 eye,right,up,forward; uniform vec2 scale,shift; uniform float ortho; varying vec3 tint; void main(){vec3 d=pos-eye;float z=dot(d,forward);float q=mix(z,1.,ortho);float a=mix(1.001*z-.201,z/75.-1.,ortho);gl_Position=vec4(dot(d,right)*scale.x+shift.x*q,dot(d,up)*scale.y+shift.y*q,a,q);tint=col;}`;
    const fragment=`precision mediump float; varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}`;
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(.01,.005,.005,1);
    const loc=Object.fromEntries(['eye','right','up','forward','scale','shift','ortho'].map(k=>[k,gl.getUniformLocation(program,k)]));
    const pos=gl.getAttribLocation(program,'pos'), col=gl.getAttribLocation(program,'col');
    gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);
    const layers=geometry.map(([id,data])=>{
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {id,buffer,count:data.length/6};
    });
    return (c,level)=>{
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const k of ['eye','right','up','forward'])gl.uniform3fv(loc[k],c[k]);
      gl.uniform2f(loc.scale,c.sx,c.sy);gl.uniform2fv(loc.shift,c.shift);gl.uniform1f(loc.ortho,Number(c.orthographic));
      for(const {id,buffer,count} of layers){
        if(!visibleLayer(id,level))continue;
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
        gl.drawArrays(gl.TRIANGLES,0,count);
      }
    };
  }
  return {marker,sections,project,mapCamera,seatCamera,renderer};
};
