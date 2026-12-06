(() => {
  const people = {
    jules: { name: 'Jules Rowan', handle: 'jules', online: true, nitro: true },
    noor: { name: 'Noor Park', handle: 'noor', online: true },
    ro: { name: 'Ro Vale', handle: 'rovale', online: true },
    bea: { name: 'Bea Finch', handle: 'beafinch' },
    inez: { name: 'Inez Holt', handle: 'inez' },
    tess: { name: 'Tess Vidal', handle: 'tess.vidal' }
  };
  const servers = {
    lantern: { id: 'lantern', title: 'Lantern Workshop', icon: 'lantern', entry: 'workbench', manageable: true, groups: [
      ['Workshop', ['workbench', 'notices', 'show-and-tell']], ['Print studio', ['press-room', 'paper-stock', 'ink-lab']]
    ] },
    field: { id: 'field', title: 'Field Station', icon: 'field', entry: 'dispatch', groups: [
      ['Station', ['dispatch', 'weather-desk']], ['Outdoors', ['trail-log', 'species-notes']]
    ] }
  };
  const rooms = {};
  const messages = new Map();
  const unreads = new Set();
  const mentions = new Set();

  function add(room, records) {
    rooms[room.id] = { ...room, ids: [] };
    for (const [id, user, time, text, extras] of records) {
      const { unread, mention, ...details } = extras || {};
      if (unread) unreads.add(id);
      if (mention) mentions.add(id);
      messages.set(id, { id, room: room.id, user, time, text, day: 'November 20, 2026', mention: Boolean(mention), ...details });
      rooms[room.id].ids.push(id);
    }
  }

  function channel(id, server, topic, records) {
    add({ id, server, topic, title: id, type: 'channel' }, records);
  }

  channel('workbench', 'lantern', 'Open studio chat and bench notes', [
    ['bench-morning', 'ro', '9:02 AM', 'The front shutters are up. If you’re coming in early, there’s coffee in the blue pot.'],
    ['bench-clean', 'noor', '9:12 AM', 'Thanks! I put the clean rollers on the rack by the sink, handles out. The orange one still needs oil.'],
    ['bench-dry', 'noor', '9:13 AM', 'That’s the small rack, not the one we’re using for drying prints.'],
    ['bench-door', 'inez', '9:29 AM', 'The back door is sticking again. I’ll be at the front table if anyone needs a hand bringing paper in.'],
    ['bench-demo', 'bea', '9:52 AM', 'Could I borrow the small baren for the hand-printing demo? It should be back before lunch.'],
    ['bench-baren', 'ro', '9:58 AM', 'Yep, second drawer. Take the green felt mat too; it’ll keep the block from wandering.'],
    ['bench-rack', 'noor', '10:14 AM', 'Rack A is empty now. I moved the practice sheets into the flat file so we have space for the open-house edition.'],
    ['bench-press', 'inez', '10:31 AM', 'The morning crew is out of the press room. Bed’s wiped and there’s a fresh sheet of packing on the shelf.'],
    ['bench-link', 'ro', '10:36 AM', 'I’ve put the two-color proof and the registration question in #press-room. Would love a second pair of eyes before the noon run.'],
    ['bench-meet', 'bea', '10:40 AM', 'I’m at the trim table until eleven. Bring me the proof if you want to check it against yesterday’s cut.']
  ]);
  channel('notices', 'lantern', 'Studio hours and dates', [
    ['notice-hours', 'bea', '9:09 AM', 'Open studio runs 10–4 on Saturday. Please take a hook at the front rather than leaving coats by the paper shelves.'],
    ['notice-tours', 'ro', '9:20 AM', 'The eleven o’clock tour is full. There’s still room at two, and we’ll have the large press running for both.'],
    ['notice-close', 'inez', '9:42 AM', 'Last person out: clip the wash sheet to the door, then leave the sink fan on its fifteen-minute timer.']
  ]);
  channel('show-and-tell', 'lantern', 'Prints, proofs, and happy accidents', [
    ['show-cut', 'inez', '9:31 AM', 'My little tidepool block is finally cut. That hairline of white at the edge is just the grain; I’m leaving it in.'],
    ['show-gloss', 'ro', '9:51 AM', 'Leave it! It makes a little gap between the blacks. Is that the warm grey ink from last week?'],
    ['show-reply', 'inez', '10:11 AM', 'Yes, with another knife-tip of transparent base. I’ll put a swatch in #ink-lab after it dries.']
  ]);
  channel('press-room', 'lantern', 'Press bookings, proofs, and run notes', [
    ['press-bed', 'inez', '9:41 AM', 'The Vandercook is on its usual packing: two newsprint, one tympan. I left the gauge pins in the little tin.'],
    ['press-run', 'bea', '10:01 AM', 'Forty workshop posters plus five extras. Can we finish the second pull before the tour comes through?'],
    ['press-cut', 'noor', '10:06 AM', 'The normal stock is cut 11 × 14. Keep the gripper edge untrimmed until both colors are down.', { thread: 'grippers' }],
    ['press-proof', 'ro', '10:18 AM', '@jules Can you look at the registration marks before noon? The lower cross is about 2 mm high on the ochre pass. Dark keyline is square.', { thread: 'registration', attachment: 'proof', unread: true, mention: true }],
    ['press-hold', 'bea', '10:25 AM', 'I left the proof on the blue table. Let’s keep the whole run on hold until the press choice is settled here.'],
    ['press-cleanup', 'inez', '10:31 AM', 'If you pull a test sheet, hang it sideways on rack A so it doesn’t get counted with the edition.']
  ]);
  channel('paper-stock', 'lantern', 'Cuts, shelves, and paper orders', [
    ['stock-count', 'noor', '9:43 AM', 'I counted forty-five full edition sheets in slot B. Use the speckled offcuts for setup so we don’t lose any edition stock.'],
    ['stock-edge', 'bea', '10:02 AM', 'The top six have a curled corner. I put them face down under a board until the humidity settles.'],
    ['stock-hold', 'noor', '10:42 AM', '@jules The smooth white backup stock is under the blue table. Please keep twelve sheets aside for the intro class before cutting more.', { unread: true, mention: true }]
  ]);
  channel('ink-lab', 'lantern', 'Mix notes and samples from the inking slab', [
    ['ink-base', 'ro', '9:18 AM', 'The ochre is three parts yellow, one burnt sienna, and just enough base to roll thin. The swatch at the back of the slab is dry.'],
    ['ink-more', 'inez', '9:44 AM', 'The first roll was too heavy for the fine type. One pass each way brought the counters back.'],
    ['ink-black', 'bea', '10:27 AM', 'The keyline stays as mixed. I’ve set the jar under the stencil board with today’s date.']
  ]);
  channel('dispatch', 'field', 'Trail shifts and handoffs from the station', [
    ['field-open', 'inez', '8:48 AM', 'North boardwalk is open. The lower bridge still needs a rope; take the upper crossing if you’re heading to the reed beds.'],
    ['field-supplies', 'bea', '9:05 AM', 'Spare flagging is on the station hook, not in the ute. The red pencils are still in the glovebox.'],
    ['field-boardwalk', 'inez', '10:23 AM', '@jules Can you cover the south gate count at 3:30? The waterproof tally sheets are in the station clipboard.', { unread: true, mention: true }],
    ['field-handoff', 'ro', '10:28 AM', 'I can pick up the clipboard at 3 if someone leaves it by the radio.']
  ]);
  channel('weather-desk', 'field', 'Local readings for field crews', [
    ['weather-wind', 'inez', '8:41 AM', 'The ridge gauge is reading gusts in the low twenties. The lower transect is sheltered but slick.'],
    ['weather-check', 'bea', '9:03 AM', 'I’ll bring the rain jar in at lunch. Please leave the backup gauge where it is so we can compare the two.'],
    ['weather-window', 'inez', '10:45 AM', 'The afternoon shower is coming in early. Move unlabeled samples under the awning before noon or the slips will wash out.', { unread: true }]
  ]);
  channel('trail-log', 'field', 'Access notes and route changes', [
    ['trail-fork', 'bea', '9:13 AM', 'A maple is down just before the fork. I flagged the little bypass in yellow; give the roots a wide berth.'],
    ['trail-sign', 'ro', '9:34 AM', 'I’ve turned the fork sign half a turn so the bypass reads from both approaches.'],
    ['trail-return', 'bea', '10:11 AM', 'South loop’s clear after that. The board at stake eight still rocks, so step on the middle.']
  ]);
  channel('species-notes', 'field', 'Observations to carry into the weekly log', [
    ['species-crane', 'inez', '8:51 AM', 'One heron on the gravel bar at 8:15. I heard a second call across the creek but couldn’t get eyes on it.'],
    ['species-sedge', 'bea', '9:26 AM', 'Sedge photo is from the first pool on the bend, not the boardwalk plot. I’ll fix the label in the weekly log.'],
    ['species-reed', 'ro', '10:08 AM', 'The three stakes by the reeds all have their numbers again. Number two is the one leaning into the water.']
  ]);
  add({ id: 'registration', title: 'Registration marks', type: 'thread', parent: 'press-room', source: 'press-proof' }, [
    ['reg-lower', 'inez', '10:22 AM', 'It’s only the lower mark. Both side marks hit the keyline.'],
    ['reg-shim', 'ro', '10:24 AM', 'I left a 2 mm shim by the feed board. We can do a single test pull before committing the edition.'],
    ['reg-ask', 'bea', '10:28 AM', 'A test pull on the actual weight would tell us more. Check with Noor first so we don’t eat into the classroom stock.']
  ]);
  add({ id: 'grippers', title: 'Gripper edge', type: 'thread', parent: 'press-room', source: 'press-cut' }, [
    ['grip-edge', 'ro', '10:07 AM', 'I set the dog to leave a 12 mm bite. Mark your stacks so nobody rotates the sheets for the second pass.'],
    ['grip-trim', 'noor', '10:10 AM', 'Done. Trim the bite after both colors, with the fresh blade.']
  ]);
  add({ id: 'dm-noor', title: people.noor.name, person: 'noor', type: 'dm', topic: 'Stock check' }, [
    ['noor-ask', 'jules', '9:14 AM', 'Did the smoother 240 gsm come in? I’m trying to save enough good stock for a test pull.'],
    ['noor-stock', 'noor', '9:23 AM', 'It did. There are eighteen loose sheets under the blue table. Twelve are for the intro class; six are fair game for press tests.'],
    ['noor-feed', 'noor', '9:24 AM', 'Use just one for registration if you can, and feed it long edge first. The grain runs the other way on the speckled offcuts.']
  ]);
  add({ id: 'dm-inez', title: people.inez.name, person: 'inez', type: 'dm', topic: 'Front table handoff' }, [
    ['inez-key', 'inez', '9:17 AM', 'The spare press key is in the envelope under the front desk. I’ll be in the field until just after lunch.'],
    ['inez-confirm', 'jules', '9:38 AM', 'Got it. I’ll put it back before I head out.'],
    ['inez-board', 'inez', '10:35 AM', 'Thanks. If you see Ro, could you ask them to leave the station clipboard next to the radio?']
  ]);

  add({ id: 'gdm-studio', title: 'Studio handoff', type: 'dm', kind: 'group', members: ['jules', 'noor', 'ro', 'bea'] }, [
    ['handoff-plates', 'bea', '9:48 AM', 'The press bed is clear, but leave the small platen locked up until the tour is through.'],
    ['handoff-clipboard', 'noor', '10:04 AM', 'I’ll cover the front desk from noon. Drop the room keys in the wooden tray, not the cash box.'],
    ['handoff-call', 'ro', '10:33 AM', 'Can we compare the packing and stock before lunch? I’m free for a quick call from the blue table.']
  ]);

  const proof = `<svg class="proof" viewBox="0 0 300 160" role="img" aria-label="Ochre and dark poster proof with an offset lower registration cross"><defs><pattern id="grain" width="8" height="7" patternUnits="userSpaceOnUse"><path d="M0 4h1m4-3h1m1 5h1" opacity=".35" stroke="#bda680" stroke-width=".75"/></pattern></defs><rect width="300" height="160" fill="#e9ddbd"/><rect width="300" height="160" fill="url(#grain)"/><g fill="none" stroke="#352d42" stroke-width="1"><path d="M12 13h19m-9-9v19m247-10h19m-9-9v19M12 147h19m-9-9v19m247-10h19m-9-9v19"/><path stroke="#b65e27" d="M269 144h19m-9-9v19"/><path d="M35 19h230v122H35z"/></g><g fill="#a85426"><path d="M45 132v-12l15-19 9 10 13-20 10 9 9-18 18 23 12-11 12 16 13-17 14 21 17-28 14 21 11-15 10 12 15-10 18 26v12z"/><circle cx="219" cy="58" r="23"/></g><g fill="#342b3a" font-family="Georgia,serif"><text x="47" y="57" font-size="30" font-weight="bold" letter-spacing="1">OPEN</text><text x="46" y="86" font-size="30" font-weight="bold" letter-spacing="1">STUDIO</text><text x="50" y="126" fill="#f2e1b9" font-size="8" letter-spacing="2">LANTERN WORKSHOP</text></g></svg>`;
  window.Community = { people, servers, rooms, messages, unreads, mentions, artwork: { proof } };
})();
