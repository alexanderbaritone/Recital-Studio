/**
 * Accounts for Recital Studio.
 *
 *   Sign up with email, username and password, or continue with Google.
 *   Two-step verification with an authenticator app (TOTP, RFC 6238) is required for every account,
 *   with ten one-time recovery codes. A forgotten password is reset with an authenticator or recovery code.
 *
 * Passwords: PBKDF2-SHA256, 100,000 iterations (the most Workers allow), 16-byte salt.
 * Sessions: a random token in an HttpOnly, SameSite=Lax cookie; only its SHA-256 is stored.
 * Until the second step is done a session lasts 30 minutes and can do nothing but finish signing in.
 * Guessing is slowed down per address and per account (table attempts).
 */
import type { Env } from "./worker";

const DAY = 864e5;
const LONG = 30 * DAY, SHORT = 30 * 60e3;
const ITER = 100_000;
const COOKIE = "rs_session", GCOOKIE = "rs_google";

type User = {
  id: string; email: string; username: string | null; pw: string | null; google_sub: string | null;
  totp: string | null; totp_pending: string | null; totp_last: number;
};
type Session = { h: string; user_id: string; expires: number; mfa: number; tries: number };
export type State = "username" | "setup2fa" | "2fa" | "ok";
export type Who = { user: User; session: Session; state: State };

const enc = new TextEncoder();
const json = (data: unknown, status = 200, headers: HeadersInit = {}) => {
  const h = new Headers(headers);
  h.set("content-type", "application/json");
  h.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status, headers: h });
};
const fail = (status: number, code: string, error: string) => json({ code, error }, status);

/* ---------------- helpers ---------------- */

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uDec = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (s: string) => b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
async function equal(a: string, b: string) {
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  return crypto.subtle.timingSafeEqual(x, y);
}
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function b32(bytes: Uint8Array) {
  let bits = 0, v = 0, out = "";
  for (const x of bytes) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) out += B32[(v << (5 - bits)) & 31];
  return out;
}
function b32dec(s: string) {
  const out: number[] = []; let bits = 0, v = 0;
  for (const c of s.replace(/=+$/, "").toUpperCase()) { const i = B32.indexOf(c); if (i < 0) continue; v = (v << 5) | i; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}

/* passwords */
async function pbkdf2(pw: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
}
async function hashPw(pw: string) {
  const salt = rand(16);
  return `pbkdf2-sha256$${ITER}$${b64u(salt)}$${b64u(await pbkdf2(pw, salt, ITER))}`;
}
async function checkPw(pw: string, stored: string | null) {
  // without a stored hash, still do the work, so a missing account takes as long as a wrong password
  const [, it, salt, h] = (stored || `x$${ITER}$${b64u(new Uint8Array(16))}$x`).split("$");
  const got = b64u(await pbkdf2(pw, b64uDec(salt), Math.min(ITER, Number(it) || ITER)));
  return !!stored && (await equal(got, h));
}

/* TOTP: 6 digits, 30-second steps, SHA-1 (what every authenticator app supports) */
async function totp(secret: string, step: number) {
  const key = await crypto.subtle.importKey("raw", b32dec(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const msg = new Uint8Array(8); new DataView(msg.buffer).setUint32(4, step);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = mac[19] & 15;
  const n = (((mac[o] & 127) << 24) | (mac[o + 1] << 16) | (mac[o + 2] << 8) | mac[o + 3]) % 1e6;
  return String(n).padStart(6, "0");
}
// the step that matches (one step of clock drift either way), 0 for no match, -1 for a code already used
async function totpStep(secret: string, code: string, last: number) {
  if (!/^\d{6}$/.test(code)) return 0;
  const now = Math.floor(Date.now() / 30e3);
  let used = false;
  for (const s of [now, now - 1, now + 1]) if (await equal(await totp(secret, s), code)) { if (s > last) return s; used = true; }
  return used ? -1 : 0;
}
const USED = "That code was just used. Wait for the next code in your authenticator app, then enter it.";

/* slowing down guessing: at most `max` failures per key in `win` ms */
async function blocked(env: Env, k: string, max: number) {
  const r = await env.DB.prepare("SELECT n, until FROM attempts WHERE k = ?1").bind(k).first<{ n: number; until: number }>();
  return !!r && r.until > Date.now() && r.n >= max;
}
async function failed(env: Env, k: string, win: number) {
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO attempts (k, n, until) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END",
  ).bind(k, now + win, now).run();
}
const ipKey = async (req: Request) => sha(req.headers.get("cf-connecting-ip") || "local");

/* cookies and sessions */
function cookie(name: string, value: string, maxAgeS: number, secure: boolean) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAgeS))}${secure ? "; Secure" : ""}`;
}
const readCookie = (req: Request, name: string) => {
  for (const part of (req.headers.get("cookie") || "").split(/;\s*/)) { const i = part.indexOf("="); if (part.slice(0, i) === name) return part.slice(i + 1); }
  return "";
};
const isSecure = (req: Request) => new URL(req.url).protocol === "https:";
async function newSession(env: Env, req: Request, userId: string, mfa: boolean) {
  const token = b64u(rand(32)), now = Date.now(), ttl = mfa ? LONG : SHORT;
  await env.DB.prepare("INSERT INTO sessions (h, user_id, created, expires, mfa) VALUES (?1, ?2, ?3, ?4, ?5)").bind(await sha(token), userId, now, now + ttl, mfa ? 1 : 0).run();
  return cookie(COOKIE, token, ttl / 1e3, isSecure(req));
}
const stateOf = (u: User, s: Session): State => (!u.username ? "username" : !u.totp ? "setup2fa" : !s.mfa ? "2fa" : "ok");

export async function whoIs(req: Request, env: Env): Promise<Who | null> {
  const t = readCookie(req, COOKIE);
  if (!t || t.length > 100) return null;
  const s = await env.DB.prepare("SELECT h, user_id, expires, mfa, tries FROM sessions WHERE h = ?1").bind(await sha(t)).first<Session>();
  if (!s || s.expires < Date.now()) return null;
  const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(s.user_id).first<User>();
  if (!u) return null;
  return { user: u, session: s, state: stateOf(u, s) };
}

/* input rules */
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>".]{2,}$/;
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,23}$/;
function pwProblem(pw: string, email: string, username: string) {
  if (pw.length < 10) return "Use at least 10 characters for your password.";
  if (pw.length > 200) return "That password is too long.";
  const l = pw.toLowerCase();
  if (l === email || l === username.toLowerCase()) return "Your password can't be your email or username.";
  if (/^(.)\1+$/.test(pw) || /^(0123456789|1234567890|password\d*|qwertyuiop)$/i.test(pw)) return "That password is too easy to guess.";
  return "";
}
const publicUser = (u: User) => ({ username: u.username, email: u.email, google: !!u.google_sub, password: !!u.pw });

async function newRecovery(env: Env, userId: string) {
  const codes = Array.from({ length: 10 }, () => { const s = b32(rand(5)).toLowerCase(); return s.slice(0, 4) + "-" + s.slice(4, 8); });
  await env.DB.batch([
    env.DB.prepare("DELETE FROM recovery WHERE user_id = ?1").bind(userId),
    ...(await Promise.all(codes.map(async (c) => env.DB.prepare("INSERT INTO recovery (user_id, h) VALUES (?1, ?2)").bind(userId, await sha(c))))),
  ]);
  return codes;
}
// an authenticator code, or a recovery code (used up)
async function secondStep(env: Env, u: User, raw: string): Promise<boolean | "used"> {
  const code = raw.replace(/\s+/g, "").toLowerCase();
  if (/^\d{6}$/.test(code)) {
    if (!u.totp) return false;
    const step = await totpStep(u.totp, code, u.totp_last);
    if (step === -1) return "used";
    if (!step) return false;
    // only one of two simultaneous uses of the same code wins
    const r = await env.DB.prepare("UPDATE users SET totp_last = ?2 WHERE id = ?1 AND totp_last < ?2").bind(u.id, step).run();
    return r.meta.changes === 1 || "used";
  }
  const norm = code.replace(/[^a-z2-7]/g, "");
  if (norm.length !== 8) return false;
  const r = await env.DB.prepare("DELETE FROM recovery WHERE user_id = ?1 AND h = ?2").bind(u.id, await sha(norm.slice(0, 4) + "-" + norm.slice(4))).run();
  return r.meta.changes === 1;
}

/* ---------------- the routes: /api/auth/... ---------------- */

export async function auth(path: string, req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  if (req.method === "GET") {
    if (path === "config") return json({ google });
    if (path === "me") {
      const w = await whoIs(req, env);
      // signed out is an ordinary answer here, not an error (a 401 would show up red in every visitor's console)
      return w ? json({ state: w.state, user: publicUser(w.user) }) : json({ state: "signed_out" });
    }
    if (path === "google") return google ? googleStart(req, env) : fail(404, "off", "Google sign-in isn't set up on this site.");
    if (path === "google/callback") return google ? googleBack(req, env) : fail(404, "off", "Google sign-in isn't set up on this site.");
    if (path === "handoff") return handoff(req, env);
    return fail(404, "not_found", "Not found.");
  }
  if (req.method !== "POST") return fail(405, "method", "Use POST.");
  // only this site's own pages may call these
  const origin = req.headers.get("origin");
  if ((origin && origin !== url.origin) || !(req.headers.get("content-type") || "").includes("application/json"))
    return fail(403, "forbidden", "Not allowed.");
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail(400, "bad_request", "The request couldn't be read."); }
  const str = (k: string, max = 300) => (typeof b[k] === "string" ? (b[k] as string).slice(0, max) : "");
  const ip = await ipKey(req), now = Date.now();
  const w = await whoIs(req, env);

  if (path === "signup") {
    if (await blocked(env, "signup:" + ip, 10)) return fail(429, "slow", "Too many new accounts from here. Try again in an hour.");
    const email = str("email").trim().toLowerCase(), username = str("username", 40).trim(), pw = str("password", 300);
    if (!EMAIL.test(email)) return fail(400, "email", "Enter a valid email address.");
    if (!USERNAME.test(username)) return fail(400, "username", "Usernames are 3 to 24 letters, numbers, dots, dashes or underscores, starting with a letter or number.");
    const p = pwProblem(pw, email, username);
    if (p) return fail(400, "password", p);
    const taken = await env.DB.prepare("SELECT email, username_lc FROM users WHERE email = ?1 OR username_lc = ?2").bind(email, username.toLowerCase()).all<{ email: string; username_lc: string }>();
    if (taken.results.some((r) => r.email === email)) return fail(409, "email", "There's already an account with this email. Sign in instead.");
    if (taken.results.length) return fail(409, "username", "That username is taken. Try another.");
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO users (id, email, username, username_lc, pw, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(id, email, username, username.toLowerCase(), await hashPw(pw), now).run();
    await failed(env, "signup:" + ip, 3600e3);
    return json({ state: "setup2fa" }, 200, { "set-cookie": await newSession(env, req, id, false) });
  }

  if (path === "login") {
    const login = str("login").trim().toLowerCase(), pw = str("password", 300);
    if (await blocked(env, "login:" + ip, 20) || await blocked(env, "acct:" + login, 8))
      return fail(429, "slow", "Too many tries. Wait 15 minutes, then try again.");
    const u = await env.DB.prepare("SELECT * FROM users WHERE email = ?1 OR username_lc = ?1").bind(login).first<User>();
    if (!(await checkPw(pw, u ? u.pw : null)) || !u) {
      await Promise.all([failed(env, "login:" + ip, 900e3), failed(env, "acct:" + login, 900e3)]);
      return fail(401, "wrong", u && !u.pw ? "This account signs in with Google." : "That email or username and password don't match.");
    }
    const s = { h: "", user_id: u.id, expires: 0, mfa: 0, tries: 0 };
    return json({ state: stateOf(u, s) }, 200, { "set-cookie": await newSession(env, req, u.id, false) });
  }

  if (path === "reset") {
    // a forgotten password: prove it's you with the second step instead
    const login = str("login").trim().toLowerCase(), code = str("code", 40), pw = str("password", 300);
    if (await blocked(env, "login:" + ip, 20) || await blocked(env, "acct:" + login, 8)) return fail(429, "slow", "Too many tries. Wait 15 minutes, then try again.");
    const u = await env.DB.prepare("SELECT * FROM users WHERE email = ?1 OR username_lc = ?1").bind(login).first<User>();
    if (!u || !u.totp || (await secondStep(env, u, code)) !== true) {
      await Promise.all([failed(env, "login:" + ip, 900e3), failed(env, "acct:" + login, 900e3)]);
      return fail(401, "wrong", "That account and code don't match. Use the 6-digit code from your authenticator app, or a recovery code.");
    }
    const p = pwProblem(pw, u.email, u.username || "");
    if (p) return fail(400, "password", p);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET pw = ?2 WHERE id = ?1").bind(u.id, await hashPw(pw)),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(u.id),
    ]);
    return json({ state: "ok" }, 200, { "set-cookie": await newSession(env, req, u.id, true) });
  }

  if (path === "logout") {
    if (w) await env.DB.prepare("DELETE FROM sessions WHERE h = ?1").bind(w.session.h).run();
    return json({ ok: true }, 200, { "set-cookie": cookie(COOKIE, "", 0, isSecure(req)) });
  }

  // everything below needs a session
  if (!w) return fail(401, "signed_out", "Sign in first.");
  const u = w.user;

  if (path === "username") {
    if (w.state !== "username") return fail(409, "state", "You already have a username.");
    const username = str("username", 40).trim();
    if (!USERNAME.test(username)) return fail(400, "username", "Usernames are 3 to 24 letters, numbers, dots, dashes or underscores, starting with a letter or number.");
    const r = await env.DB.prepare("UPDATE users SET username = ?2, username_lc = ?3 WHERE id = ?1 AND username IS NULL AND NOT EXISTS (SELECT 1 FROM users WHERE username_lc = ?3)")
      .bind(u.id, username, username.toLowerCase()).run();
    if (r.meta.changes !== 1) return fail(409, "username", "That username is taken. Try another.");
    return json({ state: "setup2fa" });
  }

  if (path === "2fa/setup") {
    if (w.state !== "setup2fa") return fail(409, "state", "Two-step verification is already on.");
    const secret = b32(rand(20));
    await env.DB.prepare("UPDATE users SET totp_pending = ?2 WHERE id = ?1").bind(u.id, secret).run();
    const label = encodeURIComponent(`Recital Studio:${u.username}`);
    return json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=Recital%20Studio&algorithm=SHA1&digits=6&period=30` });
  }

  if (path === "2fa/enable") {
    if (w.state !== "setup2fa" || !u.totp_pending) return fail(409, "state", "Start the setup again.");
    if (w.session.tries >= 10) return fail(429, "slow", "Too many wrong codes. Sign in again.");
    const step = await totpStep(u.totp_pending, str("code", 10).replace(/\s+/g, ""), 0);
    if (step <= 0) {
      await env.DB.prepare("UPDATE sessions SET tries = tries + 1 WHERE h = ?1").bind(w.session.h).run();
      return fail(401, "wrong", "That code doesn't match. Check that your phone's clock is right and use the newest code.");
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET totp = totp_pending, totp_pending = NULL, totp_last = ?2 WHERE id = ?1").bind(u.id, step),
      env.DB.prepare("UPDATE sessions SET mfa = 1, expires = ?2 WHERE h = ?1").bind(w.session.h, now + LONG),
    ]);
    const codes = await newRecovery(env, u.id);
    return json({ state: "ok", codes }, 200, { "set-cookie": cookie(COOKIE, readCookie(req, COOKIE), LONG / 1e3, isSecure(req)) });
  }

  if (path === "2fa/verify") {
    if (w.state !== "2fa") return fail(409, "state", "Nothing to verify.");
    if (w.session.tries >= 5 || (await blocked(env, "2fa:" + u.id, 10))) {
      await env.DB.prepare("DELETE FROM sessions WHERE h = ?1").bind(w.session.h).run();
      return fail(429, "slow", "Too many wrong codes. Wait 15 minutes, then sign in again.");
    }
    const ok = await secondStep(env, u, str("code", 40));
    if (ok === "used") return fail(401, "used", USED);
    if (!ok) {
      await Promise.all([env.DB.prepare("UPDATE sessions SET tries = tries + 1 WHERE h = ?1").bind(w.session.h).run(), failed(env, "2fa:" + u.id, 900e3)]);
      return fail(401, "wrong", "That code doesn't match. Use the newest code from your authenticator app, or a recovery code.");
    }
    const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM recovery WHERE user_id = ?1").bind(u.id).first<{ n: number }>();
    await env.DB.prepare("UPDATE sessions SET mfa = 1, expires = ?2, tries = 0 WHERE h = ?1").bind(w.session.h, now + LONG).run();
    return json({ state: "ok", recoveryLeft: left ? left.n : 0 }, 200, { "set-cookie": cookie(COOKIE, readCookie(req, COOKIE), LONG / 1e3, isSecure(req)) });
  }

  // fully signed in from here
  if (w.state !== "ok") return fail(401, "state", "Finish signing in first.");

  if (path === "recovery") {
    if ((await secondStep(env, u, str("code", 40))) !== true) { await failed(env, "2fa:" + u.id, 900e3); return fail(401, "wrong", "That code doesn't match."); }
    return json({ codes: await newRecovery(env, u.id) });
  }

  if (path === "logout-all") {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(u.id).run();
    return json({ ok: true }, 200, { "set-cookie": cookie(COOKIE, "", 0, isSecure(req)) });
  }

  if (path === "delete") {
    if ((await secondStep(env, u, str("code", 40))) !== true) { await failed(env, "2fa:" + u.id, 900e3); return fail(401, "wrong", "That code doesn't match."); }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM recovery WHERE user_id = ?1").bind(u.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(u.id),
      env.DB.prepare("DELETE FROM users WHERE id = ?1").bind(u.id),
    ]);
    return json({ ok: true }, 200, { "set-cookie": cookie(COOKIE, "", 0, isSecure(req)) });
  }

  return fail(404, "not_found", "Not found.");
}

/* ---------------- Continue with Google (OpenID Connect, authorization code + PKCE) ---------------- */

const back = (req: Request, hash: string, cookies: string[] = []) => {
  const h = new Headers({ location: new URL("/" + hash, req.url).toString(), "cache-control": "no-store" });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
};

/* Continue with Google from the phone app. Google doesn't allow its sign-in inside an app's web view, so the app
   opens it in the phone's browser with ?app=<hash of a secret only the app knows>. When Google sends the person
   back, the server hands the browser a one-time code in a recitalstudio:// link, which returns to the app; the
   app then opens /api/auth/handoff with the code and its secret, and that sets the sign-in cookie inside the app.
   Another app that catches the link gets nothing it can use without the secret. */
export const APP_SCHEME = "recitalstudio";
const appBack = (q: Record<string, string>, cookies: string[]) => {
  const h = new Headers({ location: `${APP_SCHEME}://auth?${new URLSearchParams(q)}`, "cache-control": "no-store" });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
};
async function handoff(req: Request, env: Env) {
  const url = new URL(req.url), code = url.searchParams.get("code") || "", secret = url.searchParams.get("secret") || "";
  if (!code || code.length > 100 || !secret || secret.length > 100) return back(req, "#signin-error=expired");
  const h = await sha(code);
  const row = await env.DB.prepare("DELETE FROM handoff WHERE h = ?1 RETURNING user_id, challenge, expires").bind(h).first<{ user_id: string; challenge: string; expires: number }>();
  if (!row || row.expires < Date.now() || (await sha(secret)) !== row.challenge) return back(req, "#signin-error=expired");
  return back(req, "", [await newSession(env, req, row.user_id, false)]);
}

async function googleStart(req: Request, env: Env) {
  const state = b64u(rand(16)), verifier = b64u(rand(32));
  const app = new URL(req.url).searchParams.get("app") || "";
  if (app && !/^[A-Za-z0-9_-]{43}$/.test(app)) return fail(400, "bad_request", "That sign-in link isn't right.");
  const challenge = b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(verifier))));
  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!, redirect_uri: new URL("/api/auth/google/callback", req.url).toString(), response_type: "code",
    scope: "openid email", state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  });
  return new Response(null, {
    status: 302,
    headers: { location: "https://accounts.google.com/o/oauth2/v2/auth?" + q, "set-cookie": cookie(GCOOKIE, `${state}.${verifier}.${app}`, 600, isSecure(req)), "cache-control": "no-store" },
  });
}

async function googleBack(req: Request, env: Env) {
  const url = new URL(req.url), clear = cookie(GCOOKIE, "", 0, isSecure(req));
  const [state, verifier, app] = readCookie(req, GCOOKIE).split(".");
  // where the person goes next: back to this site, or (signed in from the phone app) back to the app
  const err = (code: string) => (app ? appBack({ error: code }, [clear]) : back(req, "#signin-error=" + code, [clear]));
  if (url.searchParams.get("error")) return err("cancelled");
  if (!state || !verifier || url.searchParams.get("state") !== state || !url.searchParams.get("code")) return err("expired");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: url.searchParams.get("code")!, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: new URL("/api/auth/google/callback", req.url).toString(), grant_type: "authorization_code", code_verifier: verifier,
    }),
  });
  if (!r.ok) { console.error("google token", r.status, await r.text().catch(() => "")); return err("google"); }
  // the ID token comes straight from Google over TLS, so its claims can be read without checking the signature (OIDC Core 3.1.3.7)
  const tok = (await r.json()) as { id_token?: string };
  let c: { iss?: string; aud?: string; sub?: string; email?: string; email_verified?: boolean; exp?: number };
  try { c = JSON.parse(new TextDecoder().decode(b64uDec((tok.id_token || "").split(".")[1] || ""))); } catch { return err("google"); }
  if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss || "") || c.aud !== env.GOOGLE_CLIENT_ID || !c.sub || !c.exp || c.exp * 1e3 < Date.now())
    return err("google");
  if (!c.email || !c.email_verified) return err("unverified");
  const email = c.email.toLowerCase();

  let u = await env.DB.prepare("SELECT * FROM users WHERE google_sub = ?1").bind(c.sub).first<User>();
  if (!u) {
    const same = await env.DB.prepare("SELECT id FROM users WHERE email = ?1").bind(email).first();
    // an account made with a password: sign in with it (linking automatically would let anyone who signed up with
    // someone else's email take over their Google sign-in)
    if (same) return err("exists");
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO users (id, email, google_sub, created) VALUES (?1, ?2, ?3, ?4)").bind(id, email, c.sub, Date.now()).run();
    u = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(id).first<User>();
  }
  if (app) {
    const code = b64u(rand(32));
    await env.DB.prepare("INSERT INTO handoff (h, user_id, challenge, expires) VALUES (?1, ?2, ?3, ?4)").bind(await sha(code), u!.id, app, Date.now() + 3 * 60e3).run();
    return appBack({ code }, [clear]);
  }
  return back(req, "", [clear, await newSession(env, req, u!.id, false)]);
}

/* old sessions and counters, from the cron */
export async function authCleanup(env: Env) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?1").bind(now),
    env.DB.prepare("DELETE FROM attempts WHERE until < ?1").bind(now),
    env.DB.prepare("DELETE FROM handoff WHERE expires < ?1").bind(now),
    // accounts that never finished setting up two-step verification within a day are removed, so an email
    // someone else typed in doesn't stay taken
    env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE totp IS NULL AND created < ?1)").bind(now - DAY),
    env.DB.prepare("DELETE FROM users WHERE totp IS NULL AND created < ?1").bind(now - DAY),
  ]);
}
