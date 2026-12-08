(() => {
  'use strict';

  const orbit = window.Orbit;
  const embedded = window.parent !== window && new URLSearchParams(location.search).get('studio') === '1';
  let foreground = false;
  const canPlay = () => !embedded || (foreground && !document.hidden);

  function mount() {
    if (!embedded) return;
    const {shell} = orbit;
    document.getElementById('screen').dataset.studioEmbedded = '';
    let playbackAllowed = false;
    const recoverFocus = () => { if (canPlay()) shell.restoreHostFocus(); };
    function sync() {
      const allowed = canPlay();
      if (playbackAllowed && !allowed) shell.suspendHost();
      playbackAllowed = allowed;
      if (allowed) recoverFocus();
    }
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', recoverFocus);

    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => {
      window.StudioApp?.connect({id: 'orbit-tv', onState({active, visible}) {
        foreground = active && visible;
        sync();
      }});
    }, {once: true});
    document.head.append(bridge);
  }

  orbit.host = {embedded, canPlay, mount};
})();
