(() => {
  'use strict';

  const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
  const kind = { folder:'Folder', audio:'WAV audio', text:'Plain text document', image:'SVG image', alias:'Alias' };
  const glyph = { audio:'♫', text:'≡', image:'▧', folder:'▰', alias:'↪', multiple:'▤' };
  const buttonPaths = {
    close:'M5 5l10 10m0-10L5 15', expand:'M4 8V4h4m4 0h4v4m0 4v4h-4m-4 0H4v-4',
    minimize:'M4 8h4V4m4 0v4h4m0 4h-4v4m-4 0v-4H4', left:'M12.5 4.5 7 10l5.5 5.5', right:'M7.5 4.5 13 10l-5.5 5.5',
    index:'M3 3h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z',
    rotate:'M8 3 4 6.5 8 10M4 6.5h8a4 4 0 0 1 4 4V16H7v-3',
    share:'M5 8H3v9h14V8h-2M10 12V2m-4 4 4-4 4 4', minus:'M5 10h10', plus:'M5 10h10m-5-5v10', info:'M10 9v6m0-10v.01M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0',
  };
  function node(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  }
  function button(label, action, icon) {
    const control = node('button', icon ? 'fb-inspect-icon' : 'fb-inspect-button');
    control.type = 'button';
    if (icon) {
      control.setAttribute('aria-label', label);
      control.title = label;
      control.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${buttonPaths[icon]}"/></svg>`;
    } else control.textContent = label;
    control.addEventListener('click', action);
    return control;
  }
  function fileGlyph(type) {
    const drawing = node('span', `fb-inspect-file fb-inspect-file--${type}`, glyph[type]);
    drawing.setAttribute('aria-hidden','true');
    return drawing;
  }
  const formatDate = value => value ? `${date.format(new Date(value))} UTC` : null;
  const formatTime = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
  const formatSize = bytes => `${bytes.toLocaleString('en-US')} bytes`;
  const multisize = records => records.reduce((total,record) => total + record.size,0);

  function mount(app) {
    const preview = app.$('#preview'), floating = app.$('#floating');
    let showPreview = matchMedia('(min-width: 900px)').matches, previewSignature, metadataExpanded = false, previewWidth;
    let quick = null, share = null, info = null, inspector = null;
    let playing = null;
    const columnPreviews = new WeakMap();
    const previewOptions = new Set(['Where','Created','Modified','Duration','Author','Tags','Quick Actions']);
    const files = () => app.nav.selectedIds().map(id => app.model.get(id)).filter(Boolean);
    const path = record => app.model.ancestors(record.id).map(item => typeof item === 'string' ? app.model.get(item)?.name : item.name).filter(Boolean).join(' › ');
    function stopIn(region) {
      for (const audio of region.querySelectorAll('audio')) {
        if (!audio.paused) audio.pause();
        if (playing === audio) playing = null;
      }
    }
    // Each bin stores max(abs(16-bit PCM)) >> 8 for 1/96 of the recording.
    const peaks = {
      'assets/project.wav': [
        63,47,32,22,20,17,67,45,32,26,21,15,65,41,28,20,15,12,65,43,30,19,15,13,
        64,41,28,21,18,16,66,44,34,26,20,18,68,46,32,24,18,15,66,45,29,18,15,12,
        66,42,30,21,17,15,69,49,33,23,20,18,71,46,34,25,20,16,64,38,31,21,16,12,
        62,39,26,18,15,13,62,38,32,24,19,17,63,50,35,24,21,18,61,50,27,22,10,4
      ],
      'assets/delivery.wav': [
        83,61,49,40,34,29,24,21,76,58,48,40,34,29,24,21,86,62,49,40,34,29,25,21,
        78,59,48,40,34,29,24,21,90,58,48,40,34,29,25,21,78,57,47,40,34,29,25,21,
        89,55,50,41,34,29,25,21,83,60,47,40,34,29,25,21,83,61,49,40,34,29,24,21,
        77,59,47,40,34,29,25,21,90,58,48,40,34,29,25,21,79,57,48,41,33,23,13,5
      ]
    };
    function audioPlayer(record) {
      const player = node('div','fb-inspect-player');
      const audio = node('audio');
      audio.src = record.src;
      audio.preload = 'metadata';
      const controls = node('div','fb-inspect-transport');
      const play = button('Play', () => {
        if (!audio.paused) audio.pause();
        else audio.play().catch(() => result.textContent = 'This audio could not be played.');
      });
      const seek = node('input');
      seek.type = 'range';
      seek.min = 0;
      seek.max = record.duration;
      seek.step = .01;
      seek.value = 0;
      seek.setAttribute('aria-label',`Playback position for ${record.name}`);
      const waveform = node('div','fb-waveform');
      const envelope = node('canvas');
      const bins = peaks[record.src];
      envelope.width = bins.length * 6;
      envelope.height = 256;
      const ctx = envelope.getContext('2d');
      ctx.fillStyle = '#336699';
      bins.forEach((peak, index) => ctx.fillRect(index * 6, 128 - peak, 4, peak * 2));
      waveform.append(envelope,seek);
      const elapsed = node('span','fb-inspect-time','0:00');
      const duration = node('span','fb-inspect-time',formatTime(record.duration));
      const result = node('p','fb-inspect-audio-status');
      result.setAttribute('role','status');
      let pendingSeek;
      function updateTime() {
        const position = pendingSeek ?? audio.currentTime;
        seek.value = position;
        waveform.style.setProperty('--position', `${100 * position / seek.max}%`);
        elapsed.textContent = formatTime(position);
        seek.setAttribute('aria-valuetext',`${position.toFixed(1)} seconds of ${seek.max}`);
      }
      play.setAttribute('aria-label',`Play ${record.name}`);
      seek.setAttribute('aria-valuetext',`0 seconds of ${record.duration}`);
      seek.addEventListener('input', () => {
        if (audio.readyState > 0) audio.currentTime = seek.valueAsNumber;
        else pendingSeek = seek.valueAsNumber;
        updateTime();
      });
      audio.addEventListener('loadedmetadata', () => {
        seek.max = audio.duration;
        duration.textContent = formatTime(audio.duration);
        if (pendingSeek !== undefined) {
          audio.currentTime = pendingSeek;
          pendingSeek = undefined;
        }
        updateTime();
      });
      audio.addEventListener('error', () => {
        play.disabled = seek.disabled = true;
        result.textContent = 'The local WAV file could not be opened.';
      });
      audio.addEventListener('timeupdate', updateTime);
      audio.addEventListener('play', () => {
        if (playing !== audio) playing?.pause();
        playing = audio;
        play.textContent = 'Pause';
        play.setAttribute('aria-label',`Pause ${record.name}`);
      });
      const paused = () => {
        if (playing === audio) playing = null;
        play.textContent = 'Play';
        play.setAttribute('aria-label',`Play ${record.name}`);
      };
      audio.addEventListener('pause',paused);
      audio.addEventListener('ended',paused);
      controls.append(elapsed,play,duration);
      player.append(audio,waveform,controls,result);
      return player;
    }
    function specimen(record) {
      if (record.kind === 'audio') return audioPlayer(record);
      if (record.kind === 'image') {
        const art = node('img','fb-inspect-image');
        art.src = record.src;
        art.alt = record.name;
        art.draggable = false;
        return art;
      }
      if (record.kind === 'text') return node('pre','fb-inspect-text',record.text);
      return fileGlyph(record.kind);
    }
    function properties(record, detailed) {
      return [
        ['Kind',kind[record.kind]], ['Where',path(record)], ['Created',formatDate(record.created)], ['Modified',formatDate(record.modified)],
        ['Author',record.author], ['Duration',record.duration == null ? null : formatTime(record.duration)],
        ['Sample rate',record.sampleRate == null ? null : `${record.sampleRate.toLocaleString('en-US')} Hz`], ['Channels',record.channels], ['Bit depth',record.bitDepth == null ? null : `${record.bitDepth} bits`],
        ['Dimensions',record.kind === 'image' ? '900 × 900' : null], ['Items',record.kind === 'folder' ? app.model.children(record.id).length : null],
        ['Original',record.kind === 'alias' ? (app.model.get(record.target) ? path(app.model.get(record.target)) : 'Original unavailable') : null],
        ['Tags',record.tags?.length ? record.tags.join(', ') : null],
      ].filter(([label,value]) => value != null && (detailed || previewOptions.has(label)));
    }
    function metadata(rows) {
      const list = node('dl','fb-inspect-metadata');
      for (const [key,value] of rows) {
        const row = node('div');
        row.append(node('dt',null,key),node('dd',null,value));
        list.append(row);
      }
      return list;
    }
    function renderColumn(container, record) {
      let entry = columnPreviews.get(container);
      if (!record || record.kind === 'folder') {
        if (entry) {
          stopIn(container);
          container.replaceChildren();
          container.removeAttribute('aria-label');
          columnPreviews.delete(container);
        }
        return;
      }
      if (!entry || entry.id !== record.id || entry.src !== record.src || entry.text !== record.text) {
        if (entry) stopIn(container);
        const media = node('div','fb-column-preview-media');
        const details = node('div','fb-column-preview-details');
        media.append(specimen(record));
        container.replaceChildren(media,details);
        entry = {id:record.id,src:record.src,text:record.text,media,details};
        columnPreviews.set(container,entry);
      }
      const rows = properties(record,true).filter(([label])=>label !== 'Kind');
      const signature = JSON.stringify([record.name,record.size,rows]);
      if (signature === entry.signature) return;
      entry.signature = signature;
      container.setAttribute('aria-label',`Column preview — ${record.name}`);
      entry.media.querySelector('.fb-inspect-image')?.setAttribute('alt',record.name);
      entry.media.querySelector('input')?.setAttribute('aria-label',`Playback position for ${record.name}`);
      const transport = entry.media.querySelector('.fb-inspect-transport button');
      if (transport) transport.setAttribute('aria-label',`${transport.textContent} ${record.name}`);
      entry.details.replaceChildren(
        node('h2',null,record.name),
        node('p','fb-preview-kind',`${kind[record.kind]} · ${formatSize(record.size)}`),
        metadata(rows)
      );
    }
    function previewDivider() {
      const handle = node('div','fb-preview-divider');
      handle.tabIndex = 0;
      handle.setAttribute('role','separator');
      handle.setAttribute('aria-orientation','vertical');
      handle.setAttribute('aria-label','Preview pane width');
      handle.setAttribute('aria-valuemin','176');
      const workspaceWidth = () => preview.parentElement.clientWidth;
      const maxWidth = () => Math.max(176,Math.min(590,workspaceWidth()-170));
      const resize = width => {
        previewWidth = Math.max(176,Math.min(maxWidth(),width));
        preview.style.flexBasis = `min(${previewWidth}px, 60%)`;
        handle.setAttribute('aria-valuemax',maxWidth());
        handle.setAttribute('aria-valuenow',previewWidth);
      };
      handle.setAttribute('aria-valuemax',maxWidth());
      handle.setAttribute('aria-valuenow', previewWidth || Math.max(176,preview.clientWidth));
      globalThis.HID.workspace.bindPointerDrag(handle, {
        start: event => ({x:event.clientX,width:preview.clientWidth}),
        move: (event, drag) => resize(drag.width+drag.x-event.clientX),
        end(event, drag) {
          if (drag.width+drag.x-event.clientX >= 75) return;
          togglePreview();
          app.nav.focusSelection();
        }
      });
      handle.addEventListener('keydown',event => {
        const dx = {ArrowLeft:20,ArrowRight:-20}[event.key];
        if (!dx) return;
        event.preventDefault();
        resize(preview.clientWidth+dx);
      });
      return handle;
    }
    function selectionSignature(records) {
      return JSON.stringify(records.map(record => [record.id,record.name,path(record),record.size,record.modified,record.tags,record.kind==='folder' && app.model.children(record.id).length]));
    }
    function drawPreview() {
      preview.hidden = !showPreview;
      app.$('[data-cmd="preview"]')?.setAttribute('aria-pressed',String(showPreview));
      if (!showPreview) {
        stopIn(preview);
        preview.replaceChildren();
        previewSignature = null;
        return;
      }
      const records = files();
      const signature = `${metadataExpanded}/${Array.from(previewOptions).join(',')}/${selectionSignature(records)}`;
      if (signature === previewSignature) return;
      previewSignature = signature;
      stopIn(preview);
      const handle = previewDivider();
      const content = node('div','fb-preview-content');
      preview.replaceChildren(handle,content);
      if (!records.length) {
        const empty = node('div','fb-preview-empty');
        empty.append(fileGlyph('multiple'), node('strong',null,'No Selection'), node('span',null,'Select an item to see its preview.'));
        content.append(empty);
        return;
      }
      if (records.length > 1) {
        content.append(fileGlyph('multiple'),node('h2',null,`${records.length} items selected`),metadata([['Combined size',formatSize(multisize(records))]]),button('Quick Look',()=>app.run('quick-look')));
        return;
      }
      const record = records[0];
      const visual = node('div','fb-preview-specimen');
      visual.append(specimen(record));
      content.append(visual,node('h2',null,record.name),node('p','fb-preview-kind',`${kind[record.kind]}${record.kind==='folder' ? '' : ` · ${formatSize(record.size)}`}`));
      const title = node('div','fb-preview-heading');
      const more = button(metadataExpanded ? 'Show Less' : 'Show More', () => {
        metadataExpanded = !metadataExpanded;
        drawPreview();
        preview.querySelector('.fb-preview-heading button')?.focus();
      });
      more.setAttribute('aria-expanded',String(metadataExpanded));
      title.append(node('h3',null,'Information'),more);
      content.append(title,metadata(properties(record,metadataExpanded)));
      if (previewOptions.has('Quick Actions')) {
        const actions = node('div','fb-preview-actions');
        if (record.kind !== 'folder') actions.append(button('Quick Look',()=>app.run('quick-look',record.id)));
        actions.append(button('Get Info',()=>openInfo()));
        if (downloadable(record)) actions.append(button('Share',()=>openShare(record)));
        content.append(actions);
      }
    }
    function togglePreview() {
      showPreview = !showPreview;
      app.commands.preview.label = showPreview ? 'Hide Preview' : 'Show Preview';
      app.changed();
    }

    function focusAfter(origin) {
      if (origin?.isConnected && origin !== document.body && !origin.closest('[hidden]')) origin.focus({preventScroll:true});
      else app.nav.focusSelection();
    }
    function makeDialog(label, className, finish) {
      const dialog = node('dialog',`fb-inspect-dialog ${className}`);
      dialog.setAttribute('aria-label',label);
      dialog.addEventListener('cancel',event => { event.preventDefault(); finish(); });
      floating.append(dialog);
      return dialog;
    }
    function fileForQuickLook() { return quick && app.model.get(quick.ids[quick.index]); }
    function updateArt() {
      const img = quick.dialog.querySelector('.fb-inspect-image');
      const stage = img?.parentElement;
      if (!stage) return;
      stage.style.setProperty('--look-zoom',quick.zoom);
      img.style.transform = `rotate(${quick.rotation}deg)`;
    }
    function browseQuick(index) {
      quick.index = (index+quick.ids.length)%quick.ids.length;
      quick.sheet = false;
      quick.zoom = 1;
      quick.rotation = 0;
      renderQuick();
      quick.dialog.querySelector('.fb-look-close').focus();
    }
    function renderQuick() {
      const {dialog,ids,index,sheet,expanded} = quick;
      const record = fileForQuickLook();
      stopIn(dialog);
      dialog.classList.toggle('fb-look--expanded',expanded);
      dialog.setAttribute('aria-label',`Quick Look — ${sheet ? 'Index Sheet' : record.name}`);
      const head = node('header','fb-look-toolbar');
      const close = button('Close Quick Look',closeQuick,'close');
      close.classList.add('fb-look-close');
      const resize = button(expanded ? 'Exit full-window preview' : 'Open full-window preview',event => {
        quick.expanded = !quick.expanded;
        dialog.classList.toggle('fb-look--expanded',quick.expanded);
        const control = event.currentTarget;
        control.setAttribute('aria-pressed',String(quick.expanded));
        const label = quick.expanded?'Exit full-window preview':'Open full-window preview';
        control.title = label;
        control.setAttribute('aria-label',label);
        control.querySelector('path').setAttribute('d',buttonPaths[quick.expanded?'minimize':'expand']);
      },expanded?'minimize':'expand');
      resize.setAttribute('aria-pressed',String(expanded));
      head.append(close,resize);
      if (ids.length > 1) {
        head.append(button('Previous item',()=>browseQuick(index-1),'left'),button('Next item',()=>browseQuick(index+1),'right'));
        const toggle = button(sheet?'Hide Index Sheet':'Index Sheet',()=>{
          quick.sheet = !sheet;
          renderQuick();
          dialog.querySelector('.fb-look-index-button').focus();
        },'index');
        toggle.classList.add('fb-look-index-button');
        toggle.setAttribute('aria-pressed',String(sheet));
        head.append(toggle);
      }
      head.append(node('h2',null,sheet?'Index Sheet':record.name));
      if (!sheet && record.kind==='image') {
        head.append(button('Zoom out',()=>zoomQuick(1/1.25),'minus'),button('Zoom in',()=>zoomQuick(1.25),'plus'),button('Rotate Left in preview',event=>{
          quick.rotation += event.altKey?90:-90;
          updateArt();
        },'rotate'));
      }
      if (!sheet && downloadable(record)) head.append(button('Share',()=>openShare(record),'share'));
      const stage = node('div',`fb-look-stage${sheet?' fb-look-stage--index':` fb-look-stage--${record.kind}`}`);
      if (sheet) {
        ids.forEach((id,i) => {
          const item = app.model.get(id);
          const tile = button(item.name,()=>browseQuick(i));
          tile.className = 'fb-look-tile';
          tile.replaceChildren(item.kind==='image'?specimen(item):fileGlyph(item.kind),node('strong',null,item.name),node('span',null,path(item)));
          if (i===index) tile.setAttribute('aria-current','true');
          stage.append(tile);
        });
      } else stage.append(specimen(record));
      const footer = node('footer','fb-look-footer');
      footer.append(node('span',null,sheet?`${ids.length} selected items`:path(record)));
      if (!sheet && ids.length > 1) footer.append(node('span',null,`${index+1} of ${ids.length}`));
      dialog.replaceChildren(head,stage,footer);
      updateArt();
    }
    function zoomQuick(factor) {
      quick.zoom = Math.max(.55,Math.min(3,quick.zoom*factor));
      updateArt();
    }
    function closeQuick() {
      if (!quick) return;
      const {dialog,origin} = quick;
      stopIn(dialog);
      dialog.close();
      dialog.remove();
      quick = null;
      focusAfter(origin);
    }
    function openQuick(id) {
      if (quick) { closeQuick(); return; }
      const selected = files();
      const ids = id && !selected.some(item=>item.id===id) ? [id] : selected.map(item=>item.id);
      if (!ids.length) return;
      if (playing) playing.pause();
      const origin = document.activeElement;
      const dialog = makeDialog('Quick Look','fb-look',closeQuick);
      const focusId = id || app.nav.selected()?.id;
      const index = ids.includes(focusId) ? ids.indexOf(focusId) : ids.length-1;
      quick = {dialog,origin,ids,index,zoom:1,rotation:0,expanded:false,sheet:false};
      renderQuick();
      dialog.addEventListener('keydown',event => {
        if (event.defaultPrevented) return;
        const key = event.key;
        const cmd = event.metaKey || event.ctrlKey;
        let action;
        if (key==='Escape') action = closeQuick;
        else if (key===' ' && (event.target===dialog || event.target.matches('.fb-look-close'))) action = closeQuick;
        else if (cmd && key==='Enter' && quick.ids.length>1) action = () => dialog.querySelector('.fb-look-index-button').click();
        else if (cmd && !quick.sheet && fileForQuickLook().kind==='image' && ['+','=','-'].includes(key)) action = () => zoomQuick(key==='-' ? .8 : 1.25);
        else if (!cmd && quick.ids.length > 1 && ['ArrowLeft','ArrowRight'].includes(key) && !event.target.matches('input')) action = () => browseQuick(quick.index+(key==='ArrowLeft'?-1:1));
        if (!action) return;
        event.preventDefault();
        event.stopPropagation();
        action();
      });
      dialog.showModal();
      dialog.querySelector('.fb-look-close').focus();
    }

    function infoBody(records) {
      const detail = node('div','fb-info-body');
      if (!records.length) {
        detail.append(node('p','fb-info-none','No Selection'));
        return detail;
      }
      const count = records.length;
      const record = records[0];
      const summary = node('div','fb-info-summary');
      const identity = node('div');
      identity.append(node('strong',null,count===1?record.name:`${count} items`),node('span',null,formatSize(multisize(records))));
      summary.append(fileGlyph(count===1?record.kind:'multiple'),identity);
      detail.append(summary);
      const group = (title, content, open = false) => {
        const section = node('details','fb-info-section');
        section.open = open;
        section.append(node('summary',null,title),content);
        detail.append(section);
      };
      if (count > 1) {
        const list = node('ul','fb-info-items');
        records.forEach(item=>list.append(node('li',null,path(item))));
        group('General',metadata([['Items',count],['Size',formatSize(multisize(records))]]),true);
        group('Items',list,true);
      } else {
        const rows = properties(record,true);
        const general = new Set(['Kind','Where','Created','Modified','Items','Original','Tags']);
        group('General',metadata(rows.filter(([name])=>general.has(name))),true);
        const more = rows.filter(([name])=>!general.has(name));
        if (more.length) group('More Info',metadata(more),true);
        if (record.kind!=='folder' && record.kind!=='alias') {
          const sample = node('div','fb-info-specimen');
          sample.append(specimen(record));
          group('Preview',sample);
        }
      }
      return detail;
    }
    function closeInfo(windowState) {
      stopIn(windowState.panel);
      windowState.panel.remove();
      if (windowState===info) info=null;
      else inspector=null;
      focusAfter(windowState.origin);
    }
    function drawInfo(windowState, records) {
      const signature = selectionSignature(records);
      if (signature===windowState.signature) return;
      stopIn(windowState.panel);
      windowState.signature = signature;
      const {panel,caption,close} = windowState;
      const body = infoBody(records);
      if (!records.length && windowState===info) body.querySelector('.fb-info-none').textContent='This item is no longer available.';
      const file = records.length===1?records[0].name:null;
      caption.textContent = windowState===inspector ? 'Inspector' : (file ? `${file} Info` : 'Get Info');
      panel.setAttribute('aria-label',caption.textContent);
      panel.replaceChildren(caption.parentElement,body);
      if (document.activeElement===document.body && windowState.hadFocus) close.focus();
    }
    function openInfo(live = false) {
      if (live && inspector) { closeInfo(inspector); return; }
      if (!live && info) closeInfo(info);
      const origin = document.activeElement;
      const panel = node('section',`fb-info${live?' fb-info--live':''}`);
      panel.setAttribute('role','dialog');
      const titlebar = node('header','fb-info-titlebar');
      const caption = node('h2');
      const state = {panel,caption,origin,ids:files().map(record=>record.id)};
      state.close = button('Close',()=>closeInfo(state),'close');
      titlebar.append(state.close,caption);
      panel.append(titlebar);
      panel.addEventListener('keydown',event=>{
        if (event.key!=='Escape') return;
        event.preventDefault();
        closeInfo(state);
      });
      floating.append(panel);
      if (live) inspector = state; else info = state;
      drawInfo(state,files());
      state.close.focus();
    }
    function downloadable(record) { return record && ['audio','text','image'].includes(record.kind); }
    function closeShare() {
      if (!share) return;
      const {dialog,origin,url} = share;
      dialog.close();
      dialog.remove();
      if (url) URL.revokeObjectURL(url);
      share = null;
      focusAfter(origin);
    }
    function openShare(record = app.nav.selected()) {
      if (!downloadable(record)) return;
      const origin = document.activeElement;
      const dialog = makeDialog('Share','fb-inspect-sheet',closeShare);
      const link = node('a','fb-inspect-button','Save a Copy…');
      const url = record.kind==='text' ? URL.createObjectURL(new Blob([record.text],{type:'text/plain;charset=utf-8'})) : null;
      link.href = url || record.src;
      link.download = record.name;
      share = {dialog,origin,url};
      const actions = node('div','fb-inspect-sheet-actions');
      actions.append(button('Done',closeShare),link);
      dialog.append(node('h2',null,'Share'),node('strong',null,record.name),node('p',null,path(record)),node('p',null,'Save a local copy. AirDrop and other sharing services are unavailable.'),actions);
      dialog.showModal();
      link.focus();
    }
    function previewSettings() {
      const origin = document.activeElement;
      const close = () => { dialog.close(); dialog.remove(); focusAfter(origin); };
      const dialog = makeDialog('Preview Options','fb-inspect-sheet',close);
      const fields = node('div','fb-preview-fields');
      for (const name of ['Where','Created','Modified','Duration','Author','Tags','Quick Actions']) {
        const label = node('label');
        const field = node('input');
        field.type = 'checkbox';
        field.checked = previewOptions.has(name);
        field.addEventListener('change',()=>{
          if (field.checked) previewOptions.add(name); else previewOptions.delete(name);
          if (metadataExpanded) metadataExpanded=false;
          drawPreview();
        });
        label.append(field,document.createTextNode(name));
        fields.append(label);
      }
      dialog.append(node('h2',null,'Preview Options'),fields,button('Done',close));
      dialog.showModal();
    }

    Object.assign(app.commands,{
      preview:{label:'Show Preview',key:'⇧⌘P',run:togglePreview},
      'preview-options':{label:'Show Preview Options',enabled:()=>showPreview,run:previewSettings},
      'quick-look':{label:'Quick Look',key:'Space',enabled:id=>id==null ? files().length>0 : Boolean(app.model.get(id)),run:openQuick},
      'get-info':{label:'Get Info',key:'⌘I',enabled:()=>files().length>0,run:()=>openInfo()},
      inspector:{label:'Show Inspector',key:'⌥⌘I',run:()=>openInfo(true)},
      'close-inspection':{label:'Close Inspection',key:'Esc',enabled:()=>Boolean(share||quick||inspector||info||showPreview),run:()=>{
        if (share) closeShare(); else if (quick) closeQuick(); else if (inspector) closeInfo(inspector); else if (info) closeInfo(info); else togglePreview();
      }},
      share:{label:'Share',enabled:()=>files().length===1&&downloadable(app.nav.selected()),run:()=>openShare()},
    });
    app.on(()=>{
      drawPreview();
      if (info) {
        info.hadFocus = info.panel.contains(document.activeElement);
        drawInfo(info,info.ids.map(id=>app.model.get(id)).filter(Boolean));
      }
      if (inspector) {
        inspector.hadFocus = inspector.panel.contains(document.activeElement);
        drawInfo(inspector,files());
      }
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) playing?.pause(); });
    return {renderColumn,onHostState({active,visible}) { if (!active || !visible) playing?.pause(); }};
  }
  window.FBInspection = {mount};
})();
