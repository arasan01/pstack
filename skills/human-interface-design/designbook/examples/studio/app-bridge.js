(() => {
  'use strict';

  let connected = false;
  const params = new URLSearchParams(location.search);
  const instance = params.get('instance');
  const host = window.parent;
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;

  function captureSelection(target) {
    const { selectionStart: start, selectionEnd: end, selectionDirection: direction } = target;
    if (typeof start === 'number' && typeof target.setSelectionRange === 'function') {
      return { start, end, direction };
    }
    if (!target.isContentEditable) return null;
    const { anchorNode, anchorOffset, focusNode, focusOffset } = document.getSelection();
    if (!target.contains(anchorNode) || !target.contains(focusNode)) return null;
    return { anchorNode, anchorOffset, focusNode, focusOffset };
  }

  function restoreSelection(target, saved) {
    if (!saved) return;
    if ('start' in saved) {
      const { start, end, direction } = saved;
      if (typeof target.selectionStart === 'number' &&
          (target.selectionStart !== start || target.selectionEnd !== end || target.selectionDirection !== direction)) {
        target.setSelectionRange(start, end, direction);
      }
      return;
    }
    const { anchorNode, anchorOffset, focusNode, focusOffset } = saved;
    const length = (node) => node.nodeType === Node.TEXT_NODE ? node.length : node.childNodes.length;
    if (!target.isContentEditable || !target.contains(anchorNode) || !target.contains(focusNode) ||
        anchorOffset > length(anchorNode) || focusOffset > length(focusNode)) return;
    const selection = document.getSelection();
    if (selection.anchorNode !== anchorNode || selection.anchorOffset !== anchorOffset ||
        selection.focusNode !== focusNode || selection.focusOffset !== focusOffset) {
      selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
    }
  }

  window.StudioApp = Object.freeze({
    connect({ id, onState }) {
      if (connected || host === window || params.get('studio') !== '1' || !instance) return;
      connected = true;
      let lastWork = null;
      let selectionBeforeBlur = null;
      let active = false;
      let visible = false;
      let lastNavigation = -Infinity;
      let latestRequest = 0;
      let cancellableRequest = null;

      function reply(request, restored, cancelled = false) {
        host.postMessage({
          type: 'studio:work-focus-resumed', id, instance, request, restored,
          ...(cancelled ? { cancelled: true } : {}),
        }, origin);
      }

      function noteNavigation(event) {
        if (!event.isTrusted || (event.type === 'keydown' && event.key !== 'Tab')) return;
        lastNavigation = performance.timeOrigin + event.timeStamp;
        if (cancellableRequest && Date.now() <= cancellableRequest.deadline) {
          reply(cancellableRequest.request, false, true);
        }
        cancellableRequest = null;
      }

      document.addEventListener('keydown', noteNavigation, true);
      document.addEventListener('pointerdown', noteNavigation, true);

      document.addEventListener('focusin', (event) => {
        if (!event.isTrusted) return;
        const target = event.composedPath()[0];
        if (target === document.body || target === document.documentElement || typeof target.focus !== 'function') return;
        lastWork = target;
        selectionBeforeBlur = null;
      }, true);
      document.addEventListener('focusout', (event) => {
        if (event.isTrusted && event.composedPath()[0] === lastWork) {
          selectionBeforeBlur = captureSelection(lastWork);
        }
      }, true);

      function resumeWork() {
        const target = lastWork;
        if (!active || !visible || !document.hasFocus() || !target?.isConnected) return false;
        if (target.matches(':focus')) return true;
        const selection = selectionBeforeBlur ?? captureSelection(target);
        target.focus({ preventScroll: true });
        if (!document.hasFocus() || !target.matches(':focus')) return false;
        restoreSelection(target, selection);
        return true;
      }

      window.addEventListener('message', ({ data, origin: sender, source }) => {
        if (source !== host || (!file && sender !== origin) || !data || data.id !== id || data.instance !== instance) return;
        if (data.type === 'studio:state') {
          if (typeof data.active !== 'boolean' || typeof data.visible !== 'boolean' ||
              (data.active && !data.visible)) return;
          ({ active, visible } = data);
          if (!active || !visible) cancellableRequest = null;
          onState?.({ active, visible });
        } else if (data.type === 'studio:resume-work-focus') {
          const { request, startedAt, deadline } = data;
          if (!Number.isSafeInteger(request) || request <= latestRequest ||
              (startedAt !== undefined && !Number.isFinite(startedAt)) ||
              (deadline !== undefined && !Number.isFinite(deadline))) return;
          latestRequest = request;
          cancellableRequest = null;
          if (lastNavigation >= startedAt || !active || !visible || !document.hasFocus()) {
            reply(request, false, true);
            return;
          }
          if (deadline !== undefined && Date.now() >= deadline) return;
          const restored = resumeWork();
          if (deadline !== undefined) cancellableRequest = { request, deadline };
          reply(request, restored);
        }
      });
      host.postMessage({ type: 'studio:ready', id, instance, resumeWorkFocus: true }, origin);
    },
  });
})();
