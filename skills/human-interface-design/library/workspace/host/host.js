(() => {
  'use strict';

  const desktop = document.querySelector('#desktop');
  if (!desktop.dataset.appSrc) {
    const params = new URLSearchParams(location.hash.slice(1));
    const entry = params.get('entry') || '';
    const match = /^studio\/designbook\/examples\/([a-z0-9-]+)\/(?:[a-z0-9-]+\/)*index\.html$/.exec(entry);
    if (!match || match[1] !== params.get('app')) {
      desktop.textContent = 'Open the full preview URL printed by studio-add.mjs, including the part after #.';
      return;
    }
    desktop.dataset.appSrc = `../../../../${entry}`;
    document.title = desktop.dataset.appName = params.get('title') || match[1];
  }
  const { appName: name, appSrc: entryPath } = desktop.dataset;
  const {
    createWindowFrame, mountWindowFrame,
    labelWindowControl, createWindowAdjustments,
  } = HID.workspace;

  const context = desktop.dataset.appContext?.trim();
  let contextLabel;
  if (context) {
    contextLabel = document.createElement('span');
    contextLabel.id = 'work-context';
    contextLabel.className = 'window-context';
    contextLabel.textContent = contextLabel.title = context;
  }

  const area = {
    width: desktop.clientWidth, height: desktop.clientHeight,
    minWidth: 322, minHeight: 406, margin: 10,
  };
  const compactWidth = 674;
  let compact;
  let maximized = desktop.hasAttribute('data-app-maximized');

  const win = createWindowFrame({
    id: 'work',
    name,
    trailing: contextLabel ?? desktop.querySelector('.appearance'),
    controls: {
      move: (event) => adjust(event, 'move'),
      resize: (event) => adjust(event, 'resize'),
      maximize: toggleMaximize,
    },
    onPointer(event, edge) {
      if (compact || maximized) {
        if (edge === 'move' && event.isPrimary && event.button === 0) event.preventDefault();
        return;
      }
      const panel = document.activeElement?.closest('.hid-window-adjustment');
      adjustments.pointer(win, event, edge);
      if (panel && !panel.isConnected) win.title.focus({ preventScroll: true });
    },
    onDoubleClick: toggleMaximize,
  });
  if (contextLabel) win.node.setAttribute('aria-describedby', contextLabel.id);
  const maxButton = win.controls.querySelector('.maximize');
  win.title.tabIndex = -1;
  win.node.setAttribute('data-active', '');
  win.geometry = {
    x: Math.round((area.width - 1100) / 2),
    y: Math.round((area.height - 680) / 2),
    w: 1100,
    h: 680,
  };

  const adjustments = createWindowAdjustments({
    bounds: () => area,
    read: (item) => item.geometry,
    write(item, geometry) {
      item.geometry = geometry;
      drawGeometry();
    },
  });

  function drawGeometry() {
    const full = compact || maximized;
    win.node.toggleAttribute('data-full', full);
    if (full) return;
    const { x, y, w, h } = adjustments.fit(win.geometry);
    const { style } = win.node;
    style.left = `${x}px`;
    style.top = `${y}px`;
    style.width = `${w}px`;
    style.height = `${h}px`;
  }

  function adjust(event, kind) {
    if (compact || maximized) return;
    adjustments.keyboard(win, { trigger: event.currentTarget, anchor: win.bar, kind });
  }

  function syncMaximizeControl() {
    labelWindowControl(maxButton, maximized ? 'Restore window size' : 'Maximize window',
      maximized ? 'restore' : 'maximize');
  }

  function toggleMaximize() {
    if (compact) return;
    const focused = document.activeElement;
    const losesFocus = focused?.closest('.hid-window-adjustment') ||
      (!maximized && win.controls.contains(focused) && focused !== maxButton);
    adjustments.cancel();
    maximized = !maximized;
    syncMaximizeControl();
    drawGeometry();
    if (losesFocus) win.title.focus({ preventScroll: true });
  }

  function layout(width, height) {
    const nextCompact = width < compactWidth || height < area.minHeight + 2 * area.margin;
    const focused = document.activeElement;
    const losesFocus = focused?.closest('.hid-window-adjustment') ||
      (nextCompact && win.controls.contains(focused));
    adjustments.cancel();
    area.width = width;
    area.height = height;
    compact = nextCompact;
    desktop.toggleAttribute('data-compact', compact);
    drawGeometry();
    if (losesFocus) win.title.focus({ preventScroll: true });
  }

  desktop.append(win.node);
  if (maximized) syncMaximizeControl();
  layout(area.width, area.height);
  new ResizeObserver(() => {
    const width = desktop.clientWidth;
    const height = desktop.clientHeight;
    if (area.width !== width || area.height !== height) layout(width, height);
  }).observe(desktop);

  mountWindowFrame(win, { name, entryPath }).classList.add('ready');
})();
