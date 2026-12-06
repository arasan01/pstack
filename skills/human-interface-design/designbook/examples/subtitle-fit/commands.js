'use strict';

const SubtitleCommands = (() => {
  const searches = new WeakMap();

  function element(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function button(label, action, id) {
    const node = element('button', label, {type: 'button'});
    if (id) node.id = id;
    node.onclick = action;
    return node;
  }

  function input(id, value = '', attrs = {}) {
    const node = element('input', '', {id, spellcheck: 'false', ...attrs});
    node.value = value;
    return node;
  }

  function field(label, control) {
    return group('label', 'command-field', element('span', label), control);
  }

  function group(tag, className, ...children) {
    const node = element(tag, '', {class: className});
    node.append(...children);
    return node;
  }

  function choose(id, choices, value = choices[0][0]) {
    const node = element('select', '', {id});
    for (const [key, label] of choices) node.add(new Option(label, key));
    node.value = value;
    return node;
  }

  function checkbox(id, label, checked = false) {
    const control = input(id, '', {type: 'checkbox'});
    control.checked = checked;
    return [group('label', 'command-check', control, element('span', label)), control];
  }

  function setup(api, title, cancel = 'Cancel') {
    const {dialog} = api;
    const form = dialog.querySelector('#commandForm');
    const body = dialog.querySelector('#commandBody');
    const confirm = dialog.querySelector('#confirmCommand');
    dialog.querySelector('#commandTitle').textContent = title;
    dialog.setAttribute('aria-labelledby', 'commandTitle');
    body.replaceChildren();
    form.onkeydown = null;
    confirm.type = 'submit';
    const cancelButton = dialog.querySelector('#cancelCommand');
    if (cancelButton) {
      cancelButton.textContent = cancel;
      cancelButton.type = 'button';
      cancelButton.onclick = () => dialog.close('cancel');
    } else {
      body.append(button(cancel, () => dialog.close('cancel'), 'cancelCommand'));
    }
    const status = element('p', '', {id: 'commandStatus', class: 'command-status', role: 'status'});
    const content = group('div', 'command-content');
    body.prepend(content, status);
    const tell = text => {status.textContent = text;};
    function action(label, callback) {
      confirm.textContent = label;
      confirm.disabled = !callback;
      confirm.hidden = !label;
      form.onsubmit = event => {
        event.preventDefault();
        if (event.submitter && event.submitter !== confirm) {
          dialog.close('cancel');
          return;
        }
        if (!confirm.disabled) callback();
      };
    }
    const show = target => {
      dialog.returnValue = '';
      if (!dialog.open) dialog.showModal();
      target?.focus();
    };
    const close = () => dialog.close('ok');
    return {dialog, content, confirm, action, show, close, tell};
  }

  function finish(api, view, next, label, state) {
    api.apply(next, label, state);
    view.close();
  }

  function count(n, unit) {
    return `${n} ${unit}${n === 1 ? '' : 's'}`;
  }

  function openCue(api, index, cue) {
    api.jump(cue.in);
    api.select(index);
  }

  function scope(selected, initial = 'all') {
    return choose('commandScope', [
      ['all', 'All lines'], ['selected', `Selected line (#${selected + 1})`],
      ['forward', `Selected line and forward (#${selected + 1} onward)`]
    ], initial);
  }

  function inScope(value, index, selected) {
    return value === 'all' || (value === 'selected' ? index === selected : index >= selected);
  }

  function table(headers) {
    const grid = element('table', '', {class: 'command-table'});
    const head = grid.createTHead().insertRow();
    for (const label of headers) head.append(element('th', label, {scope: 'col'}));
    return [grid, grid.createTBody()];
  }

  // Playhead commands use whole frames; imported cue ranges can use fractional frame units.
  function parseTime(raw, fps, snap = true) {
    const text = raw.trim();
    const frame = /^f\s*(\d+)$/i.exec(text);
    if (frame) return Number(frame[1]);
    const tc = /^(\d{1,6}):([0-5]\d):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(text);
    if (!tc) return NaN;
    const ms = (Number(tc[1]) * 3600 + Number(tc[2]) * 60 + Number(tc[3])) * 1000 +
      Number((tc[4] ?? '').padEnd(3, '0'));
    const ticks = ms * fps / 1000;
    return snap ? Math.round(ticks) : ticks;
  }

  function outside(cue, limit) {
    return !Number.isFinite(cue.in) || !Number.isFinite(cue.out) ||
      cue.in < 0 || cue.out <= cue.in || cue.out > limit;
  }

  function frameLimit(api) {
    return api.media?.frames ?? Infinity;
  }

  function adjust(api) {
    const view = setup(api, 'Adjust all times', 'Close');
    const amount = input('adjustment', '00:00:00,000');
    const picks = scope(api.selected);
    function shift(direction) {
      const value = amount.value.trim();
      const seconds = /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
      const offset = Number.isNaN(seconds) ? parseTime(value, api.fps) : Math.round(seconds * api.fps);
      if (!Number.isSafeInteger(offset) || offset < 1) {
        view.tell(`Enter an adjustment of at least one frame (${api.fps} fps), e.g. 0.25, 00:00:00,250 or F6.`);
        amount.focus();
        return;
      }
      let affected = 0;
      let invalid = -1;
      const next = api.doc.cues.map((cue, index) => {
        if (!inScope(picks.value, index, api.selected)) return cue;
        const moved = {...cue, in: cue.in + direction * offset, out: cue.out + direction * offset};
        if (outside(moved, frameLimit(api)) && invalid === -1) invalid = index;
        affected++;
        return moved;
      });
      if (invalid !== -1) return view.tell(`Line #${invalid + 1} would fall outside ${api.media?.frames ? 'the video' : 'the subtitle timeline'}. No times changed.`);
      const label = direction < 0 ? 'Show earlier' : 'Show later';
      if (affected) finish(api, view, next, `${label} by ${count(offset, 'frame')}`);
      else view.tell('There are no lines in this scope.');
    }
    view.content.append(field('Adjustment', amount), field('Apply to', picks),
      group('div', 'command-actions', button('Show earlier', () => shift(-1), 'showEarlier')));
    view.action('Show later', () => shift(1));
    view.show(amount);
    amount.select();
  }

  function goTo(api) {
    const view = setup(api, 'Go to video position');
    const entry = input('videoTimecode', api.time(api.frame));
    view.content.append(field('Time code', entry), element('small', 'Enter hh:mm:ss,mmm or a frame number such as F96.'));
    view.action('Go to', () => {
      const target = parseTime(entry.value, api.fps);
      if (!Number.isSafeInteger(target) || target < 0 || target >= frameLimit(api)) {
        view.tell('Enter a time code within the video.');
        return;
      }
      api.jump(target);
      api.note(`Video position: ${api.time(target)}`);
      view.close();
    });
    view.show(entry);
    entry.select();
  }

  function replacementFor(match, value, regex) {
    if (!regex) return value;
    return value.replace(/\$(\$|&|\d{1,2}|\{[^}]+\})/g, (token, key) => {
      if (key === '$') return '$';
      if (key === '&') return match[0];
      if (key[0] === '{') return match.groups?.[key.slice(1, -1)] ?? token;
      const index = Number(key);
      if (index > 0 && index < match.length) return match[index] ?? '';
      if (key.length === 2 && Number(key[0]) > 0 && Number(key[0]) < match.length) return (match[Number(key[0])] ?? '') + key[1];
      return token;
    });
  }

  function collectMatches(rows, options) {
    const mode = options.mode;
    const regex = mode === 'regex';
    const raw = options.query.replace(/\\r\\n|\\r/g, '\\n');
    const literal = options.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = regex ? raw.replace(/^\(\?[im]+\)/, '') : literal;
    const inlineFlags = regex ? /^\(\?([im]+)\)/.exec(raw)?.[1] || '' : '';
    const word = '[\\p{L}\\p{M}\\p{N}_]';
    const expression = new RegExp(!regex && options.whole ? `(?<!${word})(?:${pattern})(?!${word})` : pattern,
      `gu${mode === 'insensitive' || inlineFlags.includes('i') ? 'i' : ''}${inlineFlags.includes('m') ? 'm' : ''}`);
    const value = options.value.replace(/\\n/g, '\n');
    const matches = [];
    for (const {index, text} of rows) {
      for (const match of text.matchAll(expression)) {
        matches.push({index, start: match.index, end: match.index + match[0].length, value: replacementFor(match, value, regex)});
      }
    }
    return matches;
  }

  function regexMatches(rows, options) {
    // The local regex worker can be terminated without freezing the editor on a backtracking pattern.
    const script = `const replacementFor = ${replacementFor.toString()}; const collectMatches = ${collectMatches.toString()};
      onmessage = ({data}) => { try { postMessage({matches: collectMatches(...data)}); }
      catch (error) { postMessage({error: error.message}); } };`;
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([script], {type: 'text/javascript'}));
      let worker;
      try { worker = new Worker(url); }
      catch (error) { URL.revokeObjectURL(url); reject(error); return; }
      function end(done, value) {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(url);
        done(value);
      }
      const timer = setTimeout(() => end(reject, new Error('The regular expression took too long. Try a simpler pattern.')), 1200);
      worker.onmessage = ({data}) => data.error ? end(reject, new Error(data.error)) : end(resolve, data.matches);
      worker.onerror = event => {event.preventDefault(); end(reject, new Error('Regular expression search is unavailable in this browser.'));};
      worker.postMessage([rows, options]);
    });
  }

  function matchesFor(cues, options) {
    const rows = [];
    cues.forEach((cue, index) => {
      if (inScope(options.scope, index, options.anchor)) rows.push({index, text: cue.text});
    });
    return options.mode === 'regex' ? regexMatches(rows, options) : collectMatches(rows, options);
  }

  function nextMatch(matches, index, offset, backwards) {
    if (!backwards) return matches.find(m => m.index > index || (m.index === index && m.start >= offset)) ?? matches[0];
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      if (m.index < index || (m.index === index && m.start < offset)) return m;
    }
    return matches.at(-1);
  }

  function replaceMatches(cues, matches) {
    const next = cues.slice();
    for (let i = matches.length - 1; i >= 0; i--) {
      const {index, start, end, value} = matches[i];
      const cue = next[index];
      const text = cue.text.slice(0, start) + value + cue.text.slice(end);
      if (cue.text !== text) next[index] = {...cue, text};
    }
    return next;
  }

  function search(api, replace) {
    const view = setup(api, replace ? 'Replace' : 'Find', 'Close');
    const last = searches.get(api.doc)?.options;
    const query = input('findWhat', last?.query);
    const value = input('replaceWith', replace ? last?.value : '');
    const type = choose('searchType', [['insensitive', 'Case insensitive'], ['sensitive', 'Case sensitive'], ['regex', 'Regular expression']], last?.mode);
    const [wholeLabel, whole] = checkbox('wholeWord', 'Whole word', last?.whole);
    const anchor = api.selected;
    const picks = scope(anchor, replace ? 'forward' : 'all');
    const result = element('div', '', {class: 'command-preview'});
    let cues = api.doc.cues;
    let current = null;
    let pos = anchor;
    let changed = 0;
    let generation = 0;
    let busy = false;
    let leaving = false;
    const options = () => ({query: query.value, value: value.value, mode: type.value, whole: whole.checked, scope: picks.value, anchor});
    function remembered() {
      searches.set(api.doc, {options: options(), current, source: current ? cues[current.index] : null});
    }
    function matchText(node, cue, match) {
      node.append(cue.text.slice(0, match.start), element('mark', cue.text.slice(match.start, match.end) || '▏'), cue.text.slice(match.end));
    }
    function showMatch(match, label = '') {
      current = match ?? null;
      result.replaceChildren();
      if (!match) {
        view.tell(`${label}No matches in this scope.`);
        remembered();
        return;
      }
      pos = match.index;
      const cue = cues[pos];
      const preview = element('p');
      matchText(preview, cue, match);
      result.append(preview);
      view.tell(`${label}Line #${pos + 1} · ${api.time(cue.in)}`);
      openCue(api, pos, cue);
      remembered();
    }
    async function runSearch(action) {
      if (busy) return;
      if (!query.value) {view.tell('Enter text to find.'); query.focus(); return;}
      const ownGeneration = generation;
      busy = true;
      try {
        const matches = await matchesFor(cues, options());
        if (generation !== ownGeneration || leaving || !view.dialog.open) return;
        const matchCount = `${matches.length} ${matches.length === 1 ? 'match' : 'matches'} in this scope.`;
        if (action === 'count') return view.tell(matchCount);
        if (action === 'all') {
          result.replaceChildren();
          const list = element('ol', '', {id: 'findResults'});
          for (const match of matches) {
            const cue = cues[match.index];
            const hit = button(`#${match.index + 1} · ${api.time(cue.in)} · `, () => {
              showMatch(match);
              view.confirm.focus();
            });
            matchText(hit, cue, match);
            list.append(group('li', 'command-hit', hit));
          }
          result.append(list);
          view.tell(matchCount);
          remembered();
          return;
        }
        if (action === 'replace-all') {
          const replacements = matches.filter(({index, start, end, value}) => cues[index].text.slice(start, end) !== value).length;
          const next = replaceMatches(cues, matches);
          if (next.some((cue, index) => cue !== cues[index])) {
            api.apply(next, 'Replace all');
            cues = next;
          }
          current = null;
          remembered();
          result.replaceChildren();
          view.tell(matches.length ? `${count(replacements, 'occurrence')} changed.` : 'No matches in this scope.');
          return;
        }
        const backward = action === 'previous';
        if (action === 'replace') {
          const target = current && matches.find(m => m.index === current.index && m.start === current.start && m.end === current.end);
          if (target) {
            const old = cues[target.index];
            const next = replaceMatches(cues, [target]);
            if (old !== next[target.index]) {
              api.apply(next, 'Replace', {selected: target.index});
              cues = next;
              changed++;
              current = null;
              remembered();
              view.tell(`${count(changed, 'occurrence')} changed.`);
              const subsequent = await matchesFor(cues, options());
              if (generation !== ownGeneration || leaving || !view.dialog.open) return;
              showMatch(nextMatch(subsequent, target.index, target.start + target.value.length, false), `${count(changed, 'occurrence')} changed. `);
              return;
            }
          }
          if (!target) {
            showMatch(nextMatch(matches, pos, 0, false));
            return;
          }
        }
        const offset = current ? (backward ? current.start : Math.max(current.start + 1, current.end)) : (backward ? Infinity : 0);
        showMatch(nextMatch(matches, pos, offset, backward));
      } catch (error) {
        if (!leaving && generation === ownGeneration && view.dialog.open) view.tell(error.message);
      } finally {busy = false;}
    }
    const actions = [button('Find previous', () => runSearch('previous'), 'findPrevious')];
    if (replace) actions.push(button('Replace & find next', () => runSearch('replace'), 'replaceNext'),
      button('Replace all', () => runSearch('replace-all'), 'replaceAll'), button('Count', () => runSearch('count'), 'countMatches'));
    else actions.push(button('Find all', () => runSearch('all'), 'findAll'));
    view.content.append(field('Find what', query));
    if (replace) view.content.append(field('Replace with', value));
    view.content.append(field('Search type', type), wholeLabel, field('Apply to', picks), group('div', 'command-actions', ...actions), result);
    whole.disabled = type.value === 'regex';
    view.content.oninput = ({target}) => {
      if (target !== value) {
        current = null;
        changed = 0;
        pos = anchor;
      }
      generation++;
      whole.disabled = type.value === 'regex';
      result.replaceChildren();
      view.tell('');
    };
    view.action('Find next', () => runSearch('next'));
    view.dialog.querySelector('#commandForm').onkeydown = event => {
      if (event.key === 'F3' || (event.metaKey && event.key.toLowerCase() === 'g')) {
        event.preventDefault();
        event.stopPropagation();
        runSearch(event.shiftKey ? 'previous' : 'next');
      }
    };
    view.dialog.addEventListener('close', () => {
      leaving = true;
      if (current) api.focusText(current.start, current.end);
    }, {once: true});
    view.show(query);
    query.select();
  }

  async function repeatSearch(api, backward) {
    const searchState = searches.get(api.doc);
    if (!searchState) return search(api, false);
    const {options, current, source} = searchState;
    const cues = api.doc.cues;
    const sameCue = current?.index === api.selected && source?.text === cues[api.selected]?.text;
    try {
      const matches = await matchesFor(cues, options);
      const offset = sameCue ? (backward ? current.start : Math.max(current.start + 1, current.end)) : (backward ? Infinity : 0);
      const match = nextMatch(matches, api.selected, offset, backward);
      if (!match) return api.note('No matches in this scope.');
      openCue(api, match.index, cues[match.index]);
      api.focusText(match.start, match.end);
      api.note(`Match in line #${match.index + 1}`);
      searches.set(api.doc, {options, current: match, source: cues[match.index]});
    } catch (error) { api.note(error.message); }
  }

  const errorRules = [
    ['Remove unneeded spaces', text => text.replace(/^[\t ]+|[\t ]+$/gm, '').replace(/[\t ]{2,}/g, ' ').replace(/ +([,;!?])/g, '$1')],
    ['Remove unused line breaks', text => text.split('\n').filter(line => line.trim()).join('\n')],
    ['Fix missing spaces after punctuation', text => text.replace(/([,;!?])(?=\p{L})/gu, '$1 ')],
    ['Fix double apostrophes', text => text.replace(/''/g, '"')],
    ['Normalize strings (Unicode NFC)', text => text.normalize('NFC')],
    ['Fix overlapping display times', null]
  ];

  function fixErrors(api) {
    const view = setup(api, 'Fix common errors');
    const cues = api.doc.cues;
    const options = errorRules.map(([label], i) => checkbox(`fixRule${i}`, label, i < 3));
    const rules = group('div', 'command-scope', ...options.map(([label]) => label));
    const filter = input('fixRuleFilter', '', {type: 'search'});
    filter.oninput = () => options.forEach(([label], i) => {label.hidden = !errorRules[i][0].toLowerCase().includes(filter.value.toLowerCase());});
    function chooseRules() {
      view.content.replaceChildren(element('strong', '1 · Choose fixes'), field('Filter rules', filter), rules,
        group('div', 'command-actions', button('Select all', () => options.forEach(([, check]) => {check.checked = true;})),
          button('Invert selection', () => options.forEach(([, check]) => {check.checked = !check.checked;}))));
      view.tell('');
      view.action('Go to apply fixes', review);
      filter.focus();
    }
    function review() {
      const selected = options.map(([, check]) => check.checked);
      const starts = new Map();
      if (selected.at(-1)) {
        const sorted = cues.map((cue, index) => ({cue, index})).sort((a, b) => a.cue.in - b.cue.in);
        for (let i = 0; i + 1 < sorted.length; i++) starts.set(sorted[i].index, sorted[i + 1].cue.in);
      }
      const repairs = [];
      let manual = 0;
      const [grid, rows] = table(['Apply', '#', 'Fix', 'Before', 'After']);
      function add(index, rule, key, transform) {
        const check = input(`applyRepair${repairs.length}`, '', {type: 'checkbox', 'aria-label': `Apply ${rule} to line ${index + 1}`});
        check.checked = true;
        const row = rows.insertRow();
        row.insertCell().append(check);
        row.insertCell().textContent = index + 1;
        row.insertCell().textContent = rule;
        repairs.push({index, key, transform, check, before: row.insertCell(), after: row.insertCell()});
      }
      cues.forEach((cue, index) => {
        const nextStart = starts.get(index);
        for (const [ruleIndex, [name, transform]] of errorRules.entries()) {
          if (!selected[ruleIndex]) continue;
          if (transform) {
            const text = transform(cue.text);
            if (text !== cue.text) add(index, name, 'text', transform);
          } else if (nextStart < cue.out) {
            if (nextStart <= cue.in) manual++;
            else add(index, name, 'out', () => nextStart);
          }
        }
      });
      const back = button('Back to rule selection', chooseRules, 'backToFixRules');
      const detail = manual ? ` ${count(manual, 'overlap')} with the same start time must be repaired manually.` : '';
      function proposal(render) {
        const next = cues.slice();
        let checked = 0;
        for (const {index, key, transform, check, before, after} of repairs) {
          const cue = next[index];
          const value = transform(cue[key]);
          if (check.checked) {
            checked++;
            if (cue[key] !== value) next[index] = {...cue, [key]: value};
          }
          if (render) {
            before.textContent = key === 'text' ? cue[key] : api.time(cue[key]);
            after.textContent = key === 'text' ? value : api.time(value);
          }
        }
        return {next, checked};
      }
      const update = () => {
        const {checked} = proposal(true);
        view.confirm.disabled = checked === 0;
        view.tell(`${checked} of ${repairs.length} proposed repairs selected.${detail}`);
      };
      rows.onchange = update;
      view.content.replaceChildren(element('strong', '2 · Apply fixes'), group('div', 'command-preview', grid), group('div', 'command-actions', back,
        button('Select all', () => {repairs.forEach(item => {item.check.checked = true;}); update();}),
        button('Select none', () => {repairs.forEach(item => {item.check.checked = false;}); update();})));
      view.action('Apply selected fixes', () => finish(api, view, proposal(false).next, 'Fix common errors'));
      update();
      (repairs[0]?.check ?? back).focus();
    }
    chooseRules();
    view.show(filter);
  }

  function visualSync(api) {
    const view = setup(api, 'Visual sync');
    const {cues} = api.doc;
    if (cues.length < 2) {
      view.tell('Visual sync needs two subtitle lines.');
      view.action('OK', view.close);
      view.show(view.confirm);
      return;
    }
    const max = frameLimit(api);
    const hint = element('p', api.media?.paint ?
      'Match the start of two subtitle lines to the picture, then choose Sync to preview the new timings.' :
      'No video is loaded. Enter two sync points, then choose Sync to preview the new timings.');
    const panes = group('div', 'command-panes');
    const preview = element('div', '', {class: 'command-preview'});
    view.content.append(hint, panes, preview);
    let audition = null;
    let pending = null;
    const stop = () => {
      if (!audition) return;
      cancelAnimationFrame(audition.loop);
      api.media?.stop?.();
      audition = null;
    };
    const dirty = () => {
      pending = null;
      view.confirm.disabled = true;
      preview.replaceChildren();
      view.tell('');
    };
    const lines = cues.map((cue, index) => [String(index), `#${index + 1} · ${api.time(cue.in)} · ${cue.text.replace(/\n/g, ' ↵ ')}`]);
    function pane(name, id, start) {
      const picker = choose(`${id}Line`, lines, String(start));
      const entry = input(`${id}Timecode`, api.time(cues[start].in));
      const paneNode = group('fieldset', 'command-pane', element('legend', name), field('Subtitle line', picker));
      const caption = element('output', plainText(cues[start].text), {class: 'command-caption', 'aria-label': `${name} subtitle`});
      let picture, wave, seek, canvas, latest;
      let painting = false;
      const previewPicture = () => {
        if (painting || !latest) return;
        const [at, text] = latest;
        latest = null;
        painting = true;
        canvas ??= element('canvas', '', {width: '480', height: '270'});
        Promise.resolve().then(() => api.media.paint(canvas, at)).then(() => {
          if (!latest && view.dialog.open) {
            picture.getContext('2d').drawImage(canvas, 0, 0);
            caption.textContent = text;
            picture.setAttribute('aria-label', `${name} video frame ${at}`);
          }
        }).catch(() => view.tell('The selected frame could not be previewed.')).finally(() => {
          painting = false;
          previewPicture();
        });
      };
      function draw(at) {
        const text = plainText(cues[Number(picker.value)].text);
        if (!picture) {caption.textContent = text; return;}
        if (!Number.isSafeInteger(at) || at < 0 || at >= max) return;
        seek.value = at;
        seek.setAttribute('aria-valuetext', api.time(at));
        if (wave) api.media.waveform(wave, at);
        latest = [at, text];
        previewPicture();
      }
      function position(at) {
        stop();
        entry.value = api.time(at);
        dirty();
        draw(at);
      }
      const parse = () => parseTime(entry.value, api.fps);
      if (api.media?.paint && Number.isFinite(max)) {
        picture = element('canvas', '', {width: '480', height: '270', role: 'img', 'aria-label': `${name} video preview`});
        picture.style.cssText = 'display:block;width:100%;height:auto';
        paneNode.append(group('div', 'command-picture', picture, caption));
        if (api.media.waveform) {
          wave = element('canvas', '', {width: '480', height: '56', 'aria-hidden': 'true'});
          wave.style.cssText = 'display:block;width:100%;height:auto';
          paneNode.append(wave);
        }
        seek = input(`${id}Seek`, '', {type: 'range', min: '0', max: max - 1, step: '1', 'aria-label': `${name} video position`});
        seek.oninput = () => position(Number(seek.value));
        paneNode.append(seek);
      } else paneNode.append(caption);
      const nudge = delta => {
        const value = parse();
        position(Math.min(max - 1, Math.max(0, (Number.isFinite(value) ? value : 0) + delta)));
      };
      const controls = [button('−1 sec', () => nudge(-api.fps)), button('+1 sec', () => nudge(api.fps)),
        button('Go to sub pos', () => position(cues[Number(picker.value)].in))];
      if (picture && api.media.play) controls.splice(2, 0, button('Play 2 secs & back', () => {
        const from = parse();
        if (!Number.isSafeInteger(from) || from < 0 || from >= max) return view.tell('Enter a time code within the video.');
        stop();
        const to = Math.min(max, from + 2 * api.fps);
        const began = performance.now();
        const playback = {loop: 0};
        audition = playback;
        Promise.resolve().then(() => {
          if (audition === playback) return api.media.play(from, to);
        }).catch(() => {
          if (audition === playback) {stop(); draw(from); view.tell('The audio preview could not be played.');}
        });
        let previous = from;
        function tick(now) {
          const at = from + Math.floor((now - began) * api.fps / 1000);
          if (at >= to) {stop(); draw(from); return;}
          if (at !== previous) {draw(at); previous = at;}
          playback.loop = requestAnimationFrame(tick);
        }
        playback.loop = requestAnimationFrame(tick);
      }));
      const findText = input(`${id}Find`, '', {type: 'search'});
      const findLine = () => {
        const query = findText.value.trim().toLocaleLowerCase();
        if (!query) return findText.focus();
        const current = Number(picker.value);
        for (let step = 1; step <= cues.length; step++) {
          const index = (current + step) % cues.length;
          if (!plainText(cues[index].text).toLocaleLowerCase().includes(query)) continue;
          picker.value = String(index);
          position(cues[index].in);
          return;
        }
        view.tell(`${name}: no subtitle contains “${findText.value}”.`);
      };
      const find = group('details', 'command-pane-search', element('summary', 'Find text'),
        field('Find subtitle text', findText), button('Find next', findLine));
      findText.onkeydown = event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        findLine();
      };
      paneNode.append(field('Sync point time code', entry), group('div', 'command-actions', ...controls));
      paneNode.append(find);
      picker.onchange = () => position(cues[Number(picker.value)].in);
      entry.oninput = () => {stop(); dirty(); draw(parse());};
      panes.append(paneNode);
      return {picker, parse, draw};
    }
    const first = pane('Start scene', 'syncStart', 0);
    const second = pane('End scene', 'syncEnd', cues.length - 1);
    const sync = button('Sync', () => {
      stop();
      const fromIndex = Number(first.picker.value), toIndex = Number(second.picker.value);
      const from = first.parse(), to = second.parse();
      const start = cues[fromIndex].in, end = cues[toIndex].in;
      if (end <= start) return view.tell('Choose two lines with different start times, earlier line first.');
      if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to >= max || to <= from) {
        return view.tell('Enter two increasing sync points within the video timeline.');
      }
      const map = frame => from + Math.round((frame - start) * (to - from) / (end - start));
      const next = cues.map(cue => ({...cue, in: map(cue.in), out: map(cue.out)}));
      const invalid = next.findIndex(cue => outside(cue, max));
      if (invalid !== -1) return view.tell(`Line #${invalid + 1} would leave the timeline or have no duration. No times changed.`);
      const [grid, rows] = table(['#', 'Original show', 'Synced show', 'Synced hide']);
      next.forEach((cue, index) => {
        if (cue.in === cues[index].in && cue.out === cues[index].out) return;
        const row = rows.insertRow();
        for (const text of [index + 1, api.time(cues[index].in), api.time(cue.in), api.time(cue.out)]) row.insertCell().textContent = text;
      });
      preview.replaceChildren();
      if (rows.rows.length === 0) return view.tell('These sync points do not change any timings.');
      preview.append(grid);
      pending = next;
      view.confirm.disabled = false;
      view.tell(`${count(rows.rows.length, 'line')} will be retimed. Choose OK to keep the new times.`);
    }, 'previewSync');
    view.content.append(group('div', 'command-actions', sync));
    view.action('OK', () => {stop(); finish(api, view, pending, 'Visual sync');});
    view.confirm.disabled = true;
    view.dialog.addEventListener('close', stop, {once: true});
    view.show(first.picker);
    first.draw(first.parse());
    second.draw(second.parse());
  }

  function syncMap(points) {
    if (points.length === 1) {
      const [{from, to}] = points;
      return at => at + (to - from);
    }
    return at => {
      // The outside intervals use the slope of the nearest pair of anchors.
      let left = 0, right = points.length - 1;
      while (right - left > 1) {
        const middle = (left + right) >> 1;
        if (at < points[middle].from) right = middle;
        else left = middle;
      }
      const a = points[left], b = points[right];
      if (at === a.from) return a.to;
      if (at === b.from) return b.to;
      return a.to + (at - a.from) * (b.to - a.to) / (b.from - a.from);
    };
  }

  function pointSyncEditor(api, view, cue, index, initial, saved, back) {
    const {media, fps, time} = api;
    const limit = frameLimit(api);
    const entry = input('pointSyncTimecode', time(initial));
    const heading = `#${index + 1} · ${time(cue.in)} · ${plainText(cue.text)}`;
    const panel = group('fieldset', 'command-pane', element('legend', 'Set sync point'), element('div', heading));
    const seekFrame = value => Math.min(limit - 1, Math.max(0, Math.round(value)));
    const available = value => Number.isFinite(value) && value >= 0 && value < limit;
    let value = initial;
    let picture, waveform, seek, caption, buffer, pending, drawing = false, closed = false;
    let audition;
    function stop() {
      if (!audition) return;
      cancelAnimationFrame(audition.loop);
      audition = undefined;
      media.stop?.();
    }
    async function paint() {
      if (drawing || pending === undefined || closed) return;
      drawing = true;
      const at = pending;
      pending = undefined;
      try {
        await media.paint(buffer, at);
        if (!closed && view.dialog.open && pending === undefined) {
          picture.getContext('2d').drawImage(buffer, 0, 0);
          picture.setAttribute('aria-label', `Sync point video frame ${at}`);
          caption.textContent = plainText(cue.text);
        }
      } catch {
        if (!closed && view.dialog.open) view.tell('The selected frame could not be previewed.');
      } finally {
        drawing = false;
        if (pending !== undefined) paint();
      }
    }
    function draw(position) {
      if (!picture || !available(position)) return;
      const at = seekFrame(position);
      seek.value = at;
      seek.setAttribute('aria-valuetext', time(at));
      if (waveform) media.waveform(waveform, at);
      pending = at;
      paint();
    }
    function position(next) {
      stop();
      value = next;
      entry.value = time(next);
      view.tell('');
      draw(next);
    }
    if (media?.paint && Number.isFinite(limit) && limit > 0) {
      const canvas = (width, height, attrs) => {
        const node = element('canvas', '', {width, height, ...attrs});
        node.style.cssText = 'display:block;width:100%;height:auto';
        return node;
      };
      picture = canvas(480, 270, {role: 'img', 'aria-label': 'Sync point video preview'});
      buffer = canvas(480, 270);
      caption = element('output', '', {class: 'command-caption', 'aria-label': 'Selected subtitle over video'});
      panel.append(group('div', 'command-picture', picture, caption));
      if (media.waveform) {
        waveform = canvas(480, 56, {'aria-label': 'Sync point audio waveform', role: 'img'});
        panel.append(waveform);
      }
      seek = input('pointSyncSeek', '', {type: 'range', min: '0', max: limit - 1, step: '1', 'aria-label': 'Sync point video position'});
      seek.oninput = () => position(Number(seek.value));
      panel.append(seek);
    } else panel.append(element('small', 'No video preview is available. Enter the sync point time code directly.'));
    const nudge = direction => position(Math.max(0, Math.min(limit - 1, (Number.isFinite(value) ? value : 0) + direction * fps)));
    const controls = [
      button('−1 sec', () => nudge(-1)),
      button('+1 sec', () => nudge(1)),
      button('Go to sub pos', () => position(cue.in))
    ];
    if (picture && media.play) controls.splice(1, 0, button('Play 2 secs & back', () => {
      if (!available(value)) return view.tell('Enter a time code within the video.');
      stop();
      const from = seekFrame(value), to = Math.min(limit, from + 2 * fps);
      const playback = {loop: 0};
      audition = playback;
      const began = performance.now();
      let previous = from;
      function tick(now) {
        const at = from + Math.floor((now - began) * fps / 1000);
        if (at >= to) {stop(); draw(value); return;}
        if (at !== previous) {draw(at); previous = at;}
        playback.loop = requestAnimationFrame(tick);
      }
      playback.loop = requestAnimationFrame(tick);
      Promise.resolve().then(() => {
        if (audition === playback) return media.play(from, to);
      }).catch(() => {
        if (audition === playback) {stop(); draw(value); view.tell('The audio preview could not be played.');}
      });
    }, 'pointSyncPlay'));
    entry.oninput = () => {
      stop();
      value = parseTime(entry.value, fps, false);
      view.tell('');
      draw(value);
    };
    panel.append(field('Sync point time code', entry), group('div', 'command-actions', ...controls,
      button('Back to sync points', back, 'pointSyncBack')));
    view.content.replaceChildren(panel);
    view.action('Set sync point', () => {
      if (!available(value)) {entry.focus(); return view.tell('Enter a valid time code within the timeline.');}
      saved(value);
    });
    entry.focus();
    entry.select();
    draw(value);
    return () => {closed = true; stop();};
  }

  function pointSync(api) {
    const {cues} = api.doc;
    if (!cues.length) return api.note('There are no subtitles to synchronize.');
    const view = setup(api, 'Point sync');
    const anchors = new Map();
    let selected = Math.max(0, api.selected), activeAnchor;
    let closeEditor;
    const title = view.dialog.querySelector('#commandTitle');
    const cancel = view.dialog.querySelector('#cancelCommand');
    const points = () => cues.flatMap((cue, index) => anchors.has(cue.id)
      ? [{index, from: cue.in, to: anchors.get(cue.id)}] : []);
    function validate(items) {
      for (let i = 1; i < items.length; i++) {
        const a = items[i - 1], b = items[i];
        if (a.from === b.from) return `Lines #${a.index + 1} and #${b.index + 1} have the same original start time.`;
        if (a.from > b.from) return 'Anchor subtitles must be in increasing original time order. Sort by start time first.';
        if (a.to >= b.to) return `Sync point #${b.index + 1} must be later than #${a.index + 1}.`;
      }
      return '';
    }
    function accept() {
      const items = points();
      const map = syncMap(items);
      const next = [];
      let changed = false;
      for (const [index, cue] of cues.entries()) {
        const mapped = {...cue, in: map(cue.in), out: map(cue.out)};
        if (outside(mapped, frameLimit(api)) || api.time(mapped.in) === api.time(mapped.out)) {
          return view.tell(`Line #${index + 1} would leave the timeline or have no displayable duration. No times changed.`);
        }
        const sameTiming = cue.in === mapped.in && cue.out === mapped.out;
        changed ||= !sameTiming;
        next.push(sameTiming ? cue : mapped);
      }
      if (!changed) {api.note('Sync points do not change any timings.'); view.close(); return;}
      finish(api, view, next, 'Point sync');
    }
    function openEditor() {
      const cue = cues[selected];
      title.textContent = 'Set sync point';
      view.tell('');
      cancel.onclick = () => overview();
      function saved(value) {
        const previous = anchors.get(cue.id);
        anchors.set(cue.id, value);
        const error = validate(points());
        if (error) {
          if (previous === undefined) anchors.delete(cue.id);
          else anchors.set(cue.id, previous);
          return view.tell(error);
        }
        activeAnchor = cue.id;
        overview('pointSyncSet');
      }
      closeEditor = pointSyncEditor(api, view, cue, selected, anchors.get(cue.id) ?? cue.in, saved, () => overview('pointSyncSet'));
    }
    function removePoint() {
      anchors.delete(activeAnchor);
      const remaining = points();
      activeAnchor = remaining.length ? cues[remaining[0].index].id : undefined;
      overview(remaining.length ? 'pointSyncDelete' : 'pointSyncSet');
    }
    function overview(focus = 'pointSyncSet') {
      closeEditor?.();
      closeEditor = undefined;
      title.textContent = 'Point sync';
      cancel.onclick = () => view.dialog.close('cancel');
      const items = points();
      const [subtitles, subtitleRows] = table(['#', 'Show', 'Duration', 'Text']);
      subtitles.setAttribute('aria-label', 'Subtitles');
      for (const [index, cue] of cues.entries()) {
        const row = subtitleRows.insertRow();
        const radio = input(`pointSyncLine${index}`, '', {type: 'radio', name: 'pointSyncLine', 'aria-label': `Select subtitle ${index + 1}`});
        radio.checked = selected === index;
        radio.onchange = () => {selected = index;};
        row.insertCell().append(radio, ` ${index + 1}`);
        const duration = ((cue.out - cue.in) / api.fps).toFixed(3).replace('.', ',');
        for (const text of [api.time(cue.in), duration, plainText(cue.text)]) row.insertCell().textContent = text;
        row.onclick = event => {if (event.target !== radio) {radio.click(); radio.focus();}};
        row.ondblclick = openEditor;
      }
      const [list, rows] = table(['#', 'Original show', 'Sync point']);
      list.setAttribute('aria-label', 'Sync points');
      const remove = button('Delete sync point', removePoint, 'pointSyncDelete');
      remove.disabled = activeAnchor === undefined;
      for (const {index, from, to} of items) {
        const row = rows.insertRow();
        const id = cues[index].id;
        const radio = input(`pointSyncAnchor${index}`, '', {type: 'radio', name: 'pointSyncAnchor', 'aria-label': `Sync point for subtitle ${index + 1}`});
        radio.checked = id === activeAnchor;
        radio.onchange = () => {activeAnchor = id; selected = index; remove.disabled = false; subtitleRows.rows[index].querySelector('input').checked = true;};
        radio.onkeydown = event => {
          if (event.key === 'Delete' || event.key === 'Backspace') {event.preventDefault(); removePoint();}
        };
        row.insertCell().append(radio, ` ${index + 1}`);
        row.insertCell().textContent = api.time(from);
        row.insertCell().textContent = api.time(to);
        row.onclick = event => {if (event.target !== radio) {radio.click(); radio.focus();}};
      }
      const set = button('Set sync point', openEditor, 'pointSyncSet');
      view.content.replaceChildren(group('div', 'command-panes point-sync-overview',
        group('div', 'command-preview', subtitles),
        group('div', 'command-content', set, element('strong', 'Sync points'), group('div', 'command-preview', list), remove)));
      view.tell(items.length ? count(items.length, 'sync point') : 'Select a subtitle and set its correct start time.');
      view.action('OK', items.length ? accept : null);
      view.show(view.content.querySelector(`#${focus}`));
    }
    const goBack = event => {
      if (!closeEditor) return;
      event.preventDefault();
      overview();
    };
    view.dialog.addEventListener('cancel', goBack);
    view.dialog.addEventListener('close', () => {
      closeEditor?.();
      view.dialog.removeEventListener('cancel', goBack);
    }, {once: true});
    overview(`pointSyncLine${selected}`);
  }

  function sort(api) {
    const view = setup(api, 'Sort subtitles');
    const keys = choose('sortBy', [['in', 'Start time'], ['out', 'End time'], ['duration', 'Duration'], ['text', 'Text'], ['length', 'Text length']]);
    const [label, descending] = checkbox('sortDescending', 'Descending');
    view.content.append(field('Sort by', keys), label);
    view.action('OK', () => {
      const {cues} = api.doc;
      const key = keys.value;
      const value = cue => key === 'duration' ? cue.out - cue.in : key === 'length' ? plainText(cue.text).length : cue[key];
      const direction = descending.checked ? -1 : 1;
      const next = cues.slice().sort((a, b) => direction * (key === 'text' ? value(a).localeCompare(value(b)) : value(a) - value(b)));
      if (next.every((cue, index) => cue === cues[index])) {api.note('The subtitles are already in this order.'); view.close(); return;}
      finish(api, view, next, 'Sort subtitles', {selected: next.indexOf(cues[api.selected])});
    });
    view.show(keys);
  }

  function merge(api, direction) {
    const {cues} = api.doc;
    const index = api.selected;
    if (index < 0 || !cues[index] || cues.length < 2) return api.note('Select a line with a neighboring subtitle to merge.');
    if (direction && !cues[index + direction]) return api.note('There is no neighboring subtitle in that direction.');
    const view = setup(api, 'Merge subtitles');
    const choices = [];
    if (index > 0) choices.push(['-1', `Previous line (#${index})`]);
    if (index + 1 < cues.length) choices.unshift(['1', `Next line (#${index + 2})`]);
    const adjacent = choose('mergeWith', choices, direction ? String(direction) : undefined);
    const separator = choose('mergeSeparator', [['line', 'Line break'], ['space', 'Space']]);
    const preview = element('pre', '', {class: 'command-preview'});
    function result() {
      const from = Math.min(index, index + Number(adjacent.value));
      const [first, second] = [cues[from], cues[from + 1]];
      return {from, cue: {...first, in: Math.min(first.in, second.in), out: Math.max(first.out, second.out), text: [first.text, second.text].filter(Boolean).join(separator.value === 'line' ? '\n' : ' ')}};
    }
    const draw = () => {
      const {cue} = result();
      preview.textContent = cue.text;
      view.tell(`${api.time(cue.in)} → ${api.time(cue.out)} · Two lines become one.`);
    };
    adjacent.onchange = separator.onchange = draw;
    view.content.append(field('Merge selected line with', adjacent), field('Join using', separator), preview);
    view.action('Merge', () => {
      const {from, cue} = result();
      const next = cues.slice();
      next.splice(from, 2, cue);
      finish(api, view, next, 'Merge subtitles', {selected: from});
    });
    draw();
    view.show(adjacent);
  }

  function plainText(text) {
    return text.replace(/<\/?(?:b|i|u|s|font)\b[^>]*>/gi, '');
  }

  function split(api) {
    const {cues} = api.doc;
    const cue = cues[api.selected];
    if (!cue || cue.out - cue.in < 2) return api.note('Select a subtitle at least two frames long.');
    const view = setup(api, 'Split subtitle');
    const atFrame = (api.frame > cue.in && api.frame < cue.out) ? api.frame : Math.floor((cue.in + cue.out) / 2);
    const position = input('splitTimecode', api.time(atFrame));
    const first = element('textarea', '', {id: 'splitFirstText', rows: '2', spellcheck: 'false'});
    const second = element('textarea', '', {id: 'splitSecondText', rows: '2', spellcheck: 'false'});
    const point = cue.text.indexOf('\n');
    if (point >= 0) {
      const left = cue.text.slice(0, point);
      const open = [];
      for (const tag of left.matchAll(/<(\/?)(b|i|u|s|font)\b[^>]*>/gi)) {
        const key = tag[2].toLowerCase();
        const last = open.at(-1);
        if (tag[1]) {
          if (last?.key === key) open.pop();
        } else open.push({key, markup: tag[0]});
      }
      first.value = left + open.slice().reverse().map(({key}) => `</${key}>`).join('');
      second.value = open.map(({markup}) => markup).join('') + cue.text.slice(point + 1);
    } else first.value = second.value = cue.text;
    view.content.append(field('Split at', position), field('First subtitle', first), field('Second subtitle', second));
    view.tell(`${api.time(cue.in)} → ${api.time(cue.out)} · The split time must be inside this subtitle.`);
    view.action('Split', () => {
      const frame = parseTime(position.value, api.fps);
      if (!(frame > cue.in && frame < cue.out)) {view.tell('The split time must be after Show and before Hide.'); position.focus(); return;}
      if (!plainText(first.value).trim() || !plainText(second.value).trim()) return view.tell('Enter text for both subtitles.');
      const next = cues.slice();
      const {id, ...fields} = cue;
      next.splice(api.selected, 1, {...cue, out: frame, text: first.value}, {...fields, in: frame, text: second.value});
      finish(api, view, next, 'Split subtitle', {selected: api.selected + 1, frame});
    });
    view.show(position);
  }

  function mapVisible(text, transform) {
    return text.split(/(<\/?(?:b|i|u|s|font)\b[^>]*>)/gi).map((part, index) => index % 2 ? part : transform(part)).join('');
  }

  function sentenceCase(text) {
    let sentence = true;
    return mapVisible(text, part => part.replace(/\p{L}|[.!?。！？]|\S/gu, character => {
      if (/[.!?。！？]/u.test(character)) {sentence = true; return character;}
      if (!sentence || !/\p{L}|\p{N}/u.test(character)) return character;
      sentence = false;
      return character.toLocaleUpperCase();
    }));
  }

  function textTool(api, style) {
    if (!api.doc.cues.length) return api.note('There are no subtitles to edit.');
    const view = setup(api, style ? 'Style' : 'Change casing');
    const options = choose(style ? 'subtitleStyle' : 'casingMode', style ?
      [['i', 'Italic'], ['b', 'Bold'], ['u', 'Underline'], ['clear', 'Remove formatting']] :
      [['normal', 'Normal casing'], ['upper', 'All uppercase'], ['lower', 'All lowercase']]);
    const target = scope(api.selected, style ? 'selected' : 'all');
    const [onlyLabel, only] = checkbox('onlyUppercase', 'Only fix uppercase lines');
    const preview = element('pre', '', {class: 'command-preview'});
    const transform = text => {
      const mode = options.value;
      if (style) {
        if (mode === 'clear') return plainText(text);
        if (!plainText(text).trim()) return text;
        const tag = new RegExp(`</?${mode}>`, 'gi');
        const wrapped = new RegExp(`^<${mode}>[\\s\\S]*</${mode}>$`, 'i');
        return wrapped.test(text) ? text : `<${mode}>${text.replace(tag, '')}</${mode}>`;
      }
      if (mode === 'upper') return mapVisible(text, part => part.toLocaleUpperCase());
      if (mode === 'lower') return mapVisible(text, part => part.toLocaleLowerCase());
      const visible = plainText(text);
      const uppercase = visible === visible.toLocaleUpperCase();
      if (only.checked && !uppercase) return text;
      return sentenceCase(uppercase ? mapVisible(text, part => part.toLocaleLowerCase()) : text);
    };
    const refresh = () => {
      onlyLabel.hidden = options.value !== 'normal';
      const index = target.value === 'all' ? (api.selected >= 0 ? api.selected : 0) : api.selected;
      const cue = api.doc.cues[index];
      preview.textContent = cue ? transform(cue.text) : '';
    };
    view.content.append(field(style ? 'Formatting' : 'Casing', options), field('Apply to', target));
    if (!style) view.content.append(onlyLabel);
    view.content.append(element('small', 'Preview'), preview);
    view.content.onchange = refresh;
    view.action('OK', () => {
      const next = api.doc.cues.map((cue, index) => {
        if (!inScope(target.value, index, api.selected)) return cue;
        const text = transform(cue.text);
        return text === cue.text ? cue : {...cue, text};
      });
      if (next.every((cue, index) => cue === api.doc.cues[index])) {api.note('No subtitle text changed.'); view.close(); return;}
      finish(api, view, next, style ? 'Style' : 'Change casing');
    });
    refresh();
    view.show(options);
  }

  function spellCheck(api) {
    const {cues} = api.doc;
    if (!cues.length) return api.note('There are no subtitles to check.');
    const view = setup(api, 'Spell check');
    const drafts = new Map();
    const editor = element('textarea', '', {id: 'spellCheckText', rows: '5', spellcheck: 'true',
      lang: api.doc.lang || document.documentElement.lang || 'en', autocomplete: 'off'});
    const heading = element('span', '', {id: 'spellCheckLine'});
    let index = Math.max(0, api.selected);
    const previous = button('Previous subtitle', () => visit(index - 1), 'spellPrevious');
    const next = button('Next subtitle', () => visit(index + 1), 'spellNext');
    function visit(target) {
      index = target;
      editor.value = drafts.get(index) ?? cues[index].text;
      heading.textContent = `Line #${index + 1} of ${cues.length} · ${api.time(cues[index].in)}`;
      previous.disabled = index === 0;
      next.disabled = index === cues.length - 1;
      api.select(index);
      editor.focus();
    }
    editor.oninput = () => {
      if (editor.value === cues[index].text) drafts.delete(index);
      else drafts.set(index, editor.value);
      view.tell(drafts.size ? `${count(drafts.size, 'line')} edited. Choose Done to apply changes.` : 'No spelling edits yet.');
    };
    view.content.append(element('p', 'Use your browser’s spelling suggestions: right-click or Control-click an underlined word. Available languages and suggestions depend on your browser or system.'),
      group('label', 'command-field', heading, editor), group('div', 'command-actions', previous, next));
    view.action('Done', () => {
      if (!drafts.size) return view.close();
      const result = cues.slice();
      for (const [i, text] of drafts) result[i] = {...cues[i], text};
      finish(api, view, result, 'Spell check', {selected: index});
    });
    visit(index);
    view.show(editor);
  }

  const actions = {
    find: api => search(api, false), replace: api => search(api, true),
    'find-next': api => repeatSearch(api, false), 'find-previous': api => repeatSearch(api, true),
    'fix-common-errors': fixErrors, 'adjust-all-times': adjust, 'go-to-timecode': goTo,
    'visual-sync': visualSync, 'point-sync': pointSync, sort, merge, 'merge-next': api => merge(api, 1), 'merge-previous': api => merge(api, -1),
    split, 'change-casing': api => textTool(api, false), style: api => textTool(api, true), 'spell-check': spellCheck
  };
  return {run(command, api) {
    if (api.dialog.open || !Object.hasOwn(actions, command)) return false;
    actions[command](api);
    return true;
  }};
})();
Object.defineProperty(window, 'SubtitleCommands', {value: SubtitleCommands});
