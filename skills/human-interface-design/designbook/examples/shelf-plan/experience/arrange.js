(() => {
  const M=window.ShelfModel;

  function mount(container,{doc,fixture,esc,focus,notify,onPreview,onCommit}) {
    const state=doc.ui.arrangement??={open:false,shelfId:null,ids:[],dx:'0',dy:'0'};
    container.innerHTML=`<form class="sp-arrange" aria-label="Move group" hidden>
      <header><b>Move group</b><span data-arrange-scope></span></header>
      <fieldset><legend>Placements to move together</legend><div class="sp-arrange-targets" data-arrange-targets></div></fieldset>
      <div class="sp-arrange-controls">
        <label>Δx <small>mm</small><input type="text" name="dx" data-ed-focus="arrange:dx" autocomplete="off" spellcheck="false"></label>
        <label>Δdepth <small>mm</small><input type="text" name="dy" data-ed-focus="arrange:dy" autocomplete="off" spellcheck="false"></label>
        <button type="submit" data-ed-focus="arrange:apply">Apply group move</button>
        <button type="button" data-arrange-cancel data-ed-focus="arrange:cancel">Cancel group move</button>
      </div>
      <p class="sp-arrange-direction">Positive Δx moves right; positive Δdepth moves toward the shelf front.</p>
      <div role="status">
        <p class="sp-arrange-status" data-arrange-status></p>
        <ul class="sp-arrange-errors" data-arrange-errors hidden></ul>
      </div>
    </form>`;
    const form=container.firstElementChild;
    const scope=form.querySelector('[data-arrange-scope]');
    const targets=form.querySelector('[data-arrange-targets]');
    const selection=targets.closest('fieldset');
    const status=form.querySelector('[data-arrange-status]');
    const errors=form.querySelector('[data-arrange-errors]');
    const submit=form.querySelector('[type=submit]');
    const cancelButton=form.querySelector('[data-arrange-cancel]');
    const dx=form.elements.namedItem('dx'), dy=form.elements.namedItem('dy');
    let drawnPlacements, drawnShelf;
    const shelfName=id=>fixture.shelves.find(s=>s.id===id).name;
    const pending=()=>M.pendingGroup(doc);
    const position=p=>`X ${M.decimal(p.x)} · Depth ${M.decimal(p.y)} mm`;

    function drawTargets() {
      if (drawnPlacements===doc.placements&&drawnShelf===state.shelfId) return;
      drawnPlacements=doc.placements;
      drawnShelf=state.shelfId;
      const shelfPlacements=doc.placements.filter(p=>p.shelfId===state.shelfId);
      if (!pending()) state.ids=state.ids.filter(id=>shelfPlacements.some(p=>p.id===id));
      targets.innerHTML=shelfPlacements.map(p=>{
        const product=M.product(p.sku);
        return `<label class="sp-arrange-target">
          <input type="checkbox" value="${esc(p.id)}" data-ed-focus="arrange:pick:${esc(p.id)}">
          <i class="sp-arrange-swatch" style="--arrange-color:${esc(product.color)}" aria-hidden="true"></i>
          <span><b>${esc(product.name)}</b><small>${esc(p.id)} · <span data-arrange-position>${position(p)}</span></small></span>
        </label>`;
      }).join('');
      if (!shelfPlacements.length) targets.textContent='No placements on this shelf.';
    }

    function refresh(publish=true) {
      form.hidden=!state.open;
      if (!state.open) {
        if (publish) onPreview(null);
        return;
      }
      const shelf=shelfName(state.shelfId);
      scope.textContent=`${fixture.name} · ${shelf} only`;
      drawTargets();
      const singlePending=M.pendingPlacement(doc);
      selection.disabled=dx.disabled=dy.disabled=singlePending;
      if (dx.value!==state.dx) dx.value=state.dx;
      if (dy.value!==state.dy) dy.value=state.dy;
      const result=M.previewGroup(fixture.id,state);
      const candidates=result.changed?new Map(result.items.map(p=>[p.id,p])):null;
      for (const target of targets.querySelectorAll('input')) {
        target.checked=state.ids.includes(target.value);
        const readout=target.closest('label').querySelector('[data-arrange-position]');
        const candidate=candidates?.get(target.value);
        const p=doc.placements.find(p=>p.id===target.value);
        const before=position(p);
        const text=candidate?`${before} → ${position(candidate)}`:before;
        if (readout.textContent!==text) readout.textContent=text;
      }
      const ready=result.ok&&result.changed;
      const failed=(!result.ok&&pending())||singlePending;
      const inspection=uiInspection(shelf);
      const message=failed?'Not applied':ready?'Preview · not applied':state.ids.length<2?'Check at least two placements.':'Enter a nonzero offset to preview the move.';
      const text=`${state.ids.length} checked · ${message}${inspection}`;
      if (status.textContent!==text) status.textContent=text;
      form.classList.toggle('invalid',failed);
      errors.hidden=!failed;
      if (failed) {
        const details=result.errors.map(error=>`<li>${esc(error)}</li>`).join('');
        if (errors.innerHTML!==details) errors.innerHTML=details;
      }
      submit.disabled=!ready;
      if (publish) onPreview(result.items.length?result:null);
    }

    function uiInspection(shelf) {
      if (doc.ui.view==='front'&&pending()) return ' · Use Top or 3D to inspect depth.';
      if (doc.ui.view==='top'&&doc.ui.shelfId!==state.shelfId) return ` · Return to ${shelf} or switch to 3D to see this group.`;
      return '';
    }

    function open() {
      if (!state.open) {
        state.open=true;
        state.shelfId=doc.ui.shelfId;
      }
      refresh();
      if (selection.disabled) focus('arrange:cancel');
      else focus(targets.querySelector('input')?.dataset.edFocus??'arrange:dx');
    }

    function close() {
      Object.assign(state,{open:false,shelfId:null,ids:[],dx:'0',dy:'0'});
      refresh();
    }

    function cancel() {
      if (!state.open) return;
      close();
      notify('Group move canceled');
      focus('act:arrange');
    }

    targets.addEventListener('change',event=>{
      const {value,checked}=event.target;
      state.ids=checked?[...state.ids,value]:state.ids.filter(id=>id!==value);
      refresh();
    });
    form.addEventListener('input',event=>{
      if (event.target!==dx&&event.target!==dy) return;
      state[event.target.name]=event.target.value;
      refresh();
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const result=M.applyGroup(fixture.id,state);
      if (!result.ok||!result.changed) {refresh();return;}
      close();
      onCommit(result);
      notify(`Moved ${result.items.length} placements on ${shelfName(result.items[0].shelfId)}`);
      focus('act:arrange');
    });
    form.addEventListener('keydown',event=>{
      if (event.key!=='Escape'||event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    });
    cancelButton.addEventListener('click',cancel);
    refresh(false);
    return {open,close,refresh,pending,cancel};
  }
  window.ShelfArrange={mount};
})();
