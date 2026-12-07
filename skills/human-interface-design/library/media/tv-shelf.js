(() => {
  const centerX = node => {
    const {left, right} = node.getBoundingClientRect();
    return (left + right) / 2;
  };

  function nearestByCenter(nodes, x) {
    let nearest;
    let best = Infinity;
    for (const node of nodes) {
      const distance = Math.abs(centerX(node) - x);
      if (distance < best) {
        nearest = node;
        best = distance;
      }
    }
    return nearest;
  }

  function verticalNeighbor(nodes, from, step) {
    const top = from.offsetTop;
    let closestRow = Infinity;
    let best = Infinity;
    let nearest;
    const x = centerX(from);
    for (const node of nodes) {
      const row = (node.offsetTop - top) * step;
      if (row <= 0 || row > closestRow) continue;
      const distance = Math.abs(centerX(node) - x);
      if (row < closestRow || distance < best) {
        closestRow = row;
        best = distance;
        nearest = node;
      }
    }
    return nearest;
  }

  const hid = globalThis.HID ??= {};
  Object.assign(hid.media ??= {}, {nearestByCenter, verticalNeighbor});
})();
