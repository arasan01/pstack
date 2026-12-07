(() => {
  function createInspectionView(canvas, {commands, keys, acceptsKey, stopKeyPropagation = false, onResize}) {
    const doc = canvas.ownerDocument;
    canvas.classList.add('hid-inspection-canvas');
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', event => {
      if (!Object.hasOwn(keys, event.key) || (acceptsKey && !acceptsKey(event))) return;
      if (commands[keys[event.key]](event) === false) return;
      event.preventDefault();
      if (stopKeyPropagation) event.stopPropagation();
    });
    if (onResize) new doc.defaultView.ResizeObserver(onResize).observe(canvas);

    function mountControls(host, items, label, before = null) {
      const buttons = new Map();
      function group(container, definitions, name, anchor = null) {
        container.classList.add('hid-inspection-controls');
        if (name) {
          container.setAttribute('role', 'group');
          container.setAttribute('aria-label', name);
        }
        const fragment = doc.createDocumentFragment();
        for (const item of definitions) {
          if (item.items) {
            const nested = doc.createElement('div');
            if (item.className) nested.className = item.className;
            group(nested, item.items, item.label);
            fragment.append(nested);
          } else {
            const button = doc.createElement('button');
            button.type = 'button';
            button.textContent = item.text;
            if (item.label) button.setAttribute('aria-label', item.label);
            if (item.data) Object.assign(button.dataset, item.data);
            button.dataset.hidInspectionCommand = item.command;
            const run = commands[item.command];
            button.addEventListener('click', run);
            buttons.set(item.command, button);
            fragment.append(button);
          }
        }
        container.insertBefore(fragment, anchor);
      }
      group(host, items, label, before);
      return buttons;
    }

    return {mountControls};
  }

  const hid = (globalThis.HID ??= {});
  (hid.spatial ??= {}).createInspectionView = createInspectionView;
})();
