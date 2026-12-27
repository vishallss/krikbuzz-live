import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { encryptPush } from "../dist/services/webPush.js";

test("a browser can decrypt the Web Push payload", () => {
  const receiver = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = receiver.publicKey.export({ format: "jwk" });
  const publicKey = Buffer.concat([
    Buffer.from([4]),
    Buffer.from(jwk.x, "base64url"),
    Buffer.from(jwk.y, "base64url"),
  ]);
  const auth = crypto.randomBytes(16);
  const payload = JSON.stringify({ title: "Wicket test" });
  const encrypted = encryptPush(publicKey.toString("base64url"), auth.toString("base64url"), payload);
  const salt = encrypted.subarray(0, 16);
  const sender = encrypted.subarray(21, 21 + encrypted[20]);
  const senderKey = crypto.createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: sender.subarray(1, 33).toString("base64url"),
      y: sender.subarray(33).toString("base64url"),
    },
  });
  const shared = crypto.diffieHellman({ privateKey: receiver.privateKey, publicKey: senderKey });
  const derive = (key, saltBytes, info, length) =>
    Buffer.from(crypto.hkdfSync("sha256", key, saltBytes, Buffer.from(info), length));
  const ikm = derive(shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), publicKey, sender]), 32);
  const key = derive(ikm, salt, "Content-Encoding: aes128gcm\0", 16);
  const nonce = derive(ikm, salt, "Content-Encoding: nonce\0", 12);
  const ciphertext = encrypted.subarray(21 + sender.length);
  const decipher = crypto.createDecipheriv("aes-128-gcm", key, nonce);
  decipher.setAuthTag(ciphertext.subarray(-16));
  const plaintext = Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]);
  assert.equal(plaintext.toString(), payload + "\x02");
});
