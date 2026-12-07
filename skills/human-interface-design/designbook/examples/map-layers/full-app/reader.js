(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  const root = document.querySelector('.reader');
  const launcher = document.querySelector('.published-profile-links');
  if (params.get('gallery') === '1') {
    document.title = 'Map Layers — Design review';
    root.hidden = true;
    launcher.hidden = false;
    return;
  }
  const bridge = window.parent !== window && params.get('studio') === '1' && params.get('instance')
    ? window.StudioApp : null;
  const picker = root.querySelector('.reader-publication-picker');
  const choices = picker.querySelectorAll('[data-publication-choice]');

  const {home, boundary, layers, places} = GreywaterAtlas;
  const titles = {
    ny: 'Greywater Yesterday and Today (Media Map Swipe)',
    noaa: 'Greywater Flood Inundation',
    maryland: 'Greywater District Conditions'
  };
  for (const choice of choices) {
    choice.setAttribute('aria-label', `${choice.textContent}: ${titles[choice.value]}`);
  }
  const bookmarks = {
    ny: ['sentinel', 'ferry', 'canal', 'survey-title'],
    noaa: ['sentinel', 'ferry', 'canal'],
    maryland: []
  };
  const publication = params.get('publication');
  let id = Object.hasOwn(titles, publication) ? publication : 'ny';
  const profileFor = id => ({
    id,
    title: titles[id],
    attribution: 'Greywater Valley · Original fictional cartography and sample data',
    bookmarks: bookmarks[id]
  });
  let profile = profileFor(id);
  function paintPublication() {
    document.title = profile.title;
    root.dataset.publication = id;
    root.setAttribute('aria-label', profile.title);
    for (const choice of choices) {
      choice.setAttribute('aria-pressed', String(choice.value === id));
    }
  }
  const viewport = root.querySelector('.reader-viewport');
  const floodLayerIds = Object.keys(layers);
  const layersFor = id => id === 'noaa' ? floodLayerIds : [];
  const popupModes = ['anchored', 'docked', 'anchored-collapsed', 'docked-collapsed'];
  const initialView = id => ({
    camera: home, divider: id === 'noaa' ? 40 : id === 'ny' ? 35 : null,
    visibleLayers: id === 'noaa' ? ['1ft'] : [], layerOrder: layersFor(id),
    selectedPlaceId: null, popupMode: null, skipIntroduction: false
  });
  const clamp = (value, min, max, fallback) => Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
  function constrainCamera(camera) {
    const bounded = id === 'maryland';
    return {
      x: clamp(camera?.x, bounded ? boundary.minX : -260, bounded ? boundary.maxX : 1740, home.x),
      y: clamp(camera?.y, bounded ? boundary.minY : -160, bounded ? boundary.maxY : 1080, home.y),
      scale: clamp(camera?.scale, bounded ? boundary.minScale : .7, boundary.maxScale, home.scale)
    };
  }
  function canSelect(placeId) {
    if (id === 'ny' || !Object.hasOwn(places, placeId)) return false;
    return id === 'noaa' ? placeId !== 'survey-title' : Boolean(places[placeId].polygon);
  }

  // Only committed reading state belongs in the file URL. Transient panels and gestures do not.
  function restore() {
    const initial = initialView(id);
    const encoded = new URLSearchParams(location.hash.slice(1)).get('view');
    if (!encoded) return initial;
    let saved;
    try { saved = JSON.parse(encoded); } catch (error) {
      if (error instanceof SyntaxError) return initial;
      throw error;
    }
    if (saved?.id !== id) return initial;
    const layerIds = layersFor(id);
    const order = Array.isArray(saved.layerOrder) ? saved.layerOrder : [];
    const selectedPlaceId = canSelect(saved.selectedPlaceId) ? saved.selectedPlaceId : null;
    return {
      camera: constrainCamera(saved.camera),
      divider: initial.divider === null ? null : clamp(saved.divider, 0, 100, initial.divider),
      visibleLayers: Array.isArray(saved.visibleLayers) ? layerIds.filter(layer => saved.visibleLayers.includes(layer)) : initial.visibleLayers,
      layerOrder: [...new Set([...order.filter(layer => layerIds.includes(layer)), ...layerIds])],
      selectedPlaceId,
      popupMode: selectedPlaceId ? popupModes.includes(saved.popupMode) ? saved.popupMode : 'anchored' : null,
      skipIntroduction: id === 'noaa' && saved.skipIntroduction === true
    };
  }
  let view = restore();
  const hostedViews = bridge ? new Map([[id,view]]) : null;

  function paint() {
    map.render(profile, view);
    controls.render(profile, view);
  }
  function commit(patch) {
    view = {...view, ...patch};
    if (hostedViews) hostedViews.set(id,view);
    else {
      const fragment = new URLSearchParams({view:JSON.stringify({id, ...view})});
      history.replaceState(null, '', `#${fragment}`);
    }
    paint();
  }
  function placeCamera(placeId) {
    const place = places[placeId];
    return constrainCamera({x:place.point[0], y:place.point[1], scale:place.scale});
  }
  const commands = {
    home: () => commit({camera:home}),
    zoom: factor => commit({camera:constrainCamera({...view.camera, scale:view.camera.scale * factor})}),
    jump: placeId => commit({camera:placeCamera(placeId)}),
    reveal: divider => commit({divider}),
    setLayer(layerId, visible) {
      commit({visibleLayers:layersFor(id).filter(layer => layer === layerId ? visible : view.visibleLayers.includes(layer))});
    },
    reorderLayer(layerId, index) {
      const layerOrder = view.layerOrder.filter(layer => layer !== layerId);
      layerOrder.splice(index, 0, layerId);
      commit({layerOrder});
    },
    selectPlace(placeId) {
      if (canSelect(placeId)) commit({selectedPlaceId:placeId, popupMode:'anchored', camera:placeCamera(placeId)});
    },
    setPopup: popupMode => commit({popupMode}),
    zoomToPlace: placeId => commit({camera:placeCamera(placeId)}),
    closePopup: () => commit({selectedPlaceId:null, popupMode:null}),
    skipIntroduction: skipIntroduction => commit({skipIntroduction})
  };
  const map = mountMapViewport(viewport, {
    camera: camera => commit({camera}),
    divider: commands.reveal,
    home: commands.home,
    place(placeId) {
      if (placeId === null) commands.closePopup();
      else if (canSelect(placeId)) commit({selectedPlaceId:placeId, popupMode:'anchored'});
    }
  });
  const controls = mountReaderControls({root, viewport, worldToScreen:map.worldToScreen, commands});
  paintPublication();
  paint();

  if (!bridge) {
    window.addEventListener('hashchange', () => {
      map.cancelGesture();
      view = restore();
      paint();
    });
    return;
  }

  function choosePublication(event) {
    const next = event.currentTarget.value;
    if (next === id) return;
    map.cancelGesture();
    id = next;
    profile = profileFor(id);
    view = hostedViews.get(id) ?? initialView(id);
    paintPublication();
    paint();
  }
  for (const choice of choices) choice.addEventListener('click', choosePublication);
  bridge.connect({id:'map-layers', onState({active, visible}) {
    if (picker.hidden) {
      root.querySelector('.reader-review-link').hidden = true;
      picker.hidden = false;
    }
    if (!active || !visible) map.cancelGesture();
  }});
})();
