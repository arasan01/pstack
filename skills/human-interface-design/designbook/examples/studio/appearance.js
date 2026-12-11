(() => {
  const root = document.documentElement;
  const key = 'pearl.appearance';
  root.dataset.appearance = 'light';
  try {
    if (localStorage.getItem(key) === 'dark') root.dataset.appearance = 'dark';
  } catch { /* Storage can be unavailable on file URLs. */ }

  const origin = location.protocol === 'file:' ? '*' : location.origin;
  function send(frame) {
    frame.contentWindow.postMessage({ type: 'studio:appearance', appearance: root.dataset.appearance }, origin);
  }

  // A switch during navigation can race the initial appearance in the frame URL.
  document.addEventListener('load', ({ target }) => {
    if (target instanceof HTMLIFrameElement && target.closest('.window-body')) send(target);
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    const switches = document.querySelectorAll('button.appearance');
    function render() {
      const dark = root.dataset.appearance === 'dark';
      for (const button of switches) {
        button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
        button.setAttribute('aria-pressed', String(dark));
        button.innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dark
          ? '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
          : '<path d="M20.5 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/>'}</svg>`;
      }
    }
    for (const button of switches) button.addEventListener('click', () => {
      root.dataset.appearance = root.dataset.appearance === 'dark' ? 'light' : 'dark';
      render();
      document.querySelectorAll('.window-body iframe').forEach(send);
      try { localStorage.setItem(key, root.dataset.appearance); } catch { /* Keep the session choice. */ }
    });
    render();
  });
})();
