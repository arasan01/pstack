(() => {
  const root = document.documentElement;
  const choice = new URLSearchParams(location.search).get('appearance');
  if (choice === 'dark' || choice === 'light') {
    root.dataset.appearance = choice;
  } else {
    const preference = matchMedia('(prefers-color-scheme: dark)');
    const followSystem = () => { root.dataset.appearance = preference.matches ? 'dark' : 'light'; };
    followSystem();
    preference.addEventListener('change', followSystem);
  }

  if (window === parent) return;
  window.addEventListener('message', ({ source, origin, data }) => {
    if (source !== parent || data?.type !== 'studio:appearance') return;
    if (location.protocol !== 'file:' && origin !== location.origin) return;
    if (data.appearance === 'dark' || data.appearance === 'light') root.dataset.appearance = data.appearance;
  });
})();
