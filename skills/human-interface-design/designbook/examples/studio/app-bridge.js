(() => {
  'use strict';

  let connected = false;
  const params = new URLSearchParams(location.search);
  const instance = params.get('instance');
  const host = window.parent;
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;

  window.StudioApp = Object.freeze({
    connect({ id, onState }) {
      if (connected || host === window || params.get('studio') !== '1' || !instance) return;
      connected = true;
      window.addEventListener('message', ({ data, origin: sender, source }) => {
        if (source !== host || (!file && sender !== origin) || data?.type !== 'studio:state' ||
            data.id !== id || data.instance !== instance || typeof data.active !== 'boolean' ||
            typeof data.visible !== 'boolean' || (data.active && !data.visible)) return;
        onState({ active: data.active, visible: data.visible });
      });
      host.postMessage({ type: 'studio:ready', id, instance }, origin);
    },
  });
})();
