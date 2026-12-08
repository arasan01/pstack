(() => {
  'use strict';

  const monitorBuses = [[0, 'Master'], [3, 'Broadcast'], ['off', 'Off']];
  const recordBuses = [1, 2, 0, 3];
  const floorDb = -60;

  window.createAudioSettings = function createAudioSettings(app, root) {
    const toolbar = document.getElementById('toolbar');
    let returnFocus;
    let measuredBus;
    let lastReading = -Infinity;

    root.hidden = true;
    root.classList.add('audio-setup');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-labelledby', 'audio-setup-title');
    root.innerHTML = `
      <header class="audio-setup-title">
        <span aria-hidden="true">⌁</span><h2 id="audio-setup-title">Settings – Audio devices / mixer</h2>
        <button type="button" class="audio-setup-close" aria-label="Close audio settings" title="Close">×</button>
      </header>
      <div class="audio-setup-tabs"><span>Audio</span></div>
      <div class="audio-setup-body">
        <section aria-labelledby="audio-setup-io">
          <h3 id="audio-setup-io">Input / output</h3>
          <div class="audio-setup-rows">
            <label for="audio-monitor-output">Monitor output</label><select id="audio-monitor-output" aria-describedby="audio-monitor-scope"></select>
            <span>Physical devices</span><p>Not available in this study. No microphone or device access.</p>
            <p id="audio-monitor-scope" class="audio-setup-wide">Song and Pattern playback only. Browser previews stay on their separate output.</p>
          </div>
          <div class="audio-setup-status">
            <h4>Status</h4>
            <div>
              <p class="audio-setup-run" role="status"></p>
              <div class="audio-setup-meter hid-meter-bank" role="group" aria-label="Monitored bus peak, dBFS">
                <span aria-hidden="true">L</span><span class="audio-setup-rail hid-meter-lane hid-meter-horizontal hid-meter-stretch" aria-hidden="true"><i class="hid-meter-live"></i></span><span class="audio-setup-db" aria-label="Left peak"></span>
                <span aria-hidden="true">R</span><span class="audio-setup-rail hid-meter-lane hid-meter-horizontal hid-meter-stretch" aria-hidden="true"><i class="hid-meter-live"></i></span><span class="audio-setup-db" aria-label="Right peak"></span>
              </div>
              <p class="audio-setup-meter-label">Post-fader bus peak · dBFS</p>
            </div>
          </div>
        </section>
        <section aria-labelledby="audio-setup-mixer">
          <h3 id="audio-setup-mixer">Mixer</h3>
          <div class="audio-setup-rows">
            <label for="audio-rec-source">Default recording track</label><select id="audio-rec-source"></select>
            <label for="audio-rec-start">Recording start</label>
            <select id="audio-rec-start" aria-describedby="audio-rec-start-detail">
              <option value="auto">Start Song if stopped</option><option value="live">Require Song playback</option>
            </select>
            <p id="audio-rec-start-detail" class="audio-setup-wide"></p>
          </div>
        </section>
      </div>`;

    const close = root.querySelector('.audio-setup-close');
    const monitor = root.querySelector('#audio-monitor-output');
    const source = root.querySelector('#audio-rec-source');
    const start = root.querySelector('#audio-rec-start');
    const detail = root.querySelector('#audio-rec-start-detail');
    const status = root.querySelector('.audio-setup-run');
    const bars = [...root.querySelectorAll('.audio-setup-rail')];
    const values = [...root.querySelectorAll('.audio-setup-db')];
    const updateText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

    function insertName(id) {
      return app.project.inserts.find(insert => insert.id === id)?.name;
    }

    function options(select, items, selected) {
      if (select.options.length !== items.length || items.some(([id, label], i) => select.options[i].value !== String(id) || select.options[i].text !== label)) {
        select.replaceChildren(...items.map(([id, label]) => new Option(label, String(id))));
      }
      if (select.value !== String(selected)) select.value = String(selected);
    }

    function render() {
      if (root.hidden) return;
      const prefs = app.audioPreferences;
      options(monitor, monitorBuses.map(([id, label]) => [id, insertName(id) ?? label]), app.ui.monitor);
      options(source, recordBuses.flatMap(id => {
        const name = insertName(id);
        return name ? [[id, name]] : [];
      }), prefs.source);
      start.value = prefs.recordStart;
      updateText(detail, prefs.recordStart === 'live'
        ? 'Start Song playback before recording. The recorder does not start transport in this mode.'
        : 'If transport is stopped, recording starts Song. During Pattern playback, switch to Song first.');
    }

    function tick(transport, meters) {
      if (root.hidden) return;
      const bus = app.ui.monitor;
      const active = bus !== 'off';
      const transportState = transport.playing ? `${transport.mode === 'song' ? 'Song' : 'Pattern'} playing` : 'Transport stopped';
      updateText(status, `${active ? `Monitoring ${insertName(bus) ?? '—'}` : 'Monitor off'} · ${transportState}`);
      const levels = active ? meters.inserts[bus]?.levels : undefined;
      const now = performance.now();
      if (bus === measuredBus && now - lastReading < 125) return;
      measuredBus = bus;
      lastReading = now;
      for (let i = 0; i < bars.length; i++) {
        const db = levels?.[i] > 0 ? 20 * Math.log10(levels[i]) : -Infinity;
        const scale = Math.round(100 * Math.max(0, Math.min(1, (db - floorDb) / -floorDb)));
        const level = `${scale}%`;
        if (bars[i].style.getPropertyValue('--hid-meter-level') !== level) bars[i].style.setProperty('--hid-meter-level', level);
        updateText(values[i], !levels ? '—' : db < floorDb ? '−∞' : db.toFixed(0).replace('-', '−'));
      }
    }

    function position() {
      if (!root.hidden && toolbar) root.style.setProperty('--audio-setup-toolbar-bottom', `${toolbar.getBoundingClientRect().bottom + 5}px`);
    }

    function show() {
      if (root.hidden) {
        returnFocus = document.activeElement;
        root.hidden = false;
        position();
        lastReading = -Infinity;
        for (let i = 0; i < bars.length; i++) {
          bars[i].style.setProperty('--hid-meter-level', '0%');
          updateText(values[i], '—');
        }
        updateText(status, '');
        render();
      }
      monitor.focus({ preventScroll: true });
    }

    function hide() {
      const restore = root.contains(document.activeElement);
      root.hidden = true;
      if (restore) {
        const target = returnFocus?.getClientRects().length && returnFocus !== document.body ? returnFocus : document.querySelector('[data-menu="options"]');
        target?.focus({ preventScroll: true });
      }
      returnFocus = undefined;
    }

    monitor.addEventListener('change', () => app.monitor(monitor.value === 'off' ? 'off' : Number(monitor.value)));
    source.addEventListener('change', () => app.setAudioPreferences({ source: Number(source.value) }));
    start.addEventListener('change', () => app.setAudioPreferences({ recordStart: start.value }));
    close.addEventListener('click', hide);
    root.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      event.preventDefault();
      hide();
    });
    if (toolbar) new ResizeObserver(position).observe(toolbar);

    return { show, render, tick };
  };
})();
