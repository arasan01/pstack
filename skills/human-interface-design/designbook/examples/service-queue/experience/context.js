(() => {
  'use strict';
  const {SQ} = window;
  const S = SQ.S;
  const e = SQ.escape;
  const panel = document.getElementById('sq-panel');
  const destination = document.getElementById('sq-destination');
  const by = (rows, id) => rows.find(row => row.id === id);
  const contact = id => by(S.contacts, id);
  const account = id => by(S.accounts, id);
  const ticket = () => by(S.tickets, S.selected);
  const me = () => by(S.teammates, 'me');
  const prefs = () => S.settings.context ??= {};
  const saved = (key, value) => prefs()[key] ??= value;
  const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const now = () => new Date().toISOString();
  const clean = value => String(value ?? '').trim();
  const lower = value => clean(value).toLowerCase();
  const includes = (query, ...parts) => parts.some(part => lower(part).includes(lower(query)));
  const human = text => text ? text[0].toUpperCase() + text.slice(1) : '';
  const text = (value, fallback = '') => e(value ?? fallback);
  const marked = (value, query) => {
    const str = String(value ?? '');
    const index = str.toLowerCase().indexOf(lower(query));
    return index < 0 || !clean(query) ? e(str) : `${e(str.slice(0, index))}<mark>${e(str.slice(index, index + clean(query).length))}</mark>${e(str.slice(index + clean(query).length))}`;
  };
  const option = (value, label, selected) => `<option value="${e(value)}"${value === selected ? ' selected' : ''}>${e(label)}</option>`;
  const opts = (rows, selected) => rows.map(([value, label]) => option(value, label, selected)).join('');
  const btn = (label, action, id = '', classes = '', extra = '') => `<button type="button" class="sqc-btn ${classes}" data-sqc="${action}" data-id="${e(id)}" ${extra}>${label}</button>`;
  const iconBtn = (icon, label, action, id = '') => btn(icon, action, id, 'sqc-icon', `aria-label="${e(label)}" title="${e(label)}"`);
  const item = (label, action, id, active) => btn(label, action, id, 'sqc-navitem', active ? 'aria-current="page"' : '');
  const tab = (label, action, id, active) => btn(label, action, id, 'sqc-tab', `aria-pressed="${active}"`);
  const empty = message => `<p class="sqc-empty">${e(message)}</p>`;
  const field = (label, name, value = '', attrs = '') => `<label>${e(label)}<input name="${name}" value="${text(value)}" ${attrs}></label>`;
  const area = (label, name, value = '', attrs = '') => `<label>${e(label)}<textarea name="${name}" ${attrs}>${text(value)}</textarea></label>`;
  const select = (label, name, options) => `<label>${e(label)}<select name="${name}" aria-label="${e(label)}">${options}</select></label>`;
  const search = (key, label, value = '') => `<label class="sqc-search"><span aria-hidden="true">⌕</span><input type="search" data-sqc-input="${key}" aria-label="${e(label)}" placeholder="${e(label)}" value="${e(value)}"></label>`;
  const avatar = (name, type = '') => `<span class="sqc-avatar ${type}" aria-hidden="true">${type === 'company' ? '▣' : e(clean(name).split(/\s+/).slice(0, 2).map(word => word[0] || '').join('').toUpperCase())}</span>`;
  const dateText = (date, options = {month:'short', day:'numeric'}) => date ? new Date(date).toLocaleDateString('en-US', options) : '—';
  const datetime = value => value ? `${dateText(value)} ${new Date(value).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'})}` : '—';
  const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dayAt = key => new Date(`${key}T12:00`);
  const offset = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
  const fmtDate = (key, options) => dateText(dayAt(key), options);
  const currentDay = () => localDate(new Date());
  const inboxName = value => by(SQ.inboxes, value)?.name || human(value);
  const save = (message, full = false) => {
    SQ.save();
    if (full) SQ.render();
    else SQ.context();
    if (message) SQ.notice(message);
  };
  const heading = (title, actions = '', meta = '') => `<header class="sqc-heading"><div><h1 tabindex="-1">${title}</h1>${meta ? `<span class="sqc-meta">${meta}</span>` : ''}</div><div class="sqc-actions">${actions}</div></header>`;
  const workspace = (rail, page) => `<div class="sqc-workspace"><aside class="sqc-side" aria-label="Section navigation">${rail}</aside><div class="sqc-page">${page}</div></div>`;
  const section = (label, content, trailing = '') => `<section class="sqc-section"><header><h3>${label}</h3>${trailing}</header>${content}</section>`;
  const error = (form, message) => { form.querySelector('.sqc-error').textContent = message; return false; };
  let modal;
  function dialog(root, title, body, submit, onSubmit, controls = '') {
    const opener = document.activeElement;
    const el = document.createElement('dialog');
    el.className = 'sqc-dialog';
    el.setAttribute('aria-label', title);
    el.innerHTML = `<form><header><h2>${e(title)}</h2>${iconBtn('×', 'Close dialog', 'dialog-close')}</header><div class="sqc-dialog-body">${body}<p class="sqc-error" role="alert"></p></div><footer>${controls}<button type="button" class="sqc-btn" data-sqc="dialog-close">${submit ? 'Cancel' : 'Close'}</button>${submit ? `<button class="sqc-btn primary" type="submit">${e(submit)}</button>` : ''}</footer></form>`;
    root.append(el);
    modal = el;
    el.addEventListener('close', () => {
      if (modal === el) modal = null;
      else { el.remove(); return; }
      el.remove();
      if (opener?.isConnected) opener.focus();
      else root.querySelector('h1, h2')?.focus();
    });
    const form = el.querySelector('form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!onSubmit) return;
      onSubmit(new FormData(form), form, () => el.close());
    });
    el.showModal();
    form.querySelector('.sqc-dialog-body :is(input,select,textarea):not(:disabled)')?.focus();
    return form;
  }

  const dir = {scope:'shared', query:'', tier:'', manager:'', region:'', billing:'', sort:1, selection:'', checked:new Set(), columns:false};
  let relationshipTab = 'contact';

  let relationPerson = '';
  let relationAccount = '';
  let relationTicket;
  const kinds = [['shared', 'Shared contact'], ['private', 'Private contact'], ['auto', 'Auto-created contact']];
  const scopes = [['accounts', '▣ Accounts'], ['shared','♙ Shared contacts'], ['private','▱ Private contacts'], ['auto','♙ Auto-created contacts'], ['lists','▤ Lists']];
  const kindOf = row => lower(row.kind).startsWith('priv') ? 'private' : lower(row.kind).startsWith('auto') ? 'auto' : 'shared';
  const kindName = row => kinds.find(([id]) => id === kindOf(row))[1];
  const contactEmails = person => person ? [person.email, ...(person.aliases || [])].filter(Boolean) : [];
  const addresses = value => [...new Set(clean(value).split(/[\s,;]+/).map(lower).filter(Boolean))];
  const emailOk = email => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const names = rows => rows.map(row => [row.id, row.name]);
  const linked = (person, company) => S.tickets.filter(item => !item.trashed && !item.spam && (person ? item.contact === person.id : company && (contact(item.contact)?.account === company.id || item.accounts?.includes(company.id)))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  function history(person, company) {
    const rows = linked(person, company);
    if (!rows.length) return empty('No conversations yet.');
    const list = items => `<ul class="sqc-history">${items.map(row => `<li>${btn(`<span class="sqc-meta">▱ ${e(inboxName(row.inbox))} · ${e(SQ.ticketStatus(row).label)}${row.owner ? ` · ${text(by(S.teammates, row.owner)?.name)}` : ''}</span><span><strong>${e(row.subject)}</strong><time>${e(datetime(row.date))}</time></span>`, 'linked-ticket', row.id, 'sqc-history-btn', row.id === S.selected && S.product === 'inbox' ? 'aria-current="true"' : '')}</li>`).join('')}</ul>`;
    const last = new Date(rows[0].date).getTime();
    const threshold = Math.max(Date.now(), last) - 7 * 86400000;
    const recent = rows.filter(row => +new Date(row.date) >= threshold);
    const older = rows.slice(recent.length);
    return `${recent.length ? `<h4>Last 7 days</h4>${list(recent)}` : ''}${older.length ? `<h4>Older</h4>${list(older)}` : ''}`;
  }
  function associatedPeople(company) {
    const people = S.contacts.filter(row => row.account === company.id).map(row => [row, linked(row).length]).sort((a, b) => b[1] - a[1]);
    return people.length ? `<ul class="sqc-plain">${people.map(([row, count]) => `<li>${btn(`${avatar(row.name)} <span><strong>${e(row.name)}</strong><small>${text(row.email)}</small></span>`, 'show-contact', row.id, 'sqc-record')}<span class="sqc-meta">${count} ${count === 1 ? 'conversation' : 'conversations'}</span></li>`).join('')}</ul>` : empty('No contacts linked to this account.');
  }
  function contactDetails(row) {
    const company = account(row.account);
    return `<div class="sqc-profile"><div>${avatar(row.name)}<div><h2 tabindex="-1">${e(row.name)}</h2>${company ? btn(e(company.name), 'show-account', company.id, 'sqc-link') : '<span class="sqc-meta">No account</span>'}</div></div><small class="sqc-status">${e(kindName(row))}</small><div class="sqc-actions">${btn('Message', 'message-contact', row.id)}${btn('Edit', 'edit-contact', row.id)}${btn('Merge contact…', 'merge-contact', row.id)}${btn('Add to list', 'contact-list-membership', row.id)}</div></div>
    ${section('About', `<ul class="sqc-plain">${contactEmails(row).map(email => `<li><span>✉ &nbsp; ${e(email)}</span></li>`).join('')}${row.phone ? `<li><span>☎ &nbsp; ${e(row.phone)}</span></li>` : ''}</ul>`, btn('+ Add', 'edit-contact', row.id, 'sqc-link'))}
    ${section('Conversations', history(row))}
    ${section('Notes', row.notes ? `<p class="sqc-note">${e(row.notes)}</p>` : empty('No notes.'), btn(row.notes ? 'Edit' : '+ Add', 'contact-notes', row.id, 'sqc-link'))}`;
  }
  function accountDetails(row, plugin) {
    return `<div class="sqc-profile"><div>${avatar(row.name, 'company')}<div><h2 tabindex="-1">${plugin ? btn(e(row.name), 'show-account', row.id, 'sqc-link') : e(row.name)}</h2><span class="sqc-meta">${text(row.domain)}</span></div></div><div class="sqc-actions">${btn('Edit', 'edit-account', row.id)}${plugin ? btn('Add account', 'associate-ticket') : btn('Merge account…', 'merge-account', row.id)}</div></div>
    ${section('About', `<dl class="sqc-facts"><dt>Domain</dt><dd>${text(row.domain || '—')}</dd><dt>Account tier</dt><dd>${text(row.tier || '—')}</dd><dt>Account manager</dt><dd>${text(by(S.teammates, row.manager)?.name || '—')}</dd><dt>Region</dt><dd>${text(row.region || '—')}</dd><dt>Billing frequency</dt><dd>${text(row.billing || '—')}</dd></dl>${row.description ? `<p>${e(row.description)}</p>` : ''}`, btn('Edit details', 'edit-account', row.id, 'sqc-link'))}
    ${section('Activities', history(null, row))}${section('Contacts', associatedPeople(row), btn('+ Add', 'associate-person', row.id, 'sqc-link'))}
    ${section('Notes', row.notes ? `<p class="sqc-note">${e(row.notes)}</p>` : empty('No notes.'), btn(row.notes ? 'Edit' : '+ Add', 'account-notes', row.id, 'sqc-link'))}`;
  }
  const lists = () => saved('contactLists', []);
  const isAccounts = () => dir.scope === 'accounts';
  const accountCols = [['manager','Account manager'], ['tier','Account tier'], ['region','Region'], ['billing','Billing frequency'], ['domain','Domain']];
  const shownCols = () => saved('accountColumns', ['manager','tier','region','billing']);
  const unique = (rows, key) => [...new Set(rows.map(row => row[key]).filter(Boolean))].sort();
  const values = list => list.map(value => [value, value]);
  function directoryRows() {
    const list = by(lists(), dir.scope);
    const rows = isAccounts() ? S.accounts.filter(row => includes(dir.query, row.name, row.domain) && ['tier','manager','region','billing'].every(key => !dir[key] || dir[key] === row[key])) : S.contacts.filter(row => (list ? list.contacts.includes(row.id) : dir.query || kindOf(row) === dir.scope) && includes(dir.query, row.name, contactEmails(row).join(' '), row.phone, account(row.account)?.name));
    return rows.sort((a, b) => a.name.localeCompare(b.name) * dir.sort);
  }
  function directoryTable() {
    const companies = isAccounts();
    const cols = companies ? accountCols.filter(([id]) => shownCols().includes(id)) : [['email','Email'],['account','Account'],['kind','Access']];
    const rows = directoryRows();
    const all = rows.length && rows.every(row => dir.checked.has(row.id));
    return `<table class="sqc-table"><thead><tr><th class="sqc-check"><input type="checkbox" data-sqc-change="dir-all" aria-label="Select all visible ${companies ? 'accounts' : 'contacts'}" ${all ? 'checked' : ''}${rows.length ? '' : ' disabled'}></th><th scope="col" aria-sort="${dir.sort > 0 ? 'ascending' : 'descending'}">${btn(`Name ${dir.sort > 0 ? '↑' : '↓'}`, 'dir-sort', '', 'sqc-flat')}</th>${cols.map(([, label]) => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr ${row.id === dir.selection ? 'class="sqc-current"' : ''}><td class="sqc-check"><input type="checkbox" data-sqc-change="dir-check" data-id="${e(row.id)}" aria-label="Select ${e(row.name)}" ${dir.checked.has(row.id) ? 'checked' : ''}></td><td>${btn(`${avatar(row.name, companies ? 'company' : '')}<span><strong>${marked(row.name, dir.query)}</strong>${companies ? `<small>${marked(row.domain, dir.query)}</small>` : ''}</span>`, companies ? 'open-account' : 'open-contact', row.id, 'sqc-record')}</td>${cols.map(([id]) => `<td>${marked(id === 'account' ? account(row.account)?.name || '—' : id === 'kind' ? kindName(row) : id === 'manager' ? by(S.teammates, row.manager)?.name || '—' : row[id] || '—', dir.query)}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length ? '' : empty('No matches. Clear search or filters to see more records.')}`;
  }
  const dirActions = () => dir.checked.size > 1 ? btn(`Merge ${dir.checked.size} selected`, isAccounts() ? 'merge-account' : 'merge-contact') : '';
  function directory() {
    const companies = isAccounts();
    const list = by(lists(), dir.scope);
    const listIndex = dir.scope === 'lists';
    const current = companies ? account(dir.selection) : contact(dir.selection);
    const nav = `<h2>Relationships</h2><nav>${scopes.map(([id, label]) => item(label, 'dir-scope', id, dir.scope === id)).join('')}${lists().map(row => item(e(row.name), 'dir-scope', row.id, dir.scope === row.id)).join('')}</nav>`;
    if (listIndex) return workspace(nav, `${heading('Lists', btn('Create list', 'edit-list', '', 'primary'))}<div class="sqc-pad">${lists().length ? `<table class="sqc-table"><thead><tr><th scope="col">Name</th><th scope="col">Contacts</th><th scope="col">Access</th></tr></thead><tbody>${lists().map(row => `<tr><td>${btn(e(row.name),'dir-scope',row.id,'sqc-link')}</td><td>${row.contacts.length}</td><td>${e(human(row.access))}</td></tr>`).join('')}</tbody></table>` : empty('No contact lists yet.')}</div>`);
    if (companies && current) return workspace(nav, `${heading(e(current.name), btn('All accounts','dir-unselect'))}<div class="sqc-account-page">${accountDetails(current, false)}</div>`);
    const filters = companies ? ['manager','tier','region','billing'].map(key => `<select class="sqc-filter" data-sqc-change="dir-filter" data-id="${key}" aria-label="${accountCols.find(([id]) => id === key)[1]}">${option('', accountCols.find(([id]) => id === key)[1], dir[key])}${opts(key === 'manager' ? names(S.teammates) : values(unique(S.accounts, key)), dir[key])}</select>`).join('') : '';
    return workspace(nav, `${heading(text(list?.name || scopes.find(([id]) => id === dir.scope)[1].slice(2)), `<span data-sqc-dir-actions>${dirActions()}</span>${list ? btn('Edit list','edit-list',list.id) : ''}${btn('Export', 'dir-export')}${btn('Create', companies ? 'create-account' : 'create-contact')}${btn('Import', 'dir-import', '', 'primary')}`, `<span data-sqc-dir-count>${directoryRows().length} ${companies ? 'accounts' : 'contacts'}</span>`)}
      <div class="sqc-dir-grid${current ? ' has-detail' : ''}"><div class="sqc-dir-main"><div class="sqc-tools">${search('dir', companies ? 'Search accounts' : 'Search contacts', dir.query)}${filters}${companies ? iconBtn('◫', 'Customize columns', 'dir-columns') : ''}</div>${companies && dir.columns ? `<div class="sqc-choices">${accountCols.map(([id,label]) => `<label><input type="checkbox" data-sqc-change="dir-column" data-id="${id}" ${shownCols().includes(id) ? 'checked' : ''}> ${label}</label>`).join('')}</div>` : ''}<div class="sqc-table-wrap" data-sqc-dir-table>${directoryTable()}</div></div>${current ? `<aside class="sqc-detail"><div class="sqc-subhead"><h2>Contact details</h2>${iconBtn('×', 'Close contact details', 'dir-unselect')}</div>${contactDetails(current)}</aside>` : ''}</div>`);
  }
  function updateDirectory(root) {
    root.querySelector('[data-sqc-dir-table]').innerHTML = directoryTable();
    root.querySelector('[data-sqc-dir-actions]').innerHTML = dirActions();
    root.querySelector('[data-sqc-dir-count]').textContent = `${directoryRows().length} ${isAccounts() ? 'accounts' : 'contacts'}`;
  }
  function setDirectory(scope, id = '') {
    if (scope !== dir.scope) dir.query = '';
    dir.scope = scope;
    dir.selection = id;
    dir.checked.clear();
  }
  function showContact(id) {
    setDirectory(kindOf(contact(id)), id);
    if (['relationships','contacts','accounts'].includes(S.product)) SQ.context();
    else SQ.product('relationships');
    destination.querySelector('.sqc-profile h2')?.focus();
  }
  function showAccount(id) {
    setDirectory('accounts', id);
    if (['relationships','contacts','accounts'].includes(S.product)) SQ.context();
    else SQ.product('relationships');
    destination.querySelector('h1')?.focus();
  }
  function contactEdit(root, row) {
    dialog(root, row ? 'Edit contact' : 'Create contact', `<div class="sqc-form-grid">${field('Name','name',row?.name,'required')}${select('Access','kind',opts(row && kindOf(row) === 'auto' ? kinds : kinds.slice(0,2), row ? kindOf(row) : dir.scope === 'private' ? 'private' : 'shared'))}${field('Email','email',row?.email,'type="email"')}${field('Other email addresses','aliases',row?.aliases?.join(', '))}${field('Phone','phone',row?.phone,'type="tel"')}${select('Account','account',option('', 'No account', row?.account || '') + opts(names(S.accounts), row?.account))}</div>${area('Notes','notes',row?.notes)}`, row ? 'Save' : 'Create', (data, form, close) => {
      const name = clean(data.get('name'));
      const email = lower(data.get('email'));
      const aliases = addresses(data.get('aliases')).filter(value => value !== email);
      const phone = clean(data.get('phone'));
      if (!name || (!email && !phone)) return error(form, 'Enter a name and an email address or phone number.');
      if (!aliases.every(emailOk)) return error(form, 'Enter valid additional email addresses.');
      if (S.contacts.some(person => person !== row && ((phone && clean(person.phone) === phone) || contactEmails(person).some(value => [email, ...aliases].includes(lower(value)))))) return error(form, 'This email address or phone number belongs to another contact.');
      const record = row || {id:uid('contact')};
      Object.assign(record, {name, email, aliases, phone, notes:clean(data.get('notes')), account:data.get('account') || null, kind:data.get('kind')});
      if (!row) {
        S.contacts.push(record);
        by(lists(), dir.scope)?.contacts.push(record.id);
      }
      if (root === destination) {
        if (!by(lists(), dir.scope)) setDirectory(kindOf(record), record.id);
        else dir.selection = record.id;
      }
      close(); save(row ? 'Contact updated' : 'Contact created', true);
    });
  }
  const domains = value => [...new Set(clean(value).split(/[\s,;]+/).map(lower).filter(Boolean))];
  const personDomain = person => lower(person?.email).split('@')[1] || '';
  function accountEdit(root, row, linkTicket = false) {
    dialog(root, row ? 'Edit account' : 'Create account', `<div class="sqc-form-grid">${field('Name','name',row?.name,'required')}${field('Domains','domain',row?.domain || (linkTicket ? personDomain(contact(ticket()?.contact)) : ''))}${field('Account tier','tier',row?.tier)}${select('Account manager','manager',option('', 'None', row?.manager || '') + opts(names(S.teammates), row?.manager))}${field('Region','region',row?.region)}${field('Billing frequency','billing',row?.billing)}</div>${area('Description','description',row?.description)}${area('Notes','notes',row?.notes)}`, row ? 'Save' : 'Create', (data, form, close) => {
      const name = clean(data.get('name'));
      const values = domains(data.get('domain'));
      if (!name) return error(form, 'Enter an account name.');
      if (values.some(value => !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(value))) return error(form, 'Enter domain names without a protocol or email address.');
      if (S.accounts.some(company => company !== row && domains(company.domain).some(value => values.includes(value)))) return error(form, 'A domain already belongs to another account.');
      const record = row || {id:uid('account')};
      const previous = domains(record.domain);
      Object.assign(record, {name, domain:values.join(', '), tier:clean(data.get('tier')), manager:data.get('manager'), region:clean(data.get('region')), billing:clean(data.get('billing')), description:clean(data.get('description')), notes:clean(data.get('notes'))});
      if (!row) S.accounts.push(record);
      S.contacts.forEach(person => {
        const domain = personDomain(person);
        if (!person.account && values.includes(domain)) person.account = record.id;
        else if (person.account === record.id && previous.includes(domain) && !values.includes(domain)) person.account = null;
      });
      if (linkTicket && ticket()) {
        const target = ticket();
        target.accounts = [...new Set([...(target.accounts || []), record.id])];
        relationAccount = record.id;
      }
      if (root === destination) setDirectory('accounts', record.id);
      close(); save(row ? 'Account updated' : 'Account created', true);
    });
  }
  function notesEdit(root, row, label) {
    dialog(root, `Edit ${label} notes`, area('Notes','notes',row.notes,'rows="6"'), 'Save', (data, form, close) => {
      row.notes = clean(data.get('notes'));
      close(); save('Notes saved');
    });
  }
  function chooseOther(root, label, row, rows, action) {
    const candidates = rows.filter(other => other !== row);
    if (!candidates.length) { SQ.notice(`No other ${label} to merge.`); return; }
    const options = candidates.map(other => [other.id, `${other.name}${other.email || other.domain ? ` · ${other.email || other.domain}` : ''}`]);
    const form = dialog(root, `Merge ${label} with…`, `${search('merge', `Find ${label}`)}${select('Record to merge', 'other', option('',`Select ${label}`,'') + opts(options, ''))}`, 'Review merge', (data, form, close) => {
      const other = by(candidates, data.get('other'));
      if (!other) return error(form, `Select another ${label}.`);
      close();
      queueMicrotask(() => action([row, other]));
    });
    form.querySelector('[data-sqc-input="merge"]').addEventListener('input', event => {
      const select = form.elements.namedItem('other');
      select.innerHTML = option('', `Select ${label}`, '') + opts(options.filter(([,label]) => includes(event.target.value, label)), select.value);
    });
  }
  function mergeReview(root, rows, companies) {
    const [keep, ...discard] = rows;
    const keys = companies ? [['name','Name'],['tier','Tier'],['manager','Account manager'],['region','Region'],['billing','Billing frequency']] : [['name','Name'], ['account','Account'], ['kind','Access'], ['email','Primary email'], ['phone','Primary phone']];
    const conflicts = keys.filter(([key]) => new Set(rows.map(row => row[key] || '')).size > 1);
    const valueLabel = (key, value) => key === 'account' ? account(value)?.name || 'No account' : key === 'manager' ? by(S.teammates, value)?.name || 'None' : value || 'None';
    const mergedValues = companies ? [...new Set(rows.flatMap(row => domains(row.domain)))] : [...new Set(rows.flatMap(contactEmails))];
    const preview = `<p class="sqc-warning">${conflicts.length ? `${conflicts.length} ${conflicts.length === 1 ? 'conflict' : 'conflicts'} found. Choose what to keep.` : 'No conflicting fields.'}</p><p>${rows.map(row => e(row.name)).join(' + ')} will become one record. Linked conversations and notes move to it. This can’t be undone.</p>${keys.map(([key,label]) => {
      const values = [...new Set(rows.map(row => row[key] || ''))];
      return select(label,key,opts(values.map(value => [value,valueLabel(key,value)]), keep[key] || ''));
    }).join('')}<p><strong>${companies ? 'Domains' : 'Email addresses'}</strong><br>${e(mergedValues.join(', ') || 'None')}</p>`;
    dialog(root, 'Review your merge', preview, 'Merge', (data, form, close) => {
      const ids = new Set(discard.map(row => row.id));
      for (const [key] of keys) keep[key] = data.get(key) || (key === 'account' ? null : '');
      keep.notes = rows.map(row => row.notes).filter(Boolean).join('\n\n');
      if (companies) {
        keep.domain = mergedValues.join(', ');
        keep.description = rows.map(row => row.description).filter(Boolean).join('\n\n');
        S.contacts.forEach(row => { if (ids.has(row.account)) row.account = keep.id; });
        S.tickets.forEach(row => {
          if (row.accounts?.some(id => ids.has(id))) row.accounts = [...new Set(row.accounts.map(id => ids.has(id) ? keep.id : id))];
        });
        S.accounts = S.accounts.filter(row => !ids.has(row.id));
        relationAccount = keep.id;
      } else {
        keep.aliases = mergedValues.filter(email => email !== keep.email);
        keep.phones = [...new Set(rows.flatMap(row => [row.phone, ...(row.phones || [])]).filter(value => value && value !== keep.phone))];
        S.tickets.forEach(row => {
          if (ids.has(row.contact)) row.contact = keep.id;
          for (const event of row.events) if (event.kind === 'incoming' && ids.has(event.author)) event.author = keep.id;
        });
        lists().forEach(row => { if (row.contacts.some(id => ids.has(id))) row.contacts = [...new Set(row.contacts.map(id => ids.has(id) ? keep.id : id))]; });
        S.contacts = S.contacts.filter(row => !ids.has(row.id));
        relationPerson = keep.id;
      }
      if (root === destination) setDirectory(companies ? 'accounts' : kindOf(keep), keep.id);
      close(); save(companies ? 'Accounts merged' : 'Contacts merged', true);
    });
  }
  function mergeRecords(root, id, companies) {
    const rows = companies ? S.accounts : S.contacts;
    const action = selection => mergeReview(root, selection, companies);
    if (id) chooseOther(root, companies ? 'account' : 'contact', by(rows, id), rows, action);
    else if (dir.checked.size > 1) action([...dir.checked].map(id => by(rows,id)).filter(Boolean));
  }
  function listEdit(root, id) {
    const row = by(lists(), id);
    dialog(root,row ? 'Edit list' : 'Create list',`${field('Name','name',row?.name,'required')}${select('Access','access',opts([['shared','Shared'],['private','Private']], row?.access || 'shared'))}` ,row ? 'Save' : 'Create',(data, form, close) => {
      const name = clean(data.get('name'));
      if (!name) return error(form,'Enter a list name.');
      const record = row || {id:uid('list'),contacts:[]};
      Object.assign(record,{name,access:data.get('access')});
      if (!row) lists().push(record);
      setDirectory(record.id); close(); save(row ? 'List updated' : 'List created');
    });
  }
  function listMembership(root, person) {
    const rows = lists();
    if (!rows.length) {
      dialog(root, 'Add to list', '<p>No lists yet. Create a list in Relationships.</p>', 'Open Lists', (data, form, close) => {
        close(); setDirectory('lists'); SQ.product('relationships'); SQ.context();
      });
      return;
    }
    dialog(root, 'Manage contact lists', `<fieldset><legend>Lists for ${e(person.name)}</legend>${rows.map(row => `<label class="sqc-checkline"><input type="checkbox" name="list" value="${e(row.id)}"${row.contacts.includes(person.id) ? ' checked' : ''}> ${e(row.name)}</label>`).join('')}</fieldset>`, 'Save', (data, form, close) => {
      const selected = data.getAll('list');
      rows.forEach(row => {
        if (selected.includes(row.id) && !row.contacts.includes(person.id)) row.contacts.push(person.id);
        else if (!selected.includes(row.id)) row.contacts = row.contacts.filter(id => id !== person.id);
      });
      close(); save('Contact lists updated');
    });
  }
  function associatePerson(root, company) {
    dialog(root, 'Associate a contact', select('Contact','person',option('', 'Select a contact', '') + opts(names(S.contacts.filter(row => row.account !== company.id)), '')), 'Associate',(data, form, close) => {
      const person = contact(data.get('person'));
      if (!person) return error(form, 'Choose a contact.');
      person.account = company.id;
      close(); save('Contact associated', true);
    });
  }
  function associateTicket(root) {
    const target = ticket();
    if (!target) return;
    const known = target.accounts || [];
    dialog(root,'Associate accounts', `<fieldset><legend>Additional accounts for this conversation</legend>${S.accounts.map(row => `<label class="sqc-checkline"><input type="checkbox" name="account" value="${e(row.id)}"${known.includes(row.id) ? ' checked' : ''}> ${e(row.name)}</label>`).join('') || '<p>No accounts yet.</p>'}</fieldset>`, 'Save', (data, form, close) => {
      target.accounts = data.getAll('account');
      relationAccount = target.accounts[0] || '';
      close(); save('Conversation accounts updated');
    }, btn('New account', 'new-linked-account'));
  }
  function participants(target) {
    if (!target) return [];
    const addresses = new Set(target.events.flatMap(row => [row.author, ...(Array.isArray(row.to) ? row.to : [row.to])]).filter(Boolean).map(value => lower(String(value).match(/<([^>]+)>/)?.[1] || value)));
    return S.contacts.filter(row => row.id === target.contact || contactEmails(row).some(email => addresses.has(lower(email))));
  }
  function relationships() {
    const current = ticket();
    if (relationTicket !== current?.id) { relationTicket = current?.id; relationPerson = current?.contact; relationAccount = ''; }
    const people = participants(current);
    const person = by(people, relationPerson) || people[0];
    const accounts = [...new Set([person?.account, ...(current?.accounts || [])])].map(account).filter(Boolean);
    const company = by(accounts, relationAccount) || accounts[0];
    const accountView = relationshipTab === 'account';
    return `<div class="sqc-subhead"><h2 tabindex="-1">Relationships</h2><div class="sqc-actions">${iconBtn('↗','Open in Relationships',accountView && company ? 'show-account' : person ? 'show-contact' : 'open-relationships',accountView && company ? company.id : person?.id)}${iconBtn('×','Close Relationships','close-panel')}</div></div><div class="sqc-tabs">${tab('Contacts','relationship-tab','contact',!accountView)}${tab('Accounts','relationship-tab','account',accountView)}</div>
    ${accountView ? `${accounts.length > 1 ? `<div class="sqc-tools"><select data-sqc-change="rel-account" aria-label="Conversation account">${opts(names(accounts),company.id)}</select></div>` : ''}${company ? accountDetails(company, true) : `<div class="sqc-pad">${empty('No account associated with this conversation.')}${current ? btn('Add account','associate-ticket') : ''}</div>`}` : `${people.length > 1 ? `<div class="sqc-tools"><select data-sqc-change="rel-contact" aria-label="Conversation contact">${opts(names(people),person.id)}</select></div>` : ''}${person ? contactDetails(person) : empty('No contact on this conversation.')}`}`;
  }

  const kbPanel = {access:'public', query:'', category:'', article:''};
  const kb = {access:'public', query:'', screen:'content', article:'', categories:new Set(), portal:{access:'public',query:'',category:'',article:''}};
  const libraries = [['public','Help Center'],['internal','Internal knowledge base']];
  const library = access => libraries.find(([id]) => id === access)[1];
  const article = id => by(S.articles,id);
  const baseRevision = row => ({title:row.title,body:row.body,category:row.category,access:row.access,keywords:row.keywords || []});
  const draftRevision = row => row.draft ? {...baseRevision(row), ...row.draft} : baseRevision(row);
  const categories = rows => [...new Set(rows.map(row => row.category || 'Uncategorized'))].sort();
  const revisionCategory = row => row.category || 'Uncategorized';
  const articleMatches = (row, query) => includes(query,row.title,row.body,row.category,(row.keywords || []).join(' '));
  const published = access => S.articles.filter(row => row.status === 'published' && row.access === access);
  const allowedToInsert = row => row?.status === 'published' && row.access === 'public';
  function browseResults(state) {
    const rows = published(state.access);
    const active = by(rows,state.article);
    if (active) return `<article class="sqc-article"><p class="sqc-meta">${e(revisionCategory(active))}</p><h2 tabindex="-1">${e(active.title)}</h2><div class="sqc-article-copy">${formatArticle(active.body)}</div>${state === kbPanel && allowedToInsert(active) && ticket() && ['email','chat'].includes(ticket().kind || 'email') ? btn('Insert link into reply', 'insert-article', active.id, 'primary') : ''}${active.access === 'internal' ? `<p class="sqc-meta">Internal · not available for customer replies</p>` : ''}</article>`;
    if (!state.query && !state.category) return `<div class="sqc-browse"><h3>Browse knowledge base</h3>${categories(rows).map(name => {
      const count = rows.filter(row => revisionCategory(row) === name).length;
      return btn(`<span class="sqc-category">▣</span><span><strong>${e(name)}</strong><small>${count} ${count === 1 ? 'article' : 'articles'}</small></span>`, 'kb-category', name, 'sqc-record');
    }).join('') || empty('No published articles in this library.')}</div>`;
    const result = rows.filter(row => (!state.category || state.category === revisionCategory(row)) && articleMatches(row,state.query));
    return `<div class="sqc-browse"><h3>${state.category ? e(state.category) : 'Search results'}</h3>${result.map(row => btn(`<span class="sqc-category">▤</span><span><strong>${marked(row.title,state.query)}</strong><small>${marked(clean(row.body).slice(0,92),state.query)}</small></span>`, 'kb-article', row.id, 'sqc-record')).join('') || empty('No matching published articles.')}</div>`;
  }
  function browse(state) {
    return `${state === kbPanel ? `<div class="sqc-subhead"><h2 tabindex="-1">Knowledge base</h2><div class="sqc-actions">${iconBtn('↗','Open Help Center content','open-content')}${iconBtn('×','Close Knowledge base','close-panel')}</div></div>` : ''}<div class="sqc-browse-tools"><select aria-label="Knowledge base" data-sqc-change="kb-library">${opts(libraries,state.access)}</select>${search('kb', `Search ${library(state.access)}`, state.query)}${btn('‹ Back','kb-back','','sqc-flat',state.article || state.category ? '' : 'hidden')}</div><div data-sqc-kb-results>${browseResults(state)}</div>`;
  }
  const canAuthor = () => S.settings.canEditKnowledge !== false;
  function formatArticle(body) {
    return clean(body).split(/\n\s*\n/).filter(Boolean).map(block => {
      const lines = block.split('\n');
      if (lines.every(line => line.startsWith('- '))) return `<ul>${lines.map(line => `<li>${e(line.slice(2))}</li>`).join('')}</ul>`;
      return lines.map(line => {
        if (line.startsWith('## ')) return `<h3>${e(line.slice(3))}</h3>`;
        if (line.startsWith('# ')) return `<h2>${e(line.slice(2))}</h2>`;
        if (line.startsWith('> ')) return `<blockquote>${e(line.slice(2))}</blockquote>`;
        return `<p>${e(line).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>')}</p>`;
      }).join('');
    }).join('');
  }
  const kbSidebar = () => `<select class="sqc-library" aria-label="Manage knowledge base" data-sqc-change="content-library">${opts(libraries,kb.access)}</select><p class="sqc-caption">Site management</p><nav>${item('⚙ Settings','content-screen','site-settings',kb.screen === 'site-settings')}${item('◫ Customization','content-screen','customization',kb.screen === 'customization')}</nav><p class="sqc-caption">Knowledge base</p><nav>${item('◧ Content','content-screen','content',['content','editor','preview','history'].includes(kb.screen))}${item('⚙ Settings','content-screen','kb-settings',kb.screen === 'kb-settings')}</nav>`;
  const articleStatus = row => row.status === 'published' ? row.draft ? 'Pending changes' : 'Published' : 'Draft';
  const authorRows = () => S.articles.filter(row => (row.status === 'published' ? row.access : draftRevision(row).access) === kb.access && articleMatches(draftRevision(row),kb.query));
  function contentTable() {
    const rows = authorRows();
    const columns = '<thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Last edited by</th><th scope="col">Last updated</th></tr></thead>';
    const folders = categories(rows.map(draftRevision));
    const rowHTML = row => `<tr><td class="sqc-tree-item">${btn(`▤ &nbsp; ${marked(draftRevision(row).title || 'Untitled article', kb.query)}`,'edit-article',row.id,'sqc-flat')}</td><td><span class="sqc-status">${articleStatus(row)}</span></td><td>${row.updated ? text(me()?.name || 'Me') : '—'}</td><td>${e(dateText(row.updated))}</td></tr>`;
    if (kb.query) return `<table class="sqc-table sqc-content-table">${columns}<tbody>${rows.map(rowHTML).join('')}</tbody></table>${rows.length ? '' : empty('No matching articles.')}`;
    return `<table class="sqc-table sqc-content-table">${columns}<tbody><tr class="sqc-tree-root"><th colspan="4" scope="colgroup">⌄ &nbsp; Browse knowledge base</th></tr>${folders.map(group => {
      const items = rows.filter(row => revisionCategory(draftRevision(row)) === group);
      const open = kb.categories.has(group);
      return `<tr><td colspan="4" class="sqc-tree-folder">${btn(`<span aria-hidden="true">${open ? '⌄' : '›'}</span><span class="sqc-category">▣</span><span><strong>${e(group)}</strong><small>${items.length} ${items.length === 1 ? 'article' : 'articles'}</small></span>`,'content-folder',group,'sqc-record',`aria-expanded="${open}"`)}</td></tr>${open ? items.map(rowHTML).join('') : ''}`;
    }).join('')}</tbody></table>${rows.length ? '' : empty('No matching articles.')}`;
  }
  function editor(row) {
    const revision = draftRevision(row);
    const locked = !canAuthor();
    const disabled = locked ? ' disabled' : '';
    const tools = [['Bold','B','**'],['Italic','I','*'],['Section heading','H2','## '],['Bullet list','☷','- '],['Quote','❝','> ']];
    return `${heading(`<span data-sqc-article-heading>${text(revision.title || 'Add article')}</span> <span class="sqc-status">${articleStatus(row)}</span>`, `${btn('Content', 'content-screen', 'content')}${btn('History','article-history',row.id)}${btn('Preview changes','article-preview',row.id)}${!locked ? `${btn('Discard changes','article-discard',row.id,'',row.draft && row.status === 'published' ? '' : 'hidden')}${row.status === 'published' ? btn('Unpublish','article-unpublish',row.id) : ''}${btn('Publish','article-publish',row.id,'primary')}` : ''}`)}${locked ? `<p class="sqc-warning">A knowledge base content editor role is required to make changes.</p>` : ''}
    <div class="sqc-editor-grid"><div class="sqc-editor"><input data-sqc-article="title" aria-label="Article title" placeholder="Add a title" value="${text(revision.title)}"${disabled}><textarea data-sqc-article="body" aria-label="Article content" placeholder="Add content"${disabled}>${text(revision.body)}</textarea>${!locked ? `<div class="sqc-format" aria-label="Article formatting">${tools.map(([label,symbol,id]) => iconBtn(symbol,label,'article-format',id)).join('')}</div>` : ''}</div><aside class="sqc-author-facts"><h3>Article details</h3><label>Category<input data-sqc-article="category" value="${text(revision.category)}" placeholder="Uncategorized"${disabled}></label><label>Knowledge base<select data-sqc-article="access" aria-label="Knowledge base"${disabled}>${opts(libraries,revision.access)}</select></label><h3>Add article keywords</h3><label>Keywords<input data-sqc-article="keywords" value="${e((revision.keywords || []).join(', '))}" placeholder="Add keywords"${disabled}></label><p class="sqc-meta">Up to 5 keywords, separated by commas.</p><p class="sqc-meta" data-sqc-draft-status>${row.draft ? 'Draft saved' : 'Changes are saved to a separate draft.'}</p></aside></div>`;
  }
  function articlePreview(revision) {
    return `<article class="sqc-article sqc-preview"><p class="sqc-meta">${e(library(revision.access))} / ${e(revisionCategory(revision))}</p><h2>${text(revision.title || 'Untitled article')}</h2><div class="sqc-article-copy">${formatArticle(revision.body) || '<p>No content yet.</p>'}</div>${revision.keywords?.length ? `<p class="sqc-meta">${e(revision.keywords.join(' · '))}</p>` : ''}</article>`;
  }
  function knowledge() {
    const row = article(kb.article);
    let page;
    if (kb.screen === 'browse') return `<div class="sqc-site">${heading(e(library(kb.portal.access)), btn('Back to Content','content-screen','content'))}${browse(kb.portal)}</div>`;
    if (kb.screen === 'editor' && row) page = editor(row);
    else if (kb.screen === 'preview' && row) page = `${heading('Preview changes', btn('Back to editor','edit-article',row.id), 'Unpublished preview')}${articlePreview(draftRevision(row))}`;
    else if (kb.screen === 'history' && row) {
      const snapshots = row.revisions || [];
      page = `${heading('Article history',btn('Back to editor','edit-article',row.id),text(row.title))}<div class="sqc-pad">${snapshots.length ? snapshots.slice().reverse().map(item => `<details class="sqc-revision"><summary>${e(datetime(item.date))} · ${e(item.author)} · ${e(item.label)}</summary>${articlePreview(item)}</details>`).join('') : empty('No recorded revisions yet.')}</div>`;
    } else if (['site-settings','customization','kb-settings'].includes(kb.screen)) {
      const title = kb.screen === 'customization' ? 'Customization' : 'Settings';
      page = `${heading(title)}<div class="sqc-pad"><h2>${e(library(kb.access))}</h2><p>${kb.access === 'public' ? 'Public articles can be inserted into customer replies after publication.' : 'Internal articles are readable by teammates and cannot be shared in customer replies.'}</p><p class="sqc-boundary">Site domains, access policies and branding require Help Center administrator access and a connected site. Article content remains editable from Content.</p>${btn('Open Content','content-screen','content')}</div>`;
    } else page = `${heading('Content',`${btn('Preview site','preview-site')}${canAuthor() ? btn('▤ Add article','new-article','','primary') : ''}`)}<div class="sqc-tools">${search('content','Search articles',kb.query)}</div><div class="sqc-table-wrap" data-sqc-content-results>${contentTable()}</div>`;
    return workspace(kbSidebar(),page);
  }
  function revise(target) {
    if (!canAuthor()) return;
    const row = article(kb.article);
    const key = target.dataset.sqcArticle;
    const value = key === 'keywords' ? clean(target.value).split(',').map(clean).filter(Boolean).slice(0,5) : target.value;
    const next = draftRevision(row);
    if (key === 'keywords' ? value.join(',') === (next.keywords || []).join(',') : value === next[key]) return;
    row.draft = {...next,[key]:value};
    row.updated = now();
    SQ.save();
    const status = destination.querySelector('[data-sqc-draft-status]');
    if (status) status.textContent = row.status === 'published' ? 'Draft saved · published version unchanged' : 'Draft saved';
    destination.querySelector('.sqc-heading .sqc-status').textContent = articleStatus(row);
    if (key === 'title') destination.querySelector('[data-sqc-article-heading]').textContent = value || 'Add article';
    if (row.status === 'published') destination.querySelector('[data-sqc="article-discard"]').hidden = false;
  }
  function recordRevision(row, revision, label) {
    (row.revisions ??= []).push({...revision,date:now(),author:me()?.name || 'Me',label});
  }
  function publishArticle(root, row, action) {
    if (!canAuthor()) return;
    const revision = draftRevision(row);
    if (action === 'publish' && (!clean(revision.title) || !clean(revision.body))) { SQ.notice('Add an article title and content before publishing.'); root.querySelector(`[data-sqc-article="${clean(revision.title) ? 'body' : 'title'}"]`)?.focus(); return; }
    const content = action === 'publish' ? `Publish “${revision.title}” to the ${library(revision.access)}? ${revision.access === 'public' ? 'It will become available for outgoing replies in this workspace.' : 'Only teammates can browse it.'}` : action === 'unpublish' ? 'This removes the published article from the library and the reply picker. Your current draft will remain available in Content.' : 'Discard unpublished changes and keep the published revision?';
    dialog(root, action === 'publish' ? 'Publish article' : action === 'unpublish' ? 'Unpublish article' : 'Discard changes', `<p>${e(content)}</p>`, human(action), (data,form,close) => {
      if (action === 'publish') {
        if (row.status === 'published' && !row.revisions?.length) recordRevision(row,baseRevision(row),'Previous published revision');
        Object.assign(row,revision,{title:clean(revision.title),category:clean(revision.category),status:'published'});
        recordRevision(row,baseRevision(row),'Published');
        delete row.draft;
      } else if (action === 'unpublish') {
        if (!row.revisions?.length) recordRevision(row,baseRevision(row),'Previous published revision');
        row.draft = revision;
        row.status = 'draft';
      } else delete row.draft;
      row.updated = now();
      kb.access = action === 'publish' ? row.access : revision.access;
      kb.categories.add(revisionCategory(revision));
      close(); save(action === 'publish' ? 'Article published in this workspace' : action === 'unpublish' ? 'Article unpublished' : 'Unpublished changes discarded', true);
    });
  }
  const cal = {day:currentDay(), mode:'week'};
  const events = () => saved('calendarEvents', [
    {id:'cal-triage',title:'Support handoff',day:currentDay(),start:'09:30',end:'10:00',attendees:'',location:'',notes:'Review waiting conversations and upcoming escalations.'},
    {id:'cal-orbit',title:'Orbit Foods · Payroll review',day:localDate(offset(new Date(),1)),start:'14:00',end:'14:45',attendees:'noor@orbitfoods.example',location:'',notes:'Review the invoice export with the payroll team.'}
  ]);
  const calendarRows = day => events().filter(row => row.day === day).sort((a,b) => a.start.localeCompare(b.start));
  const calendarEntry = row => btn(`<time>${e(row.start)}</time> ${e(row.title)}`, 'edit-event', row.id, 'sqc-event');
  const startOfWeek = date => offset(date, -((date.getDay() - Number(prefs().weekStart ?? 1) + 7) % 7));
  const calHeading = () => {
    if (cal.mode === 'month') return fmtDate(cal.day,{month:'long',year:'numeric'});
    if (cal.mode === 'day') return fmtDate(cal.day,{weekday:'long',month:'short',day:'numeric'});
    const start = startOfWeek(dayAt(cal.day));
    return `${dateText(start)} – ${dateText(offset(start,6))}`;
  };
  function calendar(plugin) {
    const toolbar = `<div class="sqc-tools sqc-calendar-tools">${btn('Today','cal-today')}${iconBtn('‹', 'Previous date', 'cal-move', '-1')}${iconBtn('›', 'Next date', 'cal-move', '1')}<strong>${e(plugin ? fmtDate(cal.day,{weekday:'short',month:'short',day:'numeric'}) : calHeading())}</strong>${plugin ? '' : `<select data-sqc-change="cal-mode" aria-label="Calendar view">${opts([['day','Day'],['week','Week'],['month','Month']],cal.mode)}</select>`}</div>`;
    if (plugin) return `<div class="sqc-subhead"><h2 tabindex="-1">Calendar</h2><div class="sqc-actions">${iconBtn('↗','Open Calendar','open-calendar')}${iconBtn('×','Close Calendar','close-panel')}</div></div>${toolbar}<div class="sqc-agenda">${calendarRows(cal.day).map(calendarEntry).join('') || empty('No events scheduled for this day.')}${btn('+ New event','new-event',cal.day,'primary')}</div><p class="sqc-boundary">Local calendar · no invitations or calendar sync.</p>`;
    const selected = dayAt(cal.day);
    const month = cal.mode === 'month';
    const start = month ? startOfWeek(new Date(selected.getFullYear(),selected.getMonth(),1,12)) : cal.mode === 'week' ? startOfWeek(selected) : selected;
    const count = month ? 42 : cal.mode === 'week' ? 7 : 1;
    const dayHTML = Array.from({length:count}, (_,index) => {
      const date = offset(start,index);
      const day = localDate(date);
      const rows = calendarRows(day);
      const hourRows = Array.from({length:24},(_,i) => i);
      const label = fmtDate(day,{weekday:'short',day:'numeric'});
      const hours = !month ? hourRows.map(hour => {
        const key = String(hour).padStart(2,'0');
        return `<div class="sqc-hour">${btn(`${key}:00`, 'new-event', `${day}T${key}:00`, 'sqc-time-slot', `aria-label="New event on ${e(label)} at ${key}:00"`)}${rows.filter(row => row.start.startsWith(key)).map(calendarEntry).join('')}</div>`;
      }).join('') : rows.map(calendarEntry).join('');
      return `<section class="sqc-day${day === currentDay() ? ' today' : ''}${month && date.getMonth() !== selected.getMonth() ? ' outside' : ''}" aria-label="${e(label)}">${btn(e(label),'cal-day',day,'sqc-day-label',`aria-label="Open ${e(label)}"`)}${hours}${month ? iconBtn('+',`New event on ${label}`,'new-event',day) : ''}</section>`;
    }).join('');
    return workspace(`<h2>Calendar</h2><p class="sqc-caption">My calendars</p><nav>${item('▣ Personal calendar','cal-today','',true)}</nav><p class="sqc-boundary">Google and Office 365 calendars are not connected. Events are local to this workspace.</p>`,`${heading('Calendar',btn('+ New event','new-event',cal.day,'primary'))}${toolbar}<div class="sqc-calendar-scroll"><div class="sqc-calendar-grid ${cal.mode}">${dayHTML}</div></div>`);
  }
  function editEvent(root, id, slot = cal.day) {
    const row = by(events(),id);
    const [day,time] = slot.split('T');
    const initial = time || '09:00';
    const hour = Number(initial.split(':')[0]);
    const end = hour < 23 ? `${String(hour + 1).padStart(2,'0')}:${initial.slice(3)}` : '23:59';
    const fromTicket = root === panel ? contact(ticket()?.contact)?.email : '';
    const form = dialog(root,row ? 'Edit event' : 'New event',`${field('Event title','title',row?.title,'required')}<div class="sqc-form-grid">${field('Date','day',row?.day || day,'type="date" required')}${field('Start','start',row?.start || initial,'type="time" required')}${field('End','end',row?.end || end,'type="time" required')}</div>${field('Guests (email addresses)','attendees',row?.attendees ?? fromTicket,'list="sqc-event-contacts"')}${field('Location','location',row?.location)}${area('Description','notes',row?.notes)}<datalist id="sqc-event-contacts">${S.contacts.filter(row=>row.email).map(row=>`<option value="${e(row.email)}">${e(row.name)}</option>`).join('')}</datalist><p class="sqc-meta">Saved locally. Guests will not receive invitations.</p>`, 'Save event', (data,form,close) => {
      const title = clean(data.get('title'));
      const guestList = addresses(data.get('attendees'));
      if (!title) return error(form,'Enter an event title.');
      if (data.get('end') <= data.get('start')) return error(form,'End time must be after the start time.');
      if (!guestList.every(emailOk)) return error(form,'Enter valid guest email addresses separated by commas.');
      const record = row || {id:uid('event')};
      Object.assign(record,{title,day:data.get('day'),start:data.get('start'),end:data.get('end'),attendees:guestList.join(', '),location:clean(data.get('location')),notes:clean(data.get('notes'))});
      if (!row) events().push(record);
      cal.day = record.day;
      close(); save('Calendar event saved');
    },row ? btn('Delete event','delete-event',row.id,'danger') : '');
    if (row?.attendees) {
      const guests = addresses(row.attendees).map(email => S.contacts.find(person => contactEmails(person).includes(email))).filter(Boolean);
      if (guests.length) form.querySelector('.sqc-error').insertAdjacentHTML('beforebegin',`<div class="sqc-actions">${guests.map(person => btn(e(person.name),'event-contact',person.id,'sqc-link')).join('')}</div>`);
    }
  }
  function deleteEvent(root,id) {
    modal?.close();
    queueMicrotask(() => dialog(root,'Delete event',`<p>Delete “${e(by(events(),id).title)}” from your local calendar?</p>`,'Delete',(_data,_form,close) => {
      prefs().calendarEvents = events().filter(row => row.id !== id);
      close(); save('Calendar event deleted');
    }));
  }

  const settingPages = ['Home','Profile','Schedule','Notifications','Snoozes','Preferences','Inboxes','Channels','Templates','Signatures'];
  let settingPage = 'Home';
  let settingQuery = '';
  const availability = [['available','Available'],['away','Away'],['busy','Busy']];
  const settingForm = (name,body) => `<form data-sqc-form="${name}" class="sqc-settings-form">${body}<p class="sqc-error" role="alert"></p><button type="submit" class="sqc-btn primary">Save changes</button></form>`;
  const check = (label, name, value) => `<label class="sqc-checkline"><input type="checkbox" name="${name}"${value ? ' checked' : ''}> ${label}</label>`;
  const setupSection = (title, copy, target) => `<li>${btn(`<span><strong>${title}</strong><small>${copy}</small></span><span aria-hidden="true">›</span>`,'settings-page',target,'sqc-record')}</li>`;
  function templatesTable() {
    return `<table class="sqc-table"><thead><tr><th scope="col">Name</th><th scope="col">Subject</th><th scope="col">Access</th></tr></thead><tbody>${S.templates.map(row => `<tr><td>${btn(e(row.name),'edit-template',row.id,'sqc-link')}</td><td>${text(row.subject || '—')}</td><td>Personal</td></tr>`).join('')}</tbody></table>${S.templates.length ? '' : empty('No personal message templates.')}`;
  }
  function settingsNav() {
    return settingPages.filter(page => includes(settingQuery,page, page === 'Preferences' ? 'send subscribe unsubscribe calendar week keyboard' : '')).map(page => item(e(page),'settings-page',page,settingPage === page)).join('') || empty('No matching settings.');
  }
  function settings() {
    const current = me();
    const data = prefs();
    const nav = `<h2>Settings</h2><div class="sqc-side-search">${search('settings','Search settings',settingQuery)}</div><p class="sqc-caption">Me</p><nav data-sqc-settings-nav>${settingsNav()}</nav>`;
    let page;
    if (settingPage === 'Home') {
      page = `<div class="sqc-settings-home"><h2>${e(current?.name || 'Me')}</h2><div class="sqc-tools sqc-availability"><span class="sqc-availability-dot" data-state="${text(S.settings.availability)}"></span><label>Availability <select data-sqc-change="availability" aria-label="Availability">${opts(availability,S.settings.availability || current?.availability)}</select></label></div><h2>Quick links</h2><ul class="sqc-settings-links">${setupSection('Inboxes','View your channels and inboxes','Inboxes')}${setupSection('Message templates','Create and edit reusable messages','Templates')}${setupSection('Signatures','Manage your outgoing signature','Signatures')}${setupSection('Time off','Set availability dates','Schedule')}</ul><h2>Learn Front</h2><p class="sqc-meta">Find reply, account and knowledge base guidance in Help Center Content.</p>${btn('Open Help Center','open-content')}</div>`;
    } else if (settingPage === 'Templates') page = `<div class="sqc-tools">${btn('Create template','edit-template','','primary')}</div><div class="sqc-table-wrap">${templatesTable()}</div>`;
    else if (settingPage === 'Profile') page = settingForm('profile',`${field('Name','name',current?.name,'required')}${field('Username','username',data.username || 'riley','required')}<p class="sqc-meta">${text(current?.email)}</p><p class="sqc-boundary">Email address, password and two-factor authentication are managed by the connected account. None is connected here.</p>`);
    else if (settingPage === 'Schedule') page = settingForm('schedule',`<h2>Time off</h2><div class="sqc-form-grid">${field('Starts','start',data.timeOff?.start,'type="date"')}${field('Ends','end',data.timeOff?.end,'type="date"')}</div>${area('Personal auto-reply text','message',data.timeOff?.message)}<p class="sqc-boundary">These dates are saved here. Real auto-replies and shift administration require a connected workspace.</p>`);
    else if (settingPage === 'Notifications') page = settingForm('notifications',`<h2>In-app notifications</h2>${check('Notify for mentions','mentions',data.notifications?.mentions ?? true)}${check('Notify for assigned conversations','assigned',data.notifications?.assigned ?? true)}<p class="sqc-boundary">Preferences are saved locally. Desktop, mobile push and email delivery are not connected.</p>`);
    else if (settingPage === 'Snoozes') page = settingForm('snoozes',`<h2>Custom timing</h2>${field('Default snooze (hours)','hours',S.settings.snoozeHours || 24,'type="number" min="1" max="720" step="1" required')}<p class="sqc-meta">Used for the custom timing in the conversation snooze picker.</p>`);
    else if (settingPage === 'Preferences') page = settingForm('preferences',`${select('Default send button','defaultSend',opts([['open','Send as Open'],['waiting','Send as Waiting'],['resolved','Send as Resolved']],S.settings.defaultSend || 'resolved'))}${check('Subscribe when I reply','subscribeOnReply',S.settings.subscribeOnReply)}${check('Subscribe when I comment','subscribeOnComment',S.settings.subscribeOnComment)}${check('Unsubscribe when I unassign myself','unsubscribeOnUnassign',S.settings.unsubscribeOnUnassign)}${select('Default channel','defaultChannel',opts((SQ.inboxes || []).map(row => [row.id,row.name]),S.settings.defaultChannel || 'support'))}${select('Calendar week starts on','weekStart',opts([['0','Sunday'],['1','Monday']],String(data.weekStart ?? 1)))}`);
    else if (settingPage === 'Signatures') page = settingForm('signature',`${area('Personal signature','signature',S.settings.signature,'rows="7"')}<p class="sqc-meta">Use the Signature action in the outgoing reply editor.</p>`);
    else if (settingPage === 'Inboxes' || settingPage === 'Channels') page = `<div class="sqc-pad"><table class="sqc-table"><thead><tr><th scope="col">Inbox</th><th scope="col">Email channel</th><th scope="col">Connection</th></tr></thead><tbody>${(SQ.inboxes || []).map(row => `<tr><td>${e(row.name)}</td><td>${e(row.email)}</td><td>Local</td></tr>`).join('')}</tbody></table><p class="sqc-boundary">${settingPage === 'Channels' ? 'Connecting mail needs a signed-in provider. No channel can send real messages from this workspace.' : 'Shared inbox provisioning and delegation require workspace administrator access.'}</p></div>`;
    return workspace(nav,`${heading(e(settingPage), '', 'Me')}${page}`);
  }
  function updateSettings(form) {
    const data = new FormData(form);
    const settings = S.settings;
    switch (form.dataset.sqcForm) {
      case 'profile':
        if (!clean(data.get('name')) || !clean(data.get('username'))) return error(form,'Enter a name and username.');
        me().name = clean(data.get('name'));
        prefs().username = clean(data.get('username'));
        break;
      case 'schedule': {
        const start = data.get('start'), end = data.get('end');
        if (Boolean(start) !== Boolean(end) || (start && end < start)) return error(form,'Choose a start and end date in order, or clear both.');
        prefs().timeOff = {start,end,message:clean(data.get('message'))};
        break;
      }
      case 'notifications': prefs().notifications = {mentions:data.has('mentions'),assigned:data.has('assigned')}; break;
      case 'snoozes': settings.snoozeHours = Number(data.get('hours')); break;
      case 'preferences':
        settings.defaultSend = data.get('defaultSend');
        settings.defaultChannel = data.get('defaultChannel');
        for (const key of ['subscribeOnReply','subscribeOnComment','unsubscribeOnUnassign']) settings[key] = data.has(key);
        prefs().weekStart = data.get('weekStart');
        break;
      case 'signature': settings.signature = clean(data.get('signature')); break;
      default: return;
    }
    SQ.save(); SQ.notice('Personal settings saved');
  }
  function editTemplate(root, id) {
    const row = by(S.templates,id);
    dialog(root,row ? 'Edit message template' : 'Create message template',`${field('Template name','name',row?.name,'required')}${field('Subject','subject',row?.subject)}${area('Message','body',row?.body,'rows="7" required')}`, row ? 'Save' : 'Create', (data,form,close) => {
      const name = clean(data.get('name')), body = clean(data.get('body'));
      if (!name || !body) return error(form,'Enter a template name and message.');
      const record = row || {id:uid('template')};
      Object.assign(record,{name,subject:clean(data.get('subject')),body});
      if (!row) S.templates.push(record);
      close(); save(row ? 'Template updated' : 'Template created',true);
    }, row ? btn('Delete template','delete-template',row.id,'danger') : '');
  }
  function deleteTemplate(root,id) {
    modal?.close();
    queueMicrotask(() => dialog(root,'Delete template',`<p>Delete “${e(by(S.templates,id).name)}”? Existing replies keep any text you already inserted.</p>`,'Delete',(_data,_form,close) => {
      S.templates = S.templates.filter(row => row.id !== id);
      close(); save('Template deleted',true);
    }));
  }

  const report = {range:'30', inbox:'', status:'', account:'', start:'', end:''};
  function reportData() {
    const start = report.range === 'custom' ? report.start ? +new Date(`${report.start}T00:00`) : -Infinity : report.range ? +offset(new Date(),1 - Number(report.range)).setHours(0,0,0,0) : -Infinity;
    const end = report.range === 'custom' && report.end ? +new Date(`${report.end}T23:59:59.999`) : Infinity;
    const within = value => { const date = +new Date(value); return date >= start && date <= end; };
    return S.tickets.filter(row => !row.trashed && !row.spam && (!report.inbox || row.inbox === report.inbox) && (!report.status || row.status === report.status) && (!report.account || contact(row.contact)?.account === report.account || row.accounts?.includes(report.account))).map(row => {
      const activity = row.events.filter(event => within(event.date) && ['outgoing','comment','activity'].includes(event.kind) && (event.author === 'me' || event.author === me()?.name));
      const own = row.owner === 'me' && within(row.date);
      const personal = row.inbox === 'work' && within(row.date);
      return {row,activity,own,personal};
    }).filter(item => item.activity.length || item.own || item.personal);
  }
  function analyticsData() {
    const rows = reportData();
    const replies = rows.reduce((n,item) => n + item.activity.filter(event => event.kind === 'outgoing').length,0);
    const comments = rows.reduce((n,item) => n + item.activity.filter(event => event.kind === 'comment').length,0);
    const stats = [['Conversations',rows.length],['Assigned to me',rows.filter(item=>item.own).length],['Replies sent',replies],['Comments posted',comments]];
    const buckets = ['open','waiting','resolved'].map(status => [status,rows.filter(item=>item.row.status === status).length]);
    return `<section class="sqc-metrics" aria-label="Activity metrics">${stats.map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</section><section class="sqc-breakdown"><h2>Conversations by current status</h2>${buckets.map(([status,count])=>`<div><span>${human(status)}</span><meter value="${count}" max="${Math.max(rows.length,1)}" aria-label="${status} conversations">${count}</meter><strong>${count}</strong></div>`).join('')}</section><section class="sqc-results"><div class="sqc-tools"><h2>Conversations</h2>${btn('Export CSV','analytics-export')}</div><div class="sqc-table-wrap"><table class="sqc-table"><thead><tr>${['Subject','Inbox','Status','My replies','My comments','Last activity'].map(key=>`<th scope="col">${key}</th>`).join('')}</tr></thead><tbody>${rows.map(({row,activity})=>`<tr><td>${btn(e(row.subject),'linked-ticket',row.id,'sqc-link')}</td><td>${e(inboxName(row.inbox))}</td><td>${e(SQ.ticketStatus(row).label)}</td><td>${activity.filter(event=>event.kind === 'outgoing').length}</td><td>${activity.filter(event=>event.kind === 'comment').length}</td><td>${e(datetime(row.date))}</td></tr>`).join('')}</tbody></table></div>${rows.length ? '' : empty('No personal activity matches these filters.')}</section>`;
  }
  function analytics() {
    const filter = (label,key,list) => `<select data-sqc-change="report" data-id="${key}" aria-label="${label}">${opts(list,report[key])}</select>`;
    return workspace(`<h2>Analytics</h2><p class="sqc-caption">My analytics</p><nav>${item('◫ Overview','analytics-reset','',true)}</nav><p class="sqc-boundary">Company and workspace reports require analytics or administrator access.</p>`,`${heading('Overview', '', 'Me')}<div class="sqc-tools sqc-report-tools">${filter('Date range','range',[['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['','All dates'],['custom','Custom range']])}${report.range === 'custom' ? `<label>From <input data-sqc-change="report" data-id="start" type="date" value="${e(report.start)}"></label><label>To <input data-sqc-change="report" data-id="end" type="date" value="${e(report.end)}"></label>` : ''}${filter('Inbox','inbox',[['','All inboxes'],...(SQ.inboxes || []).map(row=>[row.id,row.name])])}${filter('Ticket status','status',[['','All statuses'],['open','Open'],['waiting','Waiting'],['resolved','Resolved']])}${filter('Account','account',[['','All accounts'],...names(S.accounts)])}${btn('Reset','analytics-reset')}</div><p class="sqc-report-note">Personal inbox activity, current assignments and actions you took in shared inboxes. Status and account reflect current local records.</p><div data-sqc-analytics>${analyticsData()}</div>`);
  }

  const seq = {scope:'personal',id:'',step:'recipients'};
  const sequences = () => saved('sequences', []);
  const canShareSequence = () => S.settings.canManageSharedSequences === true;
  const stageName = idx => `Stage ${String.fromCharCode(65 + idx)}`;
  const seqRecipients = row => addresses(row.recipients);
  const outcome = (row,email,index) => row.deliveries.find(item=>item.email === email && item.index === index);
  const makeStage = () => ({at:'',subject:'',body:''});
  const seqNav = `<h2>Sequences</h2><p class="sqc-caption">Sequences by workspace</p>`;
  function sequenceList() {
    const rows = sequences().filter(row=>row.scope === seq.scope);
    const allowed = seq.scope === 'personal' || canShareSequence();
    return `${heading(seq.scope === 'personal' ? 'Personal' : 'Workspace', allowed ? btn('Create sequence','sequence-create','','primary') : '')}${allowed ? `<div class="sqc-table-wrap"><table class="sqc-table"><thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Recipients</th><th scope="col">Stages</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${btn(e(row.name),'sequence-open',row.id,'sqc-link')}</td><td>${human(row.status)}</td><td>${seqRecipients(row).length}</td><td>${row.stages.length}</td></tr>`).join('')}</tbody></table></div>${rows.length ? '' : empty('No sequences here yet.')}` : `<p class="sqc-boundary">This agent does not have permission to manage workspace sequences. Create a Personal sequence to plan and simulate an outreach locally.</p>`}`;
  }
  function sequencePage(row) {
    const running = row.status === 'scheduled';
    const draft = row.status === 'draft';
    const index = Number(seq.step);
    const stage = row.stages[index];
    const recipients = seqRecipients(row);
    const nav = `<div class="sqc-tabs">${tab('Recipients','seq-step','recipients',seq.step === 'recipients')}${row.stages.map((_,i)=>tab(stageName(i),'seq-step',String(i),seq.step === String(i))).join('')}${draft && row.stages.length < 10 ? btn('+ Add stage','seq-add-stage','','sqc-flat') : ''}</div>`;
    const controls = `${btn('All sequences','sequence-back')}${draft ? btn('Edit details','sequence-details',row.id) + btn('Start sequence','seq-start',row.id,'primary') : ''}${running ? btn('Stop sequence','seq-stop',row.id) + btn('Process due stages','seq-process',row.id,'primary') : ''}${row.status === 'stopped' ? btn('Duplicate as draft','seq-duplicate',row.id) : ''}`;
    const status = `<p class="sqc-report-note">Local simulation · no mail, tracking pixels or background delivery. ${row.deliveries.length ? `${row.deliveries.length} ${row.deliveries.length === 1 ? 'stage recorded' : 'stages recorded'} locally.` : 'No stages recorded yet.'}</p>`;
    const composeAttrs = draft || (running && stage && !row.deliveries.some(item=>item.index === index)) ? '' : 'disabled';
    let editor;
    if (seq.step === 'recipients') {
      editor = `<div class="sqc-seq-editor"><h2>Recipients</h2>${draft ? `<label>Email addresses <textarea data-sqc-sequence="recipients" rows="6" placeholder="Enter one email address per line">${e(row.recipients)}</textarea></label><div class="sqc-actions"><label>Insert contact <select data-sqc-change="seq-contact" aria-label="Insert contact">${option('','Choose a contact','')}${opts(S.contacts.filter(person=>person.email).map(person=>[person.email,person.name]),'')}</select></label>${lists().length ? `<label>Insert contact list <select data-sqc-change="seq-list" aria-label="Insert contact list">${option('','Choose a list','')}${opts(names(lists()),'')}</select></label>` : ''}${btn('Upload .csv file','seq-import')}</div>${btn('Next: Stage A','seq-recipient-next')}` : ''}<div data-sqc-seq-recipients>${sequenceResults(row)}</div></div>`;
    } else {
      editor = `<div class="sqc-seq-editor"><div class="sqc-tools"><h2>${stageName(index)}</h2>${draft && row.stages.length > 1 ? btn('Remove stage','seq-remove-stage',String(index),'danger') : ''}</div><label>Send date and time<input type="datetime-local" data-sqc-sequence="at" value="${e(stage.at)}" ${composeAttrs}></label><label>Subject<input data-sqc-sequence="subject" value="${e(stage.subject)}" ${composeAttrs}></label><label>Message<textarea data-sqc-sequence="body" rows="8" ${composeAttrs}>${e(stage.body)}</textarea></label><div class="sqc-actions">${!composeAttrs ? btn('Insert first-name variable','seq-variable') : ''}${btn('Preview message','seq-preview',String(index))}${draft && index + 1 < row.stages.length ? btn(`Next: ${stageName(index+1)}`,'seq-step',String(index+1)) : ''}</div><p class="sqc-meta">From ${text(row.sender)} · ${text(by(SQ.inboxes,row.from)?.email)}${row.cc ? ` · Cc ${e(row.cc)}` : ''}${row.bcc ? ` · Bcc ${e(row.bcc)}` : ''}${recipients.length ? ` · ${recipients.length} recipients` : ''}</p>${running && composeAttrs ? '<p class="sqc-meta">This stage has recorded an outcome and can no longer be edited.</p>' : ''}</div>`;
    }
    return `${heading(e(row.name),controls,human(row.status))}${nav}${status}${editor}`;
  }
  function sequenceResults(row) {
    const recipients = seqRecipients(row);
    return recipients.length ? `<div class="sqc-table-wrap"><table class="sqc-table"><thead><tr><th scope="col">Email address</th>${row.stages.map((_,i)=>`<th scope="col">${stageName(i)}</th>`).join('')}</tr></thead><tbody>${recipients.map(email=>`<tr><td>${e(email)}</td>${row.stages.map((_,i)=>{
      const record = outcome(row,email,i);
      return `<td>${record?.ticket ? btn('Recorded locally','linked-ticket',record.ticket,'sqc-link') : record ? 'Skipped: reply received' : row.status === 'stopped' ? 'Stopped' : 'Pending'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>` : empty('No recipients yet.');
  }
  function sequencesPage() {
    const nav = `${seqNav}<nav>${item('♙ Personal','sequence-scope','personal',seq.scope === 'personal')}${item('▣ Workspace','sequence-scope','workspace',seq.scope === 'workspace')}</nav>`;
    const row = by(sequences(),seq.id);
    return workspace(nav,row ? sequencePage(row) : sequenceList());
  }
  function editSequence(root, id) {
    const row = by(sequences(), id);
    if (!row && seq.scope !== 'personal' && !canShareSequence()) return;
    dialog(root,row ? 'Edit sequence details' : 'Create sequence',`${field('Name','name',row?.name,'required')}${select('From','from',opts((SQ.inboxes || []).filter(item=>item.id !== 'live-chat').map(item=>[item.id,`${item.name} · ${item.email}`]),row?.from || 'work'))}${field('Sender name','sender',row?.sender || me()?.name,'required')}${field('Cc (optional)','cc',row?.cc,'type="email"')}${field('Bcc (optional)','bcc',row?.bcc,'type="email"')}`, row ? 'Save' : 'OK', (data,form,close)=>{
      if (!clean(data.get('name')) || !clean(data.get('sender'))) return error(form,'Enter a sequence and sender name.');
      const record = row || {id:uid('sequence'),scope:seq.scope,status:'draft',recipients:'',stages:[makeStage()],deliveries:[]};
      Object.assign(record,Object.fromEntries(['name','from','sender','cc','bcc'].map(key=>[key,clean(data.get(key))])));
      if (!row) { sequences().push(record); seq.id = record.id; seq.step = 'recipients'; }
      close(); save(row ? 'Sequence details saved' : 'Sequence draft created');
    });
  }
  function sequenceText(row, value, email) {
    const person = S.contacts.find(row => contactEmails(row).includes(email));
    const firstName = clean(person?.name).split(/\s+/)[0] || email.split('@')[0];
    return value.replaceAll('{{recipient.first_name}}', () => firstName).replace(/\{\{sequence\.([^}]+)\}\}/g, (token,key) => Object.hasOwn(row.attributes?.[email] || {}, lower(key)) ? row.attributes[email][lower(key)] : token);
  }
  function previewSequence(root,row,index) {
    const stage = row.stages[index];
    const sample = seqRecipients(row)[0] || 'sample@foldline.example';
    dialog(root,`${stageName(index)} preview`,`<p class="sqc-meta">Preview for ${e(sample)} · no test email sent</p><h3>${e(sequenceText(row,stage.subject,sample) || 'No subject')}</h3><p class="sqc-note">${e(sequenceText(row,stage.body,sample) || 'No message yet.')}</p>`);
  }
  const incompleteStage = row => row.stages.findIndex((stage,i)=>!stage.at || !clean(stage.subject) || !clean(stage.body) || (i > 0 && stage.at <= row.stages[i-1].at));
  function startSequence(root,row) {
    const recipients = seqRecipients(row);
    if (!recipients.length || recipients.length > 200 || !recipients.every(emailOk)) {
      seq.step = 'recipients'; SQ.context();
      SQ.notice('Enter between 1 and 200 valid recipient email addresses.');
      root.querySelector('[data-sqc-sequence="recipients"]')?.focus();
      return;
    }
    const incomplete = incompleteStage(row);
    if (incomplete >= 0) {
      seq.step = String(incomplete); SQ.context(); SQ.notice('Complete every stage and put the send times in order.');
      root.querySelector('[data-sqc-sequence="at"]')?.focus();
      return;
    }
    dialog(root,'Start sequence', `<p>Schedule ${row.stages.length} ${row.stages.length === 1 ? 'stage' : 'stages'} for ${recipients.length} ${recipients.length === 1 ? 'recipient' : 'recipients'}?</p><ol>${row.stages.map((stage,i)=>`<li>${stageName(i)} · ${e(datetime(stage.at))} · ${e(stage.subject)}</li>`).join('')}</ol><p class="sqc-meta">This does not send email. Process due stages to record their results in the local workspace.</p>`, 'Start sequence', (_data,_form,close)=>{
      row.status = 'scheduled'; seq.step = 'recipients'; close(); save('Sequence scheduled locally');
    });
  }
  function processSequence(row) {
    if (row.status !== 'scheduled') return;
    const incomplete = incompleteStage(row);
    if (incomplete >= 0) {
      seq.step = String(incomplete); SQ.context();
      SQ.notice('Complete every stage and put the send times in order.');
      destination.querySelector('[data-sqc-sequence="at"]')?.focus();
      return;
    }
    const recipients = seqRecipients(row);
    const at = now();
    let count = 0;
    row.stages.forEach((stage,index)=>{
      if (+new Date(stage.at) > Date.now()) return;
      recipients.forEach(email=>{
        if (outcome(row,email,index)) return;
        const previous = index ? outcome(row,email,index-1) : null;
        const existing = previous?.ticket ? by(S.tickets,previous.ticket) : null;
        if (previous && (!previous.ticket || existing?.events.some(event=>event.kind === 'incoming' && event.date >= previous.at))) {
          row.deliveries.push({email,index,at});
          return;
        }
        let person = S.contacts.find(contact=>contactEmails(contact).includes(email));
        if (!person) {
          person = {id:uid('contact'),name:email.split('@')[0],email,account:S.accounts.find(company=>domains(company.domain).includes(email.split('@')[1]))?.id || null,kind:'auto',notes:''};
          S.contacts.push(person);
        }
        const subject = sequenceText(row,stage.subject,email);
        const thread = existing && !existing.trashed && !existing.spam ? existing : {id:uid('SEQ'),subject,contact:person.id,inbox:row.from,owner:'me',status:'open',tags:[],events:[],unread:false,subscribed:false,kind:'email',date:at,snooze:null,trashed:false,spam:false,fields:{}};
        if (thread !== existing) S.tickets.unshift(thread);
        thread.events.push({kind:'outgoing',author:'me',body:sequenceText(row,stage.body,email),subject,date:at,to:[email],cc:row.cc ? [row.cc] : [],bcc:row.bcc ? [row.bcc] : []});
        thread.date = at;
        row.deliveries.push({email,index,at,ticket:thread.id});
        count++;
      });
    });
    const complete = row.deliveries.length === recipients.length * row.stages.length;
    if (complete) row.status = 'completed';
    seq.step = 'recipients';
    save(count ? `${count} ${count === 1 ? 'stage recorded' : 'stages recorded'} locally` : complete ? 'Sequence completed' : 'No additional stages are due',true);
  }
  function stopSequence(root,row) {
    dialog(root,'Stop sequence',`<p>Stop future stages for “${e(row.name)}”? Previously recorded activity stays in the inbox.</p>`,'Stop sequence',(_data,_form,close)=>{
      row.status = 'stopped'; close(); save('Sequence stopped');
    });
  }

  const directoryProducts = ['relationships','contacts','accounts'];
  const knowledgeProducts = ['knowledge','help-center','content'];
  const panelTypes = [['calendar','Calendar','calendar'],['relationships','Relationships','contact'],['knowledge','Knowledge base','book']];
  const icons = {
    calendar:'<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v5m8-5v5M4 11h16"/>',
    contact:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="10" r="2.5"/><path d="M7.5 18c0-4.5 9-4.5 9 0"/>',
    book:'<path d="M12 6c-3-2-5.5-2.5-9-2v14c3.5-.5 6 .1 9 2 3-1.9 5.5-2.5 9-2V4c-3.5-.5-6 0-9 2Zm0 0v14"/>',
    apps:'<path d="M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01" stroke-width="3"/>'
  };
  const glyph = id => `<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
  function toolsRail() {
    return `<nav class="sqc-tool-rail" aria-label="Conversation apps">${panelTypes.map(([key,label,icon])=>btn(glyph(icon),'toggle-panel',key,`sqc-icon sqc-tool ${key}`,`aria-label="${label}" title="${label}" aria-pressed="${S.panel === key}"`)).join('')}${iconBtn(glyph('apps'),'Manage integrations','integrations')}</nav>`;
  }
  function integrations(root) {
    dialog(root,'Manage integrations', `<div class="sqc-integrations">${panelTypes.map(([key,label,icon])=>btn(`${glyph(icon)} ${label}`,'toggle-panel',key,'sqc-flat')).join('')}<hr><h3>Connections</h3><dl class="sqc-facts"><dt>Google / Office 365</dt><dd>Not connected</dd><dt>CRM</dt><dd>Not connected</dd><dt>Telephony</dt><dd>Not connected</dd><dt>Copilot</dt><dd>Not available offline</dd></dl><p class="sqc-meta">Partner connections require a live workspace and the appropriate role.</p></div>`);
  }
  let lastProduct;
  SQ.context = () => {
    const product = S.product;
    if (product === 'accounts' && lastProduct !== product) setDirectory('accounts');
    if (product === 'contacts' && lastProduct !== product) setDirectory('shared');
    lastProduct = product;
    if (product === 'inbox') {
      const view = S.panel === 'relationships' ? relationships() : S.panel === 'knowledge' ? browse(kbPanel) : S.panel === 'calendar' ? calendar(true) : '';
      panel.innerHTML = `<div class="sqc-panel-shell">${view ? `<div class="sqc-panel-view">${view}</div>` : ''}${toolsRail()}</div>`;
      if (destination.hasChildNodes()) destination.replaceChildren();
      return;
    }
    if (panel.hasChildNodes()) panel.replaceChildren();
    destination.innerHTML = directoryProducts.includes(product) ? directory() : knowledgeProducts.includes(product) ? knowledge() : product === 'calendar' ? calendar(false) : product === 'settings' ? settings() : product === 'analytics' ? analytics() : product === 'sequences' ? sequencesPage() : '';
  };
  function redraw(root, control) {
    SQ.context();
    if (!control?.dataset.sqc && !control?.dataset.sqcChange) return;
    const key = control.dataset.sqc ? 'sqc' : 'sqc-change';
    const value = control.dataset.sqc || control.dataset.sqcChange;
    const replacement = [...root.querySelectorAll(`[data-${key}="${value}"]`)].find(node=>node.dataset.id === control.dataset.id);
    (replacement || root.querySelector('h1, h2'))?.focus({preventScroll:true});
  }
  function csv(name, rows) {
    const quote = value => {
      const string = String(value ?? '');
      return `"${(/^\s*[=+\-@\t\r]/.test(string) ? `'${string}` : string).replaceAll('"','""')}"`;
    };
    const blob = new Blob([rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url; link.download = name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function parseCsv(source) {
    const input = source.replace(/^\uFEFF/,'');
    const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
    const rows = [];
    let row = [];
    while (field.lastIndex < input.length) {
      const match = field.exec(input);
      if (!match || !match[0]) throw new Error('Check CSV quoting and line breaks.');
      row.push((match[1] ?? match[2]).replaceAll('""','"'));
      if (match[3] !== ',') {
        if (row.some(value=>clean(value))) rows.push(row);
        row = [];
      }
    }
    if (row.length) rows.push([...row,'']);
    const headers = rows.shift()?.map(lower) || [];
    if (!rows.length) throw new Error('Choose a CSV file with a header and at least one record.');
    return {headers,rows:rows.map(row=>Object.fromEntries(headers.map((header,index)=>[header,clean(row[index])])))};
  }
  function importCsv(root,title,help,apply) {
    dialog(root,title,`<p>${help}</p><label>CSV file<input type="file" name="csv" accept=".csv,text/csv" required></label>`,'Import',async(data,form,close)=>{
      const submit = form.querySelector('[type="submit"]');
      const file = data.get('csv');
      submit.disabled = true;
      try {
        if (file.size > 2_000_000) throw new Error('Choose a CSV file under 2 MB.');
        const source = await file.text();
        if (!form.closest('dialog')?.open) return;
        const message = apply(parseCsv(source));
        close(); save(message,true);
      } catch (failure) {
        if (!form.closest('dialog')?.open) return;
        error(form,failure instanceof Error ? failure.message : 'Could not read this CSV file.');
        submit.disabled = false;
      }
    });
  }
  function importDirectory(root,companies) {
    const noun = companies ? 'accounts' : 'contacts';
    importCsv(root,`Import ${noun}`,companies ? 'Required column: Name. Optional: Domains, Tier, Region, Billing frequency and Notes.' : 'Required columns: Name and Email. Optional: Account, Access and Notes.',({headers,rows})=>{
      if (!headers.includes('name') || (!companies && !headers.includes('email'))) throw new Error('Check the required CSV columns.');
      if (rows.length > 3000) throw new Error('Import at most 3,000 records per file.');
      const keys = new Set(companies ? S.accounts.flatMap(row=>domains(row.domain)) : S.contacts.flatMap(contactEmails).map(lower));
      const incoming = rows.map((row,index)=>{
        const num = index + 1;
        if (!row.name) throw new Error(`Record ${num}: enter a name.`);
        const fields = {name:row.name,notes:row.notes || ''};
        if (companies) {
          const domainsInRow = domains(row.domains || row.domain);
          if (domainsInRow.some(key=>keys.has(key) || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(key))) throw new Error(`Record ${num}: domain is invalid or already in use.`);
          domainsInRow.forEach(key=>keys.add(key));
          return {...fields,id:uid('account'),domain:domainsInRow.join(', '),tier:row.tier || '',manager:S.teammates.find(person=>lower(person.name) === lower(row.manager))?.id || '',region:row.region || '',billing:row['billing frequency'] || ''};
        }
        const email = lower(row.email);
        if (!emailOk(email) || keys.has(email)) throw new Error(`Record ${num}: email is invalid or already in use.`);
        keys.add(email);
        const company = S.accounts.find(company=>lower(company.name) === lower(row.account)) || S.accounts.find(company=>domains(company.domain).includes(email.split('@')[1]));
        return {...fields,id:uid('contact'),email,account:company?.id || null,kind:lower(row.access).startsWith('priv') || (!row.access && dir.scope === 'private') ? 'private' : 'shared'};
      });
      if (companies) {
        S.accounts.push(...incoming);
        for (const person of S.contacts) if (!person.account) person.account = incoming.find(row=>domains(row.domain).includes(personDomain(person)))?.id || null;
      } else {
        S.contacts.push(...incoming);
        by(lists(),dir.scope)?.contacts.push(...incoming.map(row=>row.id));
      }
      dir.query = ''; dir.checked.clear();
      return `${incoming.length} ${noun} imported`;
    });
  }
  function importSequence(root) {
    const row = by(sequences(),seq.id);
    importCsv(root,'Upload recipients','The first column must be Email. Other columns become message variables such as {{sequence.first_name}}.',({headers,rows})=>{
      if (headers[0] !== 'email') throw new Error('The first column must be Email.');
      const incoming = rows.map(({email})=>lower(email));
      if (!incoming.every(emailOk)) throw new Error('At least one row has an invalid email address.');
      const recipients = [...new Set([...seqRecipients(row),...incoming])];
      if (recipients.length > 200) throw new Error('A sequence supports up to 200 recipients.');
      row.recipients = recipients.join('\n');
      const attributes = row.attributes ??= {};
      rows.forEach(({email,...columns})=>{ attributes[lower(email)] = columns; });
      return 'Sequence recipients imported';
    });
  }
  const openLinked = id => {
    if (S.product !== 'inbox') SQ.product('inbox');
    S.panel = null;
    SQ.open(id);
  };
  const browseState = root => root === panel ? kbPanel : kb.portal;
  const editArticle = id => {
    const row = article(id);
    if (!row) return;
    kb.article = id; kb.screen = 'editor'; SQ.context();
    (destination.querySelector('[data-sqc-article="title"]:not(:disabled)') || destination.querySelector('h1'))?.focus();
  };
  function insertArticle(id) {
    if (!allowedToInsert(article(id)) || !ticket() || !['chat','email'].includes(ticket().kind || 'email')) return;
    S.panel = null;
    SQ.render();
    SQ.insertArticle(id);
  }
  const commands = {
    'dialog-close': () => modal?.close(),
    'toggle-panel': (root,id) => {
      modal?.close();
      S.panel = S.panel === id ? null : id;
      SQ.render();
      const next = S.panel ? root.querySelector('.sqc-subhead h2') : root.querySelector(`[data-id="${id}"]`);
      next?.focus({preventScroll:true});
    },
    'close-panel': root => {
      const key = S.panel;
      S.panel = null; SQ.render(); root.querySelector(`[data-id="${key}"]`)?.focus({preventScroll:true});
    },
    'integrations': integrations,
    'open-relationships': () => SQ.product('relationships'),
    'open-calendar': () => SQ.product('calendar'),
    'open-content': () => { kb.screen = 'content'; SQ.product('help-center'); SQ.context(); },
    'linked-ticket': (_root,id) => openLinked(id),
    'dir-scope': (root,id,control) => { setDirectory(id); redraw(root,control); },
    'dir-unselect': () => {
      const id = dir.selection;
      dir.selection = ''; SQ.context();
      [...destination.querySelectorAll('[data-sqc="open-account"], [data-sqc="open-contact"]')].find(node=>node.dataset.id === id)?.focus();
    },
    'dir-columns': (root,id,control) => { dir.columns = !dir.columns; redraw(root,control); },
    'dir-sort': (root,id,control) => { dir.sort *= -1; redraw(root,control); },
    'dir-export': () => isAccounts() ? csv('accounts.csv',[['Name','Domains','Tier','Manager','Region','Billing frequency'],...directoryRows().map(row=>[row.name,row.domain,row.tier,by(S.teammates,row.manager)?.name,row.region,row.billing])]) : csv('contacts.csv',[['Name','Email','Account','Access'],...directoryRows().map(row=>[row.name,row.email,account(row.account)?.name,kindName(row)])]),
    'open-contact': (_root,id) => { dir.selection = id; SQ.context(); destination.querySelector('.sqc-profile h2')?.focus(); },
    'dir-import': root => importDirectory(root, isAccounts()),
    'open-account': (_root,id) => { dir.selection = id; SQ.context(); destination.querySelector('h1')?.focus(); },
    'show-contact': (_root,id) => showContact(id),
    'show-account': (_root,id) => showAccount(id),
    'create-contact': root => contactEdit(root,null),
    'edit-contact': (root,id) => {
      const row = contact(id);
      if (row) contactEdit(root,row);
      else SQ.notice('This contact is no longer available.');
    },
    'create-account': root => accountEdit(root,null),
    'edit-account': (root,id) => {
      const row = account(id);
      if (row) accountEdit(root,row);
      else SQ.notice('This account is no longer available.');
    },
    'merge-contact': (root,id) => mergeRecords(root,id,false),
    'merge-account': (root,id) => mergeRecords(root,id,true),
    'contact-notes': (root,id) => notesEdit(root,contact(id),'contact'),
    'account-notes': (root,id) => notesEdit(root,account(id),'account'),
    'message-contact': (_root,id) => { if (S.product !== 'inbox') SQ.product('inbox'); SQ.compose('email',id); },
    'edit-list': listEdit,
    'contact-list-membership': (root,id) => listMembership(root,contact(id)),
    'associate-person': (root,id) => associatePerson(root,account(id)),
    'associate-ticket': associateTicket,
    'new-linked-account': root => { modal?.close(); queueMicrotask(()=>accountEdit(root,null,true)); },
    'relationship-tab': (root,id,control) => { relationshipTab = id; redraw(root,control); },
    'kb-category': (root,id,control) => { browseState(root).category = id; redraw(root,control); root.querySelector('[data-sqc-kb-results] button')?.focus(); },
    'kb-article': (root,id) => { browseState(root).article = id; SQ.context(); root.querySelector('.sqc-article h2')?.focus(); },
    'kb-back': root => {
      const state = browseState(root);
      const previous = state.article || state.category;
      if (state.article) state.article = ''; else state.category = '';
      SQ.context();
      [...root.querySelectorAll('[data-sqc="kb-category"],[data-sqc="kb-article"]')].find(node=>node.dataset.id === previous)?.focus();
    },
    'insert-article': (_root,id) => insertArticle(id),
    'content-screen': (root,id,control) => { kb.screen = id; redraw(root,control); },
    'content-folder': (root,id,control) => { if (kb.categories.has(id)) kb.categories.delete(id); else kb.categories.add(id); redraw(root,control); },
    'preview-site': () => { kb.portal = {access:kb.access,query:'',category:'',article:''}; kb.screen = 'browse'; SQ.context(); destination.querySelector('h1')?.focus(); },
    'new-article': () => {
      if (!canAuthor()) return;
      const row = {id:uid('article'),title:'',body:'',category:'',access:kb.access,status:'draft',updated:now()};
      S.articles.push(row); SQ.save(); editArticle(row.id);
      destination.querySelector('[data-sqc-article="title"]')?.focus();
    },
    'edit-article': (_root,id) => editArticle(id),
    'article-preview': () => { kb.screen = 'preview'; SQ.context(); destination.querySelector('h1')?.focus(); },
    'article-history': () => { kb.screen = 'history'; SQ.context(); destination.querySelector('h1')?.focus(); },
    'article-publish': (root,id) => publishArticle(root,article(id),'publish'),
    'article-discard': (root,id) => publishArticle(root,article(id),'discard'),
    'article-unpublish': (root,id) => publishArticle(root,article(id),'unpublish'),
    'article-format': (root,id) => {
      const editor = root.querySelector('[data-sqc-article="body"]');
      const start = editor.selectionStart, end = editor.selectionEnd;
      const selected = editor.value.slice(start,end);
      const inline = id === '**' || id === '*';
      const value = inline ? `${id}${selected}${id}` : `${start > 0 && editor.value[start-1] !== '\n' ? '\n' : ''}${selected.split('\n').map(line=>id+line).join('\n')}`;
      editor.setRangeText(value,start,end,'end');
      if (inline && start === end) editor.setSelectionRange(start + id.length,start + id.length);
      editor.focus(); revise(editor);
    },
    'cal-today': (root,id,control) => { cal.day = currentDay(); redraw(root,control); },
    'cal-move': (root,id,control) => {
      const date = dayAt(cal.day), step = Number(id);
      cal.day = localDate(root !== panel && cal.mode === 'month' ? new Date(date.getFullYear(),date.getMonth()+step,1,12) : offset(date, step * (root !== panel && cal.mode === 'week' ? 7 : 1))); redraw(root,control);
    },
    'cal-day': (root,id,control) => { cal.mode = 'day'; cal.day = id; redraw(root,control); },
    'new-event': (root,id) => editEvent(root,'',id),
    'edit-event': (root,id) => editEvent(root,id),
    'delete-event': deleteEvent,
    'seq-import': importSequence,
    'event-contact': (_root,id) => { modal?.close(); showContact(id); },
    'settings-page': (root,id,control) => { settingPage = id; redraw(root,control); },
    'edit-template': editTemplate,
    'delete-template': deleteTemplate,
    'analytics-reset': (root,id,control) => { Object.assign(report,{range:'30',inbox:'',status:'',account:'',start:'',end:''}); redraw(root,control); },
    'analytics-export': () => csv('me-analytics.csv',[['Subject','Inbox','Status','My replies','My comments','Last activity'],...reportData().map(({row,activity})=>[row.subject,inboxName(row.inbox),SQ.ticketStatus(row).label,activity.filter(event=>event.kind === 'outgoing').length,activity.filter(event=>event.kind === 'comment').length,row.date])]),
    'sequence-scope': (root,id,control) => { seq.scope = id; seq.id = ''; redraw(root,control); },
    'sequence-back': () => { seq.id = ''; SQ.context(); destination.querySelector('h1')?.focus(); },
    'sequence-create': editSequence,
    'sequence-open': (_root,id) => { seq.id = id; seq.step = 'recipients'; SQ.context(); destination.querySelector('h1')?.focus(); },
    'sequence-details': editSequence,
    'seq-step': (root,id,control) => { seq.step = id; redraw(root,control); },
    'seq-recipient-next': root => { seq.step = '0'; SQ.context(); root.querySelector('[data-sqc-sequence="at"]')?.focus(); },
    'seq-add-stage': root => {
      const row = by(sequences(),seq.id);
      seq.step = String(row.stages.push(makeStage()) - 1);
      save(); root.querySelector('[data-sqc-sequence="at"]')?.focus();
    },
    'seq-remove-stage': (root,id) => {
      const row = by(sequences(),seq.id);
      dialog(root,`Remove ${stageName(Number(id))}`,`<p>Remove this stage from the draft sequence?</p>`,'Remove',(_data,_form,close)=>{
        row.stages.splice(Number(id),1); seq.step = String(Math.max(0,Number(id)-1)); close(); save('Stage removed');
      });
    },
    'seq-preview': (root,id) => previewSequence(root,by(sequences(),seq.id),Number(id)),
    'seq-variable': root => {
      const row = by(sequences(),seq.id);
      const body = root.querySelector('[data-sqc-sequence="body"]');
      body.setRangeText('{{recipient.first_name}}',body.selectionStart,body.selectionEnd,'end');
      row.stages[Number(seq.step)].body = body.value;
      SQ.save(); body.focus();
    },
    'seq-start': (root,id) => startSequence(root,by(sequences(),id)),
    'seq-process': (_root,id) => processSequence(by(sequences(),id)),
    'seq-stop': (root,id) => stopSequence(root,by(sequences(),id)),
    'seq-duplicate': (_root,id) => {
      const row = by(sequences(),id);
      const copy = {...row,id:uid('sequence'),name:`${row.name} copy`,status:'draft',attributes:{...row.attributes},stages:row.stages.map(stage=>({...stage})),deliveries:[]};
      sequences().push(copy); seq.id = copy.id; seq.step = 'recipients'; save('Draft copy created');
    }
  };
  for (const root of [panel,destination]) {
    root.addEventListener('click',event=>{
      const button = event.target.closest('button[data-sqc]');
      if (button) commands[button.dataset.sqc](root,button.dataset.id || '',button);
    });
    root.addEventListener('input',event=>{
      const target = event.target;
      const key = target.dataset.sqcInput;
      if (key === 'dir') {
        dir.query = target.value; dir.checked.clear();
        updateDirectory(root);
      } else if (key === 'kb') {
        const state = browseState(root);
        state.query = target.value;
        root.querySelector('[data-sqc="kb-back"]').hidden = !state.category;
        state.article = '';
        root.querySelector('[data-sqc-kb-results]').innerHTML = browseResults(state);
      } else if (key === 'content') {
        kb.query = target.value;
        root.querySelector('[data-sqc-content-results]').innerHTML = contentTable();
      } else if (key === 'settings') {
        settingQuery = target.value;
        root.querySelector('[data-sqc-settings-nav]').innerHTML = settingsNav();
      } else if (target.dataset.sqcArticle && target.tagName !== 'SELECT') revise(target);
      else if (target.dataset.sqcSequence) {
        const row = by(sequences(),seq.id);
        const key = target.dataset.sqcSequence;
        if (key === 'recipients') {
          row.recipients = target.value;
          root.querySelector('[data-sqc-seq-recipients]').innerHTML = sequenceResults(row);
        } else row.stages[Number(seq.step)][key] = target.value;
        SQ.save();
      }
    });
    root.addEventListener('change',event=>{
      const target = event.target;
      if (target.dataset.sqcArticle && target.tagName === 'SELECT') { revise(target); return; }
      switch (target.dataset.sqcChange) {
        case 'dir-all':
          for (const row of directoryRows()) if (target.checked) dir.checked.add(row.id); else dir.checked.delete(row.id);
          updateDirectory(root); root.querySelector('[data-sqc-change="dir-all"]')?.focus(); break;
        case 'dir-check': {
          const id = target.dataset.id;
          if (target.checked) dir.checked.add(id); else dir.checked.delete(id);
          updateDirectory(root); [...root.querySelectorAll('[data-sqc-change="dir-check"]')].find(node=>node.dataset.id === id)?.focus(); break;
        }
        case 'dir-filter': dir[target.dataset.id] = target.value; dir.checked.clear(); updateDirectory(root); break;
        case 'dir-column': {
          const key = target.dataset.id;
          prefs().accountColumns = target.checked ? [...shownCols(),key] : shownCols().filter(id=>id !== key);
          SQ.save(); updateDirectory(root); break;
        }
        case 'rel-contact': relationPerson = target.value; redraw(root,target); break;
        case 'rel-account': relationAccount = target.value; redraw(root,target); break;
        case 'kb-library': Object.assign(browseState(root),{access:target.value,category:'',article:'',query:''}); redraw(root,target); break;
        case 'content-library': kb.access = target.value; kb.screen = 'content'; kb.query = ''; redraw(root,target); break;
        case 'cal-mode': cal.mode = target.value; redraw(root,target); break;
        case 'availability':
          S.settings.availability = target.value;
          me().availability = target.value;
          SQ.save(); SQ.render(); root.querySelector('[data-sqc-change="availability"]')?.focus(); SQ.notice('Availability updated'); break;
        case 'report': report[target.dataset.id] = target.value; redraw(root,target); break;
        case 'seq-contact':
        case 'seq-list': {
          if (!target.value) break;
          const row = by(sequences(),seq.id);
          const add = target.dataset.sqcChange === 'seq-list' ? by(lists(),target.value).contacts.map(id=>contact(id)?.email).filter(Boolean) : [target.value];
          row.recipients = [...new Set([...seqRecipients(row),...add])].join('\n');
          SQ.save(); redraw(root,target); break;
        }
      }
    });
    root.addEventListener('submit', event=>{
      const form = event.target;
      if (!form.dataset.sqcForm) return;
      event.preventDefault(); updateSettings(form);
    });
  }
  function openArticleFromHash() {
    const id = new URLSearchParams(location.hash.slice(1)).get('article');
    const row = article(id);
    if (!allowedToInsert(row)) return;
    kb.portal = {access:'public',article:id,query:'',category:''};
    kb.screen = 'browse';
    SQ.product('help-center'); SQ.context();
  }
  window.addEventListener('hashchange', openArticleFromHash);
  document.addEventListener('DOMContentLoaded', openArticleFromHash);
})();