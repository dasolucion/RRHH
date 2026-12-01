// Verificación local de hashes phpass ($P$/$H$) sin dependencias de Node.
// Basado en el algoritmo portable de Solar Designer (dominio público).

const ITOA64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const S = new Uint8Array([
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);

const K = new Uint32Array(64);
for (let i = 0; i < 64; i++) {
  K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
}

function md5(input) {
  const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(String(input));
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 4294967296), true);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const m = new Int32Array(16);

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) m[i] = view.getInt32(off + i * 4, true);
    let a = a0, b = b0, c = c0, d = d0;

    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      f = (f + a + K[i] + m[g]) >>> 0;
      a = d;
      d = c;
      c = b;
      const shift = S[i];
      b = (b + ((f << shift) | (f >>> (32 - shift)))) >>> 0;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return out;
}

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function encode64(digest) {
  let encoded = '';
  for (let off = 0; off < digest.length; off += 3) {
    const remaining = Math.min(3, digest.length - off);
    let bits = 0;
    for (let i = 0; i < remaining; i++) bits |= digest[off + i] << (8 * i);
    for (let i = 0; i < Math.ceil(remaining * 8 / 6); i++) {
      encoded += ITOA64[(bits >>> (6 * i)) & 63];
    }
  }
  return encoded;
}

export function phpassCheck(password, storedHash) {
  const h = String(storedHash || '');
  if (!/^\$[PH]\$[./0-9A-Za-z]{31}$/.test(h)) return false;
  const cost = ITOA64.indexOf(h[3]);
  if (cost < 7 || cost > 20) return false;

  const salt = new TextEncoder().encode(h.slice(4, 12));
  const pass = new TextEncoder().encode(String(password));
  let digest = md5(concat(salt, pass));
  for (let i = 2 ** cost; i > 0; i--) {
    digest = md5(concat(digest, pass));
  }
  const calculated = h.slice(0, 12) + encode64(digest);
  if (calculated.length !== h.length) return false;

  let diff = 0;
  for (let i = 0; i < h.length; i++) diff |= calculated.charCodeAt(i) ^ h.charCodeAt(i);
  return diff === 0;
}
