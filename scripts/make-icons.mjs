// Renders the PNG app icons from public/icons/icon.svg (needs Playwright with Chromium).
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const dir = new URL("../public/icons/", import.meta.url).pathname;
const svg = readFileSync(dir + "icon.svg", "utf8");
const b = await chromium.launch(), p = await b.newPage();
async function render(file, size, { pad = 0, bg = null, mono = false, square = false, bare = false } = {}) {
  await p.setViewportSize({ width: size, height: size });
  const inner = mono
    ? svg.replace(/<rect width="512"[^>]*\/>/, "").replace(/fill="#fbeff2"/, 'fill="#fff"').replace(/stroke="#5cf2d6"/, 'stroke="#fff"')
    : square ? svg.replace(/(<rect width="512" height="512") rx="112"/, "$1")
    : bare ? svg.replace(/<rect width="512"[^>]*\/>/, "")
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
// the phone app (mobile/): an opaque 1024 icon for the stores, Android's adaptive layers, and the splash artwork
const app = new URL("../mobile/assets/", import.meta.url).pathname;
const renderTo = (path, size, opts) => render("../../mobile/assets/" + path, size, opts);
await renderTo("icon.png", 1024, { square: true }); // the phone rounds the corners itself
await renderTo("android-icon-foreground.png", 1024, { pad: 230, bare: true });
await renderTo("android-icon-monochrome.png", 1024, { pad: 230, mono: true });
await renderTo("splash-icon.png", 512);
await renderTo("notification-icon.png", 96, { pad: 4, mono: true });
await p.setViewportSize({ width: 1024, height: 1024 });
await p.setContent('<html><body style="margin:0;background:radial-gradient(circle at 30% 15%,#8a1a39,#4a0818 95%)"></body></html>');
await p.screenshot({ path: app + "android-icon-background.png" });
await render("badge-96.png", 96, { mono: true });
await b.close();
console.log("icons written");
