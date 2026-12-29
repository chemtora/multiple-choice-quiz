// クリアコードの作成と解読。ゲームと teacher/verify.html の両方が使う。
// 教室のLAN内 http:// では crypto.subtle が使えないため、SHA-256を自前で持つ。
(function () {
  'use strict';

  const enc = new TextEncoder(), dec = new TextDecoder();
  const VERSION = 1, NONCE = 4, TAG = 6;
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // I L O U を使わない

  const K = new Uint32Array(64), H0 = new Uint32Array(8);
  (function () {
    const frac = x => ((x - Math.floor(x)) * 4294967296) >>> 0;
    for (let n = 2, i = 0; i < 64; n++) {
      let prime = true;
      for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (!prime) continue;
      if (i < 8) H0[i] = frac(Math.sqrt(n));
      K[i++] = frac(Math.cbrt(n));
    }
  })();

  function sha256(msg) {
    const len = msg.length, total = ((len + 72) >> 6) << 6;
    const buf = new Uint8Array(total), view = new DataView(buf.buffer);
    buf.set(msg); buf[len] = 0x80;
    view.setUint32(total - 4, len * 8);
    const h = H0.slice(), w = new Uint32Array(64);
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    for (let p = 0; p < total; p += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(p + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        w[i] = w[i - 16] + w[i - 7] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10));
      }
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, k].forEach((v, i) => { h[i] += v; });
    }
    const out = new Uint8Array(32), ov = new DataView(out.buffer);
    h.forEach((v, i) => ov.setUint32(i * 4, v));
    return out;
  }

  function concat(...parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let i = 0;
    for (const p of parts) { out.set(p, i); i += p.length; }
    return out;
  }

  function hmac(key, msg) {
    const pad = new Uint8Array(64); pad.set(key);
    return sha256(concat(pad.map(b => b ^ 0x5c), sha256(concat(pad.map(b => b ^ 0x36), msg))));
  }

  const keys = secret => ({ enc: sha256(enc.encode('quiz-enc:' + secret)), mac: sha256(enc.encode('quiz-mac:' + secret)) });

  function crypt(key, nonce, data) {
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 32) {
      const block = hmac(key, concat(nonce, [i / 32]));
      for (let j = 0; j < 32 && i + j < data.length; j++) out[i + j] = data[i + j] ^ block[j];
    }
    return out;
  }

  function toBase32(bytes) {
    let bits = 0, n = 0, s = '';
    for (const b of bytes) {
      bits = (bits << 8) | b; n += 8;
      while (n >= 5) { n -= 5; s += ALPHABET[(bits >> n) & 31]; }
      bits &= (1 << n) - 1;
    }
    return n ? s + ALPHABET[(bits << (5 - n)) & 31] : s;
  }

  function fromBase32(s) {
    let bits = 0, n = 0;
    const out = [];
    for (const c of s) {
      const v = ALPHABET.indexOf(c);
      if (v < 0) return null;
      bits = (bits << 5) | v; n += 5;
      if (n >= 8) { n -= 8; out.push((bits >> n) & 255); }
      bits &= (1 << n) - 1;
    }
    return new Uint8Array(out);
  }

  // info: { id, quiz, quizHash, total, misses, deaths, seconds, time(ミリ秒) }
  function make(secret, info) {
    const id = enc.encode(info.id);
    let quiz = info.quiz;
    while (enc.encode(quiz).length > 16) quiz = quiz.slice(0, -1);
    const head = new Uint8Array(13), v = new DataView(head.buffer);
    v.setUint8(0, VERSION);
    v.setUint32(1, Math.floor(info.time / 1000));
    v.setUint16(5, info.quizHash);
    v.setUint8(7, Math.min(info.total, 255));
    v.setUint8(8, Math.min(info.misses, 255));
    v.setUint8(9, Math.min(info.deaths, 255));
    v.setUint16(10, Math.min(info.seconds, 65535));
    v.setUint8(12, id.length);
    const nonce = crypto.getRandomValues(new Uint8Array(NONCE));
    const k = keys(secret);
    const body = concat(nonce, crypt(k.enc, nonce, concat(head, id, enc.encode(quiz))));
    const text = toBase32(concat(body, hmac(k.mac, body).slice(0, TAG)));
    return 'CLEAR-' + text.match(/.{1,5}/g).join('-');
  }

  // 正しいコードなら info を、改ざん・写し間違い・合言葉ちがいなら null を返す
  function read(secret, code) {
    const s = code.toUpperCase().replace(/^\s*CLEAR/, '').replace(/[^0-9A-Z]/g, '')
      .replace(/O/g, '0').replace(/[IL]/g, '1');
    const all = fromBase32(s);
    if (!all || all.length < NONCE + 13 + TAG) return null;
    const k = keys(secret);
    const body = all.slice(0, -TAG), tag = all.slice(-TAG), good = hmac(k.mac, body);
    if (tag.some((b, i) => b !== good[i])) return null;
    const p = crypt(k.enc, body.slice(0, NONCE), body.slice(NONCE)), v = new DataView(p.buffer);
    if (v.getUint8(0) !== VERSION) return null;
    const idEnd = 13 + v.getUint8(12);
    return {
      time: v.getUint32(1) * 1000, quizHash: v.getUint16(5), total: v.getUint8(7), misses: v.getUint8(8),
      deaths: v.getUint8(9), seconds: v.getUint16(10),
      id: dec.decode(p.slice(13, idEnd)), quiz: dec.decode(p.slice(idEnd)),
    };
  }

  // 問題ファイルの中身から作る短い番号（どの版のCSVで遊んだかの照合用）
  function hash16(bytes) {
    const h = sha256(bytes);
    return (h[0] << 8) | h[1];
  }

  window.ClearCode = { make, read, hash16, sha256 };
})();
