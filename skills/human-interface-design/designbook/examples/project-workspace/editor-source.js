(() => {
  const escape = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
  const keywords = new Set('actor any as async await break case catch class do else enum extension false for func guard if import in init let nil nonisolated private public return self some static struct switch throws throw true try var where'.split(' '));
  const swiftLex = /\/\/.*|"(?:\\.|[^"\\])*"|[@#][\w]+|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g;
  const lineHeight = 21;
  const pad = 10;

  function symbolList(file, text) {
    if (!file) return [];
    const symbols = [];
    let offset = 0;
    for (const line of text.split('\n')) {
      let name, kind, start;
      if (file.kind === 'swift') {
        const decl = /^( {0,4})(?:(?:@\w+|private|public|static|nonisolated) )*(struct|class|actor|enum|extension|func|var|let) (\w+)/.exec(line);
        const preview = /^#Preview\("([^"]+)"\)/.exec(line);
        if (decl) {
          name = decl[3];
          kind = ['struct', 'class', 'actor', 'enum', 'extension'].includes(decl[2]) ? 'T' : decl[2] === 'func' ? 'M' : 'P';
          start = decl[0].length - name.length;
        } else if (preview) {
          name = preview[1]; kind = 'V'; start = preview[0].indexOf(name);
        }
      } else {
        const config = /^([A-Z][A-Z0-9_]+)\s*=/.exec(line);
        const heading = /^#+\s+(.+)/.exec(line);
        if (file.kind === 'config' && config) [name, kind, start] = [config[1], 'K', 0];
        if (file.kind === 'file' && heading) [name, kind, start] = [heading[1], 'H', heading[0].indexOf(heading[1])];
      }
      if (name) symbols.push({ name, kind, start: offset + start });
      offset += line.length + 1;
    }
    return symbols;
  }

  function pointAt(text, offset) {
    const before = text.slice(0, offset);
    return { line: before.split('\n').length, col: offset - before.lastIndexOf('\n') };
  }

  function offsetAt(text, line, column = 1) {
    const rows = text.split('\n');
    const index = Math.max(0, Math.min(line - 1, rows.length - 1));
    return rows.slice(0, index).reduce((offset, row) => offset + row.length + 1, 0) + Math.min(column - 1, rows[index].length);
  }

  function paintLine(text, kind, start, match) {
    const tokens = [];
    if (kind === 'swift') {
      for (const token of text.matchAll(swiftLex)) {
        const word = token[0];
        const color = word.startsWith('//') ? 'comment' : word[0] === '"' ? 'string' :
          keywords.has(word) ? 'keyword' : /\d/.test(word[0]) ? 'number' : /[@#]/.test(word[0]) ? 'attribute' :
            /[A-Z]/.test(word[0]) ? 'type' : /^\w+\s*\(/.test(text.slice(token.index)) ? 'call' : '';
        if (color) tokens.push({ begin: token.index, end: token.index + word.length, color });
      }
    } else if (kind === 'config') {
      const key = /^\w+(?=\s*=)/.exec(text);
      if (text.startsWith('//')) tokens.push({ begin: 0, end: text.length, color: 'comment' });
      else if (key) tokens.push({ begin: 0, end: key[0].length, color: 'type' });
    } else if (kind === 'file' && /^#+\s/.test(text)) {
      tokens.push({ begin: 0, end: text.length, color: 'keyword' });
    }
    const format = (begin, end) => {
      if (!match || match.start >= start + end || match.end <= start + begin) return escape(text.slice(begin, end));
      const first = Math.max(begin, match.start - start);
      const last = Math.min(end, match.end - start);
      return `${escape(text.slice(begin, first))}<mark>${escape(text.slice(first, last))}</mark>${escape(text.slice(last, end))}`;
    };
    let cursor = 0;
    let output = '';
    for (const token of tokens) {
      output += `${format(cursor, token.begin)}<span class="syntax-${token.color}">${format(token.begin, token.end)}</span>`;
      cursor = token.end;
    }
    return output + format(cursor, text.length);
  }

  function createSource(parts, { onEdit, onMove }) {
    const input = parts['source-input'];
    const highlight = parts.highlight;
    const gutter = parts['line-numbers'];
    let file, mark, activeLine;

    function syncScroll() {
      highlight.style.transform = `translate(${-input.scrollLeft}px, ${-input.scrollTop}px)`;
      gutter.style.transform = `translateY(${-input.scrollTop}px)`;
    }

    function activeRow() {
      const line = pointAt(input.value, input.selectionEnd).line - 1;
      if (line === activeLine) return;
      for (const parent of [gutter, highlight]) {
        parent.children[activeLine]?.classList.remove('current-line');
        parent.children[line]?.classList.add('current-line');
      }
      activeLine = line;
    }

    function draw() {
      const rows = input.value.split('\n');
      let offset = 0;
      highlight.innerHTML = rows.map(line => {
        const html = paintLine(line, file.kind, offset, mark);
        offset += line.length + 1;
        return `<span class="code-line">${html || ' '}</span>`;
      }).join('');
      gutter.innerHTML = rows.map((_, i) => `<div class="gutter-line"><span aria-hidden="true">${i + 1}</span></div>`).join('');
      activeLine = undefined;
      activeRow();
      syncScroll();
    }

    function setTests(tests) {
      for (const control of gutter.querySelectorAll('[data-test]')) control.remove();
      if (!tests?.length) return;
      const symbols = symbolList(file, input.value);
      for (const { symbol, name, status } of tests) {
        const item = symbols.find(entry => entry.name === symbol);
        if (!item) continue;
        const row = gutter.children[pointAt(input.value, item.start).line - 1];
        const label = `Run ${name} (${status})`;
        const test = document.createElement('button');
        test.type = 'button';
        test.className = `gutter-test test-${status}`;
        test.dataset.test = symbol;
        test.title = label;
        test.setAttribute('aria-label', label);
        test.textContent = status === 'passed' ? '✓' : status === 'failed' ? '×' : '◇';
        test.disabled = ['building', 'testing'].includes(status);
        row.prepend(test);
      }
    }

    input.addEventListener('scroll', () => { syncScroll(); onMove(); });
    for (const name of ['select', 'keyup', 'pointerup', 'focus']) {
      input.addEventListener(name, () => { if (file) { activeRow(); onMove(); } });
    }
    input.addEventListener('input', () => {
      mark = null;
      draw();
      onEdit(input.value);
    });

    function show(nextFile, text, location, reveal) {
      file = nextFile;
      mark = location.match;
      input.setAttribute('aria-label', `${file.name} source editor`);
      if (input.value !== text) input.value = text;
      input.setSelectionRange(location.start, location.end, location.direction || 'none');
      draw();
      if (reveal) {
        const point = pointAt(text, location.start);
        const lineTop = pad + (point.line - 1) * lineHeight;
        const hasRoom = input.clientHeight > 0;
        location.top = hasRoom && (lineTop < input.scrollTop || lineTop + lineHeight > input.scrollTop + input.clientHeight)
          ? Math.max(0, lineTop - lineHeight * 4) : (hasRoom ? input.scrollTop : Math.max(0, lineTop - lineHeight * 4));
        const metrics = getComputedStyle(input);
        const width = parseFloat(metrics.fontSize) * .602;
        const left = (point.col - 1) * width;
        location.left = input.clientWidth > 0 && left > input.clientWidth - 55 ? Math.max(0, left - 80) : 0;
      }
      input.scrollTop = location.top;
      input.scrollLeft = location.left;
      syncScroll();
    }

    function capture() {
      return { start: input.selectionStart, end: input.selectionEnd, direction: input.selectionDirection, top: input.scrollTop, left: input.scrollLeft, match: mark };
    }
    function focus() {
      const top = input.scrollTop, left = input.scrollLeft;
      input.focus({ preventScroll: true });
      input.scrollTop = top;
      input.scrollLeft = left;
      syncScroll();
    }

    return { show, capture, setTests, focus };
  }

  window.WorkspaceSource = { createSource, symbolList, pointAt, offsetAt, escape };
})();
