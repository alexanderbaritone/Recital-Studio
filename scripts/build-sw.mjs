// Fills in the service worker's list of app files and a version taken from their contents,
// so every deploy that changes a file installs as a new version on people's devices.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const root = new URL("../public/", import.meta.url).pathname;
const skip = new Set(["sw.js", "_headers"]);
const files = [], pages = [];
(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".html")) pages.push(relative(root, p)); // pages are fetched fresh, but still count towards the version
    else if (!skip.has(name) && !name.startsWith(".") && !name.endsWith(".map") && !name.startsWith("LICENSE") && !name.endsWith(".md")) files.push(relative(root, p));
  }
})(root);

const hash = createHash("sha256");
for (const f of [...files, ...pages]) hash.update(f).update(readFileSync(join(root, f)));
const version = hash.digest("hex").slice(0, 12);

const swPath = join(root, "sw.js");
let sw = readFileSync(swPath, "utf8");
sw = sw.replace(/\/\*VERSION\*\/.*?\/\*END\*\//, `/*VERSION*/'${version}'/*END*/`);
sw = sw.replace(/\/\*FILES\*\/[\s\S]*?\/\*END\*\//, `/*FILES*/${JSON.stringify(files.map((f) => f.split("\\").join("/")))}/*END*/`);
writeFileSync(swPath, sw);
console.log(`service worker: version ${version}, ${files.length} files`);
