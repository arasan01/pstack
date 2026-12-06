(() => {
  'use strict';

  const workbench = document.getElementById('workbench');
  const editor = workbench.querySelector('#groups .group.active-group textarea.code-input');
  const explorer = workbench.querySelector('#explorer button[data-path]');
  const workspace = window.editorWorkspace;
  if (!editor || editor.readOnly || !editor.value || !explorer || !workspace) return;
  if (!['search', 'scm', 'debug', 'testing', 'extensions'].every(id => workbench.querySelector(`.activity button[data-view="${id}"]`))) return;

  window.StudioApp?.connect({
    id: 'editor-workspace',
    onState({ active, visible }) {
      workbench.dataset.studioState = active ? 'active' : visible ? 'background' : 'hidden';
    },
  });
})();
