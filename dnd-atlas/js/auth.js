/*
 * auth.js — локальная авторизация администратора.
 * Пароль хранится как PBKDF2-SHA256 с солью (чистый JS, работает на file://).
 * Внимание: это защита для локального инструмента, а не серверной безопасности.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const STORE = "codex.auth.v1";
  const SESSION = "codex.session.v1";
  const REMEMBER = "codex.remember.v1";
  const ITERATIONS = 60000;

  function sha256(bytes) {
    const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const l = bytes.length;
    const blocks = (((l + 9) + 63) >> 6); // ceil((l+1+8)/64)
    const padded = new Uint8Array(blocks * 64);
    padded.set(bytes, 0);
    padded[l] = 0x80;
    const total = blocks * 64;
    const bitLen = l * 8;
    // длина сообщения в битах, 64-битное big-endian
    const hi = Math.floor(bitLen / 0x100000000) >>> 0;
    const lo = bitLen >>> 0;
    padded[total - 8] = (hi >>> 24) & 0xff;
    padded[total - 7] = (hi >>> 16) & 0xff;
    padded[total - 6] = (hi >>> 8) & 0xff;
    padded[total - 5] = hi & 0xff;
    padded[total - 4] = (lo >>> 24) & 0xff;
    padded[total - 3] = (lo >>> 16) & 0xff;
    padded[total - 2] = (lo >>> 8) & 0xff;
    padded[total - 1] = lo & 0xff;

    const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;
    const w = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = (padded[off + i * 4] << 24) | (padded[off + i * 4 + 1] << 16) |
               (padded[off + i * 4 + 2] << 8) | padded[off + i * 4 + 3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = H[0] | 0, b = H[1] | 0, c = H[2] | 0, d = H[3] | 0;
      let e = H[4] | 0, f = H[5] | 0, g = H[6] | 0, h = H[7] | 0;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0;
      H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    let out = "";
    for (let i = 0; i < 8; i++) out += (H[i] >>> 0).toString(16).padStart(8, "0");
    return out;
  }

  function hmacSha256(keyBytes, msgBytes) {
    const BLOCK = 64;
    if (keyBytes.length > BLOCK) keyBytes = hexToBytes(sha256(keyBytes));
    const ipad = new Uint8Array(BLOCK), opad = new Uint8Array(BLOCK);
    for (let i = 0; i < BLOCK; i++) { ipad[i] = (keyBytes[i] ?? 0) ^ 0x36; opad[i] = (keyBytes[i] ?? 0) ^ 0x5c; }
    const inner = sha256(concat(ipad, msgBytes));
    return sha256(concat(opad, hexToBytes(inner)));
  }

  function concat(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0); out.set(b, a.length);
    return out;
  }

  function textToBytes(str) {
    return new TextEncoder().encode(str);
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  function randomBytes(n) {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const u = new Uint8Array(n);
      crypto.getRandomValues(u);
      return u;
    }
    const u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = (Math.random() * 256) | 0;
    return u;
  }

  function bytesToHex(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
    return s;
  }

  function pbkdf2(password, saltHex, iterations, dkLen) {
    const salt = hexToBytes(saltHex);
    const pass = textToBytes(password);
    const hLen = 32; // SHA-256
    const blocks = Math.ceil(dkLen / hLen);
    let out = new Uint8Array(0);
    for (let i = 1; i <= blocks; i++) {
      const u0 = concat(salt, new Uint8Array([(i >>> 24) & 0xff, (i >>> 16) & 0xff, (i >>> 8) & 0xff, i & 0xff]));
      let u = hexToBytes(hmacSha256(pass, u0));
      let t = u.slice();
      for (let j = 1; j < iterations; j++) {
        u = hexToBytes(hmacSha256(pass, u));
        for (let k = 0; k < u.length; k++) t[k] ^= u[k];
      }
      out = concat(out, t);
    }
    return bytesToHex(out.slice(0, dkLen));
  }

  const storage = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* нет доступа */ } },
    remove(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } },
  };
  const sessionStorageSafe = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } },
    remove(k) { try { sessionStorage.removeItem(k); } catch (e) { } },
  };

  function loadConfig() {
    try {
      const raw = storage.get(STORE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function isConfigured() { return !!loadConfig(); }

  function setup(password) {
    if (!password || password.length < 4) return { ok: false, error: "Пароль должен быть не короче 4 символов." };
    const salt = bytesToHex(randomBytes(16));
    const hash = pbkdf2(password, salt, ITERATIONS, 32);
    const cfg = { ver: 1, salt, hash, iterations: ITERATIONS };
    storage.set(STORE, JSON.stringify(cfg));
    return { ok: true };
  }

  function verify(password) {
    const cfg = loadConfig();
    if (!cfg) return false;
    const hash = pbkdf2(password || "", cfg.salt, cfg.iterations || ITERATIONS, 32);
    return hash === cfg.hash;
  }

  function changePassword(oldPassword, newPassword) {
    if (!verify(oldPassword)) return { ok: false, error: "Текущий пароль неверен." };
    return setup(newPassword);
  }

  function login(password, remember) {
    if (!verify(password)) return { ok: false, error: "Неверный пароль." };
    if (remember) storage.set(REMEMBER, "1"); else storage.remove(REMEMBER);
    sessionStorageSafe.set(SESSION, "1");
    return { ok: true };
  }

  function isAuthed() {
    if (sessionStorageSafe.get(SESSION) === "1") return true;
    return storage.get(REMEMBER) === "1";
  }

  function logout() {
    sessionStorageSafe.remove(SESSION);
    storage.remove(REMEMBER);
  }

  Codex.auth = { setup, verify, changePassword, login, isAuthed, logout, isConfigured, pbkdf2, sha256 };
})();