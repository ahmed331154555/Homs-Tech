"use strict";

// Minimal RFC 6238 TOTP (SHA-1, 6 digits, 30 s) for optional admin 2FA.
const crypto = require("crypto");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(input) {
  const clean = String(input || "")
    .toUpperCase()
    .replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return out.length ? Buffer.from(out) : null;
}

function hotp(key, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", key).update(buf).digest();
  const o = h[h.length - 1] & 15;
  const n =
    ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, "0");
}

function totpNow(secret, now = Date.now()) {
  const key = base32Decode(secret);
  return key ? hotp(key, Math.floor(now / 30000)) : null;
}

// Accepts the previous, current and next 30 s step to tolerate clock drift.
function verifyTotp(secret, code, now = Date.now()) {
  const key = base32Decode(secret);
  const given = String(code || "").replace(/\s/g, "");
  if (!key || !/^\d{6}$/.test(given)) return false;
  const step = Math.floor(now / 30000);
  let ok = false;
  for (let d = -1; d <= 1; d++) {
    const expected = hotp(key, step + d);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given)))
      ok = true;
  }
  return ok;
}

module.exports = { base32Decode, totpNow, verifyTotp };
