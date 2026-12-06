const specimenSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1350" height="900" viewBox="0 0 1350 900">
<defs>
 <linearGradient id="ground" x2=".92" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#53716a"/><stop offset=".51" stop-color="#294c48"/><stop offset="1" stop-color="#142e33"/></linearGradient>
 <radialGradient id="sun" cx=".23" cy=".14" r=".86"><stop stop-color="#eee1a7" stop-opacity=".35"/><stop offset="1" stop-color="#182c35" stop-opacity=".31"/></radialGradient>
 <linearGradient id="linen" x1="0" x2=".85" y2=".85"><stop stop-color="#924d43"/><stop offset=".43" stop-color="#673537"/><stop offset=".71" stop-color="#8d4a47"/><stop offset="1" stop-color="#482b31"/></linearGradient>
 <linearGradient id="fold" x1="0" x2="0" y2="1"><stop stop-color="#e19a7c" stop-opacity=".22"/><stop offset=".39" stop-color="#ad6254" stop-opacity=".11"/><stop offset="1" stop-color="#28161c" stop-opacity=".68"/></linearGradient>
 <radialGradient id="rim" cx=".27" cy=".18" r=".94"><stop stop-color="#e7dac0"/><stop offset=".56" stop-color="#b5a78d"/><stop offset=".91" stop-color="#8e8479"/><stop offset="1" stop-color="#c6b899"/></radialGradient>
 <radialGradient id="well" cx=".67" cy=".76" r=".82"><stop stop-color="#c3b89b"/><stop offset=".68" stop-color="#a99a7f"/><stop offset="1" stop-color="#70655b"/></radialGradient>
 <radialGradient id="peel" cx=".35" cy=".23" r=".85"><stop stop-color="#f4bc67"/><stop offset=".6" stop-color="#d47d38"/><stop offset="1" stop-color="#823924"/></radialGradient>
 <radialGradient id="flesh" cx=".38" cy=".3" r=".8"><stop stop-color="#d06542"/><stop offset=".53" stop-color="#a94136"/><stop offset="1" stop-color="#6b2624"/></radialGradient>
 <radialGradient id="pith" cx=".4" cy=".31" r=".74"><stop stop-color="#ead2a0"/><stop offset="1" stop-color="#c69875"/></radialGradient>
 <linearGradient id="leaf" x2=".74" y2="1"><stop stop-color="#75864e"/><stop offset=".45" stop-color="#405739"/><stop offset="1" stop-color="#142e27"/></linearGradient>
 <linearGradient id="glass" x2="1" y2=".8"><stop stop-color="#dce0b0" stop-opacity=".44"/><stop offset=".18" stop-color="#a9aaa0" stop-opacity=".12"/><stop offset=".7" stop-color="#445c54" stop-opacity=".25"/><stop offset="1" stop-color="#d4dec4" stop-opacity=".52"/></linearGradient>
 <pattern id="weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0H4M0 0V4" stroke="#d8a598" stroke-width=".75" opacity=".2"/><path d="M2 0V4M0 2H4" stroke="#2d171b" stroke-width=".56" opacity=".38"/></pattern>
 <pattern id="vesicles" width="13" height="11" patternUnits="userSpaceOnUse"><path d="M0 3q3 -4 5 0M6 7q3 -5 7 -2M1 10q2 -3 4 -1" fill="none" stroke="#f49469" stroke-width=".85" opacity=".6"/><ellipse cx="9" cy="2" rx="1.65" ry=".8" fill="#67231d" opacity=".5"/></pattern>
 <pattern id="pores" width="11" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".7" fill="#6b311e"/><circle cx="5" cy="6" r=".46" fill="#ffd08b"/><circle cx="9" cy="3" r=".42" fill="#f8c77f"/></pattern>
 <filter id="shade" x="-.4" y="-.4" width="1.9" height="2"><feDropShadow dx="15" dy="22" stdDeviation="18" flood-color="#091412" flood-opacity=".7"/><feDropShadow dx="3" dy="5" stdDeviation="3" flood-color="#180b08" flood-opacity=".54"/></filter>
 <filter id="small" x="-.5" y="-.5" width="2" height="2"><feDropShadow dx="3" dy="6" stdDeviation="5" flood-color="#291714" flood-opacity=".62"/></filter>
 <filter id="grain"><feTurbulence baseFrequency=".62" numOctaves="3" seed="18" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
 <path id="cloth" d="M174 -30C258 -13 327 3 433 -18C512 -35 600 -21 682 -8C653 79 612 122 674 204C725 266 826 297 875 342L831 422 915 516 851 601C807 637 764 653 773 693L651 731 557 669 441 700 367 602 253 578 221 513 89 482C164 419 166 331 148 258S159 116 174 -30Z"/>
 <path id="segment" d="M5 -7Q25 -12 75 -29Q84 -31 85 -20Q91 0 85 25Q80 35 71 29Q23 13 5 7Q-1 4 5 -7Z"/>
 <g id="section"><use href="#segment" fill="url(#flesh)"/><use href="#segment" fill="url(#vesicles)" opacity=".64"/><path d="M29 0q16 -3 32 -10M35 4q20 3 41 13" fill="none" stroke="#e99477" stroke-width=".85" opacity=".45"/></g>
 <g id="slice"><ellipse cy="6" rx="99" ry="98" fill="#93442b"/><circle r="99" fill="url(#peel)"/><circle r="98" fill="url(#pores)" opacity=".61"/><circle r="92" fill="url(#pith)"/><use href="#section" transform="rotate(2)"/><use href="#section" transform="rotate(48)"/><use href="#section" transform="rotate(91)"/><use href="#section" transform="rotate(138)"/><use href="#section" transform="rotate(181)"/><use href="#section" transform="rotate(226)"/><use href="#section" transform="rotate(272)"/><use href="#section" transform="rotate(317)"/><path d="M-7 -4L-1 -2 4 -8 5 -2 11 -1 5 3 6 9 0 6 -4 10 -4 4 -11 2Z" fill="#cfa484"/><path d="M-82 -42A93 93 0 0 1 32 -86" stroke="#ffe0a1" stroke-width="1.1" opacity=".72" fill="none"/></g>
 <g id="plate"><circle r="222" fill="#4d4238"/><circle r="218" fill="url(#rim)" stroke="#b7a78c" stroke-width="2"/><circle r="165" fill="url(#well)" stroke="#887966" stroke-width="3"/><g fill="none" stroke="#e5d9bb" opacity=".41"><circle r="211"/><circle r="205"/><circle r="199"/><circle r="193"/><circle r="187"/><circle r="181"/><circle r="175"/></g><path d="M-195 79A211 211 0 0 1 106 -182" fill="none" stroke="#e2d9bc" stroke-width="1.15" opacity=".7"/><path d="M-125 112A166 166 0 0 0 157 57" fill="none" stroke="#e0cdb0" opacity=".48" stroke-width="2"/></g>
 <g id="sprig"><path d="M0 0Q65 -21 123 -86" stroke="#90835a" stroke-width="4" fill="none"/><g fill="url(#leaf)" stroke="#373d25" stroke-width="1"><path d="M23 -5Q20 -45 52 -72Q63 -40 23 -5Z"/><path d="M42 -13Q75 -28 99 -5Q70 9 42 -13Z"/><path d="M61 -30Q48 -64 76 -99Q88 -61 61 -30Z"/><path d="M82 -48Q112 -64 139 -42Q104 -28 82 -48Z"/><path d="M98 -63Q91 -101 120 -127Q129 -92 98 -63Z"/><path d="M110 -75Q119 -104 157 -111Q148 -82 110 -75Z"/></g><path d="M23 -5L52 -72M42 -13L99 -5M61 -30L76 -99M82 -48L139 -42M98 -63L120 -127M110 -75L157 -111" stroke="#a39b66" opacity=".47" fill="none"/></g>
</defs>
<path fill="url(#ground)" d="M0 0h1350v900H0z"/><path fill="url(#sun)" d="M0 0h1350v900H0z"/>
<use href="#cloth" fill="url(#linen)" filter="url(#shade)"/><use href="#cloth" fill="url(#weave)" opacity=".57"/>
<g fill="url(#fold)"><path d="M173 12C198 87 286 155 397 168C467 188 494 219 505 285C438 222 318 236 248 203C203 177 185 178 150 197Z"/><path d="M186 336C240 358 311 399 404 382C494 363 536 374 586 419C501 393 431 456 339 441C286 434 227 427 132 436Z"/><path d="M554 33C601 92 578 157 633 207C672 250 760 273 804 304C756 286 670 286 609 252C544 211 521 130 554 33Z"/><path d="M424 502C472 494 534 522 580 561C638 612 691 626 754 637L776 691 669 710C606 654 517 595 424 502Z"/></g>
<path d="M96 477L218 508 261 568 369 595 445 691 559 659 650 722 772 685M832 425L904 517 844 590" fill="none" stroke="#bd776a" opacity=".58" stroke-width="3" stroke-dasharray="1.3 3.4"/>
<g transform="translate(646 428) rotate(-13)"><use href="#plate" filter="url(#shade)"/><use href="#sprig" filter="url(#small)" transform="translate(-100 50) rotate(-70) scale(.88)"/><use href="#slice" transform="translate(30 29) rotate(12) scale(1.03 .99)" filter="url(#small)"/><use href="#slice" transform="translate(-39 -75) rotate(36) scale(.66 .62)" filter="url(#small)"/><path d="M81 89q5 -8 10 -4q-1 7 -10 4m-123 -104q6 -4 11 1q-5 5 -11 -1" fill="#ecca94"/></g>
<g transform="translate(1000 242) rotate(18) scale(.87)" filter="url(#shade)"><circle r="108" fill="url(#glass)" stroke="#94a593" stroke-opacity=".6" stroke-width="3"/><circle r="88" fill="#695b3d" opacity=".56"/><ellipse rx="80" ry="78" fill="#82734e" opacity=".48"/><g fill="none"><circle r="96" stroke="#c4ceb4" stroke-opacity=".44" stroke-width="3"/><path d="M-101 30A105 105 0 0 1 57 -88M-81 -37A88 88 0 0 1 50 -72" stroke="#d7dcc6" stroke-width="3" opacity=".64"/><path d="M71 36A80 80 0 0 1 11 78" stroke="#e7dcad" stroke-width="3" opacity=".42"/></g><path d="M-42 -15l23 -29 44 10 11 38 -31 22 -38 -12zM20 32l17 -23 29 6 8 24 -16 18 -27 -7zM-66 25l12 -18 32 3 15 20 -18 25 -26 -5z" fill="#c4b795" fill-opacity=".37" stroke="#f4e7c5" stroke-opacity=".37" stroke-width="1.5"/><path d="M-27 -13l12 -22 28 1M-58 26l15 -11 19 6M35 33l8 -16 17 4" fill="none" stroke="#f7e5b6" opacity=".6"/></g>
<g transform="translate(1071 694) rotate(-21) scale(.63)" filter="url(#shade)"><use href="#plate"/><circle r="118" cy="-3" fill="url(#peel)" filter="url(#small)"/><circle r="117" cy="-3" fill="url(#pores)" opacity=".64"/><use href="#slice" transform="translate(1 -16) scale(1.13 .97)"/></g>
<use href="#sprig" transform="translate(217 730) rotate(25) scale(1.04)" filter="url(#small)"/><use href="#slice" transform="translate(344 725) rotate(-21) scale(.61 .56)" filter="url(#small)"/>
<g fill="#c89465" opacity=".75"><path d="M847 630q7 -9 15 -2q-7 7 -15 2m15 16q4 -8 10 -3q-1 6 -10 3m36 -34q10 -1 11 6q-8 2 -11 -6m-510 101q12 -3 10 5q-6 2 -10 -5m12 17q6 -4 11 2q-4 6 -11 -2m407 -576q4 -6 11 -1q-7 5 -11 1"/></g>
<path d="M0 0h1350v900H0z" fill="#fff" filter="url(#grain)" opacity=".13" style="mix-blend-mode:soft-light"/>
</svg>`;

const portraitWidth = 1536;
const portraitHeight = 1024;
const portraitEllipses = regions => regions.map(([x, y, rx, ry]) => ({
  x: x / portraitWidth, y: y / portraitHeight, rx: rx / portraitWidth, ry: ry / portraitHeight,
}));
const portraitBounds = (x, y, width, height) => ({
  x: x / portraitWidth, y: y / portraitHeight, width: width / portraitWidth, height: height / portraitHeight,
});

const captureFixtures = [
  {
    id: 'blood-orange', title: 'Blood Orange', fileName: 'Blood Orange.svg',
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(specimenSVG)}`,
    alt: 'Illustration of sliced blood oranges on a ceramic plate, with linen and a glass',
    kind: 'illustration', width: 1350, height: 900, group: 'Registration fixture',
    iso: 100, shutter: '1/80 s', aperture: 'ƒ/8', rating: 0,
    initialExposure: .35,
  },
  ...[
    ['whole-oranges', 'Whole Blood Oranges', 'Citrus-01.jpg', citrusPhotoSources.wholeOranges,
      'Whole blood oranges and folded linen on a teal table', 'Citrus still life', 5],
    ['amber-glass', 'Amber Glass', 'Citrus-02.jpg', citrusPhotoSources.amberGlass,
      'Ribbed amber glass and orange peel in sunlight on a rust surface', 'Citrus still life', 3],
    ['grapefruit', 'Ruby Grapefruit', 'Citrus-03.jpg', citrusPhotoSources.grapefruit,
      'A halved ruby grapefruit on a cream plate against green stone', 'Citrus details', 4],
    ['lime-wedges', 'Lime Wedges', 'Citrus-04.jpg', citrusPhotoSources.limeWedges,
      'Lime wedges and water droplets above a dish against a dark backdrop', 'Citrus details', 0],
  ].map(([id, title, fileName, src, alt, group, rating]) => ({
    id, title, fileName, src, alt, group, rating,
    kind: 'generated', width: 768, height: 512, iso: null, shutter: null, aperture: null,
  })),
  {
    id: 'studio-portrait', title: 'Citrus Studio Portrait', fileName: 'Citrus-05.jpg',
    src: citrusPhotoSources.studioPortrait,
    alt: 'Two adults in white and charcoal sleeveless shirts against a dark studio backdrop',
    group: 'Portrait session', kind: 'generated', width: portraitWidth, height: portraitHeight,
    iso: null, shutter: null, aperture: null, rating: 0,
    // Hand-placed skin regions for this generated portrait only; no subject detection.
    people: [
      {
        name: 'Person 1',
        faceBounds: portraitBounds(354, 127, 249, 296),
        face: portraitEllipses([
          [489, 177, 55, 23], [416, 291, 30, 39], [549, 292, 29, 37], [484, 382, 53, 18],
        ]),
        body: portraitEllipses([
          [460, 475, 66, 42], [453, 547, 51, 39], [181, 716, 48, 156], [700, 713, 45, 150],
        ]),
        target: [169, 117, 87],
      },
      {
        name: 'Person 2',
        faceBounds: portraitBounds(969, 132, 254, 313),
        face: portraitEllipses([
          [1066, 180, 51, 24], [1013, 306, 31, 39], [1156, 300, 33, 42], [1095, 401, 50, 18],
        ]),
        body: portraitEllipses([
          [1116, 492, 48, 39], [1106, 570, 43, 42], [877, 609, 46, 112],
          [911, 770, 39, 91], [1390, 691, 46, 127], [1438, 863, 46, 80],
        ]),
        target: [185, 137, 108],
      },
    ],
  },
];
