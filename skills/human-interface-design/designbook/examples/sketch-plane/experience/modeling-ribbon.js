(() => {
  'use strict';

  function mount(ribbon) {
    const tabs = ribbon.querySelector('.ribbon-tabs');
    // Autodesk's captured 2024 workspace shows this tab order. Current 2027 help
    // documents command behavior, not the contents of these study panels.
    tabs.querySelector('[data-ribbon="home"]').insertAdjacentHTML('afterend', `
      <button type="button" data-ribbon="solid" aria-controls="ribbon-solid" aria-pressed="false">Solid</button>
      <button type="button" data-ribbon="surface" aria-controls="ribbon-surface" aria-pressed="false">Surface</button>
      <button type="button" data-ribbon="mesh" aria-controls="ribbon-mesh" aria-pressed="false">Mesh</button>
      <button type="button" data-ribbon="visualize" aria-controls="ribbon-visualize" aria-pressed="false">Visualize</button>
    `);
    ribbon.querySelector('[data-panel="home"]').insertAdjacentHTML('afterend', `
      <div class="ribbon-panels modeling-panels" id="ribbon-solid" data-panel="solid" hidden>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-solid-name">
          <button type="button" data-action="presspull" class="major"><svg aria-hidden="true"><use href="#mark-press"/></svg>Presspull</button>
          <button type="button" data-action="extrude" class="major"><svg aria-hidden="true"><use href="#mark-face"/></svg>Extrude</button>
          <span class="panel-name" id="modeling-solid-name">Modeling</span>
        </div>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-section-name">
          <button type="button" data-action="section" class="major" aria-pressed="false"><svg aria-hidden="true"><use href="#mark-layer"/></svg>Section Plane</button>
          <div class="modeling-section">
            <div class="modeling-section-label">
              <label for="modeling-section-height">Section height</label>
              <span class="modeling-section-value" aria-hidden="true"></span>
            </div>
            <input type="range" id="modeling-section-height" data-modeling-value="section-height" min="0" step="any">
          </div>
          <span class="panel-name" id="modeling-section-name">Section</span>
        </div>
      </div>
      <div class="ribbon-panels modeling-panels" id="ribbon-surface" data-panel="surface" hidden>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-surface-name">
          <button type="button" data-action="planarsurface" class="major" title="Create a plane from the source profile"><svg aria-hidden="true"><use href="#mark-layer"/></svg>Planar Surface</button>
          <div class="ribbon-stack">
            <button type="button" data-action="removesurface" disabled>Remove Surface</button>
          </div>
          <span class="panel-name" id="modeling-surface-name">Create</span>
        </div>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-extract-name">
          <button type="button" data-action="extractedges" class="major" title="Copy the selected planar face boundary as edges"><svg aria-hidden="true"><use href="#mark-face"/></svg>Extract Face Edges</button>
          <div class="ribbon-stack">
            <button type="button" data-action="clearedges" disabled>Clear Extracted Edges</button>
            <div class="modeling-state" role="status">No extracted edges</div>
          </div>
          <span class="panel-name" id="modeling-extract-name">Planar Face Edges</span>
        </div>
      </div>
      <div class="ribbon-panels modeling-panels" id="ribbon-mesh" data-panel="mesh" hidden>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-mesh-name">
          <button type="button" data-action="mesh-edges" class="major" aria-pressed="false"><svg aria-hidden="true"><use href="#mark-face"/></svg>Mesh Edges</button>
          <label class="modeling-field">Mesh level <select data-modeling-value="mesh-level">
            <option value="off">Off</option><option value="0">0</option><option value="1">1</option><option value="2">2</option>
          </select></label>
          <span class="panel-name" id="modeling-mesh-name">Mesh Display</span>
        </div>
      </div>
      <div class="ribbon-panels modeling-panels" id="ribbon-visualize" data-panel="visualize" hidden>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-style-name">
          <label class="modeling-field">Visual style <select data-modeling-value="visual-style">
            <option value="realistic">Realistic (Fast)</option><option value="conceptual">Conceptual</option>
            <option value="gray">Shades of Gray</option><option value="wire">2D Wireframe</option>
          </select></label>
          <span class="panel-name" id="modeling-style-name">Visual Styles</span>
        </div>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-light-name">
          <label class="modeling-field">Light direction <select data-modeling-value="light-direction">
            <option value="front">Front</option><option value="side">Side</option><option value="back">Back</option>
          </select></label>
          <span class="panel-name" id="modeling-light-name">Lighting</span>
        </div>
        <div class="ribbon-group" role="group" aria-labelledby="modeling-camera-name">
          <button type="button" data-action="perspective" class="major" aria-pressed="false"><svg aria-hidden="true"><use href="#mark-orbit"/></svg>Perspective</button>
          <div class="ribbon-stack">
            <button type="button" data-action="save-view">Save View</button>
            <button type="button" data-action="restore-view" disabled>Restore View</button>
          </div>
          <span class="panel-name" id="modeling-camera-name">Camera</span>
        </div>
      </div>
    `);

    tabs.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const {key, target} = event;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key) || !target.matches('[data-ribbon]')) return;
      const buttons = Array.from(tabs.querySelectorAll('[data-ribbon]:not([hidden]):not(:disabled)'));
      const index = buttons.indexOf(target);
      const next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1
        : (index + (key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next].focus();
    });

    const section = ribbon.querySelector('[data-action="section"]');
    const height = ribbon.querySelector('[data-modeling-value="section-height"]');
    const heightValue = ribbon.querySelector('.modeling-section-value');
    const removeSurface = ribbon.querySelector('[data-action="removesurface"]');
    const clearEdges = ribbon.querySelector('[data-action="clearedges"]');
    const edgeState = ribbon.querySelector('.modeling-state');
    const meshLevel = ribbon.querySelector('[data-modeling-value="mesh-level"]');
    const meshEdges = ribbon.querySelector('[data-action="mesh-edges"]');
    const visualStyle = ribbon.querySelector('[data-modeling-value="visual-style"]');
    const lightDirection = ribbon.querySelector('[data-modeling-value="light-direction"]');
    const perspective = ribbon.querySelector('[data-action="perspective"]');
    const restoreView = ribbon.querySelector('[data-action="restore-view"]');
    const model = window.SketchModel;

    function render({view, data}) {
      section.setAttribute('aria-pressed', Number.isFinite(view.sectionZ));
      height.max = model.distanceRange(data, 'create').max;
      height.value = view.sectionZ ?? model.rise(data) / 2;
      const reading = `${height.value} mm`;
      heightValue.textContent = reading;
      height.setAttribute('aria-valuetext', reading);
      clearEdges.disabled = !data.extractedFace;
      removeSurface.disabled = data.planarSurface !== true;
      const edges = data.extractedFace ? 'Edges extracted' : 'No extracted edges';
      if (edgeState.textContent !== edges) edgeState.textContent = edges;
      meshLevel.value = view.meshLevel ?? 'off';
      meshEdges.setAttribute('aria-pressed', view.meshEdges ?? true);
      lightDirection.value = view.light ?? 'front';
      visualStyle.value = view.visualStyle;
      perspective.setAttribute('aria-pressed', Boolean(view.perspective));
      restoreView.disabled = !data.namedViews?.length;
    }

    return {render};
  }

  window.SketchModelingRibbon = {mount};
})();
