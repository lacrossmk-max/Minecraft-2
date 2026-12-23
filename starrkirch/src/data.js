// Laden und Entpacken der Weltdaten
import { carve, RUETLI_IN as RI } from './ruetli.js';
import { wallGroups } from './house.js';
import { assign } from './fotohaus.js';
export const A = 'assets/';

export async function bin(name) {
  const r = await fetch(A + name + '.bin');
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  const s = r.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).arrayBuffer();
}
export const json = n => fetch(A + n + '.json').then(r => r.json());

export class World {
  async load(progress) {
    let done = 0; const step = p => p.then(v => { progress(++done / 8); return v; });
    const [meta, ter, bld, tr, tm, tmj, far, rds] = await Promise.all([
      step(json('world')), step(bin('terrain')), step(bin('buildings')), step(bin('trees')),
      step(bin('treemodels')), step(json('treemodels')), step(bin('far')), step(bin('roads')), json('dach').then(v => { this.dach = v; }), json('klein').then(v => { this.klein = v; })]); this.roadBuf = rds;
    Object.assign(this, meta);
    // Gelaende: 2-m-Gitter, Zentimeter, Differenzen
    const nx = this.nx = this.w / 2 + 1, nz = this.nz = this.h / 2 + 1;
    const d = new Int16Array(ter), H = this.H = new Float32Array(nx * nz);
    let col = 0;
    for (let z = 0; z < nz; z++) {
      let v = col = col + d[z * nx];
      H[z * nx] = v / 100;
      for (let x = 1; x < nx; x++) { v += d[z * nx + x]; H[z * nx + x] = v / 100; }
    }
    // Gebaeude
    let n = this.nb, o = 0;
    const take = (T, k) => { const a = new T(bld.slice(o, o + n * k * T.BYTES_PER_ELEMENT)); o += n * k * T.BYTES_PER_ELEMENT; return a; };
    this.b = { pos: take(Float32Array, 3), nor: take(Int8Array, 3), wall: take(Int16Array, 4), kind: take(Uint8Array, 2) };
    // Haeuser mit bekannter Fassade: [Ausschnitt x0, z0, x1, z1, Farbnummer, Seed fuer Fensterteilung, Art oder -1]
    for (const [x0, z0, x1, z1, ov, sd, art] of [[903, 626, 924, 646, 1, 8, 0], [891, 632, 903.2, 646, 1, 23, 0], [1027, 536, 1037, 547, 3, 31, 0]]) {
      const b = this.b; for (let i = 0; i < b.kind.length / 2; i += 3) { const x = (b.pos[i * 3] + b.pos[i * 3 + 3] + b.pos[i * 3 + 6]) / 3, z = (b.pos[i * 3 + 2] + b.pos[i * 3 + 5] + b.pos[i * 3 + 8]) / 3; if (x < x0 || x > x1 || z < z0 || z > z1) continue; for (let q = i; q < i + 3; q++) { const k = b.kind[q * 2]; b.kind[q * 2 + 1] = sd; if (k < 20) b.kind[q * 2] = (k > 9 ? 10 : 0) + art + 20 * ov; } } }
    assign(this, wallGroups(this.b, this.nb)); carve(this);
    // Drehsinn der Dreiecke an die Normale anpassen
    n = this.nb; const { pos: P, nor: N, wall: Wl } = this.b;
    for (let i = 0; i < n * 3; i += 9) {
      const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2];
      const bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
      const s = (ay * bz - az * by) * N[i] + (az * bx - ax * bz) * N[i + 1] + (ax * by - ay * bx) * N[i + 2];
      if (s < 0) {
        for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; }
        const w = i / 3 * 4;
        for (let k = 0; k < 4; k++) { const t = Wl[w + 4 + k]; Wl[w + 4 + k] = Wl[w + 8 + k]; Wl[w + 8 + k] = t; }
      }
    }
    // Baeume und Hecken
    const m = this.nt, q = new Uint16Array(tr, 0, m * 4), c = new Uint8Array(tr, m * 8, m * 3), k = new Uint8Array(tr, m * 11, m);
    this.trees = []; this.hedges = []; this.grid = new Map();
    for (let i = 0; i < m; i++) {
      const t = { x: q[i * 4] / 20, z: q[i * 4 + 1] / 20, y: q[i * 4 + 2] / 50, h: q[i * 4 + 3] / 100, k: k[i], r: c[i * 3], g: c[i * 3 + 1], b: c[i * 3 + 2] };
      if (t.k === 3) { this.hedges.push(t); continue; }
      const s = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1;
      t.s = t.k === 1 ? 3 : t.k === 2 ? 4 : s < .45 ? 0 : s < .9 ? 1 : 2;    // Eiche, Esche, Birke, Nadelbaum, Busch
      t.a = s * 6.283; t.i = this.trees.length; this.trees.push(t);
      const g = (t.x >> 4) + ',' + (t.z >> 4);
      if (!this.grid.has(g)) this.grid.set(g, []);
      this.grid.get(g).push(t);
    }
    this.treeModels = { bin: tm, meta: tmj };
    this.far = new Uint16Array(far);
  }

  height(x, z) {
    const fx = Math.min(this.nx - 1.001, Math.max(0, x / 2)), fz = Math.min(this.nz - 1.001, Math.max(0, z / 2));
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = this.nx, H = this.H, o = j * n + i;
    return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + n] * (1 - u) + H[o + n + 1] * u) * v;
  }

  treesNear(x, z, r) {
    const out = [];
    for (let i = (x - r) >> 4; i <= (x + r) >> 4; i++) for (let j = (z - r) >> 4; j <= (z + r) >> 4; j++) {
      const c = this.grid.get(i + ',' + j);
      if (c) for (const t of c) { const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < r * r) { t.d = d; out.push(t); } }
    }
    return out;
  }

  streetAt(x, z, max = 22) {
    let best = max * max, name = '';
    for (const n in this.streets) for (const l of this.streets[n]) for (let i = 0; i < l.length - 3; i += 2) {
      const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
      if (d < best) { best = d; name = n; }
    }
    return name;
  }
}

export const PLACES = [
  ['Restaurant Rütli · Aarauerstrasse', 884, 634, 95], ['Christkatholische Kirche', 1062, 590, 110],
  ['Gemeindehaus & Schule', 866, 1035, 90], ['Dorfhalle Jurablick', 905, 1105, 70],
  ['Landhaus · Wilerweg', 718, 1290, 180], ['Wildpark Mühletäli', 540, 1700, 200],
  ['Kapelle St. Anna', 850, 2728, 330], ['Säli-Schlössli', 342, 2535, 220], ['Ruine Alt-Wartburg', 330, 2716, 220],
  ['Im Rütli · Gaststube', RI.x, RI.z, RI.deg, RI.y],
];
