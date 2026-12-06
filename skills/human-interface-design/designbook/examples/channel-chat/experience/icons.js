document.getElementById('symbols').innerHTML = `
  <svg class="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <symbol id="i-hash" viewBox="0 0 24 24"><path d="M10 3 6 21M18 3l-4 18M4 9h17M3 15h17"/></symbol>
      <symbol id="i-thread" viewBox="0 0 24 24"><path d="M9 3 7 15M16 3l-1 6M4 7h16M3 12h7m2 0h9v6.5h-4l-3.5 3v-3H12z"/></symbol>
      <symbol id="i-left" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>
      <symbol id="i-arrow-back" viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></symbol>
      <symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
      <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
      <symbol id="i-flag" viewBox="0 0 24 24"><path d="M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0"/></symbol>
      <symbol id="i-send" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M3.2 3.1 22 12 3.2 20.9 5 13.4l9.5-1.4L5 10.6z"/></symbol>
      <symbol id="i-field" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="#214d52"/><circle cx="28" cy="12" r="4" fill="#efbd84"/>
        <path d="M2 30 14 11l8 13 5-6 11 12Z" fill="#c3e4cd"/><path d="m2 30 11-5 6 4 7-3 12 4v5H2Z" fill="#74b3a7"/>
      </symbol>
      <symbol id="i-lantern" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="#504067"/><path d="M20 4v32M5 20h30m-26-11 22 22m0-22L9 31" stroke="#8e729e" stroke-width=".9"/>
        <path d="m13 11 7-4 7 4v4l3 5-3 9-7 4-7-4-3-9 3-5Z" fill="#ffbf82"/>
        <path d="M13 15h14M13 28h14m-7-12-3 6 3 4 3-4-3-6Z" fill="none" stroke="#703f59" stroke-width="1.7"/>
      </symbol>
      <symbol id="i-noor" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#446e64"/><path d="M2 29 11 14m17-9 11 16" stroke="#8eb396" stroke-width="1.3"/>
        <path d="M5 40q1-10 11-12h8q10 2 11 12" fill="#e6b96d"/><path d="M11 23q-6-17 7-17 15-1 12 18l-5 4H15Z" fill="#202627"/>
        <path d="M14 17q6-1 9-5 1 4 4 5v6q-1 7-7 7t-7-7v-5" fill="#ae694e"/>
        <path d="M16 20h1m6 0h1m-6 5q2 1 4 0" stroke="#442f31" stroke-width="1.25"/>
      </symbol>
      <symbol id="i-ro" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#68658c"/><path d="M3 13h10M27 7v6m-3-3h6" stroke="#aca2ce" stroke-width="1.1"/>
        <path d="M5 40q2-11 11-12h8q9 1 11 12" fill="#b2c8dd"/><path d="M12 18q-1-7 9-10 10 0 8 11l-3 3H13" fill="#3c2c44"/>
        <path d="M13 17q4-2 6-4l9 4v5q-1 7-8 8-6-1-7-8Z" fill="#e3a989"/>
        <path d="M13 19h6v4h-5zm8 0h7l-1 4h-5zm-2 1h3m-4 6h5" fill="none" stroke="#4d3a57" stroke-width="1.1"/>
      </symbol>
      <symbol id="i-bea" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#a76c74"/><path d="m5 22 7-11m18 5 8-3" stroke="#d99c9a" stroke-width="1.4"/>
        <path d="M5 40q4-9 12-12h6q8 3 12 12" fill="#e9d4ad"/><path d="M13 16q1-6 7-6 8 1 8 7v6q-2 7-8 7t-7-7Z" fill="#f0b48f"/>
        <path d="M10 16q1-9 10-9 7 0 11 8l-6-1-5 3-3-3Z" fill="#a54f38"/>
        <path d="M15 20h2m6 0h2m-7 5q2 2 4 0" stroke="#613b3a" stroke-width="1.15"/>
      </symbol>
      <symbol id="i-jules" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#8c674c"/><path d="M4 19 16 5m12 27 8-14" stroke="#c8945b" stroke-width="1.35"/>
        <path d="M4 40q4-11 14-12h5q9 2 13 12" fill="#e1a05c"/><path d="M12 18q-2-10 7-12 9-1 11 9l-2 9-14 2Z" fill="#26382f"/>
        <path d="M14 18q5 0 10-5l3 6v4q-1 7-7 7t-6-7Z" fill="#ad795e"/>
        <path d="M16 21h1m6 0h1m-6 4h4" stroke="#443328" stroke-width="1.3"/>
      </symbol>
      <symbol id="i-inez" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#566c90"/><path d="m6 10 3 2m24 8 3-1m-4-11 1 3" stroke="#9eb4dc" stroke-width="1.4"/>
        <path d="M5 40q3-8 11-12h8q8 4 11 12" fill="#b4c8b6"/><path d="M11 24v-8q0-10 9-10t10 11v8l-4 4H14Z" fill="#27334b"/>
        <path d="m13 18 4-4 4 2 4-2 3 4v5q-2 7-8 7t-7-7Z" fill="#daa17f"/>
        <path d="M15 20h3m5 0h3m-8 6h5" stroke="#4b3c49" stroke-width="1.1"/>
      </symbol>
      <symbol id="i-home" viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></symbol>
      <symbol id="i-inbox" viewBox="0 0 24 24"><path d="M3.5 13 6 5h12l2.5 8v6h-17zM3.5 13H8l1.5 2h5l1.5-2h4.5"/></symbol>
      <symbol id="i-more" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></symbol>
      <symbol id="i-at" viewBox="0 0 24 24"><path d="M17 15v-4a5 5 0 1 0-4 5c2 0 3-2 4-4 0 4 2 5 4 2C24 5 14 0 7 5A9 9 0 0 0 17 21"/></symbol>
      <symbol id="i-jump" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></symbol>
      <symbol id="i-bookmark" viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/></symbol>
      <symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></symbol>
      <symbol id="i-speaker" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4.3 4.3 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/></symbol>
      <symbol id="i-stage" viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm0 13v4m-4 0h8m3-10a7 7 0 0 1-14 0"/></symbol>
      <symbol id="i-phone" viewBox="0 0 24 24"><path d="M5 4h3l2 5-2 1c1.5 2.5 3.5 4.5 6 6l1-2 5 2v3c0 .6-.4 1-1 1C10.7 20 4 13.3 4 5c0-.6.4-1 1-1z"/></symbol>
      <symbol id="i-camera" viewBox="0 0 24 24"><rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3"/></symbol>
      <symbol id="i-forum" viewBox="0 0 24 24"><path d="M3 5h15v11h-8l-5 4v-4H3zM7 9h7m-7 3h5m8-2h1v10h-7"/></symbol>
      <symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 1 3 3 1 3 1v4l-3 1-1 3-1 3h-4l-1-3-3-1-3-1v-4l3-1 1-3z"/></symbol>
      <symbol id="i-people" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2zm13-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v1h-3"/></symbol>
      <symbol id="i-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></symbol>
      <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
      <symbol id="i-bell" viewBox="0 0 24 24"><path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 21h4"/></symbol>
      <symbol id="i-members" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2zm13-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v1h-3"/></symbol>
      <symbol id="i-mic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6"/></symbol>
      <symbol id="i-headphones" viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3M4 13h2a2 2 0 0 1 2 2v4H6a2 2 0 0 1-2-2zm16 0h-2a2 2 0 0 0-2 2v4h2a2 2 0 0 0 2-2z"/></symbol>
      <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v5m8-5v5m-6 7h4"/></symbol>
      <symbol id="i-pin" viewBox="0 0 24 24"><path d="m14 3 7 7-4 1-3 4 1 4-7-7 4 1 4-3 1-4M9 15l-6 6"/></symbol>
      <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></symbol>
      <symbol id="i-forward" viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></symbol>
      <symbol id="i-tess" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#776689"/><path d="M6 40q2-10 11-13h7q9 2 11 13" fill="#80a7a6"/><path d="M10 22Q8 7 19 7q12-1 11 15l-3 8H13z" fill="#4c3440"/><path d="M14 16q5 1 10-3l3 6v4q-1 7-7 7t-6-7z" fill="#eac0a1"/><path d="M16 21h2m5 0h2m-7 5h4" stroke="#67464c" stroke-width="1.1"/></symbol>
    </defs>
  </svg>

`;
