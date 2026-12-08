(() => {
  'use strict';

  const recentLimit = 10;
  const cacheKey = `fl-study:recent:v1:${location.pathname}`;
  const cacheCharacters = 750_000;
  const folderIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4h5l1.5 2h6.5v7h-13z"/></svg>';

  function readCopies() {
    try {
      const saved = localStorage.getItem(cacheKey);
      if (!saved || saved.length > cacheCharacters) return [];
      const entries = JSON.parse(saved);
      if (!Array.isArray(entries)) return [];
      return entries.slice(0, recentLimit).filter(copy => copy && Number.isSafeInteger(copy.id)
        && typeof copy.name === 'string' && typeof copy.fileName === 'string' && typeof copy.text === 'string');
    } catch {
      return [];
    }
  }

  function storeCopies(copies) {
    try {
      let remaining = cacheCharacters - 2;
      const entries = [];
      for (const copy of copies) {
        if (copy.text.length >= remaining) continue;
        const encoded = JSON.stringify(copy);
        if (encoded.length + 1 > remaining) continue;
        entries.push(encoded);
        remaining -= encoded.length + 1;
      }
      if (entries.length) localStorage.setItem(cacheKey, `[${entries.join(',')}]`);
      else localStorage.removeItem(cacheKey);
      return true;
    } catch {
      try { localStorage.removeItem(cacheKey); } catch { /* Session history stays available. */ }
      return false;
    }
  }

  window.createProjectFiles = (root, { chooseFile, openCopy }) => {
    const copies = readCopies();
    let nextId = Math.max(0, ...copies.map(copy => copy.id));
    let persistent = storeCopies(copies);
    root.classList.add('project-files');
    root.setAttribute('aria-labelledby', 'project-files-title');
    root.setAttribute('aria-describedby', 'project-files-storage');
    root.innerHTML = `
      <header class="project-files-caption">
        ${folderIcon}
        <strong id="project-files-title">Open project</strong>
        <button type="button" class="project-files-close" aria-label="Close Open project">×</button>
      </header>
      <form class="project-files-form" method="dialog">
        <div class="project-files-local">
          <button type="button" class="project-files-browse" autofocus>${folderIcon} Browse local files…</button>
          <span>FL study project (.fl-study.json)</span>
        </div>
        <fieldset class="project-files-recent">
          <legend>Recent projects</legend>
          <div class="project-files-rows"></div>
        </fieldset>
        <p id="project-files-storage"></p>
        <div class="project-files-actions">
          <button type="button" class="project-files-clear" title="Remove cached copies only; files on disk are not affected">Clear Recent</button>
          <button type="button" class="project-files-cancel">Cancel</button>
          <button type="submit">Open</button>
        </div>
      </form>`;

    const form = root.querySelector('form');
    const rows = root.querySelector('.project-files-rows');
    const browse = root.querySelector('.project-files-browse');
    const notice = root.querySelector('#project-files-storage');
    const clear = root.querySelector('.project-files-clear');

    function browseFiles() {
      root.close();
      chooseFile();
    }

    browse.addEventListener('click', browseFiles);
    for (const control of root.querySelectorAll('.project-files-close, .project-files-cancel')) {
      control.addEventListener('click', () => root.close());
    }
    clear.addEventListener('click', () => {
      copies.length = 0;
      persistent = storeCopies(copies);
      render();
      browse.focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const selected = rows.querySelector('input:checked');
      if (selected) openRecent(Number(selected.value));
      else browseFiles();
    });

    function remember({ name, fileName, text }) {
      const previous = copies.findIndex(copy => copy.fileName === fileName && copy.name === name);
      const id = previous < 0 ? ++nextId : copies.splice(previous, 1)[0].id;
      copies.unshift({ id, name, fileName, text });
      if (copies.length > recentLimit) copies.pop();
      persistent = storeCopies(copies);
    }

    function recent() {
      return Object.freeze(copies.map(({ id, name, fileName }) => Object.freeze({ id, name, fileName })));
    }

    function openRecent(id) {
      const copy = copies.find(copy => copy.id === id);
      if (!copy) return;
      if (root.open) root.close();
      return openCopy(copy.text, copy.fileName);
    }

    function render() {
      rows.replaceChildren();
      notice.textContent = persistent
        ? 'Recent entries are browser copies, not links to files on disk. Copies that exceed the storage limit are kept only for this session.'
        : 'Browser storage is unavailable. Recent copies are kept only for this session.';
      clear.hidden = copies.length === 0;
      if (!copies.length) {
        const empty = document.createElement('p');
        empty.textContent = 'No saved or opened project copies yet.';
        rows.append(empty);
      }
      for (const [index, copy] of copies.entries()) {
        const row = document.createElement('label');
        row.className = 'project-files-row';
        const choice = document.createElement('input');
        choice.type = 'radio';
        choice.name = 'recent';
        choice.value = copy.id;
        const number = document.createElement('span');
        number.className = 'project-files-number';
        number.setAttribute('aria-hidden', 'true');
        number.textContent = (index + 1) % recentLimit;
        const title = document.createElement('span');
        title.className = 'project-files-name';
        title.textContent = copy.name;
        const file = document.createElement('span');
        file.className = 'project-files-filename';
        file.textContent = copy.fileName;
        row.title = copy.fileName;
        row.append(choice, number, title, file);
        row.addEventListener('dblclick', () => openRecent(copy.id));
        rows.append(row);
      }
    }

    function show() {
      if (root.open) return;
      render();
      root.showModal();
    }

    return { show, remember, recent, openRecent };
  };
})();
