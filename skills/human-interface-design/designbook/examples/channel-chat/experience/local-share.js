(() => {
  const tick = 2100;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const frameSelector = '[data-local-share-frame][data-mode="live"]';
  const sources = {
    proof: {
      name: 'Proof board',
      still: '2 inks · 4 press steps',
      steps: ['Paper pinned to the registration marks', 'Ochre pass pulled', 'Prussian blue pass aligned', 'Two-color proof clipped for drying'],
      render: proof
    },
    schedule: {
      name: 'Workshop schedule',
      still: 'Today · three workshop bookings',
      steps: ['09:00 · Press setup in progress', '09:30 · Screen printing starts', '10:30 · Drying rack check', '11:00 · Workshop finished'],
      render: schedule
    },
    desktop: {
      name: 'Sample desktop',
      still: 'Demo desktop · local workshop files',
      steps: ['Desktop · Workshop Files ready', 'File browser · Workshop Files opened', 'Document viewer · Registration notes opened', 'File browser · Drying checklist selected'],
      render: desktop
    }
  };
  let playback = null;
  let timer = 0;
  const text = (x, y, value, size = 12, fill = '#35414a', weight = 600) => `<text x="${x}" y="${y}" font-family="system-ui, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${value}</text>`;
  const titlebar = (title, color = '#182727') => `<rect width="352" height="28" fill="${color}"/><circle cx="12" cy="14" r="3" fill="#ffaf91"/><circle cx="22" cy="14" r="3" fill="#f3cd88"/><circle cx="32" cy="14" r="3" fill="#9ec6a4"/>${text(45, 18, title, 11, '#f0f0ea')}`;
  const line = (x, y, width, fill = '#9c9f97') => `<rect x="${x}" y="${y}" width="${width}" height="3" rx="1.5" fill="${fill}"/>`;
  const svg = content => `<svg viewBox="0 0 352 198" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${content}</svg>`;

  function proof(phase) {
    const sheet = `<rect x="31" y="47" width="186" height="136" rx="2" fill="#19191b" opacity=".32"/><rect x="28" y="43" width="186" height="136" rx="2" fill="#f4e7ca"/>
      <path d="M38 55h12m-6-6v12m158-6h-12m6-6v12M38 167h12m-6-6v12m158-6h-12m6-6v12" stroke="#725d4e" stroke-width="1.3"/>
      <path d="M54 73h133v79H54z" fill="none" stroke="#a38f73" stroke-dasharray="2 3" opacity=".62"/>`;
    const ochre = `<g fill="#c08029"><circle cx="152" cy="91" r="14"/><path d="M55 151v-8l30-27 16 10 29-29 35 40 22-13v27Z"/><path d="M67 99h18v2H67zm27-14h20v2H94z" opacity=".62"/></g>`;
    const blue = `<g fill="#243b66"><path d="M55 151v-7l31 1 14-10 21 2 24-15 42 17v12Z"/><path d="M105 142v-23l7-8 8 8v23Zm6-34h2v6h-2Zm62 29v-13l5-6 5 6v13Z"/><path d="M68 149h51v2H68zm76-2h33v1.5h-33z"/></g>`;
    const stages = ['Pin paper', 'Pull ochre', 'Pull blue', 'Rack to dry'];
    return `<rect width="352" height="198" fill="#55483e"/>${titlebar('Proof board', '#332820')}${sheet}${phase >= 1 ? ochre : ''}${phase >= 2 ? blue : ''}${phase === 3 ? '<path d="M103 43v17h29V43" fill="none" stroke="#33363b" stroke-width="4"/><rect x="100" y="39" width="35" height="11" rx="2" fill="#50565c"/>' : ''}
      <rect x="229" y="42" width="111" height="137" rx="5" fill="#eee4d8"/>${text(241, 59, 'PRESS RUN 04', 10, '#5d4840', 800)}
      ${stages.map((label, index) => {
        const y = 76 + index * 25;
        const reached = phase >= index;
        return `${phase === index ? `<rect x="235" y="${y - 11}" width="99" height="20" rx="4" fill="#e7cda9"/>` : ''}<circle cx="245" cy="${y - 1}" r="4" fill="${reached ? '#577a54' : '#b0a194'}"/>${text(254, y + 3, label, 10, '#4f3b34', phase === index ? 800 : 550)}`;
      }).join('')}`;
  }

  function schedule(phase) {
    const slots = [
      ['09:00', 'Press setup', 'Worktable', '#e4ac70'],
      ['09:30', 'Screen printing', 'Screen press', '#8bb7cb'],
      ['10:30', 'Drying rack check', 'Drying room', '#94be90']
    ];
    const clock = ['09:00', '09:30', '10:30', '11:00'][phase] || '09:00';
    return `<rect width="352" height="198" fill="#ebefe9"/>${titlebar('Workshop schedule')}
      ${text(14, 50, 'Today in the workshop', 14, '#263a39', 800)}<rect x="284" y="35" width="55" height="22" rx="5" fill="#284c49"/>${text(297, 50, clock, 11, '#fff', 750)}
      ${slots.map(([time, title, room, color], index) => {
        const y = 66 + index * 41;
        const current = phase === index;
        const done = phase > index;
        return `${text(15, y + 16, time, 11, '#344944', 750)}<rect x="61" y="${y}" width="278" height="35" rx="5" fill="${current ? '#dfebee' : '#f8f9f6'}" stroke="${current ? '#55777e' : '#cdd6cc'}"/><rect x="61" y="${y + 3}" width="4" height="29" rx="2" fill="${color}"/>${text(74, y + 14, title, 11, '#283c38', 750)}${text(74, y + 27, room, 9, '#50645a')}
        <rect x="263" y="${y + 9}" width="68" height="17" rx="8" fill="${current ? '#2d625f' : done ? '#d8e7d4' : '#e4e8e3'}"/>${text(269, y + 21, current ? 'In progress' : done ? 'Complete' : 'Upcoming', 9, current ? '#fff' : '#3b5248', 750)}`;
      }).join('')}`;
  }

  const folder = (x, y, fill = '#f0b360') => `<path d="M${x} ${y + 5}v-5h11l4 4h14v17H${x}Z" fill="${fill}"/><path d="M${x} ${y + 7}h32l-3 14H${x}Z" fill="#ffe0a0"/>`;
  const file = (x, y, fill = '#eef0e6') => `<path d="M${x} ${y}h14l6 6v20h-20Z" fill="${fill}"/><path d="M${x + 14} ${y}v6h6" fill="#afb9ba"/>${line(x + 4, y + 12, 11, '#829597')}${line(x + 4, y + 18, 9, '#829597')}`;

  function desktop(phase) {
    const browser = `<rect x="57" y="44" width="254" height="123" rx="5" fill="#121e29" opacity=".38"/><rect x="53" y="40" width="254" height="123" rx="5" fill="#f1f0e8"/><path d="M58 40h244a5 5 0 0 1 5 5v17H53V45a5 5 0 0 1 5-5z" fill="#d3dbe1"/>${text(66, 55, 'Workshop Files', 11, '#25333e', 750)}<rect x="62" y="68" width="67" height="83" rx="3" fill="#e2e5df"/>${text(71, 84, 'Workshop', 9, '#3c525b')}${text(71, 101, 'Archive', 9, '#3c525b')}
      ${phase === 3 ? '<rect x="139" y="99" width="156" height="25" rx="3" fill="#becee5"/>' : ''}${file(146, 75, '#cedadf')}${text(173, 89, 'Registration notes', 11, '#293d45')}${file(146, 103, '#cedadf')}${text(173, 119, 'Drying checklist', 11, '#293d45')}${text(148, 146, phase === 3 ? '1 item selected' : '2 documents', 9, '#48606a')}`;
    const document = `<rect x="138" y="59" width="162" height="120" rx="4" fill="#202b38" opacity=".38"/><rect x="134" y="55" width="162" height="119" rx="4" fill="#fffcf1"/><path d="M138 55h154q4 0 4 4v16H134V59q0-4 4-4z" fill="#ced4df"/>${text(144, 69, 'Registration notes', 10, '#2e414b', 800)}${text(144, 93, 'Before pulling the second ink', 10, '#364048', 800)}${text(144, 113, '1  Check the pin bar', 9, '#43525a')}${text(144, 131, '2  Match the four crosses', 9, '#43525a')}${text(144, 149, '3  Pull a two-color proof', 9, '#43525a')}`;
    return `<rect width="352" height="198" fill="#315d68"/><path d="M0 149 77 103 131 135 202 68 352 128v70H0Z" fill="#244653"/><path d="M0 176 105 129l61 25 68-20 118 26v38H0Z" fill="#203742"/><path d="M0 192 112 145l63 28 53-17 124 17v25H0Z" fill="#2b5265"/>${titlebar('Sample desktop', '#13212c')}
      ${folder(17, 53)}${text(10, 88, 'Workshop', 9, '#f4f4e8')}${file(23, 105)}${text(15, 143, 'Read me', 9, '#f4f4e8')}
      ${phase >= 1 ? browser : ''}${phase === 2 ? document : ''}
      <rect x="121" y="180" width="111" height="18" rx="6" fill="#132431"/>${folder(132, 184)}<rect x="173" y="183" width="11" height="10" rx="2" fill="${phase >= 1 ? '#b9d3f1' : '#748c9a'}"/><rect x="195" y="183" width="10" height="11" rx="2" fill="${phase === 2 ? '#e8e4c7' : '#748c9a'}"/><circle cx="218" cy="188.5" r="4.5" fill="#7bb8ad"/>`;
  }

  function scene(source, frame, picker) {
    const phase = picker ? -1 : frame % source.steps.length;
    return `${svg(source.render(phase))}<span class="local-share-caption"><span class="local-share-badge">${picker ? 'Still preview' : 'Local playback'}</span><span data-local-share-step>${picker ? source.still : source.steps[phase]}</span></span>`;
  }

  function markup(id, mode = 'live') {
    if (!Object.hasOwn(sources, id)) return '';
    const source = sources[id];
    const picker = mode === 'picker';
    const frame = picker ? -1 : playback?.id === id ? playback.frame : 0;
    return `<span class="local-share-frame" data-local-share-frame data-source="${id}" data-mode="${picker ? 'picker' : 'live'}" data-frame="${frame}">${scene(source, frame, picker)}</span>`;
  }

  function advance() {
    timer = 0;
    if (!playback || document.hidden) return;
    const { id, frame } = playback;
    const next = frame + 1;
    playback.frame = next;
    const source = sources[id];
    const phase = next % source.steps.length;
    let artwork;
    for (const node of document.querySelectorAll(frameSelector)) {
      if (node.dataset.source !== id) continue;
      node.firstElementChild.innerHTML = artwork ??= source.render(phase);
      node.querySelector('[data-local-share-step]').textContent = source.steps[phase];
      node.dataset.frame = next;
    }
    scheduleTick();
  }

  function scheduleTick() {
    clearTimeout(timer);
    timer = 0;
    if (!playback || document.hidden) return;
    const reduce = reducedMotion.matches || document.documentElement.hasAttribute('data-channel-reduced-motion');
    timer = setTimeout(advance, reduce ? tick * 2 : tick);
  }

  function start(id) {
    if (!Object.hasOwn(sources, id) || playback?.id === id) return;
    playback = { id, frame: 0 };
    scheduleTick();
  }

  function stop() {
    playback = null;
    clearTimeout(timer);
    timer = 0;
  }

  document.addEventListener('visibilitychange', scheduleTick);
  reducedMotion.addEventListener('change', scheduleTick);
  new MutationObserver(scheduleTick).observe(document.documentElement, { attributes: true, attributeFilter: ['data-channel-reduced-motion'] });
  window.ChannelChatLocalShare = { markup, start, stop };
})();
