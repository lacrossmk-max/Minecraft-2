// Kachelbare Nahtexturen, im Browser berechnet: R Helligkeit, GB Steigung, A Hoehe
import * as THREE from 'three';
export function stones(n, cells, aniso, seed = 1) {
  const N = n * n, H = new Float32Array(N), A = new Float32Array(N), h = (x, y, k) => { let q = Math.imul(((x % 9973) * 374761393 + y * 668265263 + k * 1274126177 + seed * 9176) | 0, 1103515245); q ^= q >>> 13; q = Math.imul(q, 1274126177); return ((q ^ q >>> 16) >>> 0) / 4294967296; };
  for (const [c, amp] of [[cells, 1], [cells * 2 + 3, .45]]) {
    const px = new Float32Array(c * c), py = new Float32Array(c * c), id = new Float32Array(c * c); for (let i = 0; i < c * c; i++) { px[i] = h(i % c, i / c | 0, 1); py[i] = h(i % c, i / c | 0, 2); id[i] = h(i % c, i / c | 0, 3); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * c, v = y / n * c, iu = u | 0, iv = v | 0; let b = 9, w = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (iv + j + c) % c * c + (iu + i + c) % c, d = (iu + i + px[k] - u) ** 2 + (iv + j + py[k] - v) ** 2; if (d < b) { b = d; w = id[k]; } }
      const s = Math.max(0, 1 - b * (2.2 + w)) * (.35 + .65 * w) * amp, o = y * n + x; if (s > H[o]) { H[o] = s; A[o] = .62 + .75 * w * w + .12 * s; } else if (!A[o]) A[o] = .5;
    }
  }
  const D = new Uint8Array(N * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[(y + 1) % n * n + x] - H[(y + n - 1) % n * n + x]; D.set([Math.min(255, A[o] * 150), 128 + dx * 120, 128 + dy * 120, H[o] * 255], o * 4); }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
