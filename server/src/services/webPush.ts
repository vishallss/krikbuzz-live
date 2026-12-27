import crypto from "node:crypto";
import { PushSubscription } from "../models/PushSubscription.js";
const b64 = (s: string) => Buffer.from(s, "base64url");
const b64u = (b: Buffer) => b.toString("base64url");
function privateKey(raw: Buffer) { return crypto.createPrivateKey({ key: Buffer.concat([Buffer.from("30310201010420", "hex"), raw, Buffer.from("a00a06082a8648ce3d030107", "hex")]), format: "der", type: "sec1" }); }
export function vapidKeys() { const pair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" }); const jwk = pair.privateKey.export({ format: "jwk" }); return { publicKey: Buffer.from(jwk.x!, "base64url").length ? Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]).toString("base64url") : "", privateKey: jwk.d! }; }
function hkdf(ikm: Buffer, salt: Buffer, info: string | Buffer, length: number) { return Buffer.from(crypto.hkdfSync("sha256", ikm, salt, typeof info === "string" ? Buffer.from(info) : info, length)); }
export function encryptPush(publicKey: string, auth: string, payload: string) {
  const receiver = b64(publicKey); if (receiver.length !== 65)
    throw new Error("Invalid p256dh key"); const ephemeral = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" }); const ep = ephemeral.publicKey.export({ format: "jwk" }); const sender = Buffer.concat([Buffer.from([4]), Buffer.from(ep.x!, "base64url"), Buffer.from(ep.y!, "base64url")]); const shared = crypto.diffieHellman({ privateKey: ephemeral.privateKey, publicKey: crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(receiver.subarray(1, 33)), y: b64u(receiver.subarray(33)) }, format: "jwk" }) }); const authSecret = b64(auth), ikm = hkdf(shared, authSecret, Buffer.concat([Buffer.from("WebPush: info\0"), receiver, sender]), 32); const salt = crypto.randomBytes(16), key = hkdf(ikm, salt, "Content-Encoding: aes128gcm\0", 16), nonce = hkdf(ikm, salt, "Content-Encoding: nonce\0", 12); const cipher = crypto.createCipheriv("aes-128-gcm", key, nonce); const encrypted = Buffer.concat([cipher.update(Buffer.from(payload + "\x02")), cipher.final(), cipher.getAuthTag()]); const header = Buffer.alloc(21); salt.copy(header, 0); header.writeUInt32BE(4096, 16); header[20] = sender.length; return Buffer.concat([header, sender, encrypted]);
}
function vapidJwt(endpoint: string) { const audience = new URL(endpoint).origin; const publicKey = process.env.VAPID_PUBLIC_KEY!, raw = process.env.VAPID_PRIVATE_KEY!; const now = Math.floor(Date.now() / 1000); const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" }))), body = b64u(Buffer.from(JSON.stringify({ aud: audience, exp: now + 3600, sub: process.env.VAPID_SUBJECT || "mailto:admin@example.com" }))); const data = `${header}.${body}`; const sig = crypto.sign("sha256", Buffer.from(data), { key: privateKey(b64(raw)), dsaEncoding: "ieee-p1363" }); return { authorization: `vapid t=${data}.${b64u(sig)}, k=${publicKey}`, publicKey }; }
export async function sendPush(subscription: any, payload: string, fetcher: typeof fetch = fetch) { const vapid = vapidJwt(subscription.endpoint); const body = encryptPush(subscription.keys.p256dh, subscription.keys.auth, payload); return fetcher(subscription.endpoint, { method: "POST", headers: { Authorization: vapid.authorization, TTL: "60", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" }, body } as RequestInit); }
export async function notifyMatch(matchId: string, payload: unknown) {
  const subs = await PushSubscription.find({ matchId }).lean();
  const results = await Promise.allSettled(subs.map(async (s) => {
    const response = await sendPush(s, JSON.stringify(payload));
    if (response.status === 404 || response.status === 410) {
      await PushSubscription.deleteOne({ _id: s._id });
      return;
    }
    if (!response.ok)
      throw new Error(`Push service returned HTTP ${response.status}`);
  }));
  results.forEach((result) => {
    if (result.status === "rejected")
      console.error("Web Push delivery failed", {
        matchId,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
  });
}

