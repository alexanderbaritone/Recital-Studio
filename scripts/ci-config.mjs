// Used by the GitHub deploy workflow: finds the D1 database (making it on the first deploy) and writes its id,
// plus the optional repository variables CONTACT_EMAIL and DAILY_LIMIT, into wrangler.jsonc for this run only.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const NAME = 'recital-studio';
const wrangler = (...args) => execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const find = () => {
  const out = wrangler('d1', 'list', '--json');
  const list = JSON.parse(out.slice(out.indexOf('[')));
  return list.find((d) => d.name === NAME);
};

let db = find();
if (!db) {
  console.log(`Making the database "${NAME}" (first deploy)…`);
  wrangler('d1', 'create', NAME);
  db = find();
}
const id = db && (db.uuid || db.id);
if (!id) throw new Error('The D1 database could not be found or made. Check that the API token has D1 Edit permission.');

let cfg = fs.readFileSync('wrangler.jsonc', 'utf8');
cfg = cfg.replace(/"database_id":\s*"[^"]*"/, `"database_id": "${id}"`);
const mail = (process.env.CONTACT_EMAIL || '').trim();
if (/^[^\s"@]+@[^\s"@]+\.[^\s"@]+$/.test(mail)) cfg = cfg.replace(/"VAPID_SUBJECT":\s*"[^"]*"/, `"VAPID_SUBJECT": "mailto:${mail}"`);
const limit = (process.env.DAILY_LIMIT || '').trim();
if (/^\d{1,5}$/.test(limit)) cfg = cfg.replace(/"DAILY_LIMIT":\s*"[^"]*"/, `"DAILY_LIMIT": "${limit}"`);
fs.writeFileSync('wrangler.jsonc', cfg);
console.log(`Database ${NAME}: ${id}`);
