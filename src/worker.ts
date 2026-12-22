/**
 * Recital Studio server: a Cloudflare Worker that serves the app (from ./public, as static assets)
 * and answers three things the browser can't do on its own:
 *
 *   /api/ask        the AI features (score analysis, fingering, IPA and translations, notes on pieces),
 *                   proxied to the Claude API so the API key never reaches the browser
 *   /api/auth/*     accounts: sign up, sign in, Continue with Google, two-step verification (see auth.ts)
 *   /api/push/*     reminders that arrive while the app is closed (Web Push)
 *   cron            every 5 minutes, sends the reminders that are due
 */
import Anthropic from "@anthropic-ai/sdk";
import { auth, authCleanup, whoIs } from "./auth";

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_BASE_URL?: string; // only for local testing against a mock
  ACCESS_CODE?: string; // optional: people must type this once before using the AI features
  DAILY_LIMIT?: string; // AI requests per visitor per day (default 40)
  MODEL?: string; // default claude-opus-5-5
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string; // mailto: or https: contact for push services
  GOOGLE_CLIENT_ID?: string; // Continue with Google: an OAuth client from Google Cloud
  GOOGLE_CLIENT_SECRET?: string;
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
const fail = (status: number, code: string, error: string) => json({ code, error }, status);

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (path === "/api/ask") return req.method === "GET" ? askStatus(env) : await ask(req, env, ctx);
      if (path.startsWith("/api/auth/")) return await auth(path.slice(10), req, env);
      if (path === "/api/push/key") return json({ key: (await vapidKeys(env)).pub });
      if (path.startsWith("/api/push/") && req.method === "POST") return await push(path.slice(10), req, env);
      if (path.startsWith("/api/")) return fail(404, "not_found", "Not found.");
    } catch (e) {
      console.error(e);
      return fail(500, "server", "Something went wrong on the server.");
    }
    return env.ASSETS.fetch(req);
  },
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(Promise.all([sendDue(env), authCleanup(env)]));
  },
} satisfies ExportedHandler<Env>;

/* ---------------- the AI features ---------------- */

function askStatus(env: Env) {
  return json({ ok: !!env.ANTHROPIC_API_KEY, code: !!env.ACCESS_CODE });
}

const SYSTEM =
  "You are the assistant inside Recital Studio, a practice app for classical singers, pianists, conductors and instrumentalists. " +
  "Follow the request's instructions on format exactly: when it asks for JSON, reply with only that JSON. Be accurate; when unsure, say so rather than invent.";
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

type AskBody = { prompt?: unknown; images?: unknown; json?: unknown };

async function ask(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  if (!env.ANTHROPIC_API_KEY) return fail(503, "off", "The AI features aren't set up on this server.");
  const me = await whoIs(req, env);
  if (!me || me.state !== "ok") return fail(401, "signin", "Sign in to use the AI features.");
  if (env.ACCESS_CODE && !(await same(req.headers.get("x-access-code") || "", env.ACCESS_CODE)))
    return fail(401, "code", "Enter the access code to use the AI features.");
  if (Number(req.headers.get("content-length") || 0) > 12_000_000) return fail(413, "too_big", "That's too much to send at once. Try fewer pages.");

  // a daily allowance per account keeps the bill predictable
  const limit = Math.max(1, Number(env.DAILY_LIMIT) || 40);
  const who = "u:" + me.user.id;
  const day = new Date().toISOString().slice(0, 10);
  const row = await env.DB.prepare(
    "INSERT INTO usage (k, n) VALUES (?1, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n",
  ).bind(`${day}:${who}`).first<{ n: number }>();
  if (row && row.n > limit) return fail(429, "limit", `You've reached today's limit of ${limit} AI requests. It resets at midnight (UTC).`);

  let body: AskBody;
  try { body = await req.json(); } catch { return fail(400, "bad_request", "The request couldn't be read."); }
  const prompt = typeof body.prompt === "string" ? body.prompt : "";
  if (!prompt || prompt.length > 60_000) return fail(400, "bad_request", "The request is empty or too long.");
  const images = Array.isArray(body.images) ? body.images.slice(0, 8) : [];
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const im of images) {
    const t = im && typeof im.type === "string" ? im.type : "", d = im && typeof im.data === "string" ? im.data : "";
    if (!IMAGE_TYPES.has(t) || !d || d.length > 7_000_000) return fail(400, "bad_image", "One of the page images couldn't be used.");
    content.push({ type: "image", source: { type: "base64", media_type: t as "image/jpeg", data: d } });
  }
  content.push({ type: "text", text: body.json ? prompt + "\n\nReply with only the JSON, no other text." : prompt });

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined });
  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter();
  const line = (o: unknown) => w.write(enc.encode(JSON.stringify(o) + "\n"));

  // stream newline-delimited JSON: {"t": text so far added} ... then {"done": true} or {"error", "code"}
  const run = (async () => {
    try {
      const stream = client.beta.messages.stream({
        model: env.MODEL || "claude-opus-5-5",
        max_tokens: 32000,
        system: SYSTEM,
        messages: [{ role: "user", content }],
        // if the model declines, the API retries on a suitable model inside the same call
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      stream.on("text", (t) => { line({ t }); });
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal") await line({ code: "refusal", error: "The AI declined this request. Try different pages or wording." });
      else await line({ done: true, stop: msg.stop_reason });
    } catch (e) {
      const err = e as { status?: number; message?: string };
      console.error("ask failed", err.status, err.message);
      await line({
        code: err.status === 429 ? "busy" : err.status === 529 ? "busy" : "upstream",
        error: err.status === 429 || err.status === 529 ? "The AI service is busy. Try again in a minute." : "The AI service couldn't answer. Try again.",
      });
    } finally {
      await w.close();
    }
  })();
  // keep the Worker alive until the stream is finished
  ctx.waitUntil(run);
  return new Response(readable, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

/* ---------------- reminders while the app is closed ---------------- */
/* The app sends its upcoming reminders (the next week) whenever they change. The cron sends a content-free
   push when one is due; the service worker then fetches the text from /api/push/pending and shows it.
   Content-free pushes need no payload encryption, only the VAPID signature. */

const ID = /^[A-Za-z0-9_-]{16,64}$/;
type Item = { at: number; body: string; tag: string; url: string };

async function push(action: string, req: Request, env: Env): Promise<Response> {
  let b: { id?: unknown; key?: unknown; sub?: unknown; items?: unknown };
  try { b = await req.json(); } catch { return fail(400, "bad_request", "The request couldn't be read."); }
  const id = typeof b.id === "string" && ID.test(b.id) ? b.id : "", key = typeof b.key === "string" && ID.test(b.key) ? b.key : "";
  if (!id || !key) return fail(400, "bad_request", "Missing device id.");
  const kh = await sha256(key);
  const owner = await env.DB.prepare("SELECT keyhash FROM subs WHERE id = ?1").bind(id).first<{ keyhash: string }>();
  if (owner && owner.keyhash !== kh) return fail(403, "forbidden", "This device id belongs to someone else.");

  if (action === "subscribe") {
    const s = b.sub as { endpoint?: unknown; keys?: unknown } | undefined;
    if (!s || typeof s.endpoint !== "string" || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 1000) return fail(400, "bad_request", "That subscription can't be used.");
    await env.DB.prepare(
      "INSERT INTO subs (id, keyhash, sub, created) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET sub = ?3",
    ).bind(id, kh, JSON.stringify({ endpoint: s.endpoint, keys: s.keys }), Date.now()).run();
    return json({ ok: true });
  }
  if (!owner) return fail(404, "unknown", "This device isn't registered.");

  if (action === "schedule") {
    const now = Date.now(), max = now + 9 * 864e5;
    const items: Item[] = (Array.isArray(b.items) ? b.items : []).slice(0, 150).flatMap((x: any) => {
      const at = Number(x && x.at), body = String((x && x.body) || "").slice(0, 240), tag = String((x && x.tag) || "").slice(0, 80);
      const url = typeof x?.url === "string" && /^\.?\/?#[\w-]*$/.test(x.url) ? x.url : "./";
      return at > now - 60_000 && at < max && body ? [{ at, body, tag, url }] : [];
    });
    const stmts = [env.DB.prepare("DELETE FROM items WHERE sub_id = ?1 AND sent IS NULL").bind(id)];
    for (const it of items) stmts.push(env.DB.prepare("INSERT INTO items (sub_id, at, body, tag, url) VALUES (?1, ?2, ?3, ?4, ?5)").bind(id, it.at, it.body, it.tag, it.url));
    await env.DB.batch(stmts);
    return json({ ok: true, count: items.length });
  }
  if (action === "pending") {
    const { results } = await env.DB.prepare(
      "SELECT body, tag, url FROM items WHERE sub_id = ?1 AND sent IS NOT NULL AND sent > ?2 ORDER BY at",
    ).bind(id, Date.now() - 864e5).all<Item>();
    await env.DB.prepare("DELETE FROM items WHERE sub_id = ?1 AND sent IS NOT NULL").bind(id).run();
    return json({ items: results });
  }
  if (action === "unsubscribe") {
    await env.DB.batch([env.DB.prepare("DELETE FROM items WHERE sub_id = ?1").bind(id), env.DB.prepare("DELETE FROM subs WHERE id = ?1").bind(id)]);
    return json({ ok: true });
  }
  return fail(404, "not_found", "Not found.");
}

async function sendDue(env: Env) {
  const now = Date.now();
  // tidy up: old allowance counters, and reminders nobody collected
  await env.DB.batch([
    env.DB.prepare("DELETE FROM usage WHERE k < ?1").bind(new Date(now - 2 * 864e5).toISOString().slice(0, 10)),
    env.DB.prepare("DELETE FROM items WHERE sent IS NOT NULL AND sent < ?1").bind(now - 2 * 864e5),
  ]);
  const keys = await vapidKeys(env);
  const { results } = await env.DB.prepare(
    "SELECT DISTINCT s.id AS id, s.sub AS sub FROM items i JOIN subs s ON s.id = i.sub_id WHERE i.sent IS NULL AND i.at <= ?1",
  ).bind(now + 30_000).all<{ id: string; sub: string }>();
  for (const r of results) {
    await env.DB.prepare("UPDATE items SET sent = ?2 WHERE sub_id = ?1 AND sent IS NULL AND at <= ?3").bind(r.id, now, now + 30_000).run();
    const sub = JSON.parse(r.sub) as { endpoint: string };
    const res = await sendPush(sub.endpoint, env, keys).catch((e) => { console.error("push failed", e); return null; });
    // the browser dropped the subscription: forget the device
    if (res && (res.status === 404 || res.status === 410))
      await env.DB.batch([env.DB.prepare("DELETE FROM items WHERE sub_id = ?1").bind(r.id), env.DB.prepare("DELETE FROM subs WHERE id = ?1").bind(r.id)]);
    else if (res && !res.ok) console.error("push service answered", res.status, await res.text().catch(() => ""));
  }
}

/* The reminder key pair: VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY when both are set, otherwise a pair this server
   makes on first use and keeps in its own database (table conf), so reminders work with no key setup. */
type Keys = { pub: string; d: string };
let cached: Keys | null = null;
async function vapidKeys(env: Env): Promise<Keys> {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) return { pub: env.VAPID_PUBLIC_KEY, d: env.VAPID_PRIVATE_KEY };
  if (cached) return cached;
  const read = async () => {
    const row = await env.DB.prepare("SELECT v FROM conf WHERE k = 'vapid'").first<{ v: string }>();
    return row ? (JSON.parse(row.v) as Keys) : null;
  };
  let k = await read();
  if (!k) {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const jwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
    const raw = new Uint8Array([4, ...b64uDecode(jwk.x!), ...b64uDecode(jwk.y!)]);
    // two first requests at once: the first insert wins and both use it
    await env.DB.prepare("INSERT OR IGNORE INTO conf (k, v) VALUES ('vapid', ?1)").bind(JSON.stringify({ pub: b64u(raw), d: jwk.d })).run();
    k = await read();
  }
  return (cached = k!);
}

/* VAPID (RFC 8292): a short-lived ES256 token that proves the push comes from this server. */
async function sendPush(endpoint: string, env: Env, keys: Keys): Promise<Response> {
  const pub = b64uDecode(keys.pub);
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", d: keys.d, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const head = b64u(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(new TextEncoder().encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || "mailto:admin@example.com",
  })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${claims}`)));
  return fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `vapid t=${head}.${claims}.${b64u(sig)}, k=${keys.pub}`, TTL: "43200", Urgency: "high", "Content-Length": "0" },
  });
}

/* ---------------- helpers ---------------- */
function b64u(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64uDecode(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
async function sha256(s: string): Promise<string> {
  return b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}
async function same(a: string, b: string): Promise<boolean> {
  // compare hashes, so the time taken doesn't reveal how much of the code matched
  return (await sha256(a)) === (await sha256(b));
}
