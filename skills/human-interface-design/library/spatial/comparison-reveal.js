(() => {
  'use strict';
  const hid = globalThis.HID ??= {};
  const spatial = hid.spatial ??= {};
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const normalize = value => Math.round(clamp(value, 0, 100) * 2) / 2;
  const keySteps = {ArrowLeft: -.5, ArrowDown: -.5, ArrowRight: .5, ArrowUp: .5, PageDown: -10, PageUp: 10};

  function mountReveal(surface, {clip, label, change, beforeStart}) {
    const host = document.createElement('div');
    host.innerHTML = `<div class="hid-reveal-rule" hidden></div>
      <div class="hid-reveal-grip" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" hidden>
        <span aria-hidden="true"><svg width="18" height="15" viewBox="0 0 18 15" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 4 3 7.5 6 11m6-7 3 3.5-3 3.5"/></svg></span>
      </div>`;
    const [rule, grip] = host.children;
    grip.setAttribute('aria-label', label);
    surface.append(rule, grip);
    let value, drag, draft;

    function paint() {
      if (grip.hidden) return;
      const width = surface.clientWidth;
      const percent = draft ?? value;
      const edge = width * percent / 100;
      clip.setAttribute('width', edge);
      clip.setAttribute('height', surface.clientHeight);
      rule.style.left = `${clamp(edge, 0, width - 2)}px`;
      grip.style.left = `${clamp(edge, 17, width - 17)}px`;
      grip.setAttribute('aria-valuenow', percent);
      grip.setAttribute('aria-valuetext', `${percent}%`);
      grip.title = `${label}: ${percent}%`;
    }

    function cancel() {
      if (!drag) return;
      const {pointer} = drag;
      drag = draft = undefined;
      if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
      paint();
    }

    grip.addEventListener('pointerdown', event => {
      if (drag || grip.hidden || event.button !== 0 || (beforeStart && !beforeStart())) return;
      event.stopPropagation();
      drag = {pointer: event.pointerId, x: event.clientX, value};
      grip.focus({preventScroll: true});
      grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove', event => {
      if (drag?.pointer !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const width = surface.clientWidth;
      if (!width || (Math.abs(dx) <= 1 && draft === undefined)) return;
      draft = normalize(drag.value + dx / width * 100);
      paint();
    });
    grip.addEventListener('pointerup', event => {
      if (drag?.pointer !== event.pointerId) return;
      const next = draft;
      cancel();
      if (next !== undefined) change(next);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) grip.addEventListener(type, event => {
      if (drag?.pointer === event.pointerId) cancel();
    });
    grip.addEventListener('keydown', event => {
      const {key} = event;
      if (key === 'Escape' && drag) {
        event.preventDefault();
        event.stopPropagation();
        cancel();
        return;
      }
      const next = key === 'Home' ? 0 : key === 'End' ? 100
        : Object.hasOwn(keySteps, key) ? (draft ?? value) + keySteps[key] : undefined;
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
      change(normalize(next));
    });

    return {
      render({value: next, hidden = false, light = false}) {
        value = next;
        if (hidden) cancel();
        rule.hidden = grip.hidden = hidden;
        grip.classList.toggle('hid-reveal-light', light);
        paint();
      },
      cancel,
      contains: target => grip.contains(target),
      get active() { return drag !== undefined; },
    };
  }

  spatial.mountReveal = mountReveal;
})();
