(() => {
  'use strict';
  const tools = window.SketchGeometry;
  const rise = data => +(data.height + data.extension).toFixed(3);
  const width = 98;
  const scale = ratio => ({'1:2': .5, '1:1': 1, '2:1': 2})[ratio];
  const translateUp = (vertices, z) => vertices.map(([x,y,h]) => [x,y,h+z]);
  const corners = (x,y,z) => [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
  function section(data, z) {
    if (data.box) return corners(49,37,z);
    return data.straight ? translateUp(tools.footprint(0), z) : tools.footprint(z);
  }
  function padFaces(data) {
    if (!data.straight) return tools.pad(data.height);
    const base = section(data, 0), top = section(data, data.height);
    const names = data.box ? ['south','east','north','west'] : ['south','south-east','east','north-east','north','north-west','west','south-west'];
    return [
      {id:'bottom', label:'Base face', vertices:[...base].reverse()},
      ...names.map((id,i) => {
        const j = (i+1)%top.length;
        return {id, label:`${id[0].toUpperCase()}${id.slice(1)} side`, vertices:[base[i],base[j],top[j],top[i]]};
      }),
      {id:'top', label:'Top face', vertices:top},
    ];
  }
  function rings(data, kind) {
    if (kind !== 'assembly') return [];
    return [-data.pitch/2, data.pitch/2].map(x => Array.from({length: 32}, (_, i) => {
      const a = 2*Math.PI*i/32;
      return [x + 4.5*Math.cos(a), -42 + 4.5*Math.sin(a), 0];
    }));
  }
  function solids(data, kind) {
    const faces = [];
    if (data.solid && data.layers.SOLID.visible) {
      const pad = padFaces(data);
      if (data.extension) {
        const oldTop = pad.pop().vertices;
        const top = translateUp(oldTop, data.extension);
        for (let i = 0; i < top.length; i++) {
          const j = (i+1)%top.length;
          pad.push({id:`extension-${i}`, label:'Extruded side', vertices:[oldTop[i], oldTop[j], top[j], top[i]]});
        }
        pad.push({id:'top', label:'Top face', vertices:top});
      }
      faces.push(...pad.map(face => ({...face, layer:'SOLID'})));
    }
    if (kind === 'assembly' && data.layers.FIXTURE.visible) {
      const top = corners(69,48,-.2), bottom = corners(69,48,-7);
      for (let i = 0; i < 4; i++) {
        const j = (i+1)%4;
        faces.push({id:`plate-${i}`, label:'Fixture edge', layer:'FIXTURE', vertices:[bottom[i],bottom[j],top[j],top[i]]});
      }
      faces.push({id:'plate-base', label:'Fixture underside', layer:'FIXTURE', vertices:[...bottom].reverse()});
      faces.push({id:'plate', label:'Fixture plate', layer:'FIXTURE', vertices:top});
    }
    return faces;
  }
  function dimension(data, type) {
    switch(type) {
      case 'pitch': return {value:data.pitch, endpoints:[[-data.pitch/2,-42,0],[data.pitch/2,-42,0]]};
      case 'width': return {value:width, endpoints:[[-width/2,-27,0],[width/2,-27,0]]};
      case 'height': {
        const i = data.box ? 2 : 3;
        const base = section(data, 0)[i], top = section(data, data.height)[i];
        const z = rise(data);
        return {value:z, endpoints:[base,[top[0],top[1],z]]};
      }
    }
  }
  function dimensionPoints(data, type, placement, project) {
    const {value, endpoints} = dimension(data,type);
    const [a,b] = endpoints.map(project);
    const [p,q] = type === 'height' ? [[a[0]+placement,a[1]],[a[0]+placement,b[1]]] : [[a[0],a[1]+placement],[b[0],a[1]+placement]];
    return {value,a,b,p,q};
  }
  function distanceRange(data, operation) {
    if (operation === 'create' || operation === 'box') return {min:8, max:74};
    const height = rise(data);
    return {min:operation === 'extrude' ? 0 : +(8-height).toFixed(3), max:+(74-height).toFixed(3)};
  }
  function presspull(data, operation, amount) {
    if (!data.solid) {
      Object.assign(data, {solid:true, height:amount, extension:0, straight:true});
      if (operation === 'box') data.box = true;
      return;
    }
    if (operation === 'extrude' || data.extension) {
      const total = rise(data)+amount;
      data.extension = +Math.max(0, total-data.height).toFixed(3);
      data.height = +Math.min(data.height, total).toFixed(3);
    } else data.height = +Math.max(0,data.height+amount).toFixed(3);
  }
  window.SketchModel = {rise, scale, rings, solids, dimension, dimensionPoints, distanceRange, presspull};
})();
