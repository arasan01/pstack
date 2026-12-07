(() => {
  for (const mount of document.querySelectorAll('[data-example]')) {
    const id = mount.dataset.example;
    const template = document.getElementById(id);
    mount.append(template.content.cloneNode(true));
    const markup = template.innerHTML.trimEnd().split('\n').slice(1)
      .map((line) => line.replace(/^ {4}/, '')).join('\n');
    document.querySelector(`[data-source="${id}"]`).textContent = markup;
  }
})();
