export async function captureWorkArea(regions) {
  await document.fonts.ready;
  if (!regions.length) throw new Error('Pick visible regions to keep before editing.');

  function capture(node, { selector, properties, within }) {
    if (!node?.getClientRects().length) return;
    const scope = within === undefined ? null : node.parentElement?.closest(within);
    if (within !== undefined && !scope) return;
    const style = getComputedStyle(node);
    if (style.visibility !== 'visible') return;

    const box = node.getBoundingClientRect();
    if (within !== undefined && (
      Math.max(0, box.left) >= Math.min(innerWidth, box.right) ||
      Math.max(0, box.top) >= Math.min(innerHeight, box.bottom)
    )) return;
    if (!properties.length) throw new Error(`Choose properties to keep for ${selector}.`);
    let origin;

    const value = {
      selector,
      styles: Object.fromEntries(properties.map(property => {
        let metric;
        switch (property) {
          case 'box-width': metric = box.width; break;
          case 'box-height': metric = box.height; break;
          case 'box-left':
          case 'box-top': {
            origin ??= scope?.getBoundingClientRect() ?? { left: 0, top: 0 };
            const edge = property === 'box-left' ? 'left' : 'top';
            metric = box[edge] - origin[edge];
            break;
          }
        }
        const value = metric === undefined ? style.getPropertyValue(property) : `${Math.round(metric * 100) / 100}px`;
        if (!value) throw new Error(`${selector}: unknown rendered property ${property}`);
        return [property, value];
      })),
    };
    if (within !== undefined) value.within = within;
    return value;
  }

  const values = regions.map(region => {
    const { selector, within } = region;
    if (within === undefined) {
      const value = capture(document.querySelector(selector), region);
      if (value) return value;
      throw new Error(`${selector} is not visible. Open the matching work state before capturing.`);
    }
    for (const node of document.querySelectorAll(selector)) {
      const value = capture(node, region);
      if (value) return value;
    }
    throw new Error(`${selector} is not visible within ${within}. Open the matching work state before capturing.`);
  });

  return { viewport: [innerWidth, innerHeight, devicePixelRatio], values };
}

export function compareWorkArea(before, after) {
  if (before.viewport.some((value, index) => value !== after.viewport[index])) {
    throw new Error(`Work-area viewport differs: ${before.viewport.join(' × ')} vs ${after.viewport.join(' × ')}`);
  }
  if (before.values.length !== after.values.length || !before.values.length) {
    throw new Error('Capture the same nonempty region list before and after editing.');
  }

  return before.values.flatMap(({ selector, styles, within }, index) => {
    const next = after.values[index];
    if (within !== next.within) {
      throw new Error(`Keep the same within selector for ${selector}.`);
    }
    if (selector !== next.selector || Object.keys(styles).length !== Object.keys(next.styles).length ||
        Object.keys(styles).some(property => !Object.hasOwn(next.styles, property))) {
      throw new Error(`Keep the same selector and property list for ${selector}.`);
    }
    return Object.entries(styles).flatMap(([property, old]) => {
      const value = next.styles[property];
      return old === value ? [] : [{ selector, property, before: old, after: value }];
    });
  });
}
