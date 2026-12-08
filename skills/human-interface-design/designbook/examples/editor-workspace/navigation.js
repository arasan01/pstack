(() => {
  'use strict';

  const workspace = window.editorWorkspace;
  const viewId = 'references';
  const identifier = /^[$\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u;
  const tokens = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[$\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*|\?\.|=>|[^\s]/gu;
  const declarations = new Set(['function', 'class', 'const', 'let', 'var']);
  const opens = new Set(['{', '(', '[']);
  const closes = new Set(['}', ')', ']']);

  // The fixture uses ordinary declarations and named imports, not a general JavaScript parser.
  function tokenize(text) {
    const result = [];
    let line = 1;
    let lineStart = 0;
    let offset = 0;
    const nesting = [];
    for (const match of text.matchAll(tokens)) {
      for (; offset < match.index; offset++) {
        if (text[offset] === '\n') {
          line++;
          lineStart = offset + 1;
        }
      }
      const [value] = match;
      if (value.startsWith('//') || value.startsWith('/*')) continue;
      const token = { value, line, column: offset - lineStart + 1, depth: nesting.length };
      if (opens.has(value)) nesting.push(result.length);
      if (closes.has(value)) {
        const start = nesting.pop();
        if (start !== undefined) result[start].end = result.length;
      }
      result.push(token);
    }
    return result;
  }

  function readModule(path) {
    const text = workspace.readFile(path);
    const stream = tokenize(text);
    const bindings = new Map();
    const exports = new Map();
    const imports = [];
    const importClauses = new Set();
    const shadowedNames = new Set();
    const declare = (token, binding) => {
      bindings.set(token.value, bindings.has(token.value) ? null : binding);
    };
    function recordParameters(openIndex) {
      const open = stream[openIndex];
      if (open?.value !== '(' || open.end == null) return;
      let wantsName = true;
      for (let at = openIndex + 1; at < open.end; at++) {
        const token = stream[at];
        if (token.depth !== open.depth + 1) continue;
        if (token.value === ',') wantsName = true;
        else if (wantsName && identifier.test(token.value)) {
          shadowedNames.add(token.value);
          wantsName = false;
        }
      }
    }

    for (const [index, token] of stream.entries()) {
      if (token.value === 'function') recordParameters(index + (stream[index + 1]?.value === '(' ? 1 : 2));
      if (token.value === '(' && token.end != null && stream[token.end + 1]?.value === '=>') recordParameters(index);
      if (token.value === '=>' && identifier.test(stream[index - 1]?.value ?? '')) shadowedNames.add(stream[index - 1].value);
      if (token.value === 'catch') recordParameters(index + 1);
      if (declarations.has(token.value)) {
        const name = stream[index + 1];
        if (!name || !identifier.test(name.value)) continue;
        if (token.depth !== 0) {
          shadowedNames.add(name.value);
          continue;
        }
        const binding = { path, token: name };
        declare(name, binding);
        const previous = stream[index - 1]?.value;
        if (previous === 'export' || (previous === 'async' && stream[index - 2]?.value === 'export')) {
          exports.set(name.value, binding);
        }
      } else if (token.depth === 0 && token.value === 'import') {
        const start = stream[index + 1];
        if (start?.value === '(' || start?.value === '.') continue;
        const fromIndex = start?.value === '{' ? start.end + 1 : stream.findIndex((item, at) =>
          at > index && item.line === token.line && item.value === 'from');
        const source = stream[fromIndex + 1];
        if (stream[fromIndex]?.value !== 'from' || !source || !/^['"]/.test(source.value)) continue;
        for (let at = index; at <= fromIndex + 1; at++) importClauses.add(stream[at]);
        if (start.value !== '{') continue;
        const specifier = source.value.slice(1, -1);
        for (let at = index + 2; at < start.end;) {
          const imported = stream[at++];
          const local = stream[at]?.value === 'as' ? stream[at += 1] : imported;
          if (local !== imported) at++;
          if (!local || !identifier.test(imported.value) || !identifier.test(local.value)) break;
          imports.push({ imported, local, specifier });
          if (stream[at]?.value !== ',') break;
          at++;
        }
      }
    }
    return { path, text, stream, bindings, exports, imports, importClauses, shadowedNames, declare };
  }

  function relativePath(source, specifier) {
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null;
    const segments = source.split('/').slice(0, -1);
    for (const segment of specifier.split('/')) {
      if (segment === '..') {
        if (!segments.length) return null;
        segments.pop();
      } else if (segment !== '.') segments.push(segment);
    }
    return segments.join('/');
  }

  function snapshot() {
    const modules = new Map(workspace.files().filter(path => path.endsWith('.js')).map(path => [path, readModule(path)]));
    for (const module of modules.values()) {
      for (const item of module.imports) {
        const target = modules.get(relativePath(module.path, item.specifier));
        const binding = target?.exports.get(item.imported.value);
        const exported = binding && target.bindings.get(item.imported.value) === binding;
        module.declare(item.local, exported ? binding : null);
      }
    }
    return modules;
  }

  function bindingAt(module, index) {
    const token = module.stream[index];
    if (!token || !identifier.test(token.value)) return null;
    for (const item of module.imports) {
      if (item.imported === token || item.local === token) return module.bindings.get(item.local.value);
    }
    if (module.importClauses.has(token)) return null;
    const binding = module.bindings.get(token.value);
    if (!binding || binding.token === token) return binding;
    if (module.shadowedNames.has(token.value)) return null;
    if (['.', '?.'].includes(module.stream[index - 1]?.value) || module.stream[index + 1]?.value === ':') return null;
    return binding;
  }

  function tokenIndex(module, { line, column }) {
    let trailing = -1;
    for (const [index, token] of module.stream.entries()) {
      if (token.line > line || (token.line === line && token.column > column)) break;
      if (token.line !== line || !identifier.test(token.value)) continue;
      const end = token.column + token.value.length;
      if (column < end) return index;
      if (column === end) trailing = index;
    }
    return trailing;
  }

  function resolve() {
    const origin = workspace.getActiveLocation();
    if (!origin?.path.endsWith('.js')) return { error: 'Place the cursor on a JavaScript symbol in Wayline.' };
    const modules = snapshot();
    const module = modules.get(origin.path);
    if (!module) return { error: `${origin.path} is no longer in the workspace.` };
    const index = tokenIndex(module, origin);
    const symbol = module.stream[index]?.value;
    const binding = bindingAt(module, index);
    if (!binding) return { error: symbol ? `No local definition found for “${symbol}”.` : 'Place the cursor on a local symbol.' };
    return { origin, modules, binding, symbol: binding.token.value };
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function button(text, run) {
    const control = node('button', null, text);
    control.type = 'button';
    control.addEventListener('click', run);
    return control;
  }

  const notice = node('div', 'ew-navigation-notice');
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  document.querySelector('#workbench').append(notice);
  let noticeTimer;
  function indicate(message) {
    clearTimeout(noticeTimer);
    notice.hidden = !message;
    notice.textContent = message;
    if (message) noticeTimer = setTimeout(() => { notice.hidden = true; }, 4000);
  }

  function goToDefinition() {
    const result = resolve();
    indicate(result.error ?? '');
    if (result.error) return;
    const { path, token } = result.binding;
    workspace.jump(path, token.line, token.column);
  }

  let render;
  let resultState;
  function findReferences() {
    const result = resolve();
    if (result.error) {
      indicate(result.error);
      return;
    }
    indicate('');
    const { origin, modules, binding, symbol } = result;
    const groups = [];
    for (const module of modules.values()) {
      const locations = [];
      for (const [index, token] of module.stream.entries()) {
        if (bindingAt(module, index) === binding &&
            !module.imports.some(item => item.local === token && item.imported !== token)) locations.push(token);
      }
      if (locations.length) groups.push({ path: module.path, text: module.text, lines: module.text.split('\n'), locations });
    }
    resultState = { origin, originText: modules.get(origin.path).text, symbol, groups };
    workspace.showPanel(viewId);
    render();
  }

  function mount(host, toolbar) {
    const view = node('section', 'ew-navigation');
    view.setAttribute('aria-label', 'Reference Results');
    const heading = node('h2', 'ew-navigation-heading');
    const detail = node('p', 'ew-navigation-note');
    detail.setAttribute('role', 'status');
    const body = node('div', 'ew-navigation-body');
    const tree = node('div', 'ew-navigation-tree');
    tree.setAttribute('aria-label', 'Reference files');
    const preview = node('div', 'ew-navigation-preview');
    preview.setAttribute('aria-label', 'Reference preview');
    let selected;
    const open = button('Open Reference', openReference);
    const back = button('Return to Origin', () => {
      const { origin, originText } = resultState;
      const text = workspace.readFile(origin.path);
      if (text !== originText) {
        detail.textContent = text === undefined ? `${origin.path} is no longer in the workspace.`
          : `${origin.path} changed after this search. Re-run references from the editor.`;
        return;
      }
      detail.textContent = '';
      workspace.jump(origin.path, origin.line, origin.column);
    });
    open.className = back.className = 'text-button';
    toolbar.append(open, back);
    body.append(tree, preview);
    view.append(heading, detail, body);
    host.replaceChildren(view);

    function openReference() {
      const { group, token } = selected;
      const text = workspace.readFile(group.path);
      if (text !== group.text) {
        detail.textContent = text === undefined ? `${group.path} is no longer in the workspace.`
          : `${group.path} changed after the search. Re-run references for current locations.`;
        return;
      }
      detail.textContent = '';
      workspace.jump(group.path, token.line, token.column);
    }

    function select(group, token, control) {
      detail.textContent = '';
      selected?.control.removeAttribute('aria-current');
      selected = { group, token, control };
      control.setAttribute('aria-current', 'true');
      const title = node('h3', null, `${group.path}:${token.line}:${token.column}`);
      const code = node('div', 'ew-navigation-code');
      for (let line = Math.max(1, token.line - 2); line <= Math.min(group.lines.length, token.line + 2); line++) {
        const row = node('div');
        const value = node('code');
        const text = group.lines[line - 1];
        if (line === token.line) {
          row.className = 'ew-navigation-hit';
          const offset = token.column - 1;
          value.append(text.slice(0, offset), node('mark', null, token.value), text.slice(offset + token.value.length));
        } else value.textContent = text;
        const label = node('span', null, line);
        label.setAttribute('aria-hidden', 'true');
        row.append(label, value);
        code.append(row);
      }
      preview.replaceChildren(title, code);
    }

    render = () => {
      heading.textContent = 'References';
      open.hidden = back.hidden = !resultState;
      body.hidden = !resultState;
      detail.textContent = 'Place the cursor on a local symbol and choose Find All References.';
      if (!resultState) return;
      const { groups, symbol } = resultState;
      const count = groups.reduce((total, group) => total + group.locations.length, 0);
      heading.textContent = `${count} ${count === 1 ? 'reference' : 'references'} to ${symbol}`;
      detail.textContent = '';
      tree.replaceChildren();
      preview.replaceChildren();
      selected = null;
      let first;
      for (const group of groups) {
        const section = node('details');
        section.open = true;
        const summary = node('summary', null, group.path);
        summary.append(node('span', null, group.locations.length));
        section.append(summary);
        for (const token of group.locations) {
          const control = button(null, () => select(group, token, control));
          control.className = 'ew-navigation-location';
          control.append(node('span', null, `${token.line}:${token.column}`), node('code', null, group.lines[token.line - 1].trim()));
          control.addEventListener('dblclick', openReference);
          control.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              select(group, token, control);
              openReference();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              const visible = [...tree.querySelectorAll('details[open] .ew-navigation-location')];
              const next = visible[visible.indexOf(control) + (event.key === 'ArrowDown' ? 1 : -1)];
              if (next) {
                event.preventDefault();
                next.focus();
                next.click();
              }
            }
          });
          section.append(control);
          first ??= control;
        }
        tree.append(section);
      }
      open.disabled = !first;
      first?.click();
      first?.focus({ preventScroll: true });
    };
    render();
  }

  workspace.registerPanel({ id: viewId, label: 'References', mount });
  workspace.registerCommand({ id: 'navigation.definition', label: 'Go to Definition', shortcut: 'F12', run: goToDefinition });
  workspace.registerCommand({ id: 'navigation.references', label: 'Find All References', shortcut: '⇧F12', run: findReferences });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.key !== 'F12' || event.metaKey || event.ctrlKey || event.altKey ||
        !event.target.closest?.('.code-input')) return;
    event.preventDefault();
    if (event.shiftKey) findReferences();
    else goToDefinition();
  });
})();
