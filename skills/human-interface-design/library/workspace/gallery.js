(() => {
  function windowSpecimen(stage) {
    const node = stage.querySelector('.hid-window');
    const title = stage.querySelector('.hid-window-title');
    const item = { geometry: { x: 18, y: 17, w: 266, h: 139 } };
    const bounds = () => ({ width: stage.clientWidth, height: stage.clientHeight, minWidth: 190, minHeight: 110, margin: 8 });
    const windows = HID.workspace.createWindowAdjustments({
      bounds,
      read: (target) => target.geometry,
      write(target, geometry) {
        target.geometry = geometry;
        draw();
      },
    });
    function draw() {
      const { x, y, w, h } = windows.fit(item.geometry);
      Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    }
    HID.workspace.mountWindowHandles(node, (event, edge) => windows.pointer(item, event, edge));
    title.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('button')) windows.pointer(item, event, 'move');
    });
    for (const button of title.querySelectorAll('[data-adjust]')) {
      button.addEventListener('click', () => windows.keyboard(item, { trigger: button, anchor: title, kind: button.dataset.adjust }));
    }
    new ResizeObserver(() => { windows.cancel(); draw(); }).observe(stage);
    draw();
  }

  function paneSpecimen(stage) {
    const handle = stage.querySelector('[role="separator"]');
    const minimum = 104;
    const maximum = () => Math.max(minimum, Math.min(340, stage.clientWidth - 116));
    let width = 180;
    function resize(next) {
      width = Math.round(Math.max(minimum, Math.min(maximum(), next)));
      stage.style.setProperty('--demo-pane-width', `${width}px`);
      handle.setAttribute('aria-valuemin', minimum);
      handle.setAttribute('aria-valuemax', maximum());
      handle.setAttribute('aria-valuenow', width);
      handle.setAttribute('aria-valuetext', `${width} pixels`);
    }
    HID.workspace.bindPointerDrag(handle, {
      start(event) {
        event.preventDefault();
        handle.focus({ preventScroll: true });
        return { x: event.clientX, width };
      },
      move: (event, drag) => resize(drag.width + event.clientX - drag.x),
      cancel: (_, drag) => resize(drag.width),
    });
    handle.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: width - 12, ArrowRight: width + 12, Home: minimum, End: maximum() }[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      resize(next);
    });
    new ResizeObserver(() => resize(width)).observe(stage);
    resize(width);
  }

  function tabSpecimen(stage) {
    const tabs = [...stage.querySelectorAll('[role="tab"]')];
    function select(tab, focus) {
      for (const option of tabs) {
        const active = option === tab;
        option.setAttribute('aria-selected', String(active));
        option.tabIndex = active ? 0 : -1;
        stage.querySelector(`#${CSS.escape(option.getAttribute('aria-controls'))}`).hidden = !active;
      }
      if (focus) tab.focus();
    }
    for (const [index, tab] of tabs.entries()) {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (event) => {
        const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        select(tabs[next], true);
      });
    }
  }

  function toolbarSpecimen(stage) {
    const buttons = stage.querySelectorAll('[data-reading]');
    const output = stage.querySelector('output');
    for (const button of buttons) button.addEventListener('click', () => {
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(choice === button));
      output.value = button.dataset.reading;
    });
  }

  function navigationSpecimen(stage) {
    const buttons = stage.querySelectorAll('[data-station]');
    const output = stage.querySelector('output');
    for (const button of buttons) button.addEventListener('click', () => {
      for (const choice of buttons) choice.setAttribute('aria-current', String(choice === button));
      output.value = button.dataset.station;
    });
  }

  windowSpecimen(document.getElementById('window-stage'));
  paneSpecimen(document.getElementById('pane-stage'));
  tabSpecimen(document.getElementById('tab-stage'));
  toolbarSpecimen(document.getElementById('choice-stage'));
  navigationSpecimen(document.getElementById('rail-stage'));
})();
