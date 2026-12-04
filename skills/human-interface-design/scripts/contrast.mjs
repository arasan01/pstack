// Relative luminance of opaque sRGB colors, per WCAG 2.2.
const colors = process.argv.slice(2);
if (colors.length !== 2 || colors.some(color => !/^#?[0-9a-f]{6}$/i.test(color))) {
  console.error("Usage: node contrast.mjs RRGGBB RRGGBB (opaque sRGB)");
  process.exit(2);
}
function luminance(color) {
  const linear = color.replace("#", "").match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
const [light, dark] = colors.map(luminance).sort((a, b) => b - a);
const ratio = (light + 0.05) / (dark + 0.05);
console.log(`Contrast ${ratio.toFixed(3)}:1; WCAG AA normal text: ${ratio >= 4.5 ? "pass" : "below threshold"}`);
