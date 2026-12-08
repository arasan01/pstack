(() => {
  'use strict';
  const {dot} = window.SketchGeometry;
  const distance = 360;
  const pointAt = (a,b,t) => a.map((n,i)=>n+(b[i]-n)*t);
  const normalize = v => { const length=Math.hypot(...v); return v.map(n=>n/length); };
  const lights = {
    front: [-.28,-.39,.87],
    side: [.88,-.14,.45],
    back: [-.32,.84,.44],
  };

  function shade(normal, light) {
    return .40+.60*Math.max(0,dot(normal,lights[light]??lights.front));
  }

  function cutAt(faces, z) {
    const points = new Map();
    function add([x,y]) { points.set(`${x.toFixed(6)},${y.toFixed(6)}`,[x,y,z]); }
    for (const {vertices,layer} of faces) {
      if (layer!=='SOLID') continue;
      for (let i=0;i<vertices.length;i++) {
        const a=vertices[i], b=vertices[(i+1)%vertices.length];
        if (a[2]===z) add(a);
        if ((a[2]<z && b[2]>z) || (a[2]>z && b[2]<z)) add(pointAt(a,b,(z-a[2])/(b[2]-a[2])));
      }
    }
    const outline=[...points.values()];
    if (!outline.length) return outline;
    const [x,y]=outline.reduce(([x,y],[a,b])=>[x+a/outline.length,y+b/outline.length],[0,0]);
    return outline.sort((a,b)=>Math.atan2(a[1]-y,a[0]-x)-Math.atan2(b[1]-y,b[0]-x));
  }

  function triangles(vertices, level) {
    const result=[];
    function divide(a,b,c,remaining) {
      if (!remaining) { result.push([a,b,c]); return; }
      const ab=pointAt(a,b,.5), bc=pointAt(b,c,.5), ca=pointAt(c,a,.5);
      divide(a,ab,ca,remaining-1);
      divide(ab,b,bc,remaining-1);
      divide(ca,bc,c,remaining-1);
      divide(ab,bc,ca,remaining-1);
    }
    for (let i=1;i+1<vertices.length;i++) divide(vertices[0],vertices[i],vertices[i+1],level);
    return result;
  }

  function project(basis, center, scale, origin, perspective) {
    return point => {
      const p=point.map((v,i)=>v-origin[i]);
      const factor=perspective?distance/(distance-dot(p,basis.eye)):1;
      return [center[0]+dot(p,basis.right)*scale*factor,center[1]-dot(p,basis.up)*scale*factor];
    };
  }

  function pointOnPlane(basis, u, v, origin, perspective) {
    const lateral=basis.right.map((n,i)=>n*u+basis.up[i]*v);
    const zRate=basis.eye[2]-(perspective?lateral[2]/distance:0);
    if (Math.abs(zRate)<.001) return null;
    const depth=(-origin[2]-lateral[2])/zRate;
    const factor=perspective?1-depth/distance:1;
    if (factor<=0) return null;
    return lateral.map((n,i)=>origin[i]+n*factor+basis.eye[i]*depth);
  }

  function orient(faces, basis, origin, perspective) {
    const eye=perspective?basis.eye.map((n,i)=>origin[i]+distance*n):null;
    return faces.map(face=>{
      const [a,b,c]=face.vertices;
      const ab=b.map((n,i)=>n-a[i]), ac=c.map((n,i)=>n-a[i]);
      const normal=normalize([ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]]);
      const ray=eye?eye.map((n,i)=>n-a[i]):basis.eye;
      return {...face,normal,facing:dot(normal,ray)>1e-6};
    });
  }
  function eyeHeight(basis, origin, perspective) {
    return perspective ? origin[2]+distance*basis.eye[2] : basis.eye[2];
  }

  window.SketchModeling={cutAt,triangles,shade,project,pointOnPlane,orient,eyeHeight};
})();
