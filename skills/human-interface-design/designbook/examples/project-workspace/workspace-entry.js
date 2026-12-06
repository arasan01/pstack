(() => {
  const swiftUI = [
    ['ScratchApp.swift', `import SwiftUI

@main
struct ScratchApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
`],
    ['ContentView.swift', `import SwiftUI

struct ContentView: View {
    var body: some View {
        Text("Hello, world!")
            .padding()
    }
}

#Preview {
    ContentView()
}
`]
  ];
  const commandSource = `import Foundation

let name = CommandLine.arguments.dropFirst().first ?? "world"
print("Hello, \\(name)!")
`;
  const packageFiles = kind => {
    const executable = kind === 'executable';
    const product = executable ? 'executable' : 'library';
    const target = executable ? 'executableTarget' : 'target';
    return [
      ['Package.swift', `// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "ScratchKit",
    products: [.${product}(name: "ScratchKit", targets: ["ScratchKit"])],
    targets: [.${target}(name: "ScratchKit")]
)
`],
      [executable ? 'Sources/ScratchKit/main.swift' : 'Sources/ScratchKit/Greeting.swift', executable ? commandSource : `public struct Greeting {
    public static func message(for name: String) -> String {
        "Hello, \\(name)!"
    }
}
`]
    ];
  };
  const templates = {
    app: { label: 'App', description: 'A SwiftUI application with a window and a preview.', group: 'Application', platforms: ['Multiplatform', 'iOS', 'macOS'], icon: 'app', files: () => swiftUI },
    command: { label: 'Command Line Tool', description: 'A Swift program for the macOS terminal.', group: 'Application', platforms: ['macOS'], icon: 'terminal', files: () => [['main.swift', commandSource]] },
    package: { label: 'Package', description: 'A Swift package with a library or executable product.', group: 'Framework & Library', platforms: ['Multiplatform', 'macOS'], icon: 'package', files: packageFiles },
    playground: { label: 'Playground', description: 'A standalone Swift file with a Playground macro.', group: 'Application', platforms: ['Multiplatform', 'iOS', 'macOS'], icon: 'playground', files: () => [['Playground.swift', `import Playgrounds

#Playground {
    let route = ["Ferry Pier", "Lighthouse", "Harbor Steps"]
    route.joined(separator: " → ")
}
`]] }
  };
  const shortcuts = [...Object.keys(templates), 'templates'];
  const paths = {
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    down: '<path d="m5 8 5 5 5-5"/>',
    project: '<path d="M5 2h7l4 4v11H5zM12 2v5h4M8 13l5-3m-5-1 5 4"/>',
    app: '<rect x="2" y="2" width="16" height="16" rx="4"/><path d="m6 14 4-8 4 8m-8-3h8"/>',
    terminal: '<rect x="2" y="3" width="16" height="14" rx="3"/><path d="m5.5 7 3 3-3 3m5.5 0h3.5"/>',
    package: '<path d="m2 6 8-4 8 4v8l-8 4-8-4zm0 0 8 4 8-4m-8 4v8M6 4l8 4"/>',
    playground: '<rect x="2" y="2" width="16" height="16" rx="4"/><path d="m8 6 5 4-5 4z"/>',
    file: '<path d="M5 2h7l3 4v11H5zm7 0v4h3M8 10h4m-4 3h4"/>',
    folder: '<path d="M2 5h6l2 2h8v9H2z"/>'
  };
  const icon = key => `<svg class="we-icon" aria-hidden="true" viewBox="0 0 20 20">${paths[key]}</svg>`;
  const badge = `<svg class="we-badge" aria-hidden="true" viewBox="0 0 84 84">
    <defs><linearGradient id="we-gradient" x2=".3" y2="1"><stop stop-color="#5bd4f5"/><stop offset="1" stop-color="#205bdb"/></linearGradient></defs>
    <rect x="1" y="1" width="82" height="82" rx="19" fill="url(#we-gradient)" stroke="#5fa9ed"/>
    <path d="M2 23h80M2 42h80M2 61h80M23 2v80M42 2v80M61 2v80" stroke="#eaf6ff" opacity=".19"/>
    <path d="m18 67 35-37 6 5-34 38q-4 4-7-1-2-2 0-5Z" fill="#1c2b3d" stroke="#101b29"/>
    <path d="m57 22-4-3c-5-4-9-4-15-4 10 3 14 9 12 15l9 7 5-4 6 4 6-7-7-6-5 3-3-4Z" fill="#435a70" stroke="#1a2b42" stroke-width="2"/>
    <path d="m20 68 34-35" stroke="#b7d0e5" stroke-width="1.4" opacity=".55"/>
  </svg>`;
  const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  let nextMount = 0;

  function mount(host, { project, openHarbor, openDocument }) {
    const dialog = document.createElement('dialog');
    const heading = `welcome-heading-${++nextMount}`;
    dialog.className = 'we-window';
    dialog.setAttribute('aria-labelledby', heading);
    host.append(dialog);

    const drafts = new Map();
    let newest = 0;
    let page = 'welcome';
    let draft = null;
    let opener = null;
    let menu = false;
    let platform = 'Multiplatform';
    let filter = '';
    let template = 'app';
    let packageBack = 'welcome';
    const nameOf = item => item.name || item.untitled;
    const harbor = project.files.project;
    const labelOf = id => id === 'templates' ? 'Choose Template…' : templates[id].label + (id === 'package' ? '…' : '');
    const button = (label, action, attrs = '') => `<button type="button" data-entry="${action}" ${attrs}>${label}</button>`;
    const cancel = action => button('Cancel', action);
    const primary = (label, action, attrs = '') => button(label, action, `class="we-primary" ${attrs}`);
    const title = text => `<h1 id="${heading}">${escape(text)}</h1>`;
    const footer = (left, right) => `<footer class="we-footer"><div>${left}</div><div>${right}</div></footer>`;

    function welcome() {
      const starter = shortcuts.map(id => button(labelOf(id), `start:${id}`, `role="menuitem" tabindex="-1"`)).join('');
      const rows = Array.from(drafts.values()).reverse().map(item => button(`${icon(templates[item.type].icon)}<span><strong>${escape(nameOf(item))}</strong><small>${escape(item.detail)} · Session draft</small></span>`, `draft:${item.id}`, 'class="we-recent"'));
      return `${button(icon('close'), 'close', 'class="we-close" aria-label="Close Welcome"')}
        <header class="we-brand">${badge}${title('Xcode')}<p>Version 27.2 · Workspace study</p></header>
        <div class="we-welcome-actions">
          ${button('Open…', 'open')}${button('Clone…', 'clone')}
          <div class="we-dropdown">
            ${button(`New Project ${icon('down')}`, 'menu', `aria-haspopup="menu" aria-expanded="${menu}"`)}
            <div class="we-menu" role="menu" aria-label="New Project"${menu ? '' : ' hidden'}>${starter}</div>
          </div>
        </div>
        <section class="we-recents" aria-label="Recent Projects">
          ${button(`${icon('project')}<span><strong>${escape(harbor.name)}</strong><small>Workspace / Harbor.xcodeproj</small></span>`, 'harbor', 'class="we-recent we-harbor"')}
          ${rows.join('')}
        </section>`;
    }

    function openLocal() {
      return `<header class="we-heading">${title('Open a Project')}</header><p class="we-copy">Choose a project available in this workspace.</p>
        <div class="we-local-row">${icon('folder')}<span><strong>${escape(harbor.name)}.xcodeproj</strong><small>Local workspace</small></span></div>
        ${footer(cancel('welcome'), primary('Open', 'harbor'))}`;
    }

    function clone() {
      return `<header class="we-heading">${title('Clone a Repository')}</header><div class="we-copy"><p>Remote repositories aren’t available in this local preview. No connection will be made.</p><p>You can open the Harbor project already in the workspace.</p></div>${footer(cancel('welcome'), primary('Open Local Project…', 'open'))}`;
    }

    function matches() {
      const query = filter.trim().toLowerCase();
      return Object.entries(templates).filter(([, item]) => item.platforms.includes(platform) && `${item.label} ${item.description}`.toLowerCase().includes(query));
    }

    function templateTiles() {
      const available = matches();
      const groups = new Map();
      for (const [id, item] of available) {
        if (!groups.has(item.group)) groups.set(item.group, []);
        groups.get(item.group).push(button(`${icon(item.icon)}<span>${item.label}</span>`, `template:${id}`, `class="we-tile" aria-pressed="${template === id}" title="${item.description}"`));
      }
      return [...groups].map(([group, items]) => `<h2>${escape(group)}</h2><div class="we-tiles">${items.join('')}</div>`).join('') || '<p class="we-empty">No matching templates.</p>';
    }

    function templateStatus() {
      return matches().some(([id]) => id === template) ? templates[template].description : 'Choose a template to continue.';
    }

    function chooser() {
      const chips = ['Multiplatform', 'iOS', 'macOS'].map(value => button(value, `platform:${value}`, `aria-pressed="${platform === value}"`)).join('');
      return `<header class="we-heading">${title('Choose a template for your new project:')}</header>
        <div class="we-filterbar"><div role="group" aria-label="Platform" class="we-platforms">${chips}</div><input type="search" aria-label="Filter templates" placeholder="Filter" value="${escape(filter)}" data-template-filter></div>
        <div class="we-catalog">${templateTiles()}</div><p class="we-template-status" role="status">${templateStatus()}</p>
        ${footer(cancel('welcome'), primary('Next', 'template-next', matches().some(([id]) => id === template) ? '' : 'disabled'))}`;
    }

    function packageOptions() {
      return `<header class="we-heading">${title('New Swift Package')}</header><form class="we-package-form" data-entry-form="package">
        <label><span>Product Type</span><select name="kind"><option value="library">Library</option><option value="executable">Executable</option></select></label>
        <p>Package.swift and the source file will open as a new untitled draft.</p>
        ${footer(cancel('package-back'), '<button type="submit" class="we-primary">Create</button>')}
      </form>`;
    }

    function editor() {
      const file = draft.files[draft.selected];
      const files = draft.files.map(([name], index) => button(`${icon('file')}<span>${escape(name)}</span>`, `file:${index}`, `title="${escape(name)}"${draft.selected === index ? ' aria-current="true"' : ''}`)).join('');
      return `<header class="we-draft-toolbar">${button(icon('close'), 'close-draft', 'class="we-close-draft" aria-label="Close Draft"')}<div>${title(nameOf(draft))}<p>${escape(draft.detail)} · Local Draft</p></div>${primary(draft.name ? 'Rename…' : 'Save Project…', 'name')}</header>
        <div class="we-draft-body"><nav class="we-files" aria-label="Draft files">${files}</nav>
          <div class="we-editor"><div class="we-file-name">${icon('file')}${escape(file[0])}</div><textarea aria-label="${escape(file[0])} source" data-draft-text wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>
        </div>${footer(button('Discard Draft…', 'discard', 'class="we-destructive"'), button('Back to Welcome', 'welcome'))}`;
    }

    function naming() {
      return `<header class="we-heading">${title(draft.name ? 'Rename Project' : 'Save Project')}</header>
        <form class="we-name-form" data-entry-form="name"><label><span>Save As:</span><input name="name" aria-describedby="${heading}-error" required maxlength="48" autocomplete="off" spellcheck="false" value="${escape(draft.name || draft.untitled)}"></label>
          <p class="we-form-error" id="${heading}-error" role="status"></p><p>The name and source edits are kept in this session. No files are written to disk.</p>
          ${footer(cancel('editor'), '<button type="submit" class="we-primary">Save</button>')}
        </form>`;
    }

    function discard() {
      return `<header class="we-heading">${title(`Discard “${nameOf(draft)}”?`)}</header><p class="we-copy">This removes the draft and all its edits from Recent Projects. The Harbor workspace is unchanged.</p>${footer(cancel('editor'), button('Discard', 'confirm-discard', 'class="we-danger"'))}`;
    }

    function paint(focus) {
      dialog.dataset.page = page;
      dialog.innerHTML = ({ welcome, open: openLocal, clone, templates: chooser, package: packageOptions, editor, name: naming, discard })[page]();
      const source = dialog.querySelector('[data-draft-text]');
      if (source) source.value = draft.files[draft.selected][1];
      if (!dialog.open) dialog.showModal();
      const key = focus ?? ({ welcome: '[data-entry="harbor"]', open: '[data-entry="harbor"]', clone: '[data-entry="open"]', templates: '.we-tile[aria-pressed="true"], [data-template-filter]', package: 'select', editor: '[data-draft-text]', name: 'input[name="name"]', discard: '[data-entry="editor"]' })[page];
      const target = dialog.querySelector(key);
      target?.focus({ preventScroll: true });
      if (page === 'name') target?.select();
    }

    const move = (next, focus) => { page = next; menu = false; paint(focus); };
    const close = () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    };
    const rememberFocus = trigger => { if (!dialog.open) opener = trigger ?? document.activeElement; };

    function create(type, packageKind) {
      const id = ++newest;
      const spec = templates[type];
      const typeLabel = type === 'package' ? `Swift Package · ${packageKind === 'executable' ? 'Executable' : 'Library'}` : spec.label;
      const detail = page === 'templates' && type === 'app' ? `${typeLabel} · ${platform}` : typeLabel;
      draft = { id, type, name: '', untitled: id === 1 ? 'Untitled' : `Untitled ${id}`, detail, files: spec.files(packageKind).map(([name, source]) => [name, source]), selected: 0 };
      drafts.set(id, draft);
      move('editor');
    }

    function start(type) {
      if (type === 'templates') {
        platform = 'Multiplatform';
        template = 'app';
        filter = '';
        move('templates');
      } else if (type === 'package') {
        packageBack = dialog.open ? page : 'welcome';
        move('package');
      } else create(type);
    }

    function toggleMenu(open, focusMenu = false) {
      menu = open;
      const trigger = dialog.querySelector('[data-entry="menu"]');
      trigger.setAttribute('aria-expanded', String(menu));
      const list = dialog.querySelector('.we-menu');
      const restoreTrigger = !menu && list.contains(document.activeElement);
      list.hidden = !menu;
      if (menu && focusMenu) list.querySelector('button').focus();
      if (restoreTrigger) trigger.focus();
    }

    function back() {
      if (page === 'welcome') {
        if (menu) toggleMenu(false);
        else close();
      } else if (page === 'editor') move('welcome', `[data-entry="draft:${draft.id}"]`);
      else if (page === 'name' || page === 'discard') move('editor', `[data-entry="${page === 'name' ? 'name' : 'discard'}"]`);
      else if (page === 'package') move(packageBack, packageBack === 'welcome' ? '[data-entry="menu"]' : undefined);
      else move('welcome', `[data-entry="${page === 'templates' ? 'menu' : page}"]`);
    }

    dialog.addEventListener('click', event => {
      const control = event.target.closest('[data-entry]');
      if (!control) {
        if (menu && !event.target.closest('.we-dropdown')) toggleMenu(false);
        return;
      }
      const [action, value] = control.dataset.entry.split(':');
      switch (action) {
        case 'close': close(); break;
        case 'harbor': close(); if (openHarbor) openHarbor(); else openDocument?.(harbor.id); break;
        case 'menu': toggleMenu(!menu, event.detail === 0); break;
        case 'start': start(value); break;
        case 'template-next': start(template); break;
        case 'platform': platform = value; template = matches()[0]?.[0] ?? ''; paint(`[data-entry="platform:${value}"]`); break;
        case 'template': template = value; paint(`[data-entry="template:${value}"]`); break;
        case 'draft': draft = drafts.get(Number(value)); move('editor'); break;
        case 'file': draft.selected = Number(value); paint(`[data-entry="file:${value}"]`); break;
        case 'confirm-discard': drafts.delete(draft.id); draft = null; move('welcome'); break;
        case 'close-draft': case 'package-back': case 'editor': case 'welcome': back(); break;
        case 'open': case 'clone': case 'name': case 'discard': move(action); break;
      }
    });

    dialog.addEventListener('input', event => {
      if (event.target.matches('[data-draft-text]')) draft.files[draft.selected][1] = event.target.value;
      else if (event.target.matches('[data-template-filter]')) {
        filter = event.target.value;
        const available = matches();
        if (!available.some(([id]) => id === template)) template = available[0]?.[0] ?? '';
        dialog.querySelector('.we-catalog').innerHTML = templateTiles();
        dialog.querySelector('.we-template-status').textContent = templateStatus();
        dialog.querySelector('[data-entry="template-next"]').disabled = !template;
      } else if (event.target.name === 'name') {
        event.target.removeAttribute('aria-invalid');
        dialog.querySelector('.we-form-error').textContent = '';
      }
    });

    dialog.addEventListener('submit', event => {
      event.preventDefault();
      if (event.target.dataset.entryForm === 'package') {
        create('package', event.target.elements.namedItem('kind').value);
        return;
      }
      const field = event.target.elements.namedItem('name');
      const name = field.value.trim();
      const duplicate = name.toLowerCase() === harbor.name.toLowerCase() || Array.from(drafts.values()).some(other => other !== draft && other.name.toLowerCase() === name.toLowerCase());
      const message = !name || /[\\/:]/.test(name) ? 'Enter a name without slashes or colons.' : duplicate ? 'A project already uses that name.' : '';
      if (message) {
        field.setAttribute('aria-invalid', 'true');
        dialog.querySelector('.we-form-error').textContent = message;
        field.focus();
        return;
      }
      draft.name = name;
      move('editor', '[data-entry="name"]');
    });

    dialog.addEventListener('cancel', event => { event.preventDefault(); back(); });
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (page === 'editor' && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        move('name');
      } else if (page === 'welcome' && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) && event.target.closest('.we-dropdown')) {
        event.preventDefault();
        if (!menu) toggleMenu(true);
        const items = Array.from(dialog.querySelectorAll('[role="menuitem"]'));
        const index = items.indexOf(event.target);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (index + 1) % items.length : index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length;
        items[next].focus();
      } else if (event.key === 'Tab' && page === 'welcome' && menu) toggleMenu(false);
    });

    return {
      openWelcome(trigger) { rememberFocus(trigger); move('welcome'); },
      newProject(kind, trigger) {
        rememberFocus(trigger);
        if (shortcuts.includes(kind)) start(kind);
        else { move('welcome', '[data-entry="menu"]'); toggleMenu(true); }
      }
    };
  }

  window.WorkspaceEntry = { mount };
})();
