(() => {
  'use strict';
  const degree = Math.PI / 180;
  const taper = 0.31;
  const corner = 10;
  const sides = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
  const views = {
    sw: [-45, 35, 'SW Isometric'], se: [45, 35, 'SE Isometric'], ne: [135, 35, 'NE Isometric'], nw: [-135, 35, 'NW Isometric'],
    top: [0, 90, 'Top'], bottom: [0, -90, 'Bottom'], front: [0, 0, 'Front'], right: [90, 0, 'Right'], back: [180, 0, 'Back'], left: [-90, 0, 'Left'],
  };
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const sub = (a, b) => a.map((v, i) => v-b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  function camera(yaw, pitch) {
    const s = Math.sin(yaw*degree), c = Math.cos(yaw*degree), h = Math.sin(pitch*degree), d = Math.cos(pitch*degree);
    return { right: [c,s,0], up: [-s*h,c*h,d], eye: [s*d,-c*d,h] };
  }
  function projection(basis, x, y, scale, center = [0,0,0]) {
    return ([u,v,w]) => {
      const p = [u-center[0], v-center[1], w-center[2]];
      return [x + dot(p,basis.right)*scale, y - dot(p,basis.up)*scale];
    };
  }
  function footprint(z) {
    const x = 49-z*taper, y = 37-z*taper;
    return [[-x+corner,-y,z],[x-corner,-y,z],[x,-y+corner,z],[x,y-corner,z],
      [x-corner,y,z],[-x+corner,y,z],[-x,y-corner,z],[-x,-y+corner,z]];
  }
  function pad(height) {
    const base = footprint(0), top = footprint(height);
    return [
      {id:'bottom', label:'Base face', vertices:[...base].reverse()},
      ...sides.map((id, i) => {
        const j = (i+1)%sides.length;
        return {id, label:`${id[0].toUpperCase()}${id.slice(1)} slope`, vertices:[base[i], base[j], top[j], top[i]]};
      }),
      { id:'top', label:'Top face', vertices:top },
    ];
  }
  function visible(faces, basis) {
    return faces.map(face => {
      const [a,b,c] = face.vertices;
      const normal = cross(sub(b,a),sub(c,a));
      return {...face, normal:normal.map(v => v/Math.hypot(...normal))};
    }).filter(face => dot(face.normal, basis.eye) > 1e-6);
  }
  function cube() {
    const a=[-1,-1,-1], b=[1,-1,-1], c=[1,1,-1], d=[-1,1,-1];
    const A=[-1,-1,1], B=[1,-1,1], C=[1,1,1], D=[-1,1,1];
    return [
      { id:'front', label:'FRONT', vertices:[a,b,B,A] }, { id:'right', label:'RIGHT', vertices:[b,c,C,B] },
      { id:'back', label:'BACK', vertices:[c,d,D,C] }, { id:'left', label:'LEFT', vertices:[d,a,A,D] },
      { id:'bottom', label:'BOTTOM', vertices:[d,c,b,a] }, { id:'top', label:'TOP', vertices:[A,B,C,D] },
    ];
  }
  window.SketchGeometry = { views, camera, projection, footprint, pad, visible, cube, dot };
})();
