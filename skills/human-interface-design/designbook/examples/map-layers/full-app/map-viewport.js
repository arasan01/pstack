(() => {
  let nextId = 0;
  const {definitions, places, layers, home, boundary, hitThematic} = window.GreywaterAtlas;
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const point = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const use = (id) => `<use href="#${id}"/>`;

  function mountMapViewport(element, intents) {
    const id = `greywater-map-${++nextId}`;
    const surface = document.createElement('div');
    surface.className = 'map-viewport';
    surface.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;cursor:grab;background:#354160;';
    surface.tabIndex = 0;
    surface.setAttribute('role', 'region');
    surface.setAttribute('aria-label', 'Map');
    surface.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown + - Home');
    surface.innerHTML = `<style>
      .map-viewport:focus-visible {outline:2px solid #007ac2;outline-offset:-3px}
      .map-viewport [hidden] {display:none!important}
      .map-viewport > svg {position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
      .map-feature-target {position:absolute;transform:translate(-50%,-50%);width:28px;height:28px;padding:0;border:0;border-radius:50%;background:none;pointer-events:none;color:transparent}
      .map-feature-target:focus-visible {outline:2px solid #003d67;outline-offset:1px;background:#fff4;box-shadow:0 0 0 1px #fff}
    </style>
    <svg aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <defs>${definitions(id)}<clipPath id="${id}-reveal"><rect data-clip-rect/></clipPath></defs>
      <g data-world><g data-basemap></g></g>
      <g clip-path="url(#${id}-reveal)"><g data-world><g data-leader></g></g></g>
      <g data-world><g data-feature></g></g>
    </svg>`;
    if (getComputedStyle(element).position === 'static') element.style.position = 'relative';
    element.append(surface);
    const pick = (name) => surface.querySelector(`[data-${name}]`);
    const svg = surface.querySelector('svg');
    const planes = surface.querySelectorAll('[data-world]');
    const basemap = pick('basemap');
    const leading = pick('leader');
    const feature = pick('feature');
    const reveal = HID.spatial.mountReveal(surface, {
      clip: pick('clip-rect'),
      label: 'Swipe',
      beforeStart: () => !gesture,
      change(value) {
        cancelGesture();
        intents.divider(value, {commit: true});
      },
    });
    const rule = surface.querySelector('.hid-reveal-rule');
    const leftSource = document.createElement('span');
    const rightSource = document.createElement('span');
    rule.append(leftSource, rightSource);
    const featureTargets = new Map();
    for (const place of Object.values(places)) {
      if (!place.polygon) continue;
      const target = document.createElement('button');
      target.className = 'map-feature-target';
      target.type = 'button';
      target.setAttribute('aria-label', `${place.name}, ${place.category}`);
      target.dataset.placeId = place.id;
      target.hidden = true;
      target.addEventListener('click', () => intents.place(place.id));
      surface.append(target);
      featureTargets.set(place.id,target);
    }

    let profile, view, gesture, draftCamera;
    let artKey, selectionKey;
    const pointers = new Map();
    const currentCamera = () => draftCamera ?? view?.camera ?? home;
    const pixelScale = (camera) => Math.max(surface.clientWidth/1470,surface.clientHeight/1660)*camera.scale;
    const geometry = (camera) => ({x:surface.clientWidth/2, y:surface.clientHeight/2, scale:pixelScale(camera)});
    function worldToScreen(coordinates) {
      const [x,y] = Array.isArray(coordinates) ? coordinates : [coordinates.x,coordinates.y];
      const camera = currentCamera();
      const screen = geometry(camera);
      return {x:screen.x+(x-camera.x)*screen.scale, y:screen.y+(y-camera.y)*screen.scale};
    }
    function screenToWorld(at, camera = currentCamera()) {
      const screen = geometry(camera);
      return [camera.x+(at[0]-screen.x)/screen.scale, camera.y+(at[1]-screen.y)/screen.scale];
    }
    function clampCamera(camera) {
      const bounded = profile.id === 'maryland';
      return {
        x:clamp(camera.x, bounded?boundary.minX:-260, bounded?boundary.maxX:1740),
        y:clamp(camera.y, bounded?boundary.minY:-160, bounded?boundary.maxY:1080),
        scale:clamp(camera.scale,bounded?boundary.minScale:.7,boundary.maxScale)
      };
    }
    function zoomAt(start, factor, anchor, target = anchor) {
      const zoomed = clampCamera({...start,scale:start.scale*factor});
      const [x,y] = screenToWorld(anchor,start);
      const next = geometry(zoomed);
      return clampCamera({x:x-(target[0]-next.x)/next.scale,y:y-(target[1]-next.y)/next.scale,scale:zoomed.scale});
    }
    function moveFrom(camera, dx, dy) {
      const factor = pixelScale(camera);
      return clampCamera({x:camera.x-dx/factor,y:camera.y-dy/factor,scale:camera.scale});
    }
    function paintCamera() {
      const width = surface.clientWidth, height = surface.clientHeight;
      if (!width || !height) return;
      const camera = currentCamera();
      const screen = geometry(camera);
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const transform = `translate(${screen.x} ${screen.y}) scale(${screen.scale}) translate(${-camera.x} ${-camera.y})`;
      for (const plane of planes) plane.setAttribute('transform',transform);
      for (const [placeId,target] of featureTargets) {
        const {x,y} = worldToScreen(places[placeId].point);
        const visible = profile?.id === 'maryland' && x>=12 && x<width-12 && y>=12 && y<height-12;
        if (!visible && document.activeElement===target) surface.focus({preventScroll:true});
        target.hidden = !visible;
        if (!visible) continue;
        target.style.left = `${x}px`;
        target.style.top = `${y}px`;
      }
      if (view) reveal.render({value: view.divider, hidden: profile.id === 'maryland', light: profile.id === 'noaa'});
    }
    function drawArt() {
      const mode = profile.id === 'noaa' ? 'noon' : profile.id === 'maryland' ? 'thematic' : 'night';
      const order = profile.id === 'noaa' ? [...view.layerOrder].reverse().filter(layer => layers[layer] && view.visibleLayers.includes(layer)) : [];
      const key = `${mode}/${order.join(',')}`;
      if (key === artKey) return;
      artKey = key;
      leftSource.textContent = mode === 'night' ? '1836 survey' : order.length ? [...order].reverse().map(layer => layer.replace('ft','')).join(' · ') + ' ft' : 'No layers';
      rightSource.textContent = mode === 'night' ? 'Today' : 'Base map';
      basemap.innerHTML = use(`${id}-${mode}`) + (mode === 'thematic' ? use(`${id}-thematic-features`) : '');
      leading.innerHTML = mode === 'night' ? use(`${id}-historic`) : order.map(layer => use(`${id}-${layer}`)).join('');
    }
    function drawSelection() {
      const place = profile.id === 'ny' ? null : places[view.selectedPlaceId];
      const key = `${profile.id}/${place?.id ?? ''}`;
      if (key === selectionKey) return;
      selectionKey = key;
      for (const [placeId,target] of featureTargets) target.setAttribute('aria-pressed',String(place?.id===placeId));
      feature.replaceChildren();
      if (!place) return;
      const [x,y] = place.point;
      if (profile.id === 'maryland' && place.polygon) {
        const shape = document.createElementNS(svgNS,'polygon');
        shape.setAttribute('points',place.polygon.map(p=>p.join(',')).join(' '));
        shape.setAttribute('fill','none');
        shape.setAttribute('stroke','#05618a');
        shape.setAttribute('stroke-width','3');
        shape.setAttribute('vector-effect','non-scaling-stroke');
        feature.append(shape);
      }
      const mark = document.createElementNS(svgNS,'circle');
      mark.setAttribute('cx',x);
      mark.setAttribute('cy',y);
      mark.setAttribute('r','5.5');
      mark.setAttribute('fill','#096898');
      mark.setAttribute('stroke','#fff');
      mark.setAttribute('stroke-width','2');
      mark.setAttribute('vector-effect','non-scaling-stroke');
      feature.append(mark);
    }
    function render(nextProfile, nextView) {
      if (profile && profile.id !== nextProfile.id) cancelGesture();
      profile = nextProfile;
      view = nextView;
      drawArt();
      drawSelection();
      paintCamera();
    }
    const offset = (event) => {
      const box = surface.getBoundingClientRect();
      return [event.clientX-box.left,event.clientY-box.top];
    };
    function cancelGesture() {
      reveal.cancel();
      if (!gesture) return;
      const captured = [...pointers.keys()];
      gesture = draftCamera = undefined;
      pointers.clear();
      surface.style.cursor = 'grab';
      for (const pointerId of captured) if (surface.hasPointerCapture(pointerId)) surface.releasePointerCapture(pointerId);
      paintCamera();
    }
    surface.addEventListener('pointerdown', event => {
      if (!view || event.button !== 0 || reveal.active || (!gesture && reveal.contains(event.target)) || event.target.closest('button')) return;
      const at = offset(event);
      if (gesture) {
        if (gesture.kind!== 'pan' || pointers.size!==1 || event.pointerType!=='touch') return;
        const start = pointers.values().next().value;
        gesture = {kind:'pinch',center:point(start,at),distance:Math.max(1,distance(start,at)),camera:currentCamera()};
      } else {
        gesture = {kind:'pan',start:at,camera:currentCamera(),moved:false};
      }
      pointers.set(event.pointerId,at);
      surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      const at = offset(event);
      pointers.set(event.pointerId,at);
      if (gesture.kind==='pinch') {
        const [a,b] = pointers.values();
        draftCamera = zoomAt(gesture.camera,distance(a,b)/gesture.distance,gesture.center,point(a,b));
      } else {
        const [x,y] = gesture.start;
        if (!gesture.moved && distance(gesture.start,at) < 5) return;
        gesture.moved = true;
        draftCamera = moveFrom(gesture.camera,at[0]-x,at[1]-y);
      }
      surface.style.cursor = 'grabbing';
      paintCamera();
    });
    surface.addEventListener('pointerup', event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      if (pointers.size) {
        gesture = {kind:'pan',start:pointers.values().next().value,camera:currentCamera(),moved:true};
        return;
      }
      const selection = gesture.kind==='pan' && !gesture.moved && profile.id==='maryland';
      const nextCamera = draftCamera;
      cancelGesture();
      if (nextCamera !== undefined) intents.camera(nextCamera,{commit:true});
      if (selection) {
        const placeId = hitThematic(...screenToWorld(offset(event)));
        (featureTargets.get(placeId) ?? surface).focus({preventScroll:true});
        intents.place(placeId);
      }
    });
    for (const type of ['pointercancel','lostpointercapture']) surface.addEventListener(type, event => {
      if (pointers.has(event.pointerId)) cancelGesture();
    });
    surface.addEventListener('wheel',event => {
      if (!view || gesture || reveal.active || event.ctrlKey || event.metaKey || event.deltaY===0) return;
      event.preventDefault();
      intents.camera(zoomAt(view.camera,event.deltaY<0?1.17:1/1.17,offset(event)),{commit:true});
    },{passive:false});
    surface.addEventListener('dragstart', event => event.preventDefault());
    surface.addEventListener('keydown',event => {
      if (!view || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key==='Escape' && gesture) {
        event.preventDefault();
        event.stopPropagation();
        cancelGesture();
        return;
      }
      if (event.target!==surface && !event.target.matches('.map-feature-target')) return;
      const pan = {ArrowLeft:[76,0],ArrowRight:[-76,0],ArrowUp:[0,76],ArrowDown:[0,-76]}[event.key];
      const factor = event.key==='+' || event.key==='=' ? 1.25 : event.key==='-' ? .8 : null;
      if (!pan && !factor && event.key!=='Home') return;
      event.preventDefault();
      cancelGesture();
      if (pan) intents.camera(moveFrom(view.camera,...pan),{commit:true});
      else if (factor) intents.camera(zoomAt(view.camera,factor,[surface.clientWidth/2,surface.clientHeight/2]),{commit:true});
      else intents.home();
    });
    new ResizeObserver(paintCamera).observe(surface);
    return {render,worldToScreen,cancelGesture};
  }
  window.mountMapViewport = mountMapViewport;
})();
