(() => {
  'use strict';
  const hid = globalThis.HID ??= {};
  const workspace = hid.workspace ??= {};

  function mountNavigation(rail, open) {
    const rows = [...rail.querySelectorAll('button[data-destination]')];
    for (const row of rows) {
      row.addEventListener('click', () => {
        for (const item of rows) item.setAttribute('aria-current', String(item === row));
        open(row.dataset.destination);
      });
    }
  }

  workspace.mountNavigation = mountNavigation;
})();
