const auditorium = (() => {
  // Coordinates are in metres. Negative z points toward the stage.
  const stage = {front:-1.95, back:-6.3, width:8.8, level:.52};
  const rows = [
    ['A','×..×','×..×.×','..×', [52,52,52,52,52,52]],
    ['B','.×..','..×..×','×..', [38,38,38,38,38,38]],
    ['C','..×.','.×..×...','..×.', [38,38,52,52,52,52,38,38]],
    ['D','.×.×','...××..×','×..×', [38,38,52,52,52,52,38,38]],
    ['E','...×','×...×...','..×.', [38,38,52,52,52,52,38,38]],
    ['F','×..×','...×..×.','...×', [38,38,38,38,38,38,38,38]],
    ['G','..×.','×..××...','××..', [26,26,38,38,38,38,26,26]],
    ['H','.×..','..×...×.','.×..', [26,26,26,26,26,26,26,26]],
    ['J','..×.','....××..','...×', [26,26,26,26,26,26,26,26]],
  ];
  const sectionOffsets = [-5.05,0,5.05];
  const rise = row => row*.095;
  const depth = row => row*1.02;
  const banks = sectionOffsets.map((offset, bank) => rows.map(([row,left,centre,right,tiers], i) => {
    const mask = [left,centre,right][bank];
    return Array.from(mask, (mark,index) => {
      const across = (index-(mask.length-1)/2)*.78;
      const x = offset+across+(bank===1 && i===0 ? .14 : 0);
      const id = (bank===1 ? '' : bank===0 ? 'L–' : 'R–')+row+(index+1);
      return {id,row,i,bank,index,x,z:depth(i)-.041*across*across+.05*Math.abs(offset),y:rise(i),
        angle:-.062*x,occupied:mark==='×',price:bank===1 ? tiers[index] : 26};
    });
  }));
  const seats = banks.flat(2);
  const rail = (x,z,xx,zz) => [[x,1.34,z],[xx,1.34,zz]];
  const rails = [rail(-2.52,-1.55,-1.23,-1.55),rail(-2.52,-1.55,-2.52,.22),
    rail(-6.53,-1.34,-4.82,-1.34),rail(-6.53,-1.34,-6.53,.12),
    rail(6.53,-1.34,4.82,-1.34),rail(6.53,-1.34,6.53,.12)];
  const stageTarget = (stage.back+stage.front)/2;
  const stageBearing = seat => Math.atan2(-seat.x,seat.z-.055-stageTarget);
  function theatre(canvas){
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
    const ctx=gl ? null : canvas.getContext('2d');
    const verts=[], polygons=[];
    let uniforms;
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
    function quad(points,color,light=1){
      const c=rgb(color).map(v=>Math.min(1,v*light));
      if(gl){for(const j of [0,1,2,0,2,3])verts.push(...points[j],...c);}
      else polygons.push({points,fill:'rgb('+c.map(v=>Math.round(v*255)).join(',')+')'});
    }
    function box(x,y,z,w,h,d,color,angle=0){
      const c=Math.cos(angle),s=Math.sin(angle), pts=[];
      for(const v of [0,h])for(const b of [-d/2,d/2])for(const a of [-w/2,w/2])pts.push([x+c*a+s*b,y+v,z-s*a+c*b]);
      for(const [a,b,k,l,lit] of [[0,1,5,4,.78],[2,3,7,6,.92],[0,2,6,4,.7],[1,3,7,5,.88],[4,5,7,6,1.08],[0,1,3,2,.63]])quad([pts[a],pts[b],pts[k],pts[l]],color,lit);
    }
    function beam(a,b,r,color,end=r){
      const sub=(a,b)=>a.map((n,i)=>n-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
      const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
      const ring=(p,r,t)=>p.map((n,i)=>n+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
      for(let i=0;i<10;i++){const t=i*Math.PI/5,tt=(i+1)*Math.PI/5;quad([ring(a,r,t),ring(b,end,t),ring(b,end,tt),ring(a,r,tt)],color,.83+.15*Math.cos(t-.6));}
    }
    box(0,-.25,1.5,14.7,.25,16,'#665647');
    for(let r=0;r<rows.length;r++)box(0,-.01,depth(r),14.45,rise(r)+.01,1.03,'#79685c');
    for(const s of seats){
      const chair=(dx,y,dz,w,h,d,col)=>box(s.x+Math.cos(s.angle)*dx+Math.sin(s.angle)*dz,s.y+y,s.z-Math.sin(s.angle)*dx+Math.cos(s.angle)*dz,w,h,d,col,s.angle);
      chair(0,.05,0,.16,.49,.25,'#363139');chair(0,.43,0,.60,.13,.49,'#995c50');
      const local=(x,y,z)=>[s.x+Math.cos(s.angle)*x+Math.sin(s.angle)*z,s.y+y,s.z-Math.sin(s.angle)*x+Math.cos(s.angle)*z];
      function panel(u,v,back){const edge=Math.abs(u),x=.312*u*(.94+.06*Math.sin(Math.PI*v));return local(x,.43+v*(.80-.044*edge**4),.15+.09*v-.072*u*u+(back?.067:0));}
      for(let i=0;i<12;i++){const u=i/6-1,n=(i+1)/6-1;
        for(const back of [false,true])quad([panel(u,0,back),panel(n,0,back),panel(n,1,back),panel(u,1,back)],back?'#854f47':'#9d5750',.95+.06*u);
        for(const v of [0,1])quad([panel(u,v,false),panel(n,v,false),panel(n,v,true),panel(u,v,true)],'#ab7960',1.02+.10*u);
        quad([panel(u,.940,true),panel(n,.940,true),panel(n,.950,true),panel(u,.950,true)],'#bb9078');
      }
      for(const u of [-1,1])quad([panel(u,0,false),panel(u,0,true),panel(u,1,true),panel(u,1,false)],'#69453d');
      chair(0,1.05,.311,.11,.04,.008,'#b49667');
      for(const dx of [-.327,.327]){chair(dx,.05,.09,.036,.62,.045,'#514943');chair(dx,.64,.01,.057,.045,.41,'#ae8461');}
    }
    for(const [a,b] of rails){
      beam(a,b,.039,'#b69662');
      for(const [x,y,z] of [a,b])beam([x,0,z],[x,y,z],.032,'#4d5149');
      const lower=([x,y,z])=>[x,y-.2,z];
      beam(lower(a),lower(b),.013,'#6f776d');
    }
    const stageDepth=stage.front-stage.back;
    box(0,0,(stage.front+stage.back)/2,stage.width,stage.level,stageDepth,'#ad825c');
    for(let j=0;j<22;j++)box(0,stage.level,stage.back+(j+.5)*stageDepth/22,stage.width,.012,stageDepth/22-.009,['#caa97f','#d8b88f','#c8a681','#d4b489'][j%4]);
    box(0,.44,stage.front+.012,stage.width,.045,.055,'#d6b582');
    // A winter stage: painted flats, timber door, steps, a bench and a bare tree.
    box(0,.52,stage.back,8.8,3.8,.12,'#708085');
    for(let layer=0;layer<2;layer++){const z=stage.back+.075+layer*.014,peak=x=>1.07+layer*.09+.26*Math.sin(x*1.6+layer)+.18*Math.cos(x*2.8-layer)+.14*Math.sin(x*6.3);
      for(let i=0;i<68;i++){const x=-4.36+i*.128,xx=x+.128;quad([[x,.53,z],[xx,.53,z],[xx,peak(xx),z],[x,peak(x),z]],layer?'#767e78':'#89918a');}}
    const moon=[1.95,3.14,stage.back+.12];for(let i=0;i<40;i++){const p=a=>[moon[0]+.31*Math.cos(a),moon[1]+.31*Math.sin(a),moon[2]];quad([moon,p(i*Math.PI/20),p((i+1)*Math.PI/20),moon],'#e3d4b1');}
    for(const side of [-1,1]){
      box(side*4.61,0,-4.65,.45,5.4,5.6,'#966b58');
      for(let j=0;j<10;j++){
        const x=side*(3.69+j*.087),z=-3.97+Math.cos(j*2)*.064;
        box(x,.53,z,.10,3.86,.18,['#613b40','#815353','#9a6560'][j%3]);
      }
      box(side*4.52,0,-3,.32,4.72,.62,'#c4a278');box(side*4.52,.12,-2.95,.51,.21,.8,'#ded0ae');box(side*4.52,4.49,-3,.55,.23,.79,'#d8b783');
      box(side*7.2,0,1.55,.15,4.85,16,'#caba9d');box(side*7.10,0,1.55,.14,1.0,16,'#8b7463');
      for(let j=0;j<11;j++){const z=-4.5+j*1.34;box(side*7.12,1,z,.15,3.6,.08,'#ad9578');box(side*7.04,2.16,z,.18,.37,.27,'#f0db9f');}
    }
    box(0,4.49,-3,9.22,.36,.7,'#c7ac84');box(0,4.53,-2.62,9.35,.085,.095,'#dfca9e');box(0,4.83,-3,10.1,.8,.7,'#84715e');
    box(0,0,9.45,14.5,4.9,.25,'#a59a86');for(let j=-6;j<=6;j++)box(j*1.12,1,9.3,.055,3.7,.12,'#8e806e');
    box(0,4.86,1.55,14.5,.18,16,'#b5a58c');for(let j=-4;j<=7;j++)box(0,4.69,j*1.26,14.45,.17,.12,'#9f8b74');
    box(1.94,.54,-5.8,1.35,.16,1.15,'#947e68');box(1.94,.69,-5.94,1.15,.15,.88,'#b49d82');box(1.94,.84,-6,1.01,1.68,.10,'#5e685f');for(const dx of [-.55,.55])box(1.94+dx,.84,-5.87,.11,1.84,.15,'#cfc1a4');box(1.94,2.6,-5.87,1.24,.13,.15,'#d9c7a9');
    box(-.05,.88,-3.71,1.35,.09,.37,'#795a43');for(const x of [-.59,.49])box(x,.53,-3.71,.07,.38,.28,'#705643');
    function twig(x,y,z,angle,length,depth,seed){const xx=x+Math.sin(angle)*length,yy=y+Math.cos(angle)*length,zz=z+.06*Math.sin(seed);beam([x,y,z],[xx,yy,zz],.018*depth+.011,'#514c42',.014*depth+.006);if(depth>0){twig(xx,yy,zz,angle-.33-.12*Math.sin(seed),length*.72,depth-1,seed+3);twig(xx,yy,zz,angle+.43+.19*Math.cos(seed),length*.65,depth-1,seed+2);}}
    twig(-2.15,.54,-4.66,-.10,.97,4,1);twig(-2.17,1.03,-4.65,-.81,.63,3,4);
    if(gl){
      const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
      const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec3 pos,col;uniform vec3 eye;uniform vec4 turn;uniform vec2 lens;varying mediump vec3 ink,world;void main(){vec3 d=pos-eye;float f=d.x*turn.y-d.z*turn.x;float z=f*turn.z+d.y*turn.w;gl_Position=vec4((d.x*turn.x+d.z*turn.y)*lens.x,(d.y*turn.z-f*turn.w)*lens.y,z*1.002-.06,z);ink=col;world=pos;}'));
      gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision mediump float;varying mediump vec3 ink,world;
        void main(){
          vec3 c=ink;float deck=1.-smoothstep(-2.6,-1.5,world.z);
          float beam=exp(-.060*world.x*world.x-.045*(world.z+4.)*(world.z+4.));
          if(world.z< -6.23 && world.y>.52)c=mix(vec3(.75,.75,.66),vec3(.27,.38,.43),smoothstep(.5,4.3,world.y));
          float stageLight=.86+.26*beam-.10*smoothstep(2.8,4.7,world.y);
          float houseLight=.63+.17*exp(-.15*abs(world.x+2.))+.15*smoothstep(1.2,3.8,world.y);
          c*=mix(houseLight,stageLight,deck);
          if(world.y>.52&&world.y<.54&&world.z< -1.94)c+=.012*sin(80.*world.z+3.*sin(1.6*world.x));
          gl_FragColor=vec4(c,1.);
        }`));gl.linkProgram(p);gl.useProgram(p);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
      for(const [name,offset] of [['pos',0],['col',12]]){const a=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,offset);}uniforms=['eye','turn','lens'].map(n=>gl.getUniformLocation(p,n));gl.enable(gl.DEPTH_TEST);gl.clearColor(.45,.41,.37,1);
    }
    return function draw(s,yaw,pitch){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const scale=Math.min(devicePixelRatio||1,1.6);if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);}
      const c=Math.cos(yaw),t=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch),eye=[s.x,s.y+1.19,s.z-.055],f=1.76,lensX=Math.min(f*h/w,1.62),lensY=lensX*w/h;
      if(gl){gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform3fv(uniforms[0],eye);gl.uniform4f(uniforms[1],c,t,a,b);gl.uniform2f(uniforms[2],lensX,lensY);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);return;}
      ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.fillStyle='#827766';ctx.fillRect(0,0,w,h);const faces=[];
      for(const poly of polygons){const proj=poly.points.map(([x,y,z])=>{x-=eye[0];y-=eye[1];z-=eye[2];const forward=x*t-z*c;return [x*c+z*t,y*a-forward*b,forward*a+y*b];});let clipped=[];for(let i=0;i<4;i++){const a=proj[i],b=proj[(i+1)%4];if(a[2]>=.035)clipped.push(a);if((a[2]<.035)!==(b[2]<.035)){const k=(.035-a[2])/(b[2]-a[2]);clipped.push(a.map((x,j)=>x+(b[j]-x)*k));}}if(clipped.length>2)faces.push([clipped.reduce((n,p)=>n+p[2],0)/clipped.length,clipped,poly.fill]);}
      faces.sort((a,b)=>b[0]-a[0]);for(const [,pts,col] of faces){ctx.fillStyle=col;ctx.beginPath();for(const [x,y,z] of pts)ctx.lineTo((1+x/z*lensX)*w/2,(1-y/z*lensY)*h/2);ctx.closePath();ctx.fill();}
    };
  }
  return {banks,sectionOffsets,stage,rails,stageBearing,theatre};
})();
