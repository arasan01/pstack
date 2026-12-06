(() => {
  'use strict';

  const tide = {
    ink: '#18363a', paper: '#f2ead6', accent: '#a64d34', sea: '#437879', light: '#9bb0a4',
    issue: 'HARBOUR SOUNDINGS  /  FIELD NOTES 01',
  };
  const coast = {
    ink: '#382c3c', paper: '#f4e9d5', accent: '#a9473e', sea: '#736381', light: '#b3a2b4',
    issue: 'HARBOUR SOUNDINGS  /  FIELD NOTES 02',
  };
  const text = (x, y, value, size = 10, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</text>`;

  function illustration(kind, palette) {
    const {ink, paper, sea, light, accent} = palette;
    const waves = Array.from({length: 9}, (_, i) => `<path d="M-5 ${173 + i * 5}Q42 ${152 + i * 6} 92 ${174 + i * 5}T202 ${176 + i * 5}T313 ${174 + i * 5}"/>`).join('');
    const scenes = {
      harbour: `<circle cx="198" cy="58" r="43" fill="${accent}"/><path d="M0 145L37 130 61 100 86 128 120 145 168 153 215 134 263 143 300 128V223H0Z" fill="${light}"/><path d="M0 159L37 146 83 161 107 154 153 179 210 160 270 163 300 151V223H0Z" fill="${sea}"/><path d="M51 149h54l-13 12H62zm22-40v37m0-34-16 28h16m3-20 13 20H76" stroke="${ink}" fill="${paper}"/><path d="M229 143v-32h10v32m-12-32 7-10 7 10z" fill="${ink}"/>`,
      channel: `<path d="M0 0H300V223H0Z" fill="${light}"/><path d="M0 146C48 108 61 175 120 118S218 152 300 41V166C223 226 191 159 132 194S33 181 0 223Z" fill="${sea}"/><path d="M9 184C54 146 68 186 123 154S222 176 278 102" fill="none" stroke="${paper}" stroke-width="3" stroke-dasharray="7 5"/><path d="M23 98 66 72 91 79 112 49 157 30M176 193l37 9 32-18 44 11" fill="none" stroke="${ink}"/><circle cx="74" cy="172" r="6" fill="${accent}"/><circle cx="165" cy="146" r="6" fill="${accent}"/><circle cx="244" cy="135" r="6" fill="${accent}"/><text x="177" y="74" font-family="monospace" font-size="11">OUTER REACH</text>`,
      pools: `<path d="M0 0h300v223H0z" fill="${sea}"/><path d="M-10 34C60-12 90 72 160 36S240 60 310 19V113C255 149 215 110 176 131S74 159-10 92ZM-12 189C60 153 110 228 174 169S252 194 310 125V223H-12Z" fill="${light}"/><g fill="${paper}"><ellipse cx="87" cy="63" rx="22" ry="11"/><ellipse cx="115" cy="76" rx="8" ry="4"/><ellipse cx="226" cy="93" rx="17" ry="9"/></g><path d="M208 146l7-18 5 16 16 4-17 6-5 17-7-17-16-5z" fill="${accent}"/>`,
      beacon: `<circle cx="152" cy="91" r="54" fill="${light}"/><path d="M0 179q72-31 131-3t169-12v59H0z" fill="${sea}"/><path d="M126 179l7-75h34l9 75z" fill="${paper}" stroke="${ink}" stroke-width="2"/><path d="M131 131h39l2 19h-43zm0-26V90h38v15zm-6-15 25-19 25 19z" fill="${accent}"/><path d="M130 96H37m133 0h95" stroke="${paper}" stroke-width="3" stroke-dasharray="11 7"/>`,
      headland: `<circle cx="70" cy="61" r="31" fill="${accent}"/><path d="M0 132q73 10 128-29l26 5 14-24 36 6 22-22 74 11v144H0Z" fill="${light}"/><path d="M0 153q93 16 174-10t126 4v76H0Z" fill="${sea}"/><path d="M218 105l-7 43m-15-28 24-4 17 13m-39 8 18-3 16 8" stroke="${ink}" stroke-width="4" fill="none"/>`,
      wind: `<path d="M0 0h300v223H0z" fill="${light}"/><path d="M-20 173Q49 123 106 180T233 160T320 123v110H-20Z" fill="${sea}"/><g fill="none" stroke="${paper}" stroke-width="3"><path d="M15 47q55-33 103-3t107 8M32 79q66-27 120-4t120-17M70 111q67-23 121-3t80-13"/></g><path d="M101 128l33 6-30 11-12 25-7-25-24-8 26-5 7-24z" fill="${accent}"/>`,
    };
    return `<rect width="300" height="223" fill="${paper}"/><g fill="none" stroke="${paper}" opacity=".5">${waves}</g>${scenes[kind]}<g fill="none" stroke="${paper}" opacity=".57">${waves}</g><rect x=".5" y=".5" width="299" height="222" fill="none" stroke="${ink}" stroke-opacity=".45"/>`;
  }

  function art(palette, page, headline, scene, caption, body, tag) {
    const cover = page === 1;
    const {ink, paper, accent, light} = palette;
    const title = headline.split('|');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 482" width="340" height="482" aria-label="${title.join(' ')}" fill="${ink}">
      <rect width="340" height="482" fill="${paper}"/><path d="M20 38h300M20 443h300" stroke="${ink}" stroke-width=".8"/>
      <g font-family="Arial,sans-serif" font-weight="bold" letter-spacing="1.4">${text(20, 29, palette.issue, 8)}${text(20, 458, tag, 8)}${text(320, 458, `0${page}`, 9, 'text-anchor="end"')}</g>
      <g font-family="Georgia,serif" font-weight="bold">${title.map((line, i) => text(20, cover ? 84 + i * 45 : 75 + i * 32, line, cover ? 49 : 34)).join('')}</g>
      <g transform="translate(20 ${cover ? 149 : 96})">${illustration(scene, palette)}</g>
      <g font-family="Arial,sans-serif" letter-spacing=".55" fill="${accent}">${text(20, cover ? 389 : 334, caption, 8, 'font-weight="bold"')}</g>
      <g font-family="Georgia,serif">${body.map((line, i) => text(20, (cover ? 411 : 359) + i * 15, line, cover ? 10 : 11)).join('')}</g>
      ${cover ? `<circle cx="297" cy="412" r="17" stroke="${accent}" fill="none"/><path d="M287 412h20m-10-10v20" stroke="${accent}"/>` : `<path d="M20 422h26" stroke="${light}" stroke-width="2"/>`}
      </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function page(id, number, palette, title, scene, caption, body, tag) {
    return {id, number, title: title.replaceAll('|', ' '), art: art(palette, number, title, scene, caption, body, tag)};
  }

  const documents = [
    {id: 'harbour-original', label: 'Harbour Soundings · No. 01', pages: [
      page('h01-cover', 1, tide, 'Harbour|Soundings', 'harbour', '01   /   THE INNER HARBOUR', ['A small atlas of the water between', 'the fish quay and Long Point.'], 'LOW WATER EDITION'),
      page('h01-channel', 2, tide, 'The ebb channel', 'channel', 'FIG. 01   /   INNER REACH, BEFORE THE TURN', ['At half ebb the channel skirts the old training wall.', 'Keep the red perch on the quay side; the dark line', 'below the shoal marks the deeper water.', 'Sounded at 06:20, west of the fish quay.'], 'FIELD OBSERVATION 01'),
      page('h01-pools', 3, tide, 'Pools at low tide', 'pools', 'FIG. 02   /   BASALT PLATFORM', ['The shore opens into a staircase of black rock.', 'Anemones stay below the lip of the second pool.', 'Look for the brightest water near the outer ledge.'], 'FIELD OBSERVATION 02'),
      page('h01-beacon', 4, tide, 'The outer light', 'beacon', 'FIG. 03   /   LONG POINT BEACON', ['Two white flashes mark the outer reach.', 'On the return, the warehouse roof is the first', 'landmark to lift above the breakwater.'], 'HARBOUR FIELD PRESS'),
    ]},
    {id: 'harbour-edition', label: 'Harbour Soundings · No. 02', pages: [
      page('h02-cover', 1, coast, 'Beyond the|Harbour', 'headland', '02   /   THE OUTER COAST', ['A short traverse from Long Point', 'to the stone stair at North Cove.'], 'OUTER COAST EDITION'),
      page('h02-wind', 2, coast, 'Reading the wind', 'wind', 'FIG. 01   /   NORTH OF THE POINT', ['A west wind runs clear above the headland, then', 'folds in behind the cliff. Watch the water there:', 'a rough patch can sit beside a glassy lane.'], 'COASTAL NOTE 01'),
      page('h02-landing', 3, coast, 'The stone stair', 'channel', 'FIG. 02   /   NORTH COVE APPROACH', ['The lowest step disappears an hour before high tide.', 'Land on the sheltered side of the stair; the rock', 'slopes gently under the last two treads.'], 'COASTAL NOTE 02'),
      page('h02-return', 4, coast, 'Turning for home', 'harbour', 'FIG. 03   /   RETURN TO THE INNER REACH', ['Draw a line from the western crane to the red perch.', 'The inner wall shelters the final mile when the', 'open bay is white.'], 'HARBOUR FIELD PRESS'),
    ]},
    {id: 'harbour-correction', label: 'Harbour Soundings · Page 2 correction', pages: [
      page('h01-channel-rev-b', 2, {...tide, sea: '#42668a', accent: '#9e3d36'}, 'The flood channel', 'channel', 'FIG. 01B   /   CORRECTED OUTER REACH', ['On the flood, keep the red perch on the seaward side.', 'The revised sounding puts the deeper line east of', 'the old training wall, not below the shoal.', 'Resounded at 07:45 after the turn.'], 'FIELD OBSERVATION 01  /  REV B'),
    ]},
  ];

  window.FoldProofDocuments = documents;
})();
