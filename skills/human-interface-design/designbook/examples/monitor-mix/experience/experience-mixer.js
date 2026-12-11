(() => {
  'use strict';

  const effects = new Map([
    ['Low shelf', 'Fixed low-frequency shelf'],
    ['High cut', 'Fixed low-pass filter'],
    ['Compressor', 'Fixed dynamics compressor'],
  ]);
  const editableDestinations = [0, 3];
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const db = linear => 20 * Math.log10(linear);
  const percent = linear => `${100 * clamp((db(linear) + 60) / 66, 0, 1)}%`;
  const readDb = linear => linear > 0 ? db(linear).toFixed(1).replace('-', '−') : '−∞';
  const gainDb = linear => clamp(db(linear), -60, 6).toFixed(1);
  const linearGain = value => value <= -60 ? 0 : 10 ** (value / 20);
  const panText = value => !value ? 'Center' : `${Math.round(Math.abs(value) * 100)}% ${value < 0 ? 'left' : 'right'}`;
  const escape = text => String(text).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
  const hasRoute = (insert, id) => Object.hasOwn(insert.sends, id);

  function reaches(inserts, from, target, seen = new Set()) {
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    const insert = inserts.find(item => item.id === from);
    return !!insert && Object.keys(insert.sends).some(id => reaches(inserts, Number(id), target, seen));
  }

  function meterMarkup(scale = false) {
    return `<span class="mx-meter hid-meter-bank" aria-hidden="true">
      ${scale ? '<span class="mx-scale">' + [6, 0, -6, -12, -18, -24, -36, -48, -60].map(value => `<span style="bottom:${(value + 60) / 66 * 100}%">${value}</span>`).join('') + '</span>' : ''}
      <span class="hid-meter-lane hid-meter-stretch"><i class="hid-meter-live"></i><b class="hid-meter-peak" hidden></b></span><span class="hid-meter-lane hid-meter-stretch"><i class="hid-meter-live"></i><b class="hid-meter-peak" hidden></b></span>
    </span>`;
  }

  window.createMixer = function createMixer(app, root) {
    let inspector = true;
    let meterTall = false;
    let eqExpanded = false;
    let fxExpanded = -1;
    let renameId = null;
    let renameDraft = '';
    let audition = null;
    let draggedSlot = null;
    let stage, bank, wires, stripMeters = [], edgeMeters = [], selectedReadouts = [];
    let projectSession = app.ui.projectSession;
    let nextReadoutAt = 0;
    const restoredGains = new Map();
    const track = id => app.project.inserts.find(item => item.id === id);
    const current = () => track(app.ui.insert) ?? track(0);
    const routeKey = (source, dest) => `${source}:${dest}`;

    function editTrack(id, label, change) {
      app.edit(label, project => change(project.inserts.find(item => item.id === id)));
    }

    function routeAvailable(source, dest) {
      return source.id !== 0 && editableDestinations.includes(dest.id) && !reaches(app.project.inserts, dest.id, source.id);
    }

    function toggleRoute(source, dest) {
      const key = routeKey(source.id, dest.id);
      const on = hasRoute(source, dest.id);
      if (!on && !routeAvailable(source, dest)) return;
      if (on) restoredGains.set(key, source.sends[dest.id]);
      editTrack(source.id, `${on ? 'Disconnect' : 'Connect'} ${source.name} → ${dest.name}`, insert => {
        if (on) delete insert.sends[dest.id];
        else insert.sends[dest.id] = restoredGains.get(key) ?? 1;
      });
      app.status(`${source.name} → ${dest.name}: ${on ? 'disconnected' : 'connected'}`);
    }

    function portMarkup(dest, source) {
      if (source.id === dest.id) return `<span class="mx-port mx-port-source" data-port="${dest.id}" title="Selected source: ${escape(source.name)}" aria-label="Selected source: ${escape(source.name)}"><i></i></span>`;
      const on = hasRoute(source, dest.id);
      const editable = routeAvailable(source, dest);
      const description = `${source.name} to ${dest.name}`;
      const incoming = app.project.inserts.some(other => other.id !== source.id && hasRoute(other, dest.id));
      const arrow = `<i aria-hidden="true"></i>${incoming ? '<b class="mx-other-feed" aria-hidden="true"></b>' : ''}`;
      if (!editable) {
        const blocked = reaches(app.project.inserts, dest.id, source.id);
        return `<span class="mx-port mx-port-static${on ? ' mx-connected' : ''}" data-port="${dest.id}" title="${escape(description)}: ${on ? 'connected' : blocked ? 'unavailable · feedback' : 'unavailable'}">${arrow}</span>`;
      }
      return `<button type="button" class="mx-port${on ? ' mx-connected' : ''}" data-port="${dest.id}" data-mx="route" data-id="${dest.id}"
          aria-label="${escape(description)} send" aria-pressed="${on}" title="${escape(on ? `Disconnect ${description}` : `Connect ${description}`)}">${arrow}</button>
        ${on ? `<label class="mx-send-knob" style="--angle:${-135 + 270 * (Number(gainDb(source.sends[dest.id])) + 60) / 66}deg">
          <input type="range" data-mx="send-gain" data-id="${dest.id}" min="-60" max="6" step="0.1" value="${gainDb(source.sends[dest.id])}"
            aria-label="${escape(description)} send level" aria-valuetext="${readDb(source.sends[dest.id])} dB" title="${escape(description)} · ${readDb(source.sends[dest.id])} dB">
        </label>` : ''}`;
    }

    function stripMarkup(insert, source) {
      const id = insert.id;
      const isSelected = id === source.id;
      const name = escape(insert.name);
      const pan = insert.pan;
      const fxCount = insert.fx.filter(effect => effect.on).length;
      return `<div class="mx-strip${id === 0 ? ' mx-master' : ''}" data-insert="${id}" data-mx-selected="${isSelected}" style="--track-color:${escape(insert.color || '#72838c')}">
        <button type="button" class="mx-track-head" data-mx="select" data-id="${id}" aria-label="Select ${name}" aria-pressed="${isSelected}" title="${name} · ${fxCount} active effects"><span>${id || 'M'}</span>${fxCount ? '<b aria-hidden="true">ƒx</b>' : ''}</button>
        <button type="button" class="mx-track-name" data-mx="select" data-id="${id}" aria-label="Select ${name}, insert ${id}" aria-pressed="${isSelected}" title="${name} · right-click to rename">${name}</button>
        <label class="mx-pan" style="--angle:${pan * 130}deg">
          <input type="range" data-mx="pan" data-id="${id}" min="-1" max="1" step="0.01" value="${pan}"
            aria-label="${name} pan" aria-valuetext="${panText(pan)}" title="${name} pan · ${panText(pan)}">
        </label>
        <div class="mx-leaf hid-fader-overlap">
          ${meterMarkup()}
          <label class="mx-fader hid-fader-layer" style="--hid-fader-position:${(Number(gainDb(insert.gain)) + 60) / 66 * 100}%">
            <input class="hid-fader hid-fader-vertical hid-fader-hit hid-fader-hit-transparent" type="range" data-mx="gain" data-id="${id}" min="-60" max="6" step="0.1" value="${gainDb(insert.gain)}"
              aria-label="${name} volume fader" aria-valuetext="${readDb(insert.gain)} dB">
            <span class="hid-fader-cap" aria-hidden="true"></span><span class="mx-fader-value hid-fader-readout" aria-hidden="true">${readDb(insert.gain)} <small>dB</small></span>
          </label>
        </div>
        <output class="mx-peak" aria-live="off" aria-label="${name} highest held peak in dBFS" title="Higher held peak · L/R · dBFS">—</output>
        <button type="button" class="mx-mute" data-mx="mute" data-id="${id}" aria-label="Mute ${name} track" aria-pressed="${insert.muted}" title="Mute ${name} track"><span>M</span></button>
        <div class="mx-port-zone">${portMarkup(insert, source)}</div>
      </div>`;
    }

    function evidenceRow(source, dest) {
      const connected = hasRoute(source, dest.id);
      return `<div class="mx-edge" data-edge-source="${source.id}" data-edge-dest="${dest.id}" data-edge-connected="${connected}">
        <span title="${escape(source.name)} → ${escape(dest.name)}">${escape(source.name)} → ${escape(dest.name)}</span>
        <span class="mx-edge-value">${connected ? '— / —' : 'Disconnected'}</span>
      </div>`;
    }

    function slotMarkup(source, index) {
      const fx = source.fx[index];
      const name = fx ? escape(fx.type) : `Slot ${index + 1}`;
      return `<li class="mx-slot${fx ? ' mx-slot-loaded' : ''}" data-slot="${index}">
        <button type="button" data-mx="slot-menu" data-id="${index}" class="mx-slot-menu" aria-label="${fx ? `${name} menu` : `Add effect to slot ${index + 1}`}" aria-haspopup="menu">▸</button>
        <button type="button" data-mx="${fx ? 'effect' : 'slot-menu'}" data-id="${index}" class="mx-slot-name" ${fx ? `aria-expanded="${fxExpanded === index}" draggable="true"` : ''}>${name}</button>
        ${fx ? `<button type="button" data-mx="bypass" data-id="${index}" aria-label="Enable ${name} in slot ${index + 1}" aria-pressed="${fx.on}" class="mx-slot-bypass" title="Bypass ${name}"><i class="mx-lamp"></i></button>` : '<span class="mx-slot-empty" aria-hidden="true">·</span>'}
      </li>${fx && fxExpanded === index ? `<li class="mx-slot-details">${escape(effects.get(fx.type))} · ${fx.on ? 'enabled' : 'bypassed'}</li>` : ''}`;
    }

    function inspectorMarkup(source, inserts) {
      const master = track(0);
      const broadcast = track(3);
      const monitorSources = inserts.filter(item => item.id === 1 || item.id === 2);
      const feeds = monitorSources.map(item => evidenceRow(item, master));
      feeds.push(...monitorSources.map(item => evidenceRow(item, broadcast)));
      if (source.id !== 0 && !monitorSources.includes(source)) feeds.push(evidenceRow(source, master));
      for (const item of inserts) {
        if (item.id !== 0 && item.id !== 3 && !monitorSources.includes(item) && (item === source || hasRoute(item, broadcast.id))) {
          feeds.push(evidenceRow(item, broadcast));
        }
      }
      const inputs = app.project.channels.filter(channel => channel.insert === source.id).map(channel => channel.name).join(', ');
      return `<aside class="mx-inspector" aria-label="${escape(source.name)} track inspector">
        <header>${renameId === source.id ? `<input class="mx-rename" data-mx="rename-field" data-id="${source.id}" aria-label="Rename mixer track ${escape(source.name)}" maxlength="48" value="${escape(renameDraft)}"><button type="button" data-mx="apply-rename" aria-label="Apply track name" title="Apply track name">✓</button><button type="button" data-mx="cancel-rename" aria-label="Cancel track rename" title="Cancel track rename">×</button>` : `<span>${escape(source.name)}</span><button type="button" data-mx="rename" data-id="${source.id}" aria-label="Rename ${escape(source.name)} track" title="Rename track (F2)">✎</button>`}</header>
        <div class="mx-device"><small>Input</small><span title="${escape(inputs || 'No assigned source')}">${escape(inputs || '(none)')}</span></div>
        <ol class="mx-slots" aria-label="Effects in signal order">${Array.from({length: Math.max(10, Math.min(25, source.fx.length + 1))}, (_, index) => slotMarkup(source, index)).join('')}</ol>
        <button class="mx-eq" type="button" data-mx="eq" aria-expanded="${eqExpanded}"><span aria-hidden="true">${eqExpanded ? '▾' : '▸'}</span> Equalizer <svg viewBox="0 0 52 12" aria-hidden="true"><path d="M1 6H51"/></svg></button>
        ${eqExpanded ? '<div class="mx-eq-detail" role="img" aria-label="Integrated equalizer · flat response"><svg viewBox="0 0 176 36" aria-hidden="true"><path class="mx-eq-grid" d="M0 9H176M0 27H176M28 0V36M57 0V36M86 0V36M115 0V36M144 0V36"/><path d="M0 18H176"/></svg><small>Flat · add a filter in the effects slots</small></div>' : ''}
        <section class="mx-evidence" aria-label="Measured post-fader sends">
          <div class="mx-evidence-title">Post-fader sends <small>L / R <span>dBFS</span></small></div>
          ${feeds.join('')}
          <div class="mx-edge mx-aggregate"><span>${escape(broadcast.name)} output</span><span class="mx-edge-value">— / —</span></div>
        </section>
        <div class="mx-device mx-device-out"><small>Output</small><span>${source.id === 0 ? 'Master' : source.id === 3 ? 'Broadcast bus' : 'Track sends'}</span></div>
      </aside>`;
    }

    function preserveFocus() {
      const active = document.activeElement;
      return root.contains(active) && active.dataset.mx ? `[data-mx="${active.dataset.mx}"]${active.dataset.id === undefined ? '' : `[data-id="${active.dataset.id}"]`}` : null;
    }

    function render() {
      releaseAudition();
      if (projectSession !== app.ui.projectSession) {
        projectSession = app.ui.projectSession;
        restoredGains.clear();
        renameId = null;
        fxExpanded = -1;
      }
      const focused = preserveFocus();
      const scroll = bank?.scrollLeft || 0;
      const slotScroll = root.querySelector('.mx-slots')?.scrollTop || 0;
      const source = current();
      const inserts = app.project.inserts;
      const monitor = app.ui.monitor;
      for (const insert of inserts) for (const [dest, gain] of Object.entries(insert.sends)) restoredGains.set(routeKey(insert.id, dest), gain);
      nextReadoutAt = 0;
      root.innerHTML = `<div class="mx-panel${inspector ? '' : ' mx-no-inspector'}${meterTall ? ' mx-tall' : ''}">
        <div class="mx-toolbar" aria-label="Mixer controls">
          <button type="button" data-mx="menu" aria-label="Mixer menu" aria-haspopup="menu" title="Mixer menu">▸</button>
          <button type="button" data-mx="meter-view" aria-label="Give peak meters more space" aria-pressed="${meterTall}" title="Expand stereo meters"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4H6V13H3ZM10 2H13V13H10Z"/></svg></button>
          <button type="button" data-mx="inspector" aria-label="Show track inspector and effects" aria-pressed="${inspector}" title="Track inspector & effects"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v9h-11zM9.5 4v8"/></svg></button>
          <span class="mx-layout">${meterTall ? 'Wide meters' : 'Compact'}</span>
          <label class="mx-monitor" title="Local audition only; project sends are unchanged"><span>Monitor</span><select data-mx="monitor" aria-label="Local monitor output">
            <option value="0" ${monitor === 0 ? 'selected' : ''}>Master</option>
            <option value="3" ${monitor === 3 ? 'selected' : ''}>Broadcast</option>
            <option value="off" ${monitor === 'off' ? 'selected' : ''}>Off</option>
          </select></label>
        </div>
        <div class="mx-workspace">
          <div class="mx-stage" aria-label="Mixer track bank">
            <div class="mx-dock" aria-label="Left mixer dock">
              <section class="mx-current" aria-label="Current follows selected insert ${escape(source.name)}">
                <div class="mx-track-head" title="Current · follows the selected track">Current</div>
                <span class="mx-current-name">${escape(source.name)}</span>
                <span class="mx-current-caption" title="Post-fader stereo peaks and holds · dBFS">L　R</span>
                <div class="mx-current-meter" data-current-insert="${source.id}">${meterMarkup(true)}</div>
                <span class="mx-current-caption">Peak <small>dBFS</small></span>
                <span class="mx-current-values">
                  <output class="mx-level-numbers" aria-label="Current stereo peaks in dBFS" aria-live="off">— / —</output>
                  <span class="mx-current-caption">Hold <small>dBFS</small></span>
                  <output class="mx-held-numbers" aria-label="Current stereo held peaks in dBFS" aria-live="off">— / —</output>
                </span>
              </section>
              ${stripMarkup(track(0), source)}
            </div>
            <div class="mx-bank" aria-label="Scrollable inserts"><div class="mx-strips">${inserts.filter(item => item.id !== 0).map(item => stripMarkup(item, source)).join('')}</div></div>
            <svg class="mx-wires" aria-hidden="true"></svg>
          </div>
          ${inspector ? inspectorMarkup(source, inserts) : ''}
        </div>
      </div>`;
      observer.disconnect();
      stage = root.querySelector('.mx-stage');
      bank = root.querySelector('.mx-bank');
      wires = root.querySelector('.mx-wires');
      bank.scrollLeft = scroll;
      bank.addEventListener('scroll', drawWires);
      observer.observe(stage);
      const slots = root.querySelector('.mx-slots');
      if (slots) slots.scrollTop = slotScroll;
      stripMeters = [...root.querySelectorAll('[data-insert] .mx-meter, .mx-current-meter .mx-meter')].map(node => ({
        id: Number(node.closest('[data-insert]')?.dataset.insert ?? source.id),
        peakOutput: node.closest('[data-insert]')?.querySelector('.mx-peak'),
        channels: [...node.querySelectorAll('.hid-meter-lane')].map(channel => ({
          bar: channel.firstElementChild, hold: channel.lastElementChild, level: -1, peak: -1,
        })),
      }));
      edgeMeters = [...root.querySelectorAll('[data-edge-connected="true"]')].map(node => ({
        from: Number(node.dataset.edgeSource), to: Number(node.dataset.edgeDest), output: node.lastElementChild,
      }));
      selectedReadouts = [...root.querySelectorAll('.mx-current-values output, .mx-aggregate .mx-edge-value')];
      if (focused) root.querySelector(focused)?.focus({preventScroll: true});
      drawWires();
    }

    function drawWires() {
      stage.style.setProperty('--mx-scrollbar', `${bank.offsetHeight - bank.clientHeight}px`);
      const source = current();
      const origin = stage.querySelector(`[data-port="${source.id}"]`);
      if (!origin) return;
      const bounds = stage.getBoundingClientRect();
      const bankBounds = bank.getBoundingClientRect();
      const anchor = (port, id, destination = false) => {
        const glyph = (destination && port.nextElementSibling) || port.querySelector('i');
        const icon = glyph.getBoundingClientRect();
        const x = icon.left + icon.width / 2;
        if (id !== 0 && (x < bankBounds.left || x > bankBounds.right)) return null;
        return [x - bounds.left, icon.bottom - bounds.top];
      };
      const start = anchor(origin, source.id);
      wires.replaceChildren();
      if (!start) return;
      const [x, y] = start;
      const floor = (bank.querySelector('.mx-strips').getBoundingClientRect().bottom - bounds.top) + 1;
      const add = (shape, gain) => {
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', shape);
        if (!gain) path.classList.add('mx-zero-wire');
        wires.append(path);
      };
      for (const dest of Object.keys(source.sends)) {
        const port = stage.querySelector(`[data-port="${dest}"]`);
        if (!port) continue;
        const end = anchor(port, Number(dest), true);
        if (!end) continue;
        const [endX, endY] = end;
        const gain = source.sends[dest];
        const bend = floor - (dest === '0' ? 4 : 10);
        add(`M${x} ${y} C${x} ${bend} ${endX} ${bend} ${endX} ${endY}`, gain);
      }
    }

    function tick(_transport, meters) {
      for (const {id, channels} of stripMeters) {
        const reading = meters.inserts[id];
        for (let channel = 0; channel < channels.length; channel++) {
          const view = channels[channel];
          const level = reading?.levels[channel] ?? 0;
          const peak = reading?.held[channel] ?? 0;
          if (view.level !== level) {
            view.level = level;
            view.bar.style.setProperty('--hid-meter-level', percent(level));
            view.bar.classList.toggle('mx-hot', level >= .5);
          }
          if (view.peak !== peak) {
            view.peak = peak;
            view.hold.style.setProperty('--hid-meter-held', percent(peak));
            view.hold.hidden = peak === 0;
          }
        }
      }
      const now = performance.now();
      if (now < nextReadoutAt) return;
      nextReadoutAt = now + 85;
      const pair = (values, separator = ' / ') =>
        values ? `${readDb(values[0])}${separator}${readDb(values[1])}` : '— / —';
      const update = (output, value) => { if (output.textContent !== value) output.textContent = value; };
      const reading = meters.inserts[app.ui.insert];
      for (const {id, peakOutput} of stripMeters) {
        if (!peakOutput) continue;
        const held = meters.inserts[id]?.held;
        const peak = held ? Math.max(held[0], held[1]) : 0;
        update(peakOutput, held ? readDb(peak) : '—');
        peakOutput.classList.toggle('mx-over', peak >= 1);
      }
      if (selectedReadouts.length) {
        update(selectedReadouts[0], pair(reading?.levels, '/'));
        update(selectedReadouts[1], pair(reading?.held, '/'));
      }
      if (selectedReadouts[2]) update(selectedReadouts[2], pair(meters.inserts[3]?.levels));
      for (const {from, to, output} of edgeMeters) {
        const levels = meters.edges[from]?.[to];
        if (levels) {
          output.dataset.peakLinearLeft = levels[0];
          output.dataset.peakLinearRight = levels[1];
        } else if (output.dataset.peakLinearLeft !== undefined) {
          delete output.dataset.peakLinearLeft;
          delete output.dataset.peakLinearRight;
        }
        update(output, pair(levels));
      }
    }

    function select(id) {
      if (current().id === id) return;
      app.ui.insert = id;
      fxExpanded = -1;
      renameId = null;
      app.refresh();
      app.status(track(id).name);
    }

    function rename(id) {
      if (current().id !== id) fxExpanded = -1;
      inspector = true;
      app.ui.insert = id;
      renameId = id;
      renameDraft = track(id).name;
      app.refresh();
      const field = root.querySelector('.mx-rename');
      field.focus();
      field.select();
    }

    function finishRename(commit) {
      if (renameId === null) return;
      const id = renameId;
      const name = renameDraft.trim();
      renameId = null;
      if (commit && name && name !== track(id).name) editTrack(id, `Rename ${track(id).name}`, insert => { insert.name = name; });
      else render();
      root.querySelector(`[data-mx="select"][data-id="${id}"]`)?.focus({preventScroll: true});
    }

    function moveEffect(id, from, to) {
      const insert = track(id);
      if (from === to || to < 0 || to >= insert.fx.length) return;
      fxExpanded = -1;
      editTrack(id, `Move ${insert.fx[from].type}`, item => { item.fx.splice(to, 0, ...item.fx.splice(from, 1)); });
    }

    function slotMenu(button, index) {
      const source = current();
      const effect = source.fx[index];
      const items = effect ? [
        {label: 'Move up', disabled: index === 0, action: () => moveEffect(source.id, index, index - 1)},
        {label: 'Move down', disabled: index === source.fx.length - 1, action: () => moveEffect(source.id, index, index + 1)},
        {label: 'Delete effect', action: () => {
          fxExpanded = -1;
          editTrack(source.id, `Delete ${effect.type}`, insert => { insert.fx.splice(index, 1); });
        }},
      ] : [];
      for (const type of effects.keys()) items.push({label: `${effect ? 'Replace with' : 'Add'} ${type}`, action: () => {
        fxExpanded = -1;
        editTrack(source.id, `${effect ? 'Replace with' : 'Add'} ${type}`, insert => {
          insert.fx.splice(Math.min(index, insert.fx.length), effect ? 1 : 0, {type, on: true});
        });
      }});
      app.commandMenu(button, items);
    }

    function toggleInspector() { inspector = !inspector; render(); }
    function toggleMeterView() { meterTall = !meterTall; render(); }

    const observer = new ResizeObserver(drawWires);
    root.addEventListener('click', event => {
      const button = event.target.closest('button[data-mx]');
      if (!button) {
        if (['gain', 'pan'].includes(event.target.dataset.mx)) select(Number(event.target.dataset.id));
        return;
      }
      const id = Number(button.dataset.id);
      const source = current();
      switch (button.dataset.mx) {
        case 'menu': app.commandMenu(button, [
          {label: 'Rename selected track…', action: () => rename(source.id)},
          {label: meterTall ? 'Compact peak meters' : 'Give peak meters more space', action: toggleMeterView},
          {label: inspector ? 'Hide track inspector' : 'Show track inspector', action: toggleInspector},
        ]); break;
        case 'inspector': toggleInspector(); break;
        case 'meter-view': toggleMeterView(); break;
        case 'select': select(id); break;
        case 'apply-rename': finishRename(true); break;
        case 'cancel-rename': finishRename(false); break;
        case 'rename': rename(id); break;
        case 'mute': editTrack(id, `${track(id).muted ? 'Unmute' : 'Mute'} ${track(id).name}`, insert => { insert.muted = !insert.muted; }); break;
        case 'route': toggleRoute(source, track(id)); break;
        case 'eq': eqExpanded = !eqExpanded; render(); break;
        case 'effect': fxExpanded = fxExpanded === id ? -1 : id; render(); break;
        case 'slot-menu': slotMenu(button, id); break;
        case 'bypass': editTrack(source.id, `${source.fx[id].on ? 'Bypass' : 'Enable'} ${source.fx[id].type}`, insert => { insert.fx[id].on = !insert.fx[id].on; }); break;
      }
    });

    function previewControl(control, parameter, value) {
      const id = Number(control.dataset.id);
      const from = parameter === 'send' ? current().id : id;
      const to = parameter === 'send' ? id : undefined;
      if (audition?.control !== control) {
        releaseAudition();
        audition = {control, from, parameter, to};
      }
      app.auditionMixer?.(from, parameter, value, to);
    }

    function releaseAudition() {
      if (!audition) return;
      const {from, parameter, to} = audition;
      audition = null;
      app.auditionMixer?.(from, parameter, null, to);
    }

    root.addEventListener('pointercancel', event => {
      if (audition?.control === event.target) render();
    });

    root.addEventListener('input', event => {
      const control = event.target;
      const value = Number(control.value);
      switch (control.dataset.mx) {
        case 'rename-field': renameDraft = control.value; break;
        case 'gain': {
          const amount = value === -60 ? '−∞' : value.toFixed(1).replace('-', '−');
          control.setAttribute('aria-valuetext', `${amount} dB`);
          control.parentElement.style.setProperty('--hid-fader-position', `${(value + 60) / 66 * 100}%`);
          control.parentElement.querySelector('.mx-fader-value').firstChild.data = `${amount} `;
          previewControl(control, 'gain', linearGain(value));
          break;
        }
        case 'pan':
          control.setAttribute('aria-valuetext', panText(value));
          control.parentElement.style.setProperty('--angle', `${value * 130}deg`);
          previewControl(control, 'pan', value);
          break;
        case 'send-gain':
          control.setAttribute('aria-valuetext', `${value === -60 ? '−∞' : value.toFixed(1)} dB`);
          control.parentElement.style.setProperty('--angle', `${-135 + (value + 60) / 66 * 270}deg`);
          previewControl(control, 'send', linearGain(value));
          break;
      }
    });

    root.addEventListener('change', event => {
      const control = event.target;
      const id = Number(control.dataset.id);
      const value = Number(control.value);
      switch (control.dataset.mx) {
        case 'monitor': app.monitor(control.value === 'off' ? 'off' : value); break;
        case 'gain':
        case 'pan': {
          const key = control.dataset.mx;
          if (current().id !== id) { fxExpanded = -1; renameId = null; }
          app.ui.insert = id;
          editTrack(id, `Set ${track(id).name} ${key === 'gain' ? 'fader' : 'pan'}`, insert => { insert[key] = key === 'gain' ? linearGain(value) : value; });
          break;
        }
        case 'send-gain': {
          const source = current();
          editTrack(source.id, `Set ${source.name} → ${track(id).name} send level`, insert => { insert.sends[id] = linearGain(value); });
          break;
        }
      }
    });

    root.addEventListener('keydown', event => {
      if (event.target.dataset.mx === 'rename-field') {
        if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finishRename(event.key === 'Enter'); }
      } else if (event.key === 'Escape' && audition?.control === event.target) {
        event.preventDefault(); event.stopPropagation();
        render();
      } else if (event.key === 'F2') {
        event.preventDefault(); event.stopPropagation();
        rename(Number(event.target.closest('[data-insert]')?.dataset.insert ?? current().id));
      } else if (event.key === ' ' && /^(BUTTON|INPUT|SELECT)$/.test(event.target.tagName)) {
        event.stopPropagation();
      }
    });
    root.addEventListener('contextmenu', event => {
      const button = event.target.closest('button[data-mx]');
      if (!button) return;
      const id = Number(button.dataset.id);
      if (button.dataset.mx === 'select') {
        event.preventDefault();
        app.commandMenu(button, [{label: 'Rename track…', action: () => rename(id)}]);
      } else if (button.closest('.mx-slot')) {
        event.preventDefault();
        slotMenu(button, id);
      }
    });
    root.addEventListener('wheel', event => {
      if (!event.target.closest('.mx-track-head, .mx-track-name') || !event.deltaY || event.deltaX || event.ctrlKey) return;
      const scroll = bank.scrollLeft;
      bank.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 20 : 1);
      if (bank.scrollLeft !== scroll) event.preventDefault();
    }, {passive: false});
    root.addEventListener('dragstart', event => {
      const effect = event.target.closest('[data-mx="effect"]');
      if (!effect) return;
      draggedSlot = {track: current().id, index: Number(effect.dataset.id)};
      event.dataTransfer.setData('text/plain', effect.textContent);
      event.dataTransfer.effectAllowed = 'move';
    });
    root.addEventListener('dragover', event => {
      if (!draggedSlot || !event.target.closest('[data-slot]')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    });
    root.addEventListener('drop', event => {
      const row = event.target.closest('[data-slot]');
      if (!draggedSlot || !row) return;
      event.preventDefault();
      if (draggedSlot.track === current().id) moveEffect(draggedSlot.track, draggedSlot.index, Math.min(Number(row.dataset.slot), current().fx.length - 1));
      draggedSlot = null;
    });
    root.addEventListener('dragend', () => { draggedSlot = null; });

    return {render, tick, focus: () => root.querySelector(`[data-mx="select"][data-id="${current().id}"]`)?.focus({preventScroll: true})};
  };
})();
