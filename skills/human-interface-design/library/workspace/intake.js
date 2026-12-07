(() => {
  const byId = (id) => document.getElementById(id);
  const intake = document.querySelector('.intake');
  const seam = byId('seam');
  const list = byId('instruments');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const checkIn = byId('check-in');
  const undo = byId('undo-return');
  const notice = byId('notice');
  const returns = [
    { asset: 'WS-204', name: 'Cup anemometer', site: 'North saddle · Mast 2', crew: 'H. Lin, 08:42', note: 'Both cups spin freely after de-icing. Carry case and spare seals arrived together.', condition: 'Left mounting bolt has a bent thread. Keep the spare mounting kit with the case.' },
    { asset: 'WS-217', name: 'Cup anemometer', site: 'East ridge · Mast 1', crew: 'I. Khoury, 08:57', note: 'Retrieved after the gust alarm. The logger cable is in the case lid.', condition: 'Rotor drags at one point per turn. Route to bench service before redeployment.' },
    { asset: 'WS-108', name: 'Tipping bucket gauge', site: 'Upper basin · Gauge 4', crew: 'T. Kasai, 09:14', note: 'Catch funnel, mesh, and baseplate returned. The leveling feet are tagged in a separate pouch.', condition: 'Drain is clear. Scratches on the baseplate match the spring inspection.', checked: true },
  ];
  let selected = returns[0];
  let filter = 'all';

  const rows = returns.map((record) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'hid-nav-row instrument';
    const name = document.createElement('strong');
    name.textContent = record.name;
    const asset = document.createElement('small');
    asset.textContent = record.asset;
    const state = document.createElement('small');
    state.className = 'state';
    row.append(name, asset, state);
    row.addEventListener('click', () => {
      selected = record;
      notice.textContent = '';
      render();
    });
    list.append(row);
    return { record, row, state };
  });

  function render() {
    for (const { record, row, state } of rows) {
      row.hidden = filter === 'waiting' && !!record.checked;
      row.setAttribute('aria-current', String(record === selected));
      state.textContent = record.checked ? 'Checked in' : 'Waiting';
    }
    byId('asset').textContent = selected.asset;
    byId('current').textContent = selected.name;
    byId('site').textContent = selected.site;
    byId('crew').textContent = selected.crew;
    byId('note').textContent = selected.note;
    byId('condition-note').textContent = selected.condition;
    byId('status').textContent = selected.checked ? 'Received' : 'Not yet recorded';
    checkIn.disabled = !!selected.checked;
    undo.disabled = !selected.checked;
    checkIn.setAttribute('aria-label', `Check in ${selected.asset}`);
    undo.setAttribute('aria-label', `Undo check-in for ${selected.asset}`);
  }

  for (const button of filters) button.addEventListener('click', () => {
    filter = button.dataset.filter;
    for (const choice of filters) choice.setAttribute('aria-pressed', String(choice === button));
    render();
  });

  function setChecked(checked) {
    selected.checked = checked;
    notice.textContent = checked ? `${selected.asset} checked in.` : `${selected.asset} returned to Waiting.`;
    render();
    (checked ? undo : checkIn).focus();
  }
  checkIn.addEventListener('click', () => setChecked(true));
  undo.addEventListener('click', () => setChecked(false));

  function activate(tab, focus = false) {
    for (const option of tabs) {
      const active = option === tab;
      option.setAttribute('aria-selected', String(active));
      option.tabIndex = active ? 0 : -1;
      byId(option.getAttribute('aria-controls')).hidden = !active;
    }
    if (focus) tab.focus();
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      activate(tabs[next], true);
    });
  }

  const minimum = 168;
  const maximum = () => Math.max(minimum, Math.min(360, intake.clientWidth - 302));
  let width = 258;
  function resize(next) {
    width = Math.round(Math.max(minimum, Math.min(maximum(), next)));
    intake.style.setProperty('--intake-width', `${width}px`);
    seam.setAttribute('aria-valuemin', minimum);
    seam.setAttribute('aria-valuemax', maximum());
    seam.setAttribute('aria-valuenow', width);
    seam.setAttribute('aria-valuetext', `${width} pixels`);
  }
  HID.workspace.bindPointerDrag(seam, {
    start(event) {
      event.preventDefault();
      seam.focus({ preventScroll: true });
      return { x: event.clientX, width };
    },
    move: (event, drag) => resize(drag.width + event.clientX - drag.x),
    cancel: (_, drag) => resize(drag.width),
  });
  seam.addEventListener('keydown', (event) => {
    const next = { ArrowLeft: width - 12, ArrowRight: width + 12, Home: minimum, End: maximum() }[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    resize(next);
  });
  new ResizeObserver(() => { if (seam.offsetWidth) resize(width); }).observe(intake);
  resize(width);
  render();
})();
