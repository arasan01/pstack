'use strict';

const PagesLayout = (() => {
  const units = 620 / 8.5;
  const sizes = Object.freeze({letter: ['US Letter', 8.5, 11], a4: ['A4', 210 / 25.4, 297 / 25.4], legal: ['US Legal', 8.5, 14]});
  const margins = {top: 63 / units, right: 66 / units, bottom: 57 / units, left: 66 / units};
  const element = (tag, cls, text = '') => Object.assign(document.createElement(tag), {className: cls, textContent: text});
  function geometry(settings) {
    const [name, w, h] = sizes[settings.paper] ?? sizes.letter;
    const landscape = settings.orientation === 'landscape';
    const [width, height] = landscape ? [h, w] : [w, h];
    const edges = {...margins, ...(settings.margin ? {left: settings.margin / units, right: settings.margin / units} : {}), ...settings.margins};
    for (const [first, last, dimension] of [['left', 'right', width], ['top', 'bottom', height]]) {
      edges[first] = Math.min(dimension - 2, Math.max(0, edges[first]));
      edges[last] = Math.min(dimension - edges[first] - 2, Math.max(0, edges[last]));
    }
    return {name, width, height, margins: edges, orientation: landscape ? 'landscape' : 'portrait'};
  }
  function sizePaper(paper, g) {
    for (const [key, value] of Object.entries({width: g.width, height: g.height, ...g.margins})) {
      paper.style.setProperty(`--paper-${key}`, `${value * units}px`);
    }
  }
  function wrapBody(body, page) {
    if (page.wrapObjects?.length) PagesObjects.wrap(body, page.geometry, page.wrapObjects);
  }
  function frontMatter(paper, body, page) {
    const copy = (tag, cls, field) => {
      const text = element(tag, cls, page[field] ?? '');
      text.dataset.findField = field;
      return text;
    };
    if (page.header || page.kicker) {
      const head = element('header', 'paper-head');
      head.append(copy('span', '', 'header'), copy('span', '', 'kicker'));
      paper.append(head);
    }
    if (page.title && page.sectionId) body.append(copy(page.picture ? 'h1' : 'h2', '', 'title'));
    if (page.byline) body.append(copy('p', 'byline', 'byline'));
    if (page.picture) body.append(document.getElementById('window-weather-picture').content.cloneNode(true));
  }
  function styleParagraph(text, block, source, listNumber = 0, start = 0, scale = 1) {
    const style = PagesText.paragraph(source, block);
    const {underline, ...type} = style;
    PagesText.colorAndType(text, type);
    text.style.lineHeight = style.spacing;
    text.style.textAlign = style.align;
    text.style.textTransform = style.letterCase === 'uppercase' ? 'uppercase' : '';
    const points = key => PagesText.points(style[key] ?? 0);
    const indent = (key, limit) => `min(${points(key)}, ${limit}%)`;
    const listed = style.list !== 'none';
    text.style.zoom = scale === 1 ? '' : scale;
    text.style.overflowWrap = 'anywhere';
    text.style.marginLeft = indent('leftIndent', 40);
    text.style.marginRight = indent('rightIndent', 40);
    text.style.paddingTop = start ? '' : points('before');
    text.style.paddingBottom = points('after');
    text.style.textIndent = start || listed ? '' : indent('firstIndent', 40);
    if (listed) {
      text.dataset.list = start ? '' : style.list === 'number' ? `${listNumber}.` : '•';
    } else delete text.dataset.list;
  }
  function pagination(g, source) {
    const paper = element('article','paper paper-measure');
    sizePaper(paper, g);
    paper.setAttribute('aria-hidden', 'true');
    document.body.append(paper);
    let body, wrap, probe;
    function clearProbe() {
      wrap = element('div','passage-wrap');
      probe = element('p','passage');
      wrap.append(probe);
    }
    clearProbe();
    return {
      begin(page) {
        body = element('div','page-body');
        paper.replaceChildren();
        wrapBody(body, page);
        frontMatter(paper, body, page);
        paper.append(body);
      },
      measure(block, start, end, listNumber, scale) {
        probe.removeAttribute('style');
        styleParagraph(probe, block, source, listNumber, start, scale);
        probe.replaceChildren();
        PagesText.appendRuns(probe, block, start, end, source);
        if (block.text[end - 1] === '\n') probe.append(element('br',''));
        if (wrap.parentNode !== body) body.append(wrap);
        return wrap.getBoundingClientRect().bottom - paper.getBoundingClientRect().top <=
          (g.height - g.margins.bottom) * units + .5 &&
          probe.scrollWidth <= probe.clientWidth + 1;
      },
      keep() {
        const top = wrap.getBoundingClientRect().top - paper.getBoundingClientRect().top;
        clearProbe();
        return top;
      },
      end() { paper.remove(); }
    };
  }
  function control(id, title, input, unit = '') {
    const row = element('label', 'paper-field');
    input.id = id;
    row.append(element('span','',title),input);
    if (unit) row.append(element('span','',unit));
    return row;
  }
  function select(id, title, options, value, apply) {
    const input = element('select','');
    for (const [key, name] of options) input.add(new Option(name,key));
    input.value = value;
    input.onchange = () => apply(input.value);
    return control(id, title, input);
  }
  function check(id, title, checked, apply) {
    const input = element('input','');
    Object.assign(input, {type:'checkbox', checked});
    input.onchange = () => apply(input.checked);
    return control(id, title, input);
  }
  function field(id, title, value, apply, limits) {
    const input = element('input','');
    if (limits) {
      const [min,max,step] = limits;
      Object.assign(input, {type:'number', min, max, step});
    }
    input.value = value;
    input.onchange = () => {
      if ((limits && input.value === '') || !input.validity.valid) { input.value = value; return; }
      if (input.value !== String(value)) apply(limits ? input.valueAsNumber : input.value);
    };
    input.onkeydown = event => {
      if (event.key === 'Escape') { input.value = value; event.stopPropagation(); input.blur(); }
      if (event.key === 'Enter') input.blur();
    };
    return control(id, title, input, limits?.[2] === 'any' ? 'in' : '');
  }
  function action(title, run) { return Object.assign(element('button', '', title), {type:'button', onclick:run}); }
  function running(group, values, apply, section) {
    group.append(field('running-header', 'Header', values.header, value => apply('header', value)),
      field('running-footer', 'Footer', values.footer, value => apply('footer', value)),
      check('page-numbering', 'Show page numbers', values.numbered, value => apply('numbered', value)));
    if (!section) return;
    group.append(check('restart-numbering', 'Start numbering at', values.startNumber != null,
      value => apply('startNumber', value ? 1 : undefined)));
    if (values.startNumber != null) group.append(field('start-number', 'First page number', values.startNumber,
      value => apply('startNumber', value), [1,9999,1]));
  }
  function inspect(target, {model, page, selection, tab, transact, requestConversion, setTab, jumpToAnchor}) {
    const layout = model.kind === 'page-layout';
    if (!layout) {
      const tabs = element('div','inspector-tabs');
      for (const title of ['Document','Section','Bookmarks']) {
        const key = title.toLowerCase();
        const button = action(title, () => setTab(key));
        button.id = `inspect-${key}`;
        button.setAttribute('aria-pressed', String(tab === key));
        tabs.append(button);
      }
      target.append(tabs);
    }
    const group = element('fieldset','');
    target.append(group);
    if (!layout && tab === 'section') {
      const section = model.sections.find(item => item.id === page.sectionId);
      group.append(element('legend','','Headers, Footers & Numbering'));
      running(group, {...page, startNumber: section.startNumber}, (key,value) => transact(draft => {
        draft.sections.find(item => item.id === section.id)[key] = value;
      }), true);
      return;
    }
    if (!layout && tab === 'bookmarks') {
      group.append(element('legend','','Bookmarks'));
      const anchor = selection?.kind === 'text' ? {blockId: selection.blockId, start: selection.start, end: selection.end} : null;
      const title = anchor && model.blocks.find(block => block.id === anchor.blockId)?.text.slice(anchor.start, anchor.end).trim();
      const add = action('Add Bookmark', () => transact(draft => {
        (draft.bookmarks ??= []).push({id: PagesDocuments.id(), title, anchor});
      }));
      add.id = 'add-bookmark';
      add.disabled = !title;
      group.append(add);
      for (const bookmark of model.bookmarks ?? []) {
        const row = element('div','bookmark-row');
        const remove = action('×', () => transact(draft => {
          draft.bookmarks = draft.bookmarks.filter(item => item.id !== bookmark.id);
        }));
        remove.setAttribute('aria-label', `Remove bookmark ${bookmark.title}`);
        const jump = action(bookmark.title, () => jumpToAnchor(bookmark.anchor));
        jump.disabled = bookmark.anchor.start === bookmark.anchor.end;
        row.append(jump, remove);
        group.append(row);
      }
      return;
    }
    const apply = (key,value) => transact(draft => { draft.settings[key] = value; });
    const {width,height,margins,orientation} = page.geometry;
    group.append(element('legend','','Paper & Margins'),
      select('paper-size','Paper Size',Object.entries(sizes).map(([key,[name]]) => [key,name]), model.settings.paper ?? 'letter', value => apply('paper',value)),
      select('paper-orientation','Orientation',[['portrait','Portrait'],['landscape','Landscape']], orientation, value => apply('orientation',value)));
    for (const side of layout ? ['top','bottom'] : ['top','bottom','left','right']) {
      const opposite = {top:'bottom',bottom:'top',left:'right',right:'left'}[side];
      const dimension = side === 'top' || side === 'bottom' ? height : width;
      const max = Math.min(2.5, dimension - margins[opposite] - 2);
      const title = layout ? side === 'top' ? 'Header margin' : 'Footer margin' : side[0].toUpperCase() + side.slice(1);
      group.append(field(`paper-margin-${side}`, title, Number(margins[side].toFixed(2)),
        value => apply('margins', {...margins, [side]: value}), [.25,max,'any']));
    }
    if (layout) running(group, page, (key,value) => apply(key === 'footer' ? 'footerText' : key,value), false);
    group.append(check('document-body','Document Body',!layout,requestConversion));
  }
  return Object.freeze({units, sizes, geometry, sizePaper, frontMatter, wrapBody, styleParagraph, pagination, inspect});
})();
