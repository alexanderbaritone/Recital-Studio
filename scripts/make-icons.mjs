// Renders the PNG app icons from public/icons/icon.svg (needs Playwright with Chromium).
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const dir = new URL("../public/icons/", import.meta.url).pathname;
const svg = readFileSync(dir + "icon.svg", "utf8");
const b = await chromium.launch(), p = await b.newPage();
async function render(file, size, { pad = 0, bg = null, mono = false } = {}) {
  await p.setViewportSize({ width: size, height: size });
  const inner = mono
    ? svg.replace(/<rect width="512"[^>]*\/>/, "").replace(/fill="#fbeff2"/, 'fill="#fff"').replace(/stroke="#5cf2d6"/, 'stroke="#fff"')
    : svg;
  await p.setContent(`<html><body style="margin:0;background:${bg || "transparent"}"><div style="width:${size}px;height:${size}px;display:grid;place-items:center">
    <div style="width:${size - 2 * pad}px;height:${size - 2 * pad}px">${inner.replace("<svg ", '<svg width="100%" height="100%" ')}</div></div></body></html>`);
  await p.screenshot({ path: dir + file, omitBackground: !bg });
}
await render("icon-192.png", 192);
await render("icon-512.png", 512);
// maskable: full-bleed background, artwork inside the safe zone
await render("maskable-512.png", 512, { pad: 52, bg: "#5e0b1f" });
await render("apple-touch-icon.png", 180, { bg: "#5e0b1f" });
await render("badge-96.png", 96, { mono: true });
await b.close();
console.log("icons written");
