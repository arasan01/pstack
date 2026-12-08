(() => {
  'use strict';

  const defaults = { tint: '#939da9', emission: 0 };
  const source = `shader_type spatial;

uniform vec4 tint : source_color = vec4(0.576, 0.616, 0.663, 1.0);
uniform float emission : hint_range(0.0, 1.0, 0.01) = 0.0;

void fragment() {
\tALBEDO = tint.rgb;
\tROUGHNESS = 0.86;
\tEMISSION = tint.rgb * emission;
}`;
  const sameMaterial = (a, b) => a?.tint === b?.tint && a?.emission === b?.emission;
  const hex = /^#[0-9a-f]{6}$/i;
  const rgb = (value) => {
    const packed = Number.parseInt(value.slice(1), 16);
    return [packed >> 16, (packed >> 8) & 255, packed & 255];
  };
  const defaultRgb = rgb(defaults.tint);
  const clampByte = (value) => Math.min(255, Math.max(0, value));

  function color(base, material) {
    const channels = typeof base === 'string' ? rgb(base) : base;
    if (!material || sameMaterial(material, defaults)) return channels;
    const tint = rgb(material.tint);
    return channels.map((channel, index) => {
      const albedo = clampByte(channel + tint[index] - defaultRgb[index]);
      const light = material.emission * (.42 + .38 * tint[index] / 255);
      return Math.round(albedo + (255 - albedo) * light);
    });
  }

  function addSource(container) {
    const keyword = /\b(shader_type|spatial|uniform|vec4|float|source_color|hint_range|void|fragment|ALBEDO|ROUGHNESS|EMISSION)\b/g;
    source.split('\n').forEach((line, index) => {
      const row = document.createElement('span');
      row.className = 'shader-line';
      const number = document.createElement('span');
      number.className = 'shader-line-number';
      number.setAttribute('aria-hidden', 'true');
      number.textContent = index + 1;
      const text = document.createElement('span');
      let end = 0;
      for (const { 0: token, index: start } of line.matchAll(keyword)) {
        text.append(line.slice(end, start));
        const highlight = document.createElement('span');
        highlight.className = /^[A-Z]/.test(token) ? 'shader-output-token' : 'shader-language-token';
        highlight.textContent = token;
        text.append(highlight);
        end = start + token.length;
      }
      text.append(line.slice(end), '\n');
      row.append(number, text);
      container.append(row);
    });
  }

  function SceneShader(root, { commit, preview, report }) {
    root.innerHTML = `
      <div class="shader-workbench" aria-label="Shader Editor" role="region">
        <div class="shader-resources" aria-label="Shader resources">
          <button id="shader-resource" type="button" aria-pressed="false" aria-controls="shader-workspace">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" d="M3 1.5h6l4 4v9H3z M9 1.5v4h4 M5.5 9h5 M5.5 11.5H9"/></svg>
            <span><strong>GateStone</strong><small>gate_stone.gdshader</small></span>
          </button>
        </div>
        <p id="shader-start" class="shader-empty">Select GateStone to inspect the shader and its material.</p>
        <div id="shader-workspace" class="shader-workspace" hidden>
          <section class="shader-source-pane" aria-labelledby="shader-file-title">
            <header class="shader-source-tab"><strong id="shader-file-title">gate_stone.gdshader</strong><span>Read-only</span></header>
            <pre id="shader-source" aria-label="Shader source" tabindex="0"><code></code></pre>
            <p class="shader-note">Read-only Godot example. This preview does not compile shader code.</p>
          </section>
          <section class="shader-parameters" aria-labelledby="shader-parameters-title">
            <header class="shader-parameters-head"><h3 id="shader-parameters-title">Shader Parameters</h3><span id="shader-target"></span></header>
            <p id="shader-no-target" class="shader-note">Open Courtyard to preview GateStone on ExitGate.</p>
            <div id="shader-controls" hidden>
              <div class="shader-field">
                <label for="shader-tint">Tint</label>
                <div class="shader-tint-control">
                  <input id="shader-tint-picker" type="color" aria-label="Tint color picker">
                  <input id="shader-tint" type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-describedby="shader-state">
                </div>
              </div>
              <div class="shader-field">
                <label for="shader-emission">Emission</label>
                <div class="shader-emission-control">
                  <input id="shader-emission" type="range" min="0" max="1" step="0.01">
                  <span id="shader-emission-value" aria-hidden="true"></span>
                </div>
              </div>
              <div class="shader-actions">
                <div class="shader-applied"><span>Applied</span><span id="shader-saved"></span></div>
                <button id="shader-reset" type="button" title="Restore the last applied parameters" disabled>Reset</button>
                <button id="shader-apply" type="button" disabled>Apply</button>
              </div>
              <p id="shader-state" class="shader-note" role="status"></p>
            </div>
          </section>
        </div>
      </div>`;
    const $ = (id) => root.querySelector(`#${id}`);
    const resource = $('shader-resource');
    const workspace = $('shader-workspace');
    const tint = $('shader-tint');
    const picker = $('shader-tint-picker');
    const emission = $('shader-emission');
    const apply = $('shader-apply');
    const reset = $('shader-reset');
    const state = $('shader-state');
    addSource($('shader-source').firstElementChild);

    let binding, open = false, visible = false, previewed = null;
    const valid = (value) => hex.test(value.tint);
    const canonical = (value) => ({ tint: value.tint.toLowerCase(), emission: value.emission });

    function setPreview(value) {
      if (sameMaterial(value, previewed)) return;
      previewed = value;
      preview(value);
    }

    function sync() {
      resource.setAttribute('aria-pressed', String(open));
      workspace.hidden = !open;
      $('shader-start').hidden = open;
      $('shader-target').textContent = binding?.target.name ?? '';
      $('shader-no-target').hidden = !!binding;
      $('shader-controls').hidden = !binding;
      if (!binding) {
        setPreview(null);
        return;
      }

      const { saved, draft } = binding;
      const shown = draft ?? saved;
      const current = valid(shown) ? canonical(shown) : null;
      const changed = current && !sameMaterial(current, saved);
      if (tint.value !== shown.tint) tint.value = shown.tint;
      tint.setAttribute('aria-invalid', String(!current));
      picker.value = current?.tint ?? saved.tint;
      emission.value = shown.emission;
      $('shader-emission-value').textContent = shown.emission.toFixed(2);
      $('shader-saved').textContent = `${saved.tint} · ${saved.emission.toFixed(2)}`;
      apply.disabled = !changed;
      reset.disabled = !draft;
      const message = !current ? 'Enter a hex color as #RRGGBB.' : changed ? 'Live preview · not applied' : 'Viewport shows applied values.';
      if (state.textContent !== message) state.textContent = message;
      setPreview(visible && open && changed ? current : null);
    }

    function edit(tintValue, emissionValue) {
      const value = { tint: tintValue, emission: emissionValue };
      binding.draft = valid(value) && sameMaterial(canonical(value), binding.saved) ? null : value;
      sync();
    }

    resource.addEventListener('click', () => {
      open = true;
      sync();
    });
    tint.addEventListener('input', () => edit(tint.value, emission.valueAsNumber));
    picker.addEventListener('input', () => edit(picker.value, emission.valueAsNumber));
    emission.addEventListener('input', () => edit(tint.value, emission.valueAsNumber));
    apply.addEventListener('click', () => {
      const value = canonical(binding.draft);
      binding.draft = null;
      commit(value, 'Change GateStone shader parameters');
      sync();
      tint.focus({ preventScroll: true });
    });
    reset.addEventListener('click', () => {
      binding.draft = null;
      sync();
      tint.focus({ preventScroll: true });
      report(`${binding.target.name}: restored the applied GateStone parameters.`);
    });

    let parked;
    return {
      render({ material, target, sceneId }) {
        visible = true;
        if (target) {
          const saved = material ? canonical(material) : defaults;
          if (!parked || parked.sceneId !== sceneId || parked.target.id !== target.id) {
            parked = { sceneId, target, saved, draft: null };
          } else {
            if (!sameMaterial(parked.saved, saved)) parked.draft = null;
            parked.target = target;
            parked.saved = saved;
          }
          binding = parked;
        } else {
          if (parked?.sceneId === sceneId) parked = null;
          binding = null;
        }
        sync();
      },
      suspend() {
        visible = false;
        setPreview(null);
      },
    };
  }

  SceneShader.color = color;
  window.SceneShader = SceneShader;
})();
