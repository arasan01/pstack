(() => {
  const icon = (name, kind = '') => `<svg class="icon ${kind}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const escape = window.WorkspaceSource.escape;

  function mount({ project, listModified, getActiveDocument, openHistory, openDiff }) {
    const { files } = project;
    // These patches reconstruct the parents from the committed fixture, not from the editor draft.
    const history = [
      { id: '7ce018a', author: 'Maya Chen', date: 'Dec 4, 2026', message: 'Document the offline release checks', changes: [
        { file: 'offline-doc', old: '- Harbor supports iPhone and iPad.', next: '- Harbor supports iPhone and iPad. The offline guide requires iOS 18.0;\n  the Release configuration still advertises iOS 17.0.' }
      ] },
      { id: '1af42bd', author: 'Maya Chen', date: 'Dec 2, 2026', message: 'Load the local snapshot on launch', changes: [
        { file: 'saved-walks', old: '                .task { await refreshFromNetwork() }', next: '                .task { await loadSavedWalks() }', symbol: 'body' },
        { file: 'tests', old: '        #expect(saved.count == 1)', next: '        #expect(saved == [.pierLoop])', symbol: 'loadsSnapshotWithoutNetwork' }
      ] }
    ];
    let tab = 'changes';
    let selectedCommit = history[0].id;
    const expanded = new Set(['repository', 'branches']);

    function renderNavigator(container) {
      const current = getActiveDocument()?.file.id;
      const controls = `<nav class="sc-segments" aria-label="Source Control views">${['Changes', 'Repositories'].map(label => `<button type="button" data-sc-tab="${label.toLowerCase()}" aria-pressed="${tab === label.toLowerCase()}">${label}</button>`).join('')}</nav>`;
      const row = (id, label, glyph, level) => {
        const open = expanded.has(id);
        return `<button class="sc-tree" type="button" style="--level:${level}" data-sc-group="${id}" aria-expanded="${open}">${icon(open ? 'down' : 'next', 'sc-chevron')}${icon(glyph)}<span>${label}</span></button>`;
      };
      let content;
      if (tab === 'changes') {
        const modified = listModified();
        content = `<div class="nav-section-label">Working Copy · main</div>${modified.length ? modified.map(id => {
          const file = files[id];
          return `<button class="sc-file" type="button" data-sc-file="${id}" title="Compare ${escape(file.name)} with the last commit"${current === id ? ' aria-current="true"' : ''}>${icon(file.kind, file.kind)}<span>${escape(file.name)}</span><small title="Modified" aria-label="Modified">M</small></button>`;
        }).join('') : '<p class="nav-empty">No uncommitted changes.</p>'}`;
      } else {
        content = row('repository', 'Harbor', 'project', 0);
        if (expanded.has('repository')) {
          content += row('branches', 'Branches', 'branch', 1);
          if (expanded.has('branches')) content += `<button class="sc-tree sc-branch" type="button" style="--level:2" data-sc-history${current === 'history-main' ? ' aria-current="true"' : ''}>${icon('branch')}<span>main</span></button>`;
          content += row('remotes', 'Remotes', 'device', 1);
          if (expanded.has('remotes')) content += '<p class="sc-remotes">No remotes connected.</p>';
        }
      }
      container.innerHTML = `<div class="source-control">${controls}${content}</div>`;
      const section = container.firstElementChild;
      section.onclick = event => {
        const control = event.target.closest('button');
        if (!control) return;
        const data = control.dataset;
        if (data.scTab) {
          tab = data.scTab;
          renderNavigator(container);
          container.querySelector(`[data-sc-tab="${tab}"]`).focus({ preventScroll: true });
        } else if (data.scGroup) {
          if (expanded.has(data.scGroup)) expanded.delete(data.scGroup); else expanded.add(data.scGroup);
          renderNavigator(container);
          container.querySelector(`[data-sc-group="${data.scGroup}"]`).focus({ preventScroll: true });
        } else if (data.scFile) openDiff(data.scFile);
        else if ('scHistory' in data) openHistory();
      };
    }

    function renderHistory(container) {
      const commit = history.find(item => item.id === selectedCommit);
      const branch = `<div class="sc-commit-list" aria-label="Commits on main"><header>${icon('branch')}<strong>main</strong><small>Local History</small></header>${history.map(item => `<button type="button" class="sc-commit" data-commit="${item.id}"${item.id === commit.id ? ' aria-current="true"' : ''}><span><strong>${item.message}</strong><small>${item.author} · ${item.date}</small></span><code>${item.id}</code></button>`).join('')}</div>`;
      const detail = `<article class="sc-commit-details"><header><div><strong>${commit.author}</strong><small>${commit.date}</small></div><code>${commit.id}</code></header><h2>${commit.message}</h2>${commit.changes.map(({ file, old, next }) => {
        const source = files[file];
        return `<section class="sc-commit-file"><button type="button" data-commit-file="${file}" title="Compare ${escape(source.name)} at ${commit.id}">${icon(source.kind, source.kind)}<span>${escape(source.name)}</span>${icon('review')}<small>M</small></button><pre><code class="sc-removed">− ${escape(old.trimStart())}</code><code class="sc-added">+ ${escape(next.trimStart())}</code></pre></section>`;
      }).join('')}</article>`;
      container.innerHTML = `<div class="source-history">${branch}${detail}</div>`;
      container.firstElementChild.onclick = event => {
        const row = event.target.closest('button');
        if (!row) return;
        if (row.dataset.commit) {
          selectedCommit = row.dataset.commit;
          renderHistory(container);
          container.querySelector(`[data-commit="${selectedCommit}"]`).focus({ preventScroll: true });
        } else if (row.dataset.commitFile) {
          const change = commit.changes.find(item => item.file === row.dataset.commitFile);
          const after = files[change.file].text;
          openDiff(change.file, {
            before: after.replace(change.next, change.old), after,
            beforeLabel: `${commit.id}^`, afterLabel: commit.id,
            symbol: change.symbol, token: change.next.trimStart()
          });
        }
      };
    }

    return { renderNavigator, renderHistory };
  }

  window.WorkspaceSourceControl = { mount };
})();
