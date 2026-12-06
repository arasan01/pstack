(() => {
  'use strict';
  const format = 'sketch-plane/1';
  const layerNames = ['SOLID', 'PROFILE', 'DIMENSIONS', 'FIXTURE'];
  const dimensionTypes = ['height', 'width', 'pitch'];
  const isNumber = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const copy = value => structuredClone(value);
  const viewPresets = ['', ...Object.keys(window.SketchGeometry.views)];
  const visualStyles = ['realistic','conceptual','gray','wire'];
  const lightDirections = ['front','side','back'];

  function captureView({yaw,pitch,preset,zoom,panX,panY,visualStyle,light='front',perspective=false,sectionZ=null,meshLevel=null,meshEdges=true}) {
    return {yaw,pitch,preset,zoom,panX,panY,visualStyle,light,perspective,sectionZ,meshLevel,meshEdges};
  }

  function validSavedView(entry) {
    return entry && typeof entry.name === 'string' && entry.name.trim() && entry.name.length <= 90
      && isNumber(entry.yaw,-180,180) && isNumber(entry.pitch,-90,90) && isNumber(entry.zoom,.35,3.5)
      && viewPresets.includes(entry.preset) && Number.isFinite(entry.panX) && Number.isFinite(entry.panY)
      && visualStyles.includes(entry.visualStyle) && lightDirections.includes(entry.light)
      && typeof entry.perspective === 'boolean'
      && (entry.sectionZ==null || isNumber(entry.sectionZ,0,74))
      && (entry.meshLevel==null || [0,1,2].includes(entry.meshLevel))
      && (entry.meshEdges===undefined || typeof entry.meshEdges==='boolean');
  }

  function validPolygon(value) {
    return Array.isArray(value) && value.length >= 3
      && value.every(point=>Array.isArray(point) && point.length===3 && point.every(Number.isFinite));
  }

  function validModelTools(data) {
    return (data.planarSurface===undefined || typeof data.planarSurface==='boolean')
      && (data.extractedFace===undefined
        ? data.extractedVertices===undefined && data.extractedContours===undefined
        : typeof data.extractedFace==='string' && validPolygon(data.extractedVertices)
          && (data.extractedContours===undefined || Array.isArray(data.extractedContours) && data.extractedContours.every(validPolygon)))
      && (data.namedViews===undefined || Array.isArray(data.namedViews) && data.namedViews.every(validSavedView)
        && new Set(data.namedViews.map(entry=>entry.name.toLocaleLowerCase())).size===data.namedViews.length);
  }

  function initialData() {
    return {
      height: 30, extension: 0, pitch: 58, solid: true,
      layers: Object.fromEntries(layerNames.map(name => [name, {visible: true, locked: false}])),
      layer: 'SOLID', dimensions: [],
      page: {size: 'A4', orientation: 'landscape', scale: '1:1', view: 'front', mono: true, locked: true},
    };
  }

  function validData(data) {
    return data && isNumber(data.height, 8, 74) && isNumber(data.extension, 0, 74)
      && isNumber(+(data.height + data.extension).toFixed(3), 8, 74)
      && isNumber(data.pitch, 24, 76) && typeof data.solid === 'boolean'
      && (data.straight === undefined || typeof data.straight === 'boolean')
      && (data.box === undefined || typeof data.box === 'boolean')
      && validModelTools(data)
      && layerNames.includes(data.layer) && layerNames.every(name => {
        const layer = data.layers?.[name];
        return layer && typeof layer.visible === 'boolean' && typeof layer.locked === 'boolean';
      }) && Array.isArray(data.dimensions) && data.dimensions.length <= dimensionTypes.length
      && new Set(data.dimensions.map(dimension => dimension?.type)).size === data.dimensions.length
      && data.dimensions.every(dimension => dimensionTypes.includes(dimension?.type) && isNumber(dimension.placement, -190, 190))
      && ['A4', 'A3'].includes(data.page?.size) && ['landscape', 'portrait'].includes(data.page.orientation)
      && ['1:1', '1:2', '2:1'].includes(data.page.scale) && ['front', 'top', 'right', 'se', 'sw'].includes(data.page.view)
      && typeof data.page.mono === 'boolean' && typeof data.page.locked === 'boolean';
  }

  function importDrawing(text) {
    let file;
    try { file = JSON.parse(text); }
    catch { throw new Error('Open a Sketch Plane drawing (.sketchplane.json), not a DWG or other CAD file.'); }
    if (file?.format !== format || !['bracket', 'assembly', 'blank'].includes(file.kind)
      || typeof file.name !== 'string' || !file.name.trim() || file.name.length > 90 || !validData(file.data)) {
      throw new Error('This file is not a supported Sketch Plane drawing.');
    }
    const {height, extension, pitch, solid, straight, box, layers, layer, dimensions, page, planarSurface, extractedFace, extractedVertices, extractedContours, namedViews} = file.data;
    const allowedLayers = Object.fromEntries(layerNames.map(name => [name, {visible: layers[name].visible, locked: layers[name].locked}]));
    return {
      name: file.name.trim(), kind: file.kind,
      data: {
        height, extension, pitch, solid, straight, box, layers: allowedLayers, layer,
        dimensions: dimensions.map(({type, placement}) => ({type, placement})),
        page: {size: page.size, orientation: page.orientation, scale: page.scale, view: page.view, mono: page.mono, locked: page.locked},
        planarSurface, extractedFace, extractedVertices, extractedContours,
        namedViews: namedViews?.map(entry=>({name:entry.name,...captureView(entry)})),
      },
    };
  }

  function exportDrawing(drawing, name = drawing.name) {
    return JSON.stringify({format, name, kind: drawing.kind, data: drawing.data}, null, 2);
  }

  function download(content, filename, mime) {
    const url = URL.createObjectURL(new Blob([content], {type: mime}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function makeRecord(id, name, kind, data, version) {
    return {
      id, name, kind, data, version, savedVersion: version, past: [], future: [],
      view: {yaw: -45, pitch: 35, preset: 'sw', zoom: 1, panX: 0, panY: 0, space: 'model', visualStyle: 'realistic', grid: true, ucs: true, selection: '', workspace: '3D Modeling'},
      command: {name: '', phase: 'idle', target: '', raw: '', prompt: 'Type a command', entries: []},
      get dirty() { return this.savedVersion !== this.version; },
    };
  }

  function createSession() {
    let sequence = 0, revision = 0, active = null;
    const fixtures = [
      {id: 'bracket', name: 'Mounting Bracket', kind: 'bracket'},
      {id: 'assembly', name: 'Bracket Assembly', kind: 'assembly'},
    ];
    const drawings = new Map();
    const recent = new Map(fixtures.map(fixture => {
      const data = initialData();
      if (fixture.kind === 'assembly') data.page.view = 'top';
      return [fixture.id, {...fixture, data, pinned: false}];
    }));
    const recovery = new Map();
    function remember(drawing) {
      const entry = {id: drawing.id, name: drawing.name, kind: drawing.kind, data: drawing.data, pinned: recent.get(drawing.id)?.pinned ?? false};
      recent.delete(drawing.id);
      recent.set(drawing.id, entry);
    }
    function add(name, kind, data, id = `drawing-${++sequence}`) {
      const drawing = makeRecord(id, name, kind, data, ++revision);
      drawings.set(id, drawing);
      active = id;
      remember(drawing);
      return drawing;
    }
    function activate(id) {
      const open = drawings.get(id);
      if (open) { active = id; return open; }
      const entry = recent.get(id);
      if (entry) return add(entry.name, entry.kind, entry.data, id);
      active = null;
      return null;
    }
    function change(label, apply) {
      const drawing = drawings.get(active);
      const before = drawing.data;
      const data = copy(before);
      apply(data);
      if (!validData(data)) throw new RangeError('The edit is outside the supported drawing limits.');
      if (JSON.stringify(data) === JSON.stringify(before)) return false;
      drawing.past.push({label, data: before, version: drawing.version});
      drawing.future.length = 0;
      drawing.data = data;
      drawing.version = ++revision;
      checkpoint(drawing);
      return true;
    }
    function history(forward = false) {
      const drawing = drawings.get(active);
      const from = forward ? drawing.future : drawing.past;
      const entry = from.pop();
      if (!entry) return null;
      (forward ? drawing.past : drawing.future).push({label: entry.label, data: drawing.data, version: drawing.version});
      drawing.data = entry.data;
      drawing.version = entry.version;
      checkpoint(drawing);
      return entry.label;
    }
    function checkpoint(drawing) {
      if (!drawing.dirty) recovery.delete(drawing.id);
      else recovery.set(drawing.id, {name: drawing.name, kind: drawing.kind, data: drawing.data});
    }
    return {
      drawings, recent, recovery, activate, change, history,
      get active() { return drawings.get(active) ?? null; },
      create() {
        const data = initialData();
        data.solid = false;
        return add(`Drawing${sequence + 1}`, 'blank', data);
      },
      open(text) { const {name, kind, data} = importDrawing(text); return add(name, kind, data); },
      pin(id) { const entry = recent.get(id); entry.pinned = !entry.pinned; },
      close(id) {
        const index = [...drawings.keys()].indexOf(id);
        drawings.delete(id);
        if (active === id) active = [...drawings.keys()][Math.max(0, index - 1)] ?? null;
      },
      recover(id) {
        const entry = recovery.get(id);
        if (!entry) return null;
        const drawing = add(`${entry.name} (Recovered)`, entry.kind, entry.data);
        drawing.savedVersion = -1;
        recent.delete(drawing.id);
        return drawing;
      },
      save(drawing, name = drawing.name) {
        const cleaned = name.trim().replace(/\.sketchplane\.json$/i, '').trim();
        if (!cleaned || cleaned.length > 90) throw new Error('Enter a drawing name from 1 to 90 characters.');
        download(exportDrawing(drawing, cleaned), `${cleaned.replace(/[\\/:*?"<>|]/g, '_')}.sketchplane.json`, 'application/json');
        drawing.name = cleaned;
        drawing.savedVersion = drawing.version;
        remember(drawing);
        checkpoint(drawing);
      },
    };
  }

  window.SketchDrawings = {createSession, importDrawing, exportDrawing, download, layerNames, captureView};
})();
