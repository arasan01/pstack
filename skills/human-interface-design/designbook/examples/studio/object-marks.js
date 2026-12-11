const studioObjectMark = (() => {
  const path = (d, fill, stroke = 'none', width = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (d, color, width) => path(d, 'none', color, width);
  const box = (x, y, w, h, radius, color) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}"/>`;
  const disk = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const turn = (angle, x, y, shape) => `<g transform="rotate(${angle} ${x} ${y})">${shape}</g>`;
  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
  const ivory = '#fff9ed', ink = '#14203b';
  const pearl = 'url(#@pearl)', metal = 'url(#@metal)', gold = 'url(#@gold)', tint = 'url(#@tint)';
  const colors = {
    pearl: ['#ffffff', '#f9fcff', '#cde0f4'],
    metal: ['#fbffff', '#adbed3', '#ffffff', '#8596b4'],
    gold: ['#fff4a5', '#ffca38', '#ff8c1d'],
    rim: ['#ffffffef', '#ffffff45', '#ffffff0a', '#12203e22', '#ffffff88'],
  };
  function gradient(name, stops) {
    return `<linearGradient id="@${name}" x2="${name === 'base' ? '.34' : '0'}" y2="1">` +
      stops.map((color, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${color}"/>`).join('') +
      '</linearGradient>';
  }

  const shell = 'M22 1H42C57 1 63 7 63 22V42C63 57 57 63 42 63H22C7 63 1 57 1 42V22C1 7 7 1 22 1Z';
  const edge = line(shell, 'url(#@rim)', 1);
  function mark(base, art, accent) {
    let defs = gradient('base', base) + gradient('rim', colors.rim);
    if (accent) defs += gradient('tint', accent);
    for (const paint of ['pearl', 'metal', 'gold']) {
      if (art.includes(`@${paint}`)) defs += gradient(paint, colors[paint]);
    }
    return `<defs>${defs}</defs>` + path(shell, 'url(#@base)') + art + edge;
  }

  const forms = {
    'image-light': mark(['#6fe6ff', '#2978f1', '#5131b8'],
      disk(40, 22, 10, gold) +
      path('M2 39Q15 35 23 23Q28 16 34 25L55 47L7 53Q2 49 2 39', '#e7fcff') +
      path('M1 35Q14 27 28 39Q42 51 62 35V42Q62 62 42 62H22Q1 62 1 42Z', tint) +
      path('M4 55C25 56 39 24 63 28V42Q63 63 42 63H22Q9 63 4 55', '#162080ae') +
      line('M6 54C26 54 40 24 62 28', '#a2efffcc', 1.4), ['#4dfaea', '#039dc4', '#0050b5']),

    'cut-room': mark(['#626888', '#242338', '#0f1127'],
      turn(-10, 32, 32,
        box(10, 12, 44, 41, 5, pearl) + box(11, 20, 42, 25, 1, tint) +
        repeat(5, i => box(14 + i * 8, 14, 4, 4, 1, ink) + box(14 + i * 8, 47, 4, 4, 1, ink)) +
        path('M10 43L28 20H12Q10 20 10 22Z', '#ffd058') + path('M54 22L36 45H53Z', '#6838ff')) +
      line('M40 8L24 56', ink, 6) + line('M40 8L24 56', ivory, 3), ['#ff447d', '#ff664b', '#fe3a86']),

    'mix-booth': mark(['#ff9c69', '#ff4c4d', '#c00e50'],
      disk(28, 34, 23, '#79113880') + disk(28, 32, 22, tint) +
      path('M28 32L11 18Q16 12 24 11ZM28 32L45 46Q40 52 32 53Z', '#c9e1ff45') +
      [14, 17, 20].map(radius => `<circle cx="28" cy="32" r="${radius}" stroke="#9da5da55" fill="none"/>`).join('') +
      disk(28, 32, 8.5, gold) + disk(28, 32, 2, ink) +
      line('M51 17V32L43 43', '#300b2fa0', 6) + line('M51 15V30L43 41', pearl, 3.5) +
      disk(51, 15, 5, metal) + turn(36, 43, 41, box(40, 36, 6, 11, 2, pearl)), ['#10132b', '#3b364e', '#090c1a']),

    'beat-grid': mark(['#674387', '#2c153c', '#170e2a'],
      repeat(9, i => {
        const x = 10 + (i % 3) * 15, y = 10 + Math.floor(i / 3) * 15;
        const pad = [tint, '#725686', gold, '#69537c', tint, '#6a507b', gold, '#55436c', tint][i];
        return box(x, y + 2, 13, 13, 3.5, '#130b24') + box(x, y, 13, 12, 3.5, pad) +
          line(`M${x + 1.5} ${y + 4}q0-2.5 3-2.5h5`, '#ffffff68', 1);
      }), ['#ffa487', '#ff5370', '#ff177b']),

    'sketch-plane': mark(['#51baff', '#2066e9', '#143396'],
      line('M6 19H58M6 45H58M19 6V58M45 6V58', '#e9fbff61', 1.5) +
      path('M9 50L40 8L55 50Z M24 43H44L37 26Z', '#10216e80') +
      path('M8 48L39 6L54 48Z M23 41H43L36 24Z', pearl) +
      repeat(5, i => line(`M${18 + i * 4} ${37 - i * 5.4}l3 2`, '#214fa6', 1.6)) +
      turn(-35, 32, 38, box(10, 36, 46, 7, 2, gold) + path('M10 36L2 39.5L10 43Z', ivory) + path('M6 38L2 39.5L6 41Z', ink))),

    'room-plan': mark(['#ffcc83', '#f57f43', '#ce4427'],
      path('M10 11H54V53H10Z', '#70222750') +
      path('M13 14H31V31H13ZM34 14H51V28H34Z', '#ffc476') +
      line('M24 51H12V12H52V51H39M12 32H33V12M33 26H51', pearl, 5) +
      line('M26 51V38A13 13 0 0 1 39 51', '#fff2cd', 2) + box(17, 17, 9, 7, 1.5, ivory)),

    'scene-tree': mark(['#7364f5', '#4234be', '#1f1861'],
      path('M32 8L54 20V44L32 56L10 44V20Z', pearl) +
      path('M10 20L32 32V56L10 44Z', tint) + path('M54 20L32 32V56L54 44Z', '#4970d9') +
      line('M10 20L32 32L54 20M32 32V55', '#ffffffad', 1.6) +
      path('M32 13L44 20L32 27L20 20Z', '#6656c9') + path('M32 13V20L26 23.5L20 20Z', '#271465'), ['#8bf6ff', '#3aa8fa']),

    'margin-notes': mark(['#9ff3ff', '#35b9f5', '#0564cc'],
      box(12, 10, 35, 46, 4, '#174fa676') + box(12, 8, 35, 46, 4, pearl) +
      line('M19 18H38M19 25H35M19 32H30M19 39H26', '#507fae', 3) +
      turn(36, 42, 35, box(38, 13, 9, 36, 1, '#a65318') + box(37, 13, 9, 36, 1, gold) +
        box(37, 11, 9, 8, 2, '#fc6265') + box(37, 17, 9, 5, 1, metal) +
        path('M37 49H46L41.5 57Z', '#fff1c7') + path('M39.5 54H43.5L41.5 57Z', ink))),

    'loom-card': mark(['#a73960', '#76183d', '#3a1239'],
      repeat(4, i => box(10 + 12 * i, 6, 8, 52, 3, i % 2 ? '#f67570' : '#ffc057')) +
      repeat(4, i => box(6, 10 + i * 12, 52, 8, 3, i % 2 ? pearl : tint) +
        repeat(2, j => box(10 + (i % 2) * 12 + j * 24, 9 + i * 12, 8, 10, 1, i % 2 ? '#fa7365' : gold))), ['#93fffa', '#00b1bc']),

    'type-proof': mark(['#fffdf9', '#fff4e7', '#dbcec1'],
      line('M7 48H57M8 14H56', '#cf7268', 1.5) +
      path('M11 46H15L29 12H33L47 46H51V49H32V46H37L34 38H22L19 46H24V49H11ZM23 35H33L28 22Z', ink) +
      line('M11 51H51', '#db4342', 2) + disk(11, 51, 3, '#db4342') + disk(51, 51, 3, '#db4342')),

    'fold-proof': mark(['#fc82aa', '#df3579', '#8e1863'],
      path('M8 15L24 9L40 16L56 10V49L40 55L24 48L8 54Z', pearl) +
      path('M24 9L40 16V55L24 48Z', tint) + path('M8 35L24 29V40L8 46Z', '#f46962') +
      path('M24 29L40 36V47L24 40Z', '#b8265f') + path('M40 36L56 30V41L40 47Z', '#ff9668') +
      line('M13 22L19 20M45 23L51 21', '#732457', 2), ['#dfccf7', '#a476c0']),

    'sprite-proof': mark(['#5946b6', '#311f76', '#180f4b'],
      path('M14 13H22V20H42V13H50V23H55V45H49V51H39V45H25V51H15V45H9V23H14Z', tint) +
      path('M14 13H22V20H42V13H50V23H14Z', '#e4ffab') +
      box(19, 28, 7, 9, 0, ink) + box(38, 28, 7, 9, 0, ink) + box(29, 37, 6, 4, 0, '#419445'), ['#edff96', '#aff450', '#48cf6c']),

    'onion-view': mark(['#35eac6', '#00999e', '#00527a'],
      turn(-18, 27, 34, box(10, 14, 32, 37, 5, '#cbffff80') + disk(19, 39, 6, '#176fa7')) +
      turn(-4, 32, 32, box(15, 12, 34, 39, 5, '#fffcb6ce') + disk(29, 32, 8, '#fb9937')) +
      turn(11, 38, 32, box(20, 11, 35, 40, 5, '#ffffffc4') + disk(41, 25, 10, tint) + disk(38, 22, 3, '#ffffff78')), ['#ffae86', '#fb4266', '#c51462']),

    'tile-course': mark(['#fff5ce', '#ffd8a0', '#eaa064'],
      repeat(4, i => turn(i * 90, 32, 32,
        path('M11 12H31V32H11Z', '#ad532c') + path('M11 11H31V31H11Z', i % 2 ? '#136799' : '#159da6') +
        path('M11 11Q30 11 31 31Q12 31 11 11', ivory) + path('M11 11Q23 13 23 23Q13 23 11 11', '#ff8550')))),

    'project-workspace': mark(['#62d5ff', '#2187f6', '#1646c2'],
      line('M10 18H54M10 46H54M17 10V54M47 10V54', '#ffffff4d', 1) +
      line('M21 22L10 32L21 42M43 22L54 32L43 42M37 14L27 50', '#17449b99', 7) +
      line('M21 21L10 31L21 41M43 21L54 31L43 41M37 13L27 49', pearl, 5.5)),

    'cue-desk': mark(['#ff7586', '#ed2455', '#9d003d'],
      line('M14 16C4 25 4 39 14 48M50 16C60 25 60 39 50 48', '#ffc0c9', 3.5) +
      line('M20 22C13 28 13 36 20 42M44 22C51 28 51 36 44 42', ivory, 3.5) +
      path('M25 21Q25 17 29 19L44 29Q48 32 44 35L29 45Q25 47 25 43Z', pearl)),

    'monitor-mix': mark(['#345569', '#152c3d', '#0a1525'],
      repeat(2, side => repeat(8, i => box(10 + side * 35, 10 + 5.7 * i, 9, 4, 1,
        i < side * 2 ? '#365667' : i < 2 ? gold : '#3af4bb'))) +
      box(29, 8, 6, 49, 3, '#060f1e') + box(22, 25, 20, 20, 4, '#050d19') +
      box(22, 23, 20, 19, 4, metal) + box(22, 31, 20, 3, 0, ink)),

    'orbit-tv': mark(['#635fff', '#3221a1', '#101442'],
      turn(-26, 32, 32,
        line('M6 32C6 20 58 20 58 32', '#cdc5ff', 3) + disk(32, 32, 18, tint) +
        path('M15 35Q33 44 49 35Q45 50 32 50Q18 49 15 35', '#b515764d') +
        line('M6 32C6 44 58 44 58 32', pearl, 3.5)) + disk(47, 11, 2.6, ivory), ['#fff5a2', '#ff9553', '#fa3d7c']),

    'file-bay': mark(['#effbff', '#dceaff', '#a6c9fb'],
      path('M7 19Q7 14 12 14H24Q27 14 29 17L32 20H52Q57 20 57 25V46Q57 51 52 51H12Q7 51 7 46Z', '#0659c8') +
      box(11, 22, 42, 21, 3, pearl) +
      path('M6 31Q6 27 11 27H53Q58 27 58 31L56 47Q56 51 51 51H13Q8 51 8 47Z', tint) +
      line('M9 28H55', '#97faff', 1.6), ['#62dbff', '#268ff9', '#1661eb']),

    'service-queue': mark(['#ffa763', '#ff6338', '#d43210'],
      box(16, 11, 32, 22, 4, '#ffbe75') + box(12, 18, 40, 25, 4, '#ffe4ad') +
      path('M8 37L13 26H51L56 37V50H8Z', '#a92917') +
      path('M8 36H22Q24 44 32 44Q40 44 42 36H56V47Q56 52 51 52H13Q8 52 8 47Z', pearl) +
      line('M18 30H46', '#ffb680', 2)),

    'seat-plan': mark(['#ff8794', '#d5244c', '#840e42'],
      box(15, 12, 34, 34, 9, '#92143c') + box(16, 10, 32, 28, 9, tint) +
      path('M9 32Q9 27 14 27Q19 27 19 32V40H45V32Q45 27 50 27Q55 27 55 32V44Q55 49 50 49H14Q9 49 9 44Z', pearl) +
      line('M17 49V54M47 49V54', gold, 5), ['#fff4e7', '#ffd9ae', '#ea886e']),

    'pick-face': mark(['#ffdb65', '#ffab23', '#dd6b17'],
      path('M9 20L32 9L55 20V44L32 56L9 44Z', '#fff2c1') +
      path('M9 20L32 31V56L9 44Z', '#c77332') + path('M32 31L55 20V44L32 56Z', '#934326') +
      path('M18 16L26 12L48 23V35L41 39V27Z', '#ffcb6a') +
      path('M13 30L26 36V45L13 39Z', ivory) + line('M16 34V38M19 35V39M22 37V41', ink, 1.5)),

    'map-layers': mark(['#a1f4eb', '#30becd', '#0966bb'],
      path('M6 40L32 27L58 40L32 55Z', '#164994') + path('M6 32L32 19L58 32L32 47Z', pearl) +
      path('M6 24L32 10L58 24L32 39Z', tint) + path('M17 18L23 15L31 24L40 25L46 31L40 34L35 29L25 28Z', '#f6ffcf') +
      path('M32 10L45 17L35 21L28 12Z', '#20934b'), ['#c8f580', '#3aba73']),

    'condition-map': mark(['#663c8a', '#3b205e', '#231234'],
      box(10, 10, 37, 44, 3, gold) + box(14, 14, 29, 36, 1, '#fff3d3') +
      path('M14 36Q21 19 25 25L35 38L43 32V50H14Z', '#f5784d') +
      line('M44 41L55 52', ink, 8) + line('M44 41L55 52', metal, 5) +
      disk(36, 33, 14, '#251533') + disk(36, 33, 12.5, pearl) + disk(36, 33, 10, tint) +
      path('M31 24L36 30L43 27L38 32L41 35L34 42L36 35L29 36L34 32Z', '#682539') +
      line('M27 30Q28 26 32 25', '#ffffffde', 1.8), ['#ffeaca', '#fa8364']),

    'cashbook': mark(['#83ed9b', '#13a86e', '#00735c'],
      box(11, 9, 40, 47, 5, '#035342') + box(14, 12, 37, 41, 3, pearl) + box(11, 8, 38, 42, 5, tint) +
      line('M18 10V48', '#71e1b7', 1.6) + disk(35, 29, 11, '#67391f') + disk(35, 28, 11, gold) +
      disk(35, 28, 8, '#dd851d') + disk(35, 28.8, 7.5, gold), ['#098868', '#024d4a']),

    'cohort-lens': mark(['#5657da', '#272391', '#18165a'],
      box(9, 33, 12, 19, 3, '#9b9aff') + box(26, 22, 12, 30, 3, pearl) + box(43, 11, 12, 41, 3, tint) +
      line('M10 23L24 11H34', '#ffe4ae', 3) + disk(11, 22, 4, gold) + disk(33, 11, 4, gold), ['#95ffed', '#17d6c0']),

    'cell-book': mark(['#75eaba', '#0bb37b', '#007354'],
      box(9, 12, 46, 41, 4, '#01443377') + box(9, 10, 46, 41, 4, pearl) +
      line('M10 21H54M10 31H54M10 41H54M22 11V50M39 11V50', '#68b69c', 2) +
      box(21, 28, 30, 17, 2, '#005949') + box(24, 31, 24, 11, 0, '#9efec5') + box(47, 41, 8, 8, 1, '#005949')),

    'receipt-library': mark(['#ffc461', '#ff8131', '#e14421'],
      turn(8, 32, 32,
        path('M14 8L20 12L26 8L32 12L38 8L44 12L50 8V55L44 51L38 55L32 51L26 55L20 51L14 55Z', pearl) +
        line('M21 21H32M40 21H43M21 28H29M40 28H43M21 35H43', '#45465a', 3) + box(29, 40, 16, 5, 1, '#fe5038'))),

    'connection-board': mark(['#50d9ee', '#1278d1', '#063790'],
      line('M19 54L25 45M45 54L39 45M21 51H43', '#d5ebff', 3) +
      box(13, 8, 38, 39, 10, pearl) + box(17, 17, 30, 16, 4, tint) +
      path('M19 18H33L23 33H18Z', '#ffffff42') + line('M27 13H37', '#fb6727', 3) +
      disk(22, 40, 3, '#ff8415') + disk(42, 40, 3, '#ff8415'), ['#08295d', '#2182cd']),

    'gauge-bench': mark(['#858c9e', '#3b4458', '#161e33'],
      disk(32, 33, 25, ink) + disk(32, 31, 25, metal) + disk(32, 31, 22, pearl) +
      repeat(9, i => turn((i - 4) * 30, 32, 32, line('M32 13V17', i > 6 ? '#eb4527' : ink, 2.5))) +
      path('M28 30L46 19L34 36L23 42Z', '#f33731') + disk(32, 32, 5, ink) + disk(32, 32, 2, metal)),

    'subtitle-fit': mark(['#5772a9', '#232e5c', '#101633'],
      path('M9 18Q9 13 14 13H50Q55 13 55 18V42Q55 47 50 47H30L19 55V47H14Q9 47 9 42Z', tint) +
      path('M9 33L21 21L31 31L42 24L55 33V42H9Z', '#174984') +
      box(12, 30, 40, 16, 3, '#0c1937e6') + line('M18 35H27M33 35H46M22 41H42', ivory, 3), ['#7cf9ed', '#1b8cdd']),

    'shelf-plan': mark(['#ffb790', '#f37065', '#b5224f'],
      box(10, 13, 44, 37, 2, '#882a4688') + box(14, 17, 11, 13, 2, '#ffb84b') +
      box(28, 11, 9, 19, 2, '#9ff1d6') + box(40, 11, 9, 19, 2, '#71d5be') +
      box(15, 35, 19, 14, 2, gold) + box(37, 35, 12, 14, 2, '#ffac91') +
      line('M9 30H55M9 50H55', pearl, 4) + line('M30 17H35M42 17H47M20 42H29', ivory, 3)),

    'channel-chat': mark(['#b590ff', '#7140ee', '#4023b7'],
      path('M34 25H44A13 13 0 0 1 52 48L54 55L44 51H34A13 13 0 0 1 34 25Z', tint) +
      path('M22 11H33A15 15 0 0 1 33 41H24L12 48L15 39A15 15 0 0 1 22 11Z', pearl) +
      repeat(3, i => disk(18 + i * 9, 26, 3, '#7546dc')), ['#c2adff', '#a1e6ff']),

    'editor-workspace': mark(['#156972', '#063747', '#06182b'],
      path('M10 14L31 31V35L10 50V41L22 33L10 23Z', tint) +
      line('M32 46H52', '#f8fffa', 5) + line('M35 17H51M35 26H45', '#59a9ae', 4), ['#b3ffcd', '#2de6b0']),
  };

  // The same app can appear in several places, including a hidden launcher.
  let instance = 0;
  return id => `<svg class="object-mark" aria-hidden="true" viewBox="0 0 64 64" stroke="none" stroke-linecap="round" stroke-linejoin="round">${forms[id].replaceAll('@', `studio-mark-${++instance}-`)}</svg>`;
})();
