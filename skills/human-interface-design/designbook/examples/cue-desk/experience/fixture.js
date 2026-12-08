'use strict';

const { artwork, artNames } = (() => {
  const svg = (body, viewBox = '0 0 640 360', frame = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" ${frame}>${body}</svg>`;
  const text = (x, y, content, style = '') =>
    `<text x="${x}" y="${y}" fill="#f1e6ca" font-family="Segoe UI,Arial,sans-serif" ${style}>${content}</text>`;
  const center = 'text-anchor="middle"';
  const rect = (fill, x = 0, y = 0, w = 640, h = 360) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const repeat = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join('');
  const chart = `
    ${rect('#173640')}
    <g fill="none" stroke="#80afa9" stroke-opacity=".21">${repeat(19, i => `<path d="M${i * 36} 0v360M0 ${i * 36}h640"/>`)}</g>
    <path d="M218-15c37 48 33 58 73 80s39 60 87 51 54 17 44 35-47 10-35 30 49 6 60 31 30 20 49 27 38 26 35 53 43 48 61 68h48V0Z" fill="#c59e69"/>
    <path d="M246-15c34 51 42 48 68 65s38 57 75 47 58 17 60 39-32 26-18 35 26 9 41 33 37 18 58 32 32 24 32 48 49 47 74 58V0Z" fill="#967a5f"/>
    <g fill="none" stroke="#ead4a1" stroke-opacity=".56"><path d="M294-5q28 38 62 48t48 28q33 19 53 10t21 40q-8 35 10 48t54 38q59 17 50 60t48 34"/><path d="M312-6q46 42 66 45t54 22q30 20 49 11t20 46q-4 29 16 38t51 41q53 24 48 61t31 20"/><path d="M136 0q-4 58 61 91t57 67q2 33 52 56t76 41 34 41"/><path d="M102 0q-6 74 69 112t58 66q-1 32 56 60t71 40 37 44"/></g>
    <path d="M154 276 221 224 313 221 395 172 448 169" fill="none" stroke="#ffdf95" stroke-width="2" stroke-dasharray="6 6"/>
    <g fill="#f7e4ac"><circle cx="154" cy="276" r="5"/><circle cx="313" cy="221" r="5"/><circle cx="395" cy="172" r="5"/></g>`;
  const insetChart = (x, y, w, h) => svg(chart, '0 0 640 360', `x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"`);
  const slats = (x, w, y = 0, h = 360) => `<g opacity=".83">${repeat(Math.floor(w / 11), i => rect('#87684c', x + i * 11, y, 5, h))}</g>`;
  const guest = `
    <path d="M10 220l8-68q6-26 31-34l24-6h35l29 9q25 12 29 33l10 66Z" fill="#546b71"/>
    <path d="m72 114 19 42 18-43 14 5-10 102H64L57 121z" fill="#e3c7a4"/>
    <path d="m58 120-7 39 14 5-6 14 19 42H35l2-83zm65 0 10 39-14 5 6 14-22 42h43l-2-82z" fill="#657e83"/>
    <path d="M72 94h36v26l-18 14-18-14z" fill="#a4634d"/><path d="M56 47q-7-32 32-34 42 1 37 39l-5 32q-5 28-28 31-19-1-29-22z" fill="#bb7a5c"/>
    <path d="M57 74Q41 44 61 23q12-15 41-11 26 5 28 27 1 15-7 35l-4-19q-12-6-23-18-19 18-36 17z" fill="#302526"/>
    <path d="M65 70q-9-8-10 2t10 14m52-16q9-8 10 2t-10 14" fill="#b2765e"/>
    <path d="M68 65q7-4 14-1m18 0q7-4 14 0m-26 6-3 15 8 1m-11 9q9 3 18-1" stroke="#734739" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M72 74h7m24 0h7" stroke="#2e2525" stroke-width="2" stroke-linecap="round"/>
    <path d="m19 164 8 56m135-57-8 57" stroke="#3a505a" stroke-width="2" fill="none"/><path d="M104 157h15v4h-15z" fill="#292b32"/>`;
  const host = `
    <path d="M13 220l9-64q7-27 34-37l30-7 37 4q27 10 36 36l10 68z" fill="#6a3f38"/>
    <path d="m72 111 14 33 23-32 12 7-10 101H66L58 123z" fill="#ccae86"/>
    <path d="M70 87h32v36l-17 11-15-15z" fill="#8b5037"/><path d="M54 52q-8-31 29-35 43-1 42 37l-9 36q-7 22-29 25-21-1-27-21z" fill="#a66648"/>
    <path d="M57 84Q42 73 48 39 51 18 73 14q42-6 51 25l-3 21-6-9q-25 1-38-17-8 17-20 18z" fill="#252628"/>
    <path d="M66 66h14m16 0h14m-25 0h7m-26 0v8h14v-8m16 0v8h14v-8m-31 21q10 5 18 0" fill="none" stroke="#3e2d29" stroke-width="2"/><path d="M27 163v57m125-57v57" stroke="#502e2c" stroke-width="2"/>`;
  const person = (shape, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${shape}</g>`;
  const lineCaption = (tag, title, foot) => `
    <path d="M37 39h566v282H37z" fill="none" stroke="#d7c394" stroke-opacity=".64"/>
    <path d="M81 113h42m-21-21v42m-17 122h34m-17-17v34M268 222h104" stroke="#e0c288"/>
    ${text(320, 132, tag, `${center} font-size="13" letter-spacing="5"`)}
    <text x="320" y="189" ${center} fill="#f1e6ca" font-family="Georgia,serif" font-size="46">${title}</text>
    ${text(320, 257, foot, `${center} font-size="12" letter-spacing="4"`)}`;

  const pictures = {
    bars: ['Color Bars', svg(`${rect('#0c1020')}${['#b9bbc7', '#d7bc53', '#48b4be', '#48a86d', '#b967a0', '#b94a56', '#415baf'].map((fill, i) => `${rect(fill, i * 92, 0, 92, 245)}${rect(i % 2 ? '#101317' : '#60646f', i * 92, 245, 92, 35)}`).join('')}${rect('#e8e9e9', 103, 280, 102, 80)}${rect('#3d3480', 205, 280, 103, 80)}${rect('#08090b', 308, 280, 140, 80)}${rect('#383b45', 448, 280, 60, 80)}`)],
    slate: ['North Sound Standby', svg(`${chart}<rect width="640" height="360" fill="#10292f" opacity=".56"/>${lineCaption('NORTH SOUND / STUDIO 02', 'Starting Soon', 'COASTAL STORIES')}`)],
    studio: ['Studio Camera', svg(`
      ${rect('#26353d')}<path d="M0 239 163 210h315l162 25v125H0z" fill="#363739"/>
      <path d="M0 321 296 225m344 94L361 225M0 353l300-122m340 121L369 229M0 283l278-62m362 61-255-60M0 308h640M0 274h640M40 249h560" stroke="#747774" stroke-opacity=".38" fill="none"/>
      ${rect('#171d24', 0, 4, 640, 27)}${rect('#192229', 0, 43, 110, 184)}${rect('#192229', 531, 43, 109, 184)}${slats(0, 110, 43, 184)}${slats(531, 109, 43, 184)}
      ${rect('#141d22', 118, 57, 98, 160)}${rect('#141d22', 484, 57, 39, 160)}<path d="M132 58v158m22-158v158m41-158v158m302-158v158m15-158v158" stroke="#405057"/>
      ${rect('#101719', 217, 50, 266, 166)}${insetChart(223, 56, 254, 154)}<path d="M223 56h254v154H223z" fill="#16232a" opacity=".23"/>
      ${text(349, 77, 'NORTH SOUND', `${center} font-size="10" letter-spacing="3"`)}
      <path d="M35 36h56l-7 5H44zm512 0h58l-10 5h-39z" fill="#ffd9a4"/><path d="M38 42h52l32 169L0 235zm511 0h53l38 193-112-24z" fill="#ffd3a3" opacity=".09"/>
      <path d="M92 244q-30-33-23-65 19 12 28 51-8-49 7-72 13 24 1 67 18-36 35-39 0 22-30 58z" fill="#526a58"/><path d="M83 238h41l-7 40H89z" fill="#9e6551"/>
      <ellipse cx="321" cy="306" rx="219" ry="24" fill="#171b21" opacity=".72"/>
      ${person(host, 190, 111, .62)}${person(guest, 355, 111, .62)}
      <path d="M173 236h308l-24 64H195z" fill="#352c30" stroke="#171b21" stroke-width="3"/><path d="M209 251h233l-13 36H221z" fill="#201f23"/><path d="M222 255h207l-5 3H223z" fill="#d69c61"/>
      <path d="M165 219q158-12 318 0l13 18H151Z" fill="#a17554" stroke="#bd9063"/><path d="M151 237h345v7H151z" fill="#624537"/>
      <path d="M232 224h43l9 5h-54zm149 0h40l3 5h-44z" fill="#e4d3b8"/><path d="M320 212h14v13h-14z" fill="#c5a38b"/>`)],
    guest: ['Interview Camera', svg(`
      ${rect('#213236')}${slats(0, 185)}${slats(525, 115)}${rect('#111b22', 175, 34, 352, 218)}${insetChart(183, 42, 336, 202)}
      <path d="M183 42h336v202H183z" fill="#17292a" opacity=".36"/><ellipse cx="333" cy="340" rx="183" ry="29" fill="#15191e"/>
      ${person(guest, 167, 13, 1.59)}<path d="M0 339h640v21H0z" fill="#895f47"/>
      <path d="M443 339l65-91 35-12" stroke="#101719" stroke-width="6" fill="none"/><path d="m515 245 30-15" stroke="#343d46" stroke-width="13" stroke-linecap="round"/>`)],
    estuary: ['Alder Estuary', svg(`
      ${rect('#507879')}<circle cx="491" cy="84" r="37" fill="#ecbf80"/>
      <path d="M0 211 69 166l28 16 82-74 32 13 50-68 53 60 28-11 77 70 26-20 95 48 100 22v138H0z" fill="#365c62"/>
      <path d="M0 237l106-32 43 9 62-39 49 37 75-10 56 22 84-25 58 16 107 9v136H0Z" fill="#153b40"/>
      ${rect('#3a6262', 0, 256, 640, 104)}<g stroke="#b4d0bd" opacity=".52"><path d="M417 274h171m-132 17h66m-180 12h233m-153 18h203m-305 11h78m-400-54h175m-34 37h117m-199 17h160"/></g>
      <path d="M0 280q89-18 219 80H0Z" fill="#0d2b31"/><path d="M44 307V207m-26 51 26-59 28 63zm45 54v-74m-23 42 23-46 21 50z" fill="#0d292e" stroke="#0d292e" stroke-width="3"/>`)],
    break: ['Intermission Slate', svg(`${rect('#38262d')}<circle cx="465" cy="280" r="190" fill="#7b4b47"/><circle cx="465" cy="280" r="151" fill="none" stroke="#c78f70"/><circle cx="465" cy="280" r="132" fill="none" stroke="#b27c66"/><path d="M0 287q147-60 280 0t360 0v73H0Z" fill="#442d37"/>${lineCaption('NORTH SOUND / STUDIO 02', 'Be Right Back', 'INTERMISSION')}`)],
    route: ['Estuary Route Map', svg(`${chart}${rect('#10272e', 27, 29, 200, 93)}${text(44, 58, 'COASTAL STORIES', 'font-size="10" letter-spacing="3"')}${text(44, 88, 'Alder Estuary', 'font-size="22"')}${text(127, 285, '1', 'font-size="12"')}${text(306, 243, '2', 'font-size="12"')}${text(399, 165, '3', 'font-size="12"')}<path d="M567 287v-43l-10 14 10-14 10 14" fill="none" stroke="#f3d8a3" stroke-width="2"/>${text(567, 306, 'N', `${center} font-size="12"`)}`)],
    questions: ['Audience Q&A Graphic', svg(`
      ${rect('#d5a668')}<path d="M427-5h215v365H382l62-131-68-71z" fill="#ae774e"/><path d="M406 38h171v155h-20l-35 29v-29H406z" fill="#805d48"/><path d="M298 114h196v154H378l-36 36v-36h-44z" fill="#efd8a2"/>
      <text x="395" y="240" text-anchor="middle" fill="#795039" font-family="Georgia,serif" font-size="140">?</text>
      <g fill="#2d2c29" font-family="Segoe UI,Arial,sans-serif"><text x="42" y="103" font-size="13" letter-spacing="4">NORTH SOUND</text><text x="38" y="171" font-family="Georgia,serif" font-size="48">Audience</text><text x="38" y="223" font-family="Georgia,serif" font-size="48">Q&amp;A</text></g>`)],
    credits: ['Closing Credits', svg(`${rect('#151d28')}<path d="M0 318q163-116 307-18t333 4v56H0Z" fill="#223945"/><path d="M0 340q138-55 277-21t363-5" fill="none" stroke="#507479"/><path d="M80 62h480M80 272h480" stroke="#937c61"/>${text(320, 102, 'NORTH SOUND', `${center} font-size="12" letter-spacing="5"`)}<text x="320" y="157" ${center} fill="#f2e2bf" font-family="Georgia,serif" font-size="38">Thanks for watching</text>${text(320, 207, 'MIRA CHEN  /  ALDER ESTUARY FIELD TEAM', `${center} font-size="11" letter-spacing="2"`)}${text(320, 234, 'A STUDIO 02 PRODUCTION', `${center} font-size="10" letter-spacing="3"`)}`)]
  };
  return {
    artwork: Object.fromEntries(Object.entries(pictures).map(([id, [, art]]) => [id, art])),
    artNames: Object.fromEntries(Object.entries(pictures).map(([id, [name]]) => [id, name]))
  };
})();

function createShow() {
  const image = (id, name, art) => ({ id, name, type: 'image', art });
  const paint = (id, name, color) => ({ id, name, type: 'color', color });
  const title = (id, name, text, fontSize, color = '#fff2dc') => ({ id, name, type: 'text', text, fontSize, color, font: 'Arial' });
  const audio = (id, name, gain, level, global = false) => ({ id, name, type: 'audio', gain, muted: false, level, global });
  const item = (source, x = 0, y = 0, w = 640, h = 360, locked = false) => ({ id: source, source, visible: true, locked, x, y, w, h });
  const shot = (id, name, items) => ({ id, name, items, showInMultiview: true });
  const sources = (...list) => Object.fromEntries(list.map(source => [source.id, source]));

  return {
    collectionId: 'workshop',
    collections: {
      workshop: {
        name: 'Workshop', preview: 'lineup', program: 'test',
        scenes: [
          shot('lineup', 'Lineup', [item('lineup-title', 36, 66, 549, 53), item('lineup-note', 36, 133, 565, 35), item('accent', 36, 196, 126, 5), item('lineup-color', 0, 0, 640, 360, true)]),
          shot('test', 'Color Bars', [item('bars', 0, 0, 640, 360, true)]),
          shot('framing', 'Framing Check', [item('frame-title', 30, 46, 485, 56), item('test-window', 30, 117, 385, 216), item('lineup-color', 0, 0, 640, 360, true)])
        ],
        sources: sources(
          title('lineup-title', 'Lineup Title', 'TECHNICAL LINEUP', 42),
          title('lineup-note', 'Lineup Notes', 'STUDIO 02    /    CAMERA & SOUND CHECK', 18, '#8ad5cc'),
          title('frame-title', 'Framing Title', 'Framing Check', 36),
          paint('lineup-color', 'Lineup Background', '#17333f'), paint('accent', 'Lineup Accent', '#cc9966'),
          image('bars', 'Color Bars Image', 'bars'),
          { id: 'test-window', name: 'Bars Reference', type: 'scene', target: 'test' },
          audio('workshop-mic', 'Mic/Aux', 0, -23, true)
        )
      },
      north: {
        name: 'North Sound', preview: 'standby', program: 'wide',
        scenes: [
          shot('standby', 'Starting Soon', [item('slate', 0, 0, 640, 360, true), item('music')]),
          shot('wide', 'Studio Wide', [item('bug', 27, 296, 190, 24), item('bug-plate', 19, 287, 179, 36, true), item('studio', 0, 0, 640, 360, true)]),
          shot('interview', 'Interview', [
            item('sponsor', 39, 259, 307, 31),
            item('sponsor-kicker', 40, 238, 275, 15, true),
            item('sponsor-rule', 22, 226, 5, 68, true),
            item('sponsor-plate', 22, 226, 315, 68, true),
            item('guest', 0, 0, 640, 360, true)
          ]),
          shot('field', 'Field Notes', [item('field-title', 30, 289, 239, 36), item('bug-plate', 21, 280, 190, 44, true), item('estuary', 0, 0, 640, 360, true), item('music')]),
          shot('route', 'Estuary Map', [item('route', 0, 0, 640, 360, true)]),
          shot('break', 'Be Right Back', [item('break', 0, 0, 640, 360, true), item('music')]),
          shot('questions', 'Audience Q&A', [item('questions', 0, 0, 640, 360, true)]),
          shot('credits', 'Closing Credits', [item('credits', 0, 0, 640, 360, true), item('music')])
        ],
        sources: sources(
          image('slate', 'Standby Slate', 'slate'), image('studio', 'Studio Camera', 'studio'),
          image('guest', 'Interview Camera', 'guest'), image('estuary', 'Estuary Footage', 'estuary'),
          image('route', 'Route Map', 'route'), image('break', 'Intermission Slate', 'break'),
          image('questions', 'Q&A Graphic', 'questions'), image('credits', 'Credits Slate', 'credits'),
          title('bug', 'Show Bug', 'NORTH SOUND', 17), paint('bug-plate', 'Title Backing', '#19323c'),
          title('sponsor', 'Sponsor Lower Third', 'Morrow Coffe', 27),
          title('sponsor-kicker', 'Sponsor Eyebrow', 'PAID PARTNER', 11, '#f7c69d'),
          paint('sponsor-rule', 'Sponsor Accent', '#eda56d'), paint('sponsor-plate', 'Sponsor Backing', '#542c37'),
          title('field-title', 'Location Title', 'Alder Estuary', 23),
          audio('mic', 'Mic', -3, -14, true), audio('music', 'Music Bed', -12, -21)
        )
      }
    }
  };
}
