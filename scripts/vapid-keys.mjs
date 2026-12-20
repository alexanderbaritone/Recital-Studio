// Makes the key pair that signs reminder notifications (VAPID, RFC 8292).
// Put the public key in wrangler.jsonc (VAPID_PUBLIC_KEY) and the private key in a secret:
//   npx wrangler secret put VAPID_PRIVATE_KEY
const { subtle } = globalThis.crypto;
const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const raw = new Uint8Array(await subtle.exportKey("raw", kp.publicKey));
const jwk = await subtle.exportKey("jwk", kp.privateKey);
const b64u = (u) => Buffer.from(u).toString("base64url");
console.log("VAPID_PUBLIC_KEY  =", b64u(raw));
console.log("VAPID_PRIVATE_KEY =", jwk.d);
console.log("\nKeep the private key secret. Changing the keys later means everyone turns reminders on again.");
