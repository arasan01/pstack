(() => {
  'use strict';

  const app = window.TypeProof;
  const { model, commands, hosts } = app;
  const root = document.getElementById('type-proof');
  const perStory = new Map();
  const perDocument = new Map();
  const perFind = new Map();
  const segments = new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const endOf = change => change.start + change.after.length;
  const changeOrder = (a,b) => a.start-b.start || Number(!!a.after.length)-Number(!!b.after.length);
  const now = () => new Date().toISOString();
  let serial = 0;
  let visibleFind = null;

  const id = kind => `${kind}-${Date.now().toString(36)}-${++serial}`;
  const user = () => app.currentUser();
  function node(tag,className,text) {
    const el = document.createElement(tag);
    if (className) el.className=className;
    if (text!==undefined) el.textContent=text;
    return el;
  }
  function button(label,run,{className='',disabled=false,text=label}={}) {
    const control=node('button',`tp-review-button ${className}`,text);
    control.type='button';
    control.disabled=disabled;
    control.title=label;
    if (text!==label) control.setAttribute('aria-label',label);
    control.addEventListener('click',run);
    return control;
  }
  function typedControl(el) {
    for (const type of ['beforeinput','input','paste','copy','cut','drop','compositionstart','compositionend','keydown']) {
      el.addEventListener(type,event=>event.stopPropagation());
    }
    return el;
  }
  function ignore(el) {
    el.dataset.sourceIgnore='';
    el.contentEditable='false';
    return el;
  }
  function prefs() {
    const key=model.activeDocument.id;
    if (!perDocument.has(key)) perDocument.set(key,{notes:true,markup:true});
    return perDocument.get(key);
  }
  function review(story=model.activeStory) {
    const key=JSON.stringify([model.activeDocument.id,story.id]);
    if (!perStory.has(key)) perStory.set(key,{note:null,folded:new Set(),drafts:new Map(),newNote:null,change:null});
    return perStory.get(key);
  }
  const canEdit = (story=model.activeStory) => !!story && model.canEdit(story.id);
  const storyReady = () => !!model.activeStory;
  const docReady = () => !!model.activeDocument;
  const currentNote = () => storyReady() && model.activeStory.working.notes.find(note=>note.id===review().note);
  const currentChange = () => storyReady() && model.activeStory.working.changes.find(change=>change.id===review().change);

  function trimChange(change) {
    const {before,after}=change;
    if (before===after) return null;
    let left=0, right=0;
    const old=[...before], next=[...after];
    while (left<old.length && left<next.length && old[left]===next[left]) left++;
    while (right<old.length-left && right<next.length-left && old.at(-1-right)===next.at(-1-right)) right++;
    const shift=next.slice(0,left).join('').length;
    return {...change,start:change.start+shift,before:old.slice(left,old.length-right).join(''),after:next.slice(left,next.length-right).join('')};
  }

  // A replacement's surviving subranges share its original text in order, without splitting a grapheme.
  function sliceChange(change,from,to,identity=change.id) {
    const {before,after}=change;
    function originalOffset(offset) {
      if (offset===after.length) return before.length;
      if (!offset || !before.length) return 0;
      const approx=Math.floor(offset*before.length/after.length);
      return segments.segment(before).containing(approx)?.index ?? before.length;
    }
    return {...change,id:identity,start:change.start+from,before:before.slice(originalOffset(from),originalOffset(to)),after:after.slice(from,to)};
  }

  function trackedEdit(draft,range) {
    const { start,end,text }=range;
    const changes=[...draft.changes].sort(changeOrder);
    const delta=text.length-end+start;
    if (!draft.tracking) {
      draft.changes=changes.flatMap(change=>{
        const a=change.start,b=endOf(change);
        if (a===b) return [{...change,start:a<=start?a:a>=end?a+delta:start}];
        if (b<=start) return [change];
        if (a>=end) return [{...change,start:a+delta}];
        const parts=[];
        if (a<start) parts.push(sliceChange(change,0,start-a));
        if (b>end) {
          const right=sliceChange(change,end-a,change.after.length,parts.length?id('change'):change.id);
          right.start+=delta;
          parts.push(right);
        }
        return parts.map(trimChange).filter(Boolean);
      }).sort(changeOrder);
      app.editText(draft,range);
      return;
    }

    const connected=changes.filter(change=>change.start<=end && endOf(change)>=start);
    let first=start, last=end;
    for (const change of connected) { first=Math.min(first,change.start);last=Math.max(last,endOf(change)); }
    let before=draft.text.slice(first,last);
    for (let i=connected.length-1;i>=0;i--) {
      const change=connected[i];
      before=before.slice(0,change.start-first)+change.before+before.slice(endOf(change)-first);
    }
    const after=draft.text.slice(first,start)+text+draft.text.slice(end,last);
    const change=trimChange({id:connected[0]?.id??id('change'),start:first,before,after,author:user(),modified:now()});
    const incoming=new Set(connected);
    draft.changes=changes.filter(old=>!incoming.has(old)).map(old=>old.start>=end?{...old,start:old.start+delta}:old);
    if (change) draft.changes.push(change);
    draft.changes.sort(changeOrder);
    app.editText(draft,range);
  }

  function selectedRange(story=model.activeStory) {
    const range=model.context.range;
    const end=Math.min(range.end,story.working.text.length);
    return {start:Math.min(range.start,end),end};
  }

  function relocateAnchor(anchor,oldText,newText) {
    if (oldText===newText) return anchor;
    let first=0, tail=0;
    while (first<oldText.length && first<newText.length && oldText[first]===newText[first]) first++;
    while (tail<oldText.length-first && tail<newText.length-first && oldText.at(-1-tail)===newText.at(-1-tail)) tail++;
    const oldEnd=oldText.length-tail, newEnd=newText.length-tail;
    const at=(position,right)=>position<first || (position===first&&!right)?position:position>=oldEnd?position+newEnd-oldEnd:right?newEnd:first;
    return {start:at(anchor.start,false),end:at(anchor.end,anchor.start!==anchor.end)};
  }

  function notesInOrder(story) { return [...story.working.notes].sort((a,b)=>a.anchor.start-b.anchor.start); }

  function displayDate(value) {
    if (!value) return '';
    const date=new Date(value);
    return Number.isNaN(date.getTime())?'':date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  }

  function revealNote(story,note,{openPanel=false,focus=true}={}) {
    if (!note) return;
    review(story).note=note.id;
    app.views.focusRange(story.id,note.anchor.start,note.anchor.end,{focus:focus&&!openPanel});
    if (openPanel) app.openPanel('notes',{focus:true});
  }

  function moveNote(delta,fromPanel=false) {
    const story=model.activeStory;
    const notes=notesInOrder(story);
    const index=notes.findIndex(note=>note.id===review().note);
    const at=index<0?(delta>0?0:notes.length-1):(index+delta+notes.length)%notes.length;
    revealNote(story,notes[at],{openPanel:model.view==='layout'&&!fromPanel,focus:!fromPanel});
    if (fromPanel) document.getElementById(delta>0?'tp-next-note':'tp-prev-note')?.focus();
  }

  function focusNoteInput(draft) {
    const owner=model.view==='layout'?document.getElementById('workspace-panel-content'):hosts.view;
    const field=owner?.querySelector(`textarea[data-note-draft="${CSS.escape(draft.id)}"]`);
    if (!field) return;
    field.focus({preventScroll:true});
    if (draft.range) field.setSelectionRange(...draft.range);
  }

  function beginNote(note=null) {
    const story=model.activeStory;
    const state=review(story);
    if (!canEdit(story)) return;
    const key=note?.id??state.newNote??id('note');
    if (!state.drafts.has(key)) {
      state.drafts.set(key,{id:key,existing:!!note,anchor:note?.anchor??selectedRange(story),baseText:story.working.text,text:note?.text??'',range:null});
    }
    if (!note) state.newNote=key;
    const draft=state.drafts.get(key);
    state.note=key;
    state.folded.delete(key);
    prefs().notes=true;
    if (model.view==='layout') {
      app.openPanel('notes');
      app.render('note-draft');
    } else {
      const anchor=note?.anchor??relocateAnchor(draft.anchor,draft.baseText,story.working.text);
      app.views.focusRange(story.id,anchor.start,anchor.end,{focus:false});
    }
    focusNoteInput(draft);
  }

  function saveNote(story,draft) {
    const state=review(story);
    const text=draft.text.trim();
    if (!text || !canEdit(story)) return;
    state.drafts.delete(draft.id);
    if (state.newNote===draft.id) state.newNote=null;
    const changed=model.transact(story.id,draft.existing?'Edit Note':'New Note',revision=>{
      if (draft.existing) {
        const note=revision.notes.find(item=>item.id===draft.id);
        if (note && note.text!==text) { note.text=text;note.modified=now(); }
      } else {
        revision.notes.push({id:draft.id,anchor:relocateAnchor(draft.anchor,draft.baseText,revision.text),text,author:user(),modified:now()});
      }
    });
    if (!changed) app.render('note-draft');
    document.getElementById('tp-edit-note')?.focus();
    const bookend=hosts.view.querySelector(`[data-note-end="${CSS.escape(draft.id)}"]`);
    if (bookend && model.view!=='layout') bookend.focus();
    if (changed) app.announce(draft.existing?'Note updated.':'Note added.');
  }

  function cancelNote(story) {
    const state=review(story);
    const draft=state.drafts.get(state.note);
    if (!draft) return;
    state.drafts.delete(draft.id);
    if (state.newNote===draft.id) state.newNote=null;
    if (!draft.existing) state.note=null;
    app.render('note-draft');
    if (model.view==='layout') document.getElementById('tp-edit-note')?.focus();
    else app.views.focusRange(story.id,draft.anchor.start,draft.anchor.end);
  }

  function deleteNote() {
    const story=model.activeStory,note=currentNote();
    if (!note) return;
    review(story).drafts.delete(note.id);
    if (model.transact(story.id,'Delete Note',revision=>{
      revision.notes.splice(revision.notes.findIndex(item=>item.id===note.id),1);
    })) app.announce('Note deleted.');
  }

  function renderNoteField(story,draft,inline=false) {
    const form=node('span',`tp-note-editor${inline?' is-inline':''}`);
    const field=typedControl(node('textarea','tp-review-field'));
    field.rows=inline?2:4;
    field.dataset.noteDraft=draft.id;
    field.setAttribute('aria-label',draft.existing?'Edit note text':'New note text');
    field.value=draft.text;
    field.maxLength=15000;
    field.disabled=!canEdit(story);
    const save=button(draft.existing?'Save Note':'Add Note',()=>saveNote(story,draft),{className:'strong',disabled:!draft.text.trim()||!canEdit(story)});
    const cancel=button('Cancel',()=>cancelNote(story));
    const actions=node('span','tp-note-actions');
    let focusedContext;
    function retain() {
      const range=[field.selectionStart,field.selectionEnd,field.selectionDirection];
      draft.range=range;
      if (focusedContext===model.context && focusedContext?.draftFocus?.id===draft.id) {
        model.updateContext({draftFocus:{id:draft.id,range}});
      }
    }
    field.addEventListener('focus',()=>{
      focusedContext=model.context;
      model.updateContext({
        focus:inline?'draft-inline':'draft-panel',
        draftFocus:{id:draft.id,range:[field.selectionStart,field.selectionEnd,field.selectionDirection]},
      });
    });
    field.addEventListener('input',()=>{ draft.text=field.value;save.disabled=!draft.text.trim();retain(); });
    field.addEventListener('focusout',retain);
    field.addEventListener('select',retain);
    field.addEventListener('keydown',event=>{
      if (event.key==='Escape') { event.preventDefault();cancelNote(story); }
      if (event.key==='Enter'&&(event.ctrlKey||event.metaKey)&&!save.disabled) { event.preventDefault();saveNote(story,draft); }
    });
    actions.append(cancel,save);
    form.append(field,actions);
    return form;
  }

  function inlineNote(story,note,state) {
    const wrapper=ignore(node('span',`tp-note-inline${state.note===note.id?' is-current':''}`));
    const folded=state.folded.has(note.id);
    const draft=state.note===note.id?state.drafts.get(note.id):null;
    const mark=button(folded?`Expand note by ${note.author}`:`Collapse note by ${note.author}`,()=>{
      state.note=note.id;
      if (folded) state.folded.delete(note.id);else state.folded.add(note.id);
      app.render('note-bookend');
      hosts.view.querySelector(`[data-note-end="${CSS.escape(note.id)}"]`)?.focus();
    },{text:'⟦',className:'tp-note-bookend'});
    mark.dataset.noteEnd=note.id;
    mark.setAttribute('aria-expanded',String(!folded));
    wrapper.append(mark);
    if (!folded) {
      if (draft) wrapper.append(renderNoteField(story,draft,true));
      else {
        const copy=node('span','tp-inline-note-text',note.text);
        copy.title=`Note by ${note.author}`;
        wrapper.append(copy);
        if (canEdit(story)) wrapper.append(button(`Edit inline note by ${note.author}`,()=>beginNote(note),{text:'✎',className:'tp-note-bookend'}));
      }
    }
    wrapper.append(node('span','tp-note-glyph','⟧'));
    return wrapper;
  }

  function panelNoteDraft() {
    if (!model.activeStory || (model.view!=='layout' && prefs().notes)) return null;
    const state=review();
    return state.drafts.get(state.note);
  }

  function notesPanel(host) {
    const story=model.activeStory;
    if (!story) { host.replaceChildren(node('p','tp-review-meta','Select a story.'));return; }
    const note=currentNote(), draft=panelNoteDraft();
    const ordered=notesInOrder(story);
    const panel=node('section','tp-review-panel');
    const actions=node('div','tp-review-tools');
    const previous=button('Previous Note',()=>moveNote(-1,true),{disabled:!ordered.length,text:'‹'});
    const next=button('Next Note',()=>moveNote(1,true),{disabled:!ordered.length,text:'›'});
    const edit=button('Edit Note',()=>beginNote(note),{disabled:!note||!canEdit(story),text:'✎'});
    const remove=button('Delete Note',deleteNote,{disabled:!note||!canEdit(story),text:'×'});
    previous.id='tp-prev-note';next.id='tp-next-note';edit.id='tp-edit-note';
    actions.append(previous,next,button('Go to Note Anchor',()=>revealNote(story,note),{disabled:!note,text:'↪'}),button('New Note',()=>beginNote(),{disabled:!canEdit(story),text:'+'}),edit,remove);
    const page=model.activeDocument.pages.find(item=>item.id===story.pageId);
    panel.append(actions,node('div','tp-review-meta',`${story.title} · Page ${page?.number??'—'} · ${note?`${ordered.indexOf(note)+1} / `:''}${ordered.length} ${ordered.length===1?'note':'notes'}`));
    if (draft) panel.append(renderNoteField(story,draft));
    else if (note) {
      panel.append(node('h3','tp-review-author',note.author));
      const date=displayDate(note.modified);
      if (date) panel.append(node('p','tp-review-meta',date));
      panel.append(node('p','tp-note-body',note.text));
      const count=note.text.match(/\S+/g)?.length??0;
      panel.append(node('p','tp-review-meta',`${count} ${count===1?'word':'words'} · ${note.text.length} characters`));
    } else panel.append(node('p','tp-review-meta',ordered.length?'Select an anchor or choose Next Note.':'No notes on this story.'));
    if (draft && host.contains(document.activeElement) && document.activeElement.dataset.noteDraft===draft.id) {
      const field=document.activeElement;
      draft.range=[field.selectionStart,field.selectionEnd,field.selectionDirection];
      host.replaceChildren(panel);
      focusNoteInput(draft);
    } else host.replaceChildren(panel);
  }

  const anchorMeasure=document.createElement('canvas').getContext('2d');
  function layoutNotes(frame,{story,revision,composition}) {
    if (!prefs().notes) return;
    for (const note of revision.notes) {
      const at=note.anchor.start;
      if (at>=composition.fitEnd && composition.overset.length) continue;
      const lineIndex=composition.fitted.findIndex((line,index)=>at>=line.start&&(at<line.end||(index===composition.fitted.length-1&&at===line.end)));
      const anchor=ignore(button(`Note by ${note.author}: ${note.text}`,()=>revealNote(story,note,{openPanel:true}),{text:'▣',className:'tp-layout-note'}));
      const line=composition.fitted[lineIndex];
      anchorMeasure.font=composition.font;
      const x=line?anchorMeasure.measureText(revision.text.slice(line.start,at)).width:0;
      anchor.style.left=`${Math.min(story.frame.width-12,x)}px`;
      anchor.style.top=`${Math.max(0,lineIndex)*composition.lineHeight-9}px`;
      anchor.classList.toggle('is-current',review(story).note===note.id);
      frame.append(anchor);
    }
  }

  function moveChange(delta,fromPanel=false) {
    const story=model.activeStory;
    const changes=story.working.changes;
    const index=changes.findIndex(change=>change.id===review().change);
    const at=index<0?(delta>0?0:changes.length-1):(index+delta+changes.length)%changes.length;
    const change=changes[at];
    if (!change) return;
    review().change=change.id;
    prefs().markup=true;
    app.views.focusRange(story.id,change.start,endOf(change),{view:model.view==='layout'?'galley':model.view,focus:!fromPanel});
    if (fromPanel) document.getElementById(delta>0?'tp-next-change':'tp-prev-change')?.focus();
  }

  function resolveChanges(choice,target) {
    const story=model.activeStory;
    if (!canEdit(story)) return;
    const state=review(story);
    const active=currentChange();
    const range=target==='selection'?selectedRange(story):null;
    const verb=choice==='reject'?'Reject':'Accept';
    const label=`${verb} ${target==='all'?'All Changes':target==='selection'?'Selected Changes':'Change'}`;
    const success=model.transact(story.id,label,draft=>{
      const pieces=[];
      function keep(change,selected=false) { if (change.before!==change.after) pieces.push({change,selected}); }
      for (const change of [...draft.changes].sort(changeOrder)) {
        if (!range) { keep(change,target==='all'||change.id===active?.id);continue; }
        if (endOf(change)===change.start) { keep(change,range.start<=change.start&&change.start<range.end);continue; }
        if (change.start>=range.end||endOf(change)<=range.start) { keep(change);continue; }
        const from=Math.max(0,range.start-change.start), to=Math.min(change.after.length,range.end-change.start);
        if (!from && to===change.after.length) { keep(change,true);continue; }
        if (from) keep(sliceChange(change,0,from));
        keep(sliceChange(change,from,to,id('change')),true);
        if (to<change.after.length) keep(sliceChange(change,to,change.after.length,id('change')));
      }
      if (!pieces.some(item=>item.selected)) return;
      if (choice==='reject') for (let i=pieces.length-1;i>=0;i--) {
        const {change,selected}=pieces[i];
        if (!selected) continue;
        app.editText(draft,{start:change.start,end:endOf(change),text:change.before});
        const delta=change.before.length-change.after.length;
        for (let j=i+1;j<pieces.length;j++) if (!pieces[j].selected) pieces[j].change={...pieces[j].change,start:pieces[j].change.start+delta};
      }
      draft.changes=pieces.filter(item=>!item.selected).map(({change})=>change);
    },{render:false});
    if (success) {
      state.change=null;
      app.render('reviewed');
      app.announce(`${label} — ${story.title}.`);
    }
  }

  function toggleTracking() {
    const story=model.activeStory;
    if (!canEdit(story)) return;
    const on=!story.working.tracking;
    if (model.transact(story.id,on?'Enable Tracking':'Disable Tracking',revision=>{revision.tracking=on;})) app.announce(on?'Track Changes enabled.':'Track Changes paused for this story.');
  }

  function changesPanel(host) {
    const story=model.activeStory;
    if (!story) { host.replaceChildren(node('p','tp-review-meta','Select a story.'));return; }
    const {tracking,changes}=story.working;
    const selected=currentChange();
    const panel=node('section','tp-review-panel');
    const tools=node('div','tp-review-tools');
    const track=button('Track Changes',toggleTracking,{disabled:!canEdit(story)});
    const display=button(prefs().markup?'Hide Changes':'Show Changes',toggleMarkup);
    track.setAttribute('aria-pressed',String(tracking));
    const previous=button('Previous Change',()=>moveChange(-1,true),{disabled:!changes.length,text:'‹'});
    const next=button('Next Change',()=>moveChange(1,true),{disabled:!changes.length,text:'›'});
    previous.id='tp-prev-change';next.id='tp-next-change';
    tools.append(track,display,previous,next);
    const actions=node('div','tp-review-tools');
    for (const [word,choice] of [['Accept','accept'],['Reject','reject']]) {
      actions.append(button(`${word} Change`,()=>resolveChanges(choice,'current'),{disabled:!selected||!canEdit(story)}));
    }
    panel.append(tools,actions,node('p','tp-review-meta',`${story.title} · ${changes.length} ${changes.length===1?'change':'changes'}`));
    if (selected) {
      panel.append(node('h3','tp-review-author',selected.author));
      const date=displayDate(selected.modified);
      if (date) panel.append(node('p','tp-review-meta',date));
      if (selected.before) panel.append(node('del','tp-change-before',selected.before));
      if (selected.after) panel.append(node('ins','tp-change-after',selected.after));
    } else panel.append(node('p','tp-review-meta',changes.length?'Choose Next Change to inspect a revision.':'No pending text changes.'));
    if (model.view==='layout') panel.append(node('p','tp-review-meta','Markup appears in Galley and Story, not Layout.'));
    else if (!canEdit(story)) panel.append(node('p','tp-review-meta','Check out the story to review changes.'));
    host.replaceChildren(panel);
  }

  function toggleMarkup() { prefs().markup=!prefs().markup;app.render('show-changes'); }
  function toggleNotes() { prefs().notes=!prefs().notes;app.render('show-notes'); }

  function reviewSlice(span,{story,revision,start,end,view}) {
    const flags=prefs(), state=review(story);
    const saved=revision.notes;
    const draft=state.drafts.get(state.newNote);
    const notes=flags.notes?(draft?[...saved,{...draft,author:user(),anchor:relocateAnchor(draft.anchor,draft.baseText,revision.text)}]:saved):[];
    const changes=flags.markup?revision.changes:[];
    const search=perFind.get(model.activeDocument.id);
    const pending=search?.open?search.active:null;
    const match=pending?.storyId===story.id&&pending.source===revision.text?pending:null;
    const owns=position=>start<=position&&(position<end||(position===end&&end===revision.text.length&&(!revision.text.endsWith('\n')||view==='story'||start===end)));
    const notesHere=notes.filter(note=>owns(note.anchor.start));
    const beforeHere=changes.filter(change=>change.before&&owns(change.start));
    const spans=[...changes.filter(change=>endOf(change)>start&&change.start<end),...(match&&match.end>start&&match.start<end?[{...match,after:revision.text.slice(match.start,match.end),find:true}]:[])];
    if (!notesHere.length && !beforeHere.length && !spans.length) return;
    span.classList.toggle('tp-changed-run',beforeHere.length>0||spans.some(change=>!change.find));
    const points=[...new Set([start,end,...notesHere.map(note=>note.anchor.start),...beforeHere.map(change=>change.start),...spans.flatMap(change=>[Math.max(start,change.start),Math.min(end,endOf(change))])])].sort((a,b)=>a-b);
    const content=document.createDocumentFragment();
    for (const [index,at] of points.entries()) {
      for (const change of beforeHere) if (change.start===at) {
        const deleted=ignore(node('del','tp-inline-deleted',change.before));
        deleted.classList.toggle('is-current',state.change===change.id);
        deleted.title=`Deleted by ${change.author}`;
        content.append(deleted);
      }
      for (const note of notesHere) if (note.anchor.start===at) content.append(inlineNote(story,note,state));
      if (index===points.length-1) break;
      const next=points[index+1], value=revision.text.slice(at,next);
      const insert=spans.find(change=>!change.find&&change.start<=at&&next<=endOf(change));
      const found=match&&match.start<=at&&next<=match.end;
      const addition=insert?node('ins',`tp-inline-inserted${state.change===insert.id?' is-current':''}`,value):value;
      if (insert) addition.title=`Added by ${insert.author}`;
      if (found) { const mark=node('mark','tp-found-text');mark.append(addition);content.append(mark); }
      else content.append(addition);
    }
    span.replaceChildren(content);
  }

  function newSearch() {
    return {open:false,query:'',replacement:'',scope:'story',storyId:null,selection:null,caseSensitive:false,whole:false,active:null,field:null,message:''};
  }

  function session() {
    const key=model.activeDocument.id;
    if (!perFind.has(key)) perFind.set(key,newSearch());
    return perFind.get(key);
  }

  function searchMatches(search) {
    if (!search.query) return [];
    const escaped=search.query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const expression=new RegExp(search.whole?`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`:escaped,search.caseSensitive?'gu':'giu');
    const document=model.activeDocument;
    const stories=search.scope==='document'?document.stories:document.stories.filter(story=>story.id===search.storyId);
    return stories.flatMap(story=>{
      const source=story.working.text;
      const anchor=search.scope==='selection'?relocateAnchor(search.selection,search.baseText,source):{start:0,end:source.length};
      if (!anchor) return [];
      return [...source.matchAll(expression)].filter(match=>match.index>=anchor.start&&match.index+match[0].length<=anchor.end).map(match=>({storyId:story.id,start:match.index,end:match.index+match[0].length,source,copy:match[0]}));
    });
  }

  function setScope(search,value) {
    search.scope=value;
    search.storyId=model.activeStory.id;
    if (value==='selection') { search.selection=selectedRange();search.baseText=model.activeStory.working.text; }
    search.active=null;
    search.message='';
  }

  function updateSearchPanel(search=session()) {
    const hits=searchMatches(search);
    const active=search.active&&hits.find(hit=>hit.storyId===search.active.storyId&&hit.start===search.active.start&&hit.end===search.active.end&&hit.source===search.active.source);
    if (!active) search.active=null;
    const matchLocked=!!active&&!model.canEdit(active.storyId);
    const readonly=hits.some(hit=>!model.canEdit(hit.storyId));
    findUI.find.disabled=!search.query;
    findUI.find.textContent=active?'Find Next':'Find';
    findUI.change.disabled=!active||matchLocked;
    findUI.changeFind.disabled=!active||matchLocked;
    findUI.changeAll.disabled=!hits.length||readonly;
    findUI.selectionOption.disabled=selectedRange().end<=selectedRange().start && search.scope!=='selection';
    const story=model.activeDocument.stories.find(item=>item.id===search.storyId);
    findUI.scopeInfo.textContent=search.scope==='document'?model.activeDocument.title:story?.title??'No story';
    const detail=active?`${hits.indexOf(active)+1} of ${hits.length}`:search.query?`${hits.length} matches`:'';
    findUI.result.textContent=search.message||[detail,matchLocked?'Match is read-only.':readonly?'Some matches are read-only; Change All is unavailable.':''].filter(Boolean).join(' · ');
    return hits;
  }

  function keepFindFocus(search,event) {
    const field=event.target;
    if (!field.matches('input:not([type=checkbox])')) return;
    search.field={key:field.name,start:field.selectionStart,end:field.selectionEnd};
  }

  function restoreFindFocus(search, fallback=false) {
    const saved=search.field;
    const field=saved?findUI[saved.key]:fallback?findUI.query:null;
    if (!field) return;
    field.focus({preventScroll:true});
    if (saved) field.setSelectionRange(saved.start,saved.end);
    else field.select();
  }

  function showHit(hit) {
    const search=session();
    if (!hit) { search.message='No matches.';updateSearchPanel(search);return; }
    search.active=hit;
    search.message='';
    const last=document.activeElement;
    app.views.focusRange(hit.storyId,hit.start,hit.end);
    if (findUI.panel.contains(last)) last.focus({preventScroll:true});
    updateSearchPanel(search);
  }

  function nextMatch() {
    const search=session();
    const hits=updateSearchPanel(search);
    const at=search.active?hits.findIndex(hit=>hit.storyId===search.active.storyId&&hit.start===search.active.start):-1;
    showHit(hits[(at+1)%hits.length]);
  }

  function changeMatch(thenFind=false) {
    const search=session();
    updateSearchPanel(search);
    const hit=search.active;
    if (!hit || !model.canEdit(hit.storyId)) return;
    const story=model.activeDocument.stories.find(item=>item.id===hit.storyId);
    if (story.working.text!==hit.source) return;
    const delta=search.replacement.length-(hit.end-hit.start);
    if (hit.copy!==search.replacement && model.replaceText(hit.storyId,hit.start,hit.end,search.replacement,{label:'Replace Text',render:false})) {
      if (search.scope==='selection') {
        search.selection=relocateAnchor(search.selection,search.baseText,hit.source);
        search.selection={...search.selection,end:search.selection.end+delta};
        search.baseText=story.working.text;
      }
      search.active=null;
      search.message='Replaced one match.';
      app.views.focusRange(hit.storyId,hit.start,hit.start+search.replacement.length,{focus:false});
    }
    const hits=updateSearchPanel(search);
    if (!thenFind) return;
    const order=model.activeDocument.stories;
    const origin=order.indexOf(story);
    const after=hits.find(item=>item.storyId===hit.storyId&&item.start>=hit.start+search.replacement.length)||hits.find(item=>order.findIndex(candidate=>candidate.id===item.storyId)>origin);
    if (after??hits[0]) showHit(after??hits[0]);
  }

  function changeAll() {
    const search=session(), hits=updateSearchPanel(search);
    if (!hits.length||hits.some(hit=>!model.canEdit(hit.storyId))) return;
    const groups=new Map();
    for (const hit of hits) {
      if (hit.copy===search.replacement) continue;
      if (!groups.has(hit.storyId)) groups.set(hit.storyId,[]);
      groups.get(hit.storyId).push(hit);
    }
    let count=0;
    for (const [storyId,matches] of groups) {
      const changed=model.transact(storyId,'Replace All Text',draft=>{
        for (let i=matches.length-1;i>=0;i--) trackedEdit(draft,{...matches[i],text:search.replacement});
      },{render:false});
      if (!changed) continue;
      count+=matches.length;
      if (search.scope==='selection') {
        const source=matches[0].source;
        const anchor=relocateAnchor(search.selection,search.baseText,source);
        const delta=matches.reduce((sum,hit)=>sum+search.replacement.length-hit.end+hit.start,0);
        search.selection={start:anchor.start,end:anchor.end+delta};
        search.baseText=model.activeDocument.stories.find(story=>story.id===storyId).working.text;
      }
    }
    search.active=null;
    search.message=count?`Replaced ${count} ${count===1?'match':'matches'}.`:'No text changed.';
    app.render('replace-all');
    updateSearchPanel(search);
  }

  function closeFind() {
    const search=session();
    search.open=false;
    const hit=search.active;
    findUI.panel.hidden=true;
    app.render('close-find');
    const range=hit??{storyId:model.activeStory.id,...selectedRange()};
    app.views.focusRange(range.storyId,range.start,range.end);
  }

  function openFind() {
    const search=session();
    if (!search.storyId || search.scope==='story'&&search.storyId!==model.activeStory.id&&!search.open) setScope(search,'story');
    search.open=true;
    syncFindPanel();
    restoreFindFocus(search,true);
  }

  function labelled(text,input) { const label=node('label','tp-find-label',text);label.append(input);return label; }

  function buildFindPanel() {
    const panel=node('section','tp-find-panel');
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-labelledby','tp-find-title');
    panel.hidden=true;
    const header=node('header','tp-find-title','Find/Change');
    header.id='tp-find-title';
    header.append(button('Close Find/Change',closeFind,{text:'×'}));
    const tab=node('div','tp-find-tab','Text');
    const form=node('form','tp-find-body');
    const fields=node('div','tp-find-fields');
    const query=typedControl(node('input','tp-review-field'));
    const replacement=typedControl(node('input','tp-review-field'));
    for (const [key,field] of [['query',query],['replacement',replacement]]) {
      field.name=key;field.autocomplete='off';
      field.addEventListener('input',event=>{
        const search=session();search[key]=field.value;search.message='';
        if (key==='query') { search.active=null;app.render('find-query'); }
        keepFindFocus(search,event);updateSearchPanel(search);
      });
      field.addEventListener('select',event=>keepFindFocus(session(),event));
      field.addEventListener('focusout',event=>{ if (visibleFind) keepFindFocus(visibleFind,event); });
      field.addEventListener('keydown',event=>{
        if (event.key==='Escape') { event.preventDefault();closeFind(); }
        if (event.key==='Enter'&&!event.isComposing) { event.preventDefault();nextMatch(); }
      });
    }
    const scope=node('select','tp-review-field');
    const selectionOption=new Option('Selection','selection');
    scope.add(new Option('Story','story'));scope.add(new Option('Document','document'));scope.add(selectionOption);
    scope.addEventListener('change',()=>{if (scope.value==='selection'&&selectedRange().start===selectedRange().end) {scope.value=session().scope;return;}setScope(session(),scope.value);app.render('find-scope');});
    const flags=node('div','tp-find-flags');
    const check=(key,label)=>{
      const input=node('input','');input.type='checkbox';
      input.addEventListener('change',()=>{const search=session();search[key]=input.checked;search.active=null;search.message='';app.render('find-option');});
      const option=node('label','');option.append(input,label);flags.append(option);return input;
    };
    const scopeInfo=node('p','tp-review-meta');
    const result=node('output','tp-find-result');result.setAttribute('role','status');
    const options=node('div','tp-find-actions');
    const find=button('Find',nextMatch,{className:'strong'});
    const change=button('Change',()=>changeMatch());
    const changeAllButton=button('Change All',changeAll);
    const changeFind=button('Change/Find',()=>changeMatch(true));
    options.append(find,change,changeAllButton,changeFind,button('Done',closeFind));
    fields.append(labelled('Find What',query),labelled('Change To',replacement),labelled('Search',scope),scopeInfo,flags,result);
    form.append(fields,options);
    form.addEventListener('submit',event=>{event.preventDefault();nextMatch();});
    panel.addEventListener('keydown',event=>{if (event.key==='Escape') {event.preventDefault();closeFind();}});
    panel.append(header,tab,form);
    root.append(panel);
    return {panel,query,replacement,scope,selectionOption,scopeInfo,result,find,change,changeAll:changeAllButton,changeFind,caseSensitive:check('caseSensitive','Case Sensitive'),whole:check('whole','Whole Word')};
  }

  const findUI=buildFindPanel();

  function syncFindPanel() {
    const search=docReady()&&perFind.get(model.activeDocument.id);
    if (!search?.open) {
      findUI.panel.hidden=true;
      visibleFind=null;
      return;
    }
    if (visibleFind!==search) {
      for (const key of ['query','replacement','scope']) findUI[key].value=search[key];
      for (const key of ['caseSensitive','whole']) findUI[key].checked=search[key];
    }
    const resumed=visibleFind!==search;
    const wasFocused=findUI.panel.contains(document.activeElement);
    visibleFind=search;
    findUI.panel.hidden=false;
    updateSearchPanel(search);
    if (resumed&&search.field&&(wasFocused||document.activeElement?.closest('#workspace-documents'))) restoreFindFocus(search);
  }

  function register(key,menu,label,enabled,run,extra={}) { commands.register(key,{menu,label,enabled,run,...extra}); }
  app.setTextHandler(trackedEdit);
  app.views.setReviewRenderer(reviewSlice);
  app.views.setLayoutOverlay(layoutNotes);
  app.registerPanel('notes',{
    label:'Notes',
    render:notesPanel,
    hasResumeTarget(id) { return !!id && canEdit() && panelNoteDraft()?.id===id; },
  });
  app.registerPanel('changes',{label:'Track Changes',render:changesPanel});
  app.onRender(()=>{
    syncFindPanel();
    const bar=hosts.view.querySelector('.tp-source-strip');
    if (bar&&model.activeStory?.working.tracking) bar.append(node('span','tp-tracking-indicator','Track Changes On'));
  });

  register('edit.find-change','Edit','Find/Change…',storyReady,openFind,{shortcut:'Mod+F'});
  register('edit.find-next','Edit','Find Next',()=>storyReady()&&!!perFind.get(model.activeDocument.id)?.query,()=>{openFind();nextMatch();});
  register('notes.new','Notes','New Note',()=>canEdit(),()=>beginNote());
  register('notes.edit','Notes','Edit Note',()=>canEdit()&&!!currentNote(),()=>beginNote(currentNote()));
  register('notes.previous','Notes','Previous Note',()=>!!model.activeStory?.working.notes.length,()=>moveNote(-1));
  register('notes.next','Notes','Next Note',()=>!!model.activeStory?.working.notes.length,()=>moveNote(1));
  register('notes.go-to','Notes','Go to Note Anchor',()=>!!currentNote(),()=>revealNote(model.activeStory,currentNote()));
  register('notes.delete','Notes','Delete Note',()=>canEdit()&&!!currentNote(),deleteNote);
  register('view.notes','View','Show Notes',docReady,toggleNotes,{checked:()=>docReady()&&prefs().notes});
  register('notes.expand','Notes','Expand/Collapse Notes in Story',()=>!!model.activeStory?.working.notes.length,()=>{
    const state=review(), notes=model.activeStory.working.notes;
    state.folded=notes.every(note=>state.folded.has(note.id))?new Set():new Set(notes.map(note=>note.id));
    app.render('note-bookends');
  });
  register('changes.track','Changes','Track Changes in Current Story',()=>canEdit(),toggleTracking,{checked:()=>!!model.activeStory?.working.tracking});
  register('changes.show','Changes','Show Changes',docReady,toggleMarkup,{checked:()=>docReady()&&prefs().markup});
  register('changes.previous','Changes','Previous Change',()=>!!model.activeStory?.working.changes.length,()=>moveChange(-1));
  register('changes.next','Changes','Next Change',()=>!!model.activeStory?.working.changes.length,()=>moveChange(1));
  for (const [choice,name] of [['accept','Accept'],['reject','Reject']]) {
    register(`changes.${choice}`,'Changes',`${name} Change`,()=>canEdit()&&!!currentChange(),()=>resolveChanges(choice,'current'));
    register(`changes.${choice}-selection`,'Changes',`${name} Changes in Selection`,()=>{
      if (!canEdit()) return false;
      const range=selectedRange();
      return range.start<range.end&&model.activeStory.working.changes.some(change=>change.after.length?endOf(change)>range.start&&change.start<range.end:change.start>=range.start&&change.start<range.end);
    },()=>resolveChanges(choice,'selection'));
    register(`changes.${choice}-all`,'Changes',`${name} All Changes in Story`,()=>canEdit()&&!!model.activeStory?.working.changes.length,()=>resolveChanges(choice,'all'));
  }
})();
