'use strict';

const PagesText = (() => {
  const styles = {
    Body: {face: 'Georgia', size: 12.75, color: '#242422', weight: '400', italic: false, underline: false,
      align: 'left', spacing: 1.53, list: 'none', leftIndent: 0, rightIndent: 0, firstIndent: 0, before: 0, after: 0, letterCase: 'none'},
    Title: {size: 22, weight: '700', headingLevel: 1},
    Heading: {size: 16, weight: '600', headingLevel: 2}
  };
  const characters = ['face', 'size', 'color', 'weight', 'italic', 'underline'];
  const name = block => block.paragraphStyle ?? (block.headingLevel === 1 ? 'Title' : block.headingLevel ? 'Heading' : 'Body');
  const named = (source, style) => ({...styles.Body, ...styles[style], ...source.paragraphStyles?.[style]});
  const paragraph = (source, block) => ({...named(source, name(block)), ...block.style});
  const points = size => `${size * 4 / 3}px`;
  const same = (a, b) => Object.keys(a).every(key => a[key] === b[key]) && Object.keys(b).every(key => a[key] === b[key]);
  const runsOf = block => block.runs ?? [];

  function runsBetween(block, start, end, offset = 0) {
    if (start >= end) return [];
    return runsOf(block).filter(run => start < run.end && run.start < end).map(run => ({
      start: Math.max(run.start, start) + offset, end: Math.min(run.end, end) + offset, style: run.style
    }));
  }
  function saveRuns(block, runs) {
    const result = [];
    for (const run of runs) {
      if (run.start >= run.end || !Object.keys(run.style).length) continue;
      const previous = result.at(-1);
      if (previous?.end === run.start && same(previous.style, run.style)) previous.end = run.end;
      else result.push(run);
    }
    if (result.length) block.runs = result;
    else delete block.runs;
  }
  function format(block, start, end, patch) {
    const middle = [];
    let cursor = start;
    const append = (from, to, style) => {
      const next = {...style, ...patch};
      for (const key of Object.keys(patch)) if (patch[key] === undefined) delete next[key];
      middle.push({start: from, end: to, style: next});
    };
    for (const run of runsBetween(block, start, end)) {
      if (cursor < run.start) append(cursor, run.start, {});
      append(run.start, run.end, run.style);
      cursor = run.end;
    }
    if (cursor < end) append(cursor, end, {});
    saveRuns(block, [...runsBetween(block, 0, start), ...middle, ...runsBetween(block, end, block.text.length)]);
  }
  function replaceRuns(block, start, end, length, style) {
    const prior = runsBetween(block, 0, start);
    const next = runsBetween(block, end, block.text.length, start + length - end);
    const inherited = runsOf(block).find(run => start === end && start > 0
      ? run.start < start && start <= run.end : run.start <= start && start < run.end)?.style;
    const applied = style ? {...inherited, ...style} : inherited;
    if (length && applied) prior.push({start, end: start + length, style: applied});
    saveRuns(block, [...prior, ...next]);
  }
  function splitRuns(block, right, start) {
    saveRuns(right, runsBetween(block, start, block.text.length, -start));
    saveRuns(block, runsBetween(block, 0, start));
  }
  function joinRuns(left, right) {
    saveRuns(left, [...runsOf(left).map(run => ({...run})), ...runsBetween(right, 0, right.text.length, left.text.length)]);
  }
  function colorAndType(element, style) {
    const {face, size, color, weight, italic, underline} = style;
    const css = element.style;
    if (face != null) css.fontFamily = face;
    if (size != null) css.fontSize = points(size);
    if (color != null) css.color = color;
    if (weight != null) css.fontWeight = weight;
    if (italic != null) css.fontStyle = italic ? 'italic' : 'normal';
    if (underline != null) css.textDecorationLine = underline ? 'underline' : 'none';
    return element;
  }
  function span(style, content) {
    if (!style) return content;
    const element = colorAndType(document.createElement('span'), style);
    element.append(content);
    return element;
  }
  function appendRuns(element, block, start, end, source) {
    const underline = paragraph(source, block).underline;
    const append = (from, to, style) => element.append(span(underline ? {underline, ...style} : style, block.text.slice(from, to)));
    let cursor = start;
    for (const run of runsBetween(block, start, end)) {
      if (cursor < run.start) append(cursor, run.start);
      append(run.start, run.end, run.style);
      cursor = run.end;
    }
    if (cursor < end) append(cursor, end);
  }
  function uniformOverride(block) {
    const runs = runsOf(block);
    if (!runs.length || runs[0].start !== 0 || runs.at(-1).end !== block.text.length) return {};
    if (runs.some((run, i) => i && runs[i - 1].end !== run.start)) return {};
    return Object.fromEntries(Object.entries(runs[0].style).filter(([key, value]) => runs.every(run => run.style[key] === value)));
  }
  function stripRuns(block, base, keys = characters) {
    saveRuns(block, runsOf(block).map(({start, end, style}) => ({start, end, style: Object.fromEntries(
      Object.entries(style).filter(([key, value]) => !keys.includes(key) || base && base[key] !== value))})));
  }

  function inspect(target, {tab, setTab, styleName, uniform, value, change, patchParagraph, setStyle, update, revert, canUpdate, canRevert, canClear, typing, clearCharacters}) {
    const el = (tag, text = '') => Object.assign(document.createElement(tag), {textContent: text});
    const button = (id, label, action) => Object.assign(el('button', label), {type: 'button', id, onclick: action});
    const tabs = el('div');
    tabs.className = 'inspector-tabs text-tabs';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Text formatting');
    for (const name of ['Style', 'Layout', 'More']) {
      const key = name.toLowerCase();
      const control = button(`text-tab-${key}`, name, () => setTab(key));
      control.setAttribute('aria-pressed', String(tab === key));
      tabs.append(control);
    }
    target.append(tabs);
    const group = title => {
      const result = el('fieldset');
      result.className = 'text-group';
      result.append(el('legend', title));
      target.append(result);
      return result;
    };
    const row = (title, control) => {
      const result = el('label');
      result.className = 'text-row';
      result.append(el('span', title), control);
      return result;
    };
    const select = (id, current, choices, apply) => {
      const input = Object.assign(el('select'), {id});
      if (current == null) input.add(new Option('Multiple', ''));
      else if (!choices.some(([key]) => key === String(current))) input.add(new Option(String(current), current));
      for (const [key, label] of choices) input.add(new Option(label, key));
      input.value = current ?? '';
      input.onchange = () => { if (input.value) apply(input.value); };
      return input;
    };
    const field = (id, current, min, max, step, apply) => {
      const input = Object.assign(el('input'), {type: 'number', id, value: current ?? '', min, max, step, placeholder: current == null ? 'Mixed' : ''});
      input.onchange = () => {
        if (input.value && input.validity.valid) apply(input.valueAsNumber);
        else input.value = current ?? '';
      };
      input.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); input.onchange(); }
        if (event.key === 'Escape') { event.stopPropagation(); input.value = current ?? ''; }
      };
      return input;
    };
    const options = (...names) => names.map(name => [name, name]);
    if (tab === 'style') {
      const paragraph = group('Paragraph Style');
      paragraph.append(row('Style', select('paragraph-style', styleName, options(...Object.keys(styles)), setStyle)));
      if (canRevert) {
        const actions = el('div');
        actions.className = 'text-segment';
        const sync = button('paragraph-update', 'Update', update);
        sync.title = `Update every paragraph using ${styleName ?? 'the named style'}`;
        sync.disabled = !canUpdate;
        const restore = button('paragraph-revert', 'Revert', revert);
        restore.title = 'Revert paragraph overrides and formatting on the selected text';
        actions.append(sync, restore);
        paragraph.append(actions);
      }
      const font = group('Font');
      font.append(row('Family', select('paragraph-font', uniform.face, options('Georgia', 'Arial', 'Helvetica', 'Times New Roman', 'Courier New'), v => change('face', v))),
        row('Size (pt)', field('text-size', uniform.size, 6, 96, 0.25, v => change('size', v))));
      const emphasis = el('div');
      emphasis.className = 'text-segment';
      for (const [key, glyph, active, next, label] of [
        ['weight', 'B', +uniform.weight >= 600, +uniform.weight >= 600 ? '400' : '700', 'Bold'],
        ['italic', 'I', uniform.italic === true, !uniform.italic, 'Italic'],
        ['underline', 'U', uniform.underline === true, !uniform.underline, 'Underline']
      ]) {
        const control = button(`text-${label.toLowerCase()}`, glyph, () => change(key, next));
        control.setAttribute('aria-label', label);
        control.setAttribute('aria-pressed', uniform[key] == null ? 'mixed' : String(active));
        control.title = `${label} (⌘${glyph})`;
        emphasis.append(control);
      }
      const color = Object.assign(el('input'), {type: 'color', id: 'text-color', value: uniform.color ?? '#242422'});
      color.onchange = () => change('color', color.value);
      font.append(emphasis, row(uniform.color == null ? 'Color (mixed)' : 'Color', color));
      if (typing) font.append(Object.assign(el('small', 'Formatting for text you type next'), {className: 'typing-format'}));
      const align = group('Alignment');
      const buttons = el('div');
      buttons.className = 'text-segment';
      for (const [key, label, glyph] of [['left','Align Left','≡'],['center','Align Center','☰'],['right','Align Right','≡'],['justify','Justify','▤']]) {
        const control = button(`text-align-${key}`, glyph, () => patchParagraph('align', key));
        control.dataset.align = key;
        control.title = label;
        control.setAttribute('aria-label', label);
        control.setAttribute('aria-pressed', String(value.align === key));
        buttons.append(control);
      }
      align.append(buttons);
      group('Spacing').append(row('Lines', field('paragraph-spacing', value.spacing, 1, 3, 'any', v => patchParagraph('spacing', v))));
      group('Bullets & Lists').append(row('List', select('paragraph-list', value.list, [['none','None'],['bullet','Bullet'],['number','Numbered']], v => patchParagraph('list', v))));
    } else if (tab === 'layout') {
      const indent = group('Indents');
      for (const [key, label] of [['leftIndent','Left'],['rightIndent','Right'],['firstIndent','First Line']]) {
        indent.append(row(`${label} (pt)`, field(`text-${key}`, value[key], 0, 120, 1, v => patchParagraph(key, v))));
      }
      const spacing = group('Paragraph Spacing');
      for (const [key, label] of [['before','Before'],['after','After']]) {
        spacing.append(row(`${label} (pt)`, field(`text-${key}`, value[key], 0, 72, 1, v => patchParagraph(key, v))));
      }
    } else {
      const options = group('Text Options');
      options.append(row('Case', select('text-case', value.letterCase, [['none','None'],['uppercase','All Caps']], v => patchParagraph('letterCase', v))));
      const clear = button('text-clear-characters', 'Clear Character Formatting', clearCharacters);
      clear.disabled = !canClear;
      options.append(clear);
    }
  }

  function values(source, ranges, typing) {
    let first, whole;
    const compare = (part, next) => {
      for (const key in part) if (part[key] !== next[key]) part[key] = undefined;
    };
    for (const {block, start, end} of ranges) {
      const style = paragraph(source, block);
      if (whole) compare(whole, style);
      else whole = {...style};
      const check = override => {
        const current = {...style, ...override, ...typing};
        if (first) compare(first, current);
        else first = current;
      };
      if (start === end) {
        check(runsOf(block).find(run => start > 0 ? run.start < start && start <= run.end : run.start === 0)?.style);
      } else {
        let cursor = start;
        for (const run of runsBetween(block, start, end)) {
          if (cursor < run.start) check();
          check(run.style);
          cursor = run.end;
        }
        if (cursor < end) check();
      }
    }
    return {uniform: first, value: whole};
  }
  return Object.freeze({name, named, paragraph, characters, points, colorAndType, span, appendRuns, runsBetween,
    format, replaceRuns, splitRuns, joinRuns, uniformOverride, stripRuns, values, inspect});
})();
