(() => {
  'use strict';
  const hid = globalThis.HID ??= {};
  const workspace = hid.workspace ??= {};

  function mountTabs(rail, root) {
    const tabs = Array.from(rail.querySelectorAll('[role="tab"]'), button => ({
      button,
      panel: root.querySelector(`#${CSS.escape(button.getAttribute('aria-controls'))}`),
    }));

    function select(index, focus) {
      for (const [position, { button, panel }] of tabs.entries()) {
        const active = position === index;
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
        panel.hidden = !active;
        if (active && focus) button.focus();
      }
    }

    for (const [index, { button }] of tabs.entries()) {
      button.addEventListener('click', () => select(index, false));
      button.addEventListener('keydown', event => {
        const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        select(next, true);
      });
    }
  }

  workspace.mountTabs = mountTabs;
})();
