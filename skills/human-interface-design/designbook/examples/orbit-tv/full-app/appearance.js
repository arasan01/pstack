(() => {
  'use strict';

  const {commands, home, model, shell} = window.Orbit;
  const {appearance} = model.prefs;
  const key = id => `appearance:${id}`;
  const wallpaperSources = [
    ['estuary', 'Estuary', 'Built-in image', 'media/estuary.svg'],
    ['ridge', 'Ridge', 'Built-in image', 'media/ridge.svg'],
    ['solid', 'Solid color', 'No image'],
  ];
  const strokeModes = [
    ['soft', 'Soft glow', 'Stroke and a soft halo'],
    ['outline', 'Outline', 'Stroke and card shadow'],
    ['none', 'Stroke only', 'No glow or card shadow'],
  ];
  const icons = {
    appearance: 'M4 5h16v14H4zM7 15l4-4 2 2 2-2 2 2M15 8h.01',
    anchor: 'M3 12h18M12 3v5m-2-2 2 2 2-2m-2 15v-5m-2 2 2-2 2 2',
    hidden: 'm3 3 18 18M10.6 7.1A8.7 8.7 0 0 1 12 7c5 0 8 5 8 5s-.8 1.4-2.4 2.7M6.2 8.8C4.8 10 4 12 4 12s3 5 8 5c.8 0 1.6-.1 2.3-.4',
    memory: 'M8 4h8m-1 0v6l2 3v2H7v-2l2-3V4m3 11v6',
    spacing: 'M4 4h16M4 20h16m-8-13v10m-2-8 2-2 2 2m-4 6 2 2 2-2',
    opacity: 'M12 3c3.4 4.4 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.6-6.6 6-11zM6 14h12',
    stroke: 'M4 6h16v12H4zM8 9h8v6H8z',
    bell: 'M9 19a3 3 0 0 0 6 0M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3z',
    wallpaper: 'M3 5h18v14H3zM4 17l5-5 3 3 4-5 4 6M8 9h.01',
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }

  function save(field, value) {
    if (appearance[field] === value) return;
    appearance[field] = value;
    model.save();
    home.render();
  }

  function appendIcon(row, symbol) {
    const badge = element('span', 'appearance-icon');
    badge.append(icon(symbol));
    row.append(badge);
  }

  function button(id, title, symbol, action, detail) {
    const control = element('button', 'appearance-row');
    control.type = 'button';
    control.dataset.focusKey = key(id);
    if (symbol) appendIcon(control, symbol);
    const copy = element('span', 'appearance-copy', title);
    if (detail !== undefined) copy.append(element('small', 'appearance-detail', detail));
    control.append(copy);
    control.addEventListener('click', () => {
      shell.focus(control);
      action(control);
    });
    return control;
  }

  function disclosure(control) {
    const chevron = element('span', 'appearance-chevron');
    chevron.setAttribute('aria-hidden', 'true');
    control.append(chevron);
    return control;
  }

  function toggle(field, title, symbol) {
    const control = button(field, title, symbol, () => {
      save(field, !appearance[field]);
      control.setAttribute('aria-checked', appearance[field]);
    });
    control.setAttribute('role', 'switch');
    control.setAttribute('aria-checked', appearance[field]);
    const track = element('span', 'appearance-switch');
    track.setAttribute('aria-hidden', 'true');
    control.append(track);
    return control;
  }

  function range(field, title, {min, max, step, scale = 1, format}) {
    const row = element('label', 'appearance-row appearance-range');
    appendIcon(row, field === 'spacing' ? 'spacing' : 'opacity');
    const copy = element('span', 'appearance-copy');
    const name = element('span', 'appearance-range-name', title);
    name.id = `appearance-label-${field}`;
    const value = element('span', 'appearance-range-value');
    value.setAttribute('aria-hidden', 'true');
    const line = element('span', 'appearance-range-line');
    line.append(name, value);
    const slider = element('input', 'appearance-slider');
    slider.type = 'range';
    slider.min = min;
    slider.max = max;
    slider.step = step;
    slider.value = appearance[field] * scale;
    slider.dataset.focusKey = key(field);
    slider.setAttribute('aria-labelledby', name.id);
    function describe() {
      const formatted = format(slider.valueAsNumber);
      value.textContent = formatted;
      slider.setAttribute('aria-valuetext', formatted);
    }
    describe();
    slider.addEventListener('input', () => {
      describe();
      save(field, slider.valueAsNumber / scale);
    });
    copy.append(line, slider);
    row.append(copy);
    return row;
  }

  function heading(title) {
    return element('h3', 'appearance-group-title', title);
  }

  function push(title, symbol, origin, initial, children, previewHome = true) {
    const outer = !shell.activeLayer()?.root.classList.contains('appearance-workspace');
    const root = element('section', 'appearance-workspace');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', title);
    root.dataset.wrapVertical = '';
    if (previewHome) {
      root.dataset.homePreview = '';
      root.append(element('p', 'appearance-home-caption', 'Home preview'));
    }
    const pane = element('div', 'appearance-pane');
    const titlebar = element('h2', 'appearance-heading');
    titlebar.append(icon(symbol), document.createTextNode(title));
    const body = element('div', 'appearance-body');
    body.append(...children);
    body.addEventListener('focusin', event => {
      event.target.closest('.appearance-row')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
    });
    body.addEventListener('keydown', event => {
      if (event.target.type !== 'range') return;
      // Native ranges own horizontal adjustment. Keep vertical arrows and Home for TV navigation.
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const controls = shell.list(root);
        const index = controls.indexOf(event.target);
        shell.focus(controls[index + (event.key === 'ArrowUp' ? -1 : 1)]);
      } else if (event.key === 'Home') {
        event.preventDefault();
        if (!event.repeat) shell.home();
      }
    });
    pane.append(titlebar, body);
    root.append(pane);
    shell.push({
      root,
      kind: 'appearance',
      originKey: origin,
      initialKey: key(initial),
      onMove: direction => direction === 'left' || direction === 'right',
      onClose: outer ? () => { home.previewAppearance(false); } : undefined,
    });
    if (outer) home.previewAppearance(true);
  }

  function choices(field, label, entries, onUpdate) {
    const group = element('div', 'appearance-choices');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    for (const [id, title, detail] of entries) {
      const control = button(id, title, null, () => {
        save(field, id);
        for (const peer of group.children) peer.setAttribute('aria-pressed', peer === control);
        onUpdate(id, title, detail);
      }, detail);
      control.setAttribute('aria-pressed', id === appearance[field]);
      const tick = element('span', 'appearance-tick');
      tick.setAttribute('aria-hidden', 'true');
      control.append(tick);
      group.append(control);
    }
    return group;
  }

  function openStroke(origin, onUpdate) {
    push('Focused card stroke and glow', 'stroke', origin, appearance.glow, [
      choices('glow', 'Focused card stroke and glow', strokeModes, onUpdate),
    ]);
  }

  function openWallpaper(origin) {
    const figure = element('figure', 'appearance-wallpaper');
    const image = element('img', 'appearance-wallpaper-image');
    image.alt = '';
    const caption = element('figcaption', 'appearance-wallpaper-caption');
    const source = element('strong', 'appearance-wallpaper-name');
    caption.append(document.createTextNode('Current wallpaper'), source);
    figure.append(image, caption);
    function updatePreview(id, title) {
      const asset = wallpaperSources.find(([sourceId]) => sourceId === id)[3];
      if (asset) image.src = asset;
      else image.removeAttribute('src');
      image.hidden = !asset;
      source.textContent = title;
    }
    const [id, title] = wallpaperSources.find(([sourceId]) => sourceId === appearance.wallpaper);
    updatePreview(id, title);
    push('Wallpaper', 'wallpaper', origin, id, [
      figure,
      heading('Wallpaper source'),
      choices('wallpaper', 'Wallpaper source', wallpaperSources, updatePreview),
    ], false);
  }

  function openAppearance(origin) {
    const mode = strokeModes.find(([id]) => id === appearance.glow);
    const stroke = disclosure(button('glow', 'Focused card stroke and glow', 'stroke', control => {
      openStroke(key('glow'), (_, title) => {
        control.querySelector('.appearance-detail').textContent = title;
      });
    }, mode[1]));
    push('Appearance', 'appearance', origin, 'fixedRow', [
      heading('Categories and channels'),
      toggle('fixedRow', 'Keep focused category position fixed', 'anchor'),
      toggle('hideAbove', 'Hide rows above selection', 'hidden'),
      toggle('rememberFocus', 'Remember focused card position', 'memory'),
      range('spacing', 'Vertical spacing (in screen height %)', {min: 0, max: 64, step: 8, format: n => `${(n / 7.2).toFixed(1)}%`}),
      range('inactiveOpacity', 'Unselected rows opacity', {min: 0, max: 100, step: 4, scale: 100, format: n => `${n}%`}),
      heading('Cards'),
      stroke,
      heading('Status bar'),
      toggle('showNotifications', 'Show notification icon', 'bell'),
      disclosure(button('wallpaper', 'Wallpaper', 'wallpaper', () => openWallpaper(key('wallpaper')))),
    ]);
  }

  Object.assign(commands, {openAppearance, openWallpaper});
})();
