(() => {
  const params = new URLSearchParams(location.search);
  if (window.parent === window || params.get('studio') !== '1' || !params.get('instance')?.trim()) return;

  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.dataset.studioHosted = '';
    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => {
      window.StudioApp.connect({
        id: 'channel-chat',
        onState: ({ visible }) => window.ChannelChat.voice?.setHostVisible(visible)
      });
    }, { once: true });
    document.head.append(bridge);
  }, { once: true });
})();
