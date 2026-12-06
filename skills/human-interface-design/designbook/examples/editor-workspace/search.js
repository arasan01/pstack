(() => {
  'use strict';

  const api = window.editorWorkspace;
  const word = /[\p{L}\p{N}\p{M}_]/u;
  const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regexLimit = 64 * 1024;
  const hitLimit = 2000;
  const countLabel = (count, label) => `${count} ${label}${count === 1 ? '' : 's'}`;
  const basename = path => path.slice(path.lastIndexOf('/') + 1);
  let view;

  function wordBoundary(text, start, end) {
    const prior = text.charCodeAt(start - 1);
    const previous = text.codePointAt(start - (prior >= 0xdc00 && prior <= 0xdfff ? 2 : 1));
    const next = text.codePointAt(end);
    return (previous === undefined || !word.test(String.fromCodePoint(previous))) &&
      (next === undefined || !word.test(String.fromCodePoint(next)));
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(label, className, run) {
    const element = node('button', className, label);
    element.type = 'button';
    element.addEventListener('click', run);
    return element;
  }

  function fixtureRegex(pattern, flags) {
    const regex = new RegExp(pattern, flags);
    let inClass = false;
    let repeatable = false;
    let lazySuffix = false;
    let variableRepeats = 0;
    let alternatives = 0;
    const unsupported = () => { throw Error('Fixture regex supports simple groups and classes, one alternation, and one variable repeat on a character or class. Lookaround and backreferences are not supported.'); };
    // Prevent ambiguous branches from multiplying across repetitions in the browser regex engine.
    for (let i = 0; i < pattern.length; i++) {
      const char = pattern[i];
      if (char === '?' && lazySuffix) {
        lazySuffix = false;
        continue;
      }
      lazySuffix = false;
      if (char === '\\') {
        if (/[1-9kpP]/.test(pattern[++i])) unsupported();
        repeatable = !inClass;
        continue;
      }
      if (inClass) {
        if (char === ']') {
          inClass = false;
          repeatable = true;
        }
        continue;
      }
      if (char === '(' && pattern[i + 1] === '?') {
        if (pattern[i + 2] !== ':') unsupported();
        i += 2;
      }
      if (char === '|' && ++alternatives > 1) unsupported();
      if (char === '[') {
        inClass = true;
        repeatable = false;
        continue;
      }
      if (char === '{' || char === '*' || char === '+' || char === '?') {
        if (!repeatable) unsupported();
        if (char === '{') {
          const quantifier = /^\{(\d+)(?:(,)(\d*))?\}/.exec(pattern.slice(i));
          if (!quantifier || Number(quantifier[1]) > 64 || Number(quantifier[3]) > 64) unsupported();
          if (quantifier[2] && ++variableRepeats > 1) unsupported();
          i += quantifier[0].length - 1;
        } else if (++variableRepeats > 1) {
          unsupported();
        }
        lazySuffix = true;
        repeatable = false;
      } else {
        repeatable = !'()|^$'.includes(char);
      }
    }
    return regex;
  }

  function matchSegment(pattern, value) {
    let p = 0;
    let v = 0;
    let star = -1;
    let retry = 0;
    while (v < value.length) {
      if (pattern[p] === '*') {
        star = p++;
        retry = v;
      } else if (pattern[p] === '?' || pattern[p] === value[v]) {
        p++;
        v++;
      } else if (star >= 0) {
        p = star + 1;
        v = ++retry;
      } else {
        return false;
      }
    }
    while (pattern[p] === '*') p++;
    return p === pattern.length;
  }

  function globPatterns(value) {
    if (/[{}[\]\\]/.test(value)) throw Error('Use forward slashes and the wildcards *, ?, or ** in file patterns.');
    return value.split(',').map(pattern => pattern.trim()).filter(Boolean).map(pattern => {
      const rooted = pattern.startsWith('./');
      const parts = (rooted ? pattern.slice(2) : pattern).split('/').filter(Boolean);
      return rooted ? parts : ['**', ...parts];
    }).filter(parts => parts.length);
  }

  function matchesPath(patterns, parts) {
    return patterns.some(pattern => {
      let states = new Set([0]);
      for (const segment of pattern) {
        const next = new Set();
        for (const i of states) {
          if (segment === '**') {
            for (let j = i; j <= parts.length; j++) next.add(j);
          } else if (i < parts.length && matchSegment(segment, parts[i])) {
            next.add(i + 1);
          }
        }
        if (!next.size) return false;
        states = next;
      }
      return true;
    });
  }

  function replacements(template, hit, regex) {
    if (!regex) return template;
    return template.replace(/\$(\$|&|[1-9]\d?)/g, (token, key) => {
      if (key === '$') return '$';
      if (key === '&') return hit.match[0];
      const index = Number(key);
      if (index < hit.match.length) return hit.match[index] ?? '';
      if (key.length === 2 && Number(key[0]) < hit.match.length) return (hit.match[Number(key[0])] ?? '') + key[1];
      return token;
    });
  }

  function collect(query, flags, includes, excludes) {
    const groups = new Map();
    let count = 0;
    let scanned = 0;
    const mode = flags.case ? 'gu' : 'giu';
    const matcher = flags.regex ? fixtureRegex(query, mode) : new RegExp(escapePattern(query), mode);
    for (const path of api.files()) {
      const segments = path.split('/');
      if ((includes.length && !matchesPath(includes, segments)) || matchesPath(excludes, segments)) continue;
      const source = api.readFile(path);
      const hits = [];
      let cursor = 0;
      let line = 0;
      if (flags.regex) {
        scanned += source.length;
        if (scanned > regexLimit) throw Error('Regex search is limited to 64 KiB of fixture text. Narrow the files to include.');
      }
      for (const raw of source.split('\n')) {
        line++;
        const text = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
        if (flags.regex && text.length > 512) throw Error('Regex search is limited to lines of 512 characters. Narrow the files to include.');
        for (const match of text.matchAll(matcher)) {
          const offset = match.index;
          const length = match[0].length;
          if (flags.word && !wordBoundary(text, offset, offset + length)) continue;
          if (++count > hitLimit) throw Error('More than 2,000 results. Narrow the search to replace precisely.');
          hits.push({key: `${path}:${line}:${offset}:${match[0]}`, path, line, offset, length, start: cursor + offset, text, match});
        }
        cursor += raw.length + 1;
      }
      if (hits.length) groups.set(path, {source, hits});
    }
    return {groups, count};
  }

  api.registerActivity({id: 'search', label: 'Search', icon: '⌕', mount(root) {
    root.classList.add('ws-search');
    root.innerHTML = `
      <form id="search-form" class="ws-search-tools">
        <button type="button" class="ws-replace-disclosure" aria-label="Toggle Replace" aria-controls="ws-replace-field" aria-expanded="false" title="Toggle Replace">›</button>
        <div class="ws-search-fields">
          <div class="ws-search-input">
            <input id="search-input" type="search" aria-label="Search workspace contents" placeholder="Search workspace" spellcheck="false" autocomplete="off" maxlength="256">
            <button type="button" data-option="case" aria-pressed="false" aria-label="Match Case" title="Match Case">Aa</button>
            <button type="button" data-option="word" aria-pressed="false" aria-label="Match Whole Word" title="Match Whole Word"><u>ab</u></button>
            <button type="button" data-option="regex" aria-pressed="false" aria-label="Use Regular Expression" title="Use Regular Expression">.*</button>
          </div>
          <div class="ws-search-input" id="ws-replace-field" hidden>
            <input type="text" id="ws-search-replacement" aria-label="Replace" placeholder="Replace" spellcheck="false" autocomplete="off" maxlength="512">
          </div>
          <button type="button" class="ws-search-more" aria-label="Toggle Search Details" aria-controls="ws-search-scope" aria-expanded="false" title="Toggle Search Details">···</button>
          <div class="ws-search-scope" id="ws-search-scope" hidden>
            <label>files to include<input type="text" id="ws-search-include" placeholder="e.g. src/**, *.js" maxlength="128" spellcheck="false" autocomplete="off"></label>
            <label>files to exclude<input type="text" id="ws-search-exclude" placeholder="e.g. test/**" maxlength="128" spellcheck="false" autocomplete="off"></label>
          </div>
        </div>
      </form>
      <p class="ws-search-hint" hidden>Fixture regex: one alternation and one variable repeat on a character or class.</p>
      <p class="ws-search-status" role="status"></p>
      <div class="ws-search-actions" hidden></div>
      <p class="ws-search-notice" role="status" hidden></p>
      <div id="search-results"></div>
      <dialog class="ws-search-confirm" aria-labelledby="ws-search-confirm-title" aria-describedby="ws-search-confirm-scope">
        <h2 id="ws-search-confirm-title">Replace All</h2>
        <p id="ws-search-confirm-scope"></p>
        <ul class="ws-search-confirm-files"></ul>
        <p>Changes update workspace buffers without saving the files.</p>
        <div class="ws-search-confirm-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="button" data-confirm>Replace All</button>
        </div>
      </dialog>`;
    const get = selector => root.querySelector(selector);
    const form = get('#search-form');
    const input = get('#search-input');
    const replace = get('#ws-search-replacement');
    const replaceRow = get('#ws-replace-field');
    const toggleReplace = get('.ws-replace-disclosure');
    const include = get('#ws-search-include');
    const exclude = get('#ws-search-exclude');
    const scope = get('#ws-search-scope');
    const toggleScope = get('.ws-search-more');
    const hint = get('.ws-search-hint');
    const status = get('.ws-search-status');
    const notice = get('.ws-search-notice');
    const actions = get('.ws-search-actions');
    const results = get('#search-results');
    const dialog = get('.ws-search-confirm');
    const confirmScope = get('#ws-search-confirm-scope');
    const confirmFiles = get('.ws-search-confirm-files');
    const cancel = get('[data-cancel]');
    const confirm = get('[data-confirm]');
    const replaceSelected = button('', '', () => apply(false));
    const replaceAll = button('', '', () => apply(true));
    const undo = button('Undo Replace', '', undoLast);
    actions.append(replaceSelected, replaceAll, undo);
    const flags = {case: false, word: false, regex: false};
    const closed = new Set();
    const undoStack = [];
    let groups = new Map();
    let replaceCount = 0;
    let selected;
    let currentButton;
    let writing = false;
    let pending;

    function cancelReplace() {
      pending = undefined;
      dialog.close();
      (replaceAll.disabled ? input : replaceAll).focus();
    }

    cancel.addEventListener('click', cancelReplace);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      cancelReplace();
    });
    confirm.addEventListener('click', () => {
      const change = pending;
      pending = undefined;
      dialog.close();
      replaceAll.focus();
      commit(change, replaceAll);
    });

    function say(message) {
      notice.textContent = message;
      notice.hidden = !message;
    }

    function updateActions() {
      const mode = !replaceRow.hidden;
      replaceSelected.hidden = replaceAll.hidden = !mode;
      const changesSelected = mode && selected && replacements(replace.value, selected, flags.regex) !== selected.match[0];
      replaceSelected.textContent = `Replace Selected (${changesSelected ? 1 : 0})`;
      replaceAll.textContent = `Replace All (${replaceCount})`;
      replaceSelected.disabled = !changesSelected;
      replaceAll.disabled = !replaceCount;
      undo.hidden = !undoStack.length;
      actions.hidden = !mode && undo.hidden;
    }

    function select(hit, row) {
      currentButton?.setAttribute('aria-current', 'false');
      selected = hit;
      currentButton = row;
      row.setAttribute('aria-current', 'true');
      updateActions();
      api.openFile(hit.path, {line: hit.line, offset: hit.offset, length: hit.length, focus: true});
    }

    function paint() {
      const fragment = document.createDocumentFragment();
      const replacing = !replaceRow.hidden;
      replaceCount = 0;
      const selectedKey = selected?.key;
      currentButton = selected = undefined;
      for (const [path, {hits}] of groups) {
        const group = node('details', 'ws-search-file');
        group.open = !closed.has(path);
        group.addEventListener('toggle', () => {
          if (group.open) closed.delete(path);
          else closed.add(path);
        });
        const heading = node('summary', '');
        heading.title = path;
        const extension = path.endsWith('.js') ? ['JS', 'js'] : path.endsWith('.json') ? ['{}', 'json'] : ['M↓', 'markdown'];
        const glyph = node('span', `file-icon ${extension[1]}`, extension[0]);
        glyph.setAttribute('aria-hidden', 'true');
        const directory = path.slice(0, -basename(path).length).replace(/\/$/, '');
        heading.append(glyph, node('span', 'ws-search-filename', basename(path)), node('span', 'ws-search-directory', directory), node('span', 'ws-search-count', hits.length));
        group.append(heading);
        for (const hit of hits) {
          const row = button('', 'search-hit ws-search-hit', () => select(hit, row));
          row.title = `${path}:${hit.line}\n${hit.text}`;
          row.dataset.path = path;
          row.dataset.line = hit.line;
          row.dataset.offset = hit.offset;
          row.dataset.length = hit.length;
          const snippet = node('code', '');
          const end = hit.offset + hit.length;
          const before = hit.match[0];
          const next = replacing ? replacements(replace.value, hit, flags.regex) : before;
          if (next === before) {
            const start = Math.max(0, hit.offset - 15);
            const snippetEnd = end + 100;
            snippet.append(document.createTextNode(`${start ? '…' : ''}${hit.text.slice(start, hit.offset)}`));
            snippet.append(node('mark', '', before || '│'));
            snippet.append(document.createTextNode(hit.text.slice(end, snippetEnd) + (snippetEnd < hit.text.length ? '…' : '')));
          } else {
            replaceCount++;
            row.classList.add('ws-replacement-hit');
            const lineAfter = hit.text.slice(0, hit.offset) + next + hit.text.slice(end);
            row.title = `${path}:${hit.line}\nBefore: ${hit.text}\nAfter: ${lineAfter}`;
            row.setAttribute('aria-label', `${path}:${hit.line}, replace ${before || 'empty match'} with ${next || 'nothing'}`);
            for (const [tag, sign, value] of [['del', '−', before], ['ins', '+', next]]) {
              const change = node('span', 'ws-search-change');
              const cue = node('span', 'ws-search-cue', sign);
              cue.setAttribute('aria-hidden', 'true');
              change.append(cue, node(tag, '', value || '∅'));
              snippet.append(change);
            }
          }
          row.append(node('span', 'ws-search-line', hit.line), snippet);
          const current = hit.key === selectedKey;
          row.setAttribute('aria-current', String(current));
          if (current) {
            currentButton = row;
            selected = hit;
          }
          group.append(row);
        }
        fragment.append(group);
      }
      results.replaceChildren(fragment);
      updateActions();
    }

    function refresh() {
      input.removeAttribute('aria-invalid');
      include.removeAttribute('aria-invalid');
      exclude.removeAttribute('aria-invalid');
      status.classList.remove('ws-search-error');
      hint.hidden = !flags.regex;
      groups = new Map();
      let count = 0;
      let invalid = input;
      try {
        if (input.value) {
          invalid = include;
          const includes = globPatterns(include.value);
          invalid = exclude;
          const excludes = globPatterns(exclude.value);
          invalid = input;
          ({groups, count} = collect(input.value, flags, includes, excludes));
        }
        status.textContent = !input.value ? '' : count ? `${countLabel(count, 'result')} in ${countLabel(groups.size, 'file')}` : 'No results found';
      } catch (error) {
        invalid.setAttribute('aria-invalid', 'true');
        status.classList.add('ws-search-error');
        status.textContent = error instanceof SyntaxError ? 'Invalid regular expression' : error.message;
      }
      paint();
    }

    function mutate(changes, field) {
      writing = true;
      try {
        for (const change of changes) api.writeBuffer(change.path, change[field]);
      } finally {
        writing = false;
      }
      refresh();
    }

    function apply(all) {
      const changes = [];
      let changed = 0;
      for (const [path, {source, hits}] of groups) {
        if (!all && selected?.path !== path) continue;
        let cursor = 0;
        let next = '';
        for (const hit of all ? hits : [selected]) {
          const value = replacements(replace.value, hit, flags.regex);
          if (value === hit.match[0]) continue;
          next += source.slice(cursor, hit.start) + value;
          cursor = hit.start + hit.length;
          changed++;
        }
        if (cursor || next) changes.push({path, before: source, after: next + source.slice(cursor)});
      }
      if (!changed) {
        say('The replacement leaves the selected text unchanged.');
        return;
      }
      const change = {changes, changed};
      if (all) {
        pending = change;
        confirmScope.textContent = `Replace ${countLabel(changed, 'result')} in ${countLabel(changes.length, 'file')}?`;
        confirmFiles.replaceChildren(...changes.map(({path}) => node('li', '', path)));
        dialog.showModal();
        cancel.focus();
      } else {
        commit(change, replaceSelected);
      }
    }

    function commit({changes, changed}, control) {
      const hadFocus = document.activeElement === control;
      if (changes.some(({path, before}) => api.readFile(path) !== before)) {
        refresh();
        say('A search result moved. Review the updated results and try again.');
        if (control.disabled) input.focus();
        return;
      }
      undoStack.push({changes, changed});
      selected = undefined;
      mutate(changes, 'after');
      say(`Replaced ${countLabel(changed, 'result')} in ${countLabel(changes.length, 'file')}. Changes are not saved.`);
      if (hadFocus && control.disabled) undo.focus();
    }

    function undoLast() {
      const entry = undoStack.at(-1);
      if (!entry) return;
      const edited = entry.changes.find(({path, after}) => api.readFile(path) !== after);
      if (edited) {
        const reason = api.readFile(edited.path) === undefined
          ? 'is no longer in the workspace. Restore the file first.'
          : 'changed after replacement. Undo those editor changes first.';
        say(`Cannot undo: ${edited.path} ${reason}`);
        return;
      }
      undoStack.pop();
      mutate(entry.changes, 'before');
      say(`Restored ${countLabel(entry.changed, 'result')} in ${countLabel(entry.changes.length, 'file')}.`);
      if (undo.hidden) input.focus();
    }

    function setReplace(visible) {
      replaceRow.hidden = !visible;
      toggleReplace.setAttribute('aria-expanded', String(visible));
      paint();
    }

    function setScope(visible) {
      scope.hidden = !visible;
      toggleScope.setAttribute('aria-expanded', String(visible));
    }

    for (const option of form.querySelectorAll('[data-option]')) {
      option.addEventListener('click', () => {
        const key = option.dataset.option;
        flags[key] = !flags[key];
        option.setAttribute('aria-pressed', String(flags[key]));
        selected = undefined;
        refresh();
      });
    }
    for (const field of [input, include, exclude]) field.addEventListener('input', () => {
      selected = undefined;
      refresh();
    });
    replace.addEventListener('input', paint);
    toggleReplace.addEventListener('click', () => {
      setReplace(replaceRow.hidden);
      (replaceRow.hidden ? input : replace).focus();
    });
    toggleScope.addEventListener('click', () => {
      setScope(scope.hidden);
      if (!scope.hidden) include.focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      results.querySelector('details[open] .ws-search-hit')?.focus();
    });
    api.onBufferChange(refreshWhenIdle);
    api.onFilesChange(refreshWhenIdle);
    function refreshWhenIdle() {
      if (!writing && input.value) refresh();
    }
    view = {
      find: () => input.focus(),
      replace: () => { setReplace(true); replace.focus(); },
      scope: () => { setScope(scope.hidden); (scope.hidden ? toggleScope : include).focus(); },
      undo: undoLast,
      canUndo: () => undoStack.length > 0,
    };
  }});

  function command(id, label, run, when) {
    api.registerCommand({id, label, when, run: () => {
      api.showActivity('search');
      run();
    }});
  }

  command('workbench.action.findInFiles', 'Search: Find in Files', () => view.find());
  command('workbench.action.replaceInFiles', 'Search: Replace in Files', () => view.replace());
  command('search.action.toggleQueryDetails', 'Search: Toggle Search Details', () => view.scope());
  command('search.action.undoReplace', 'Search: Undo Replace', () => view.undo(), () => view.canUndo());
})();
