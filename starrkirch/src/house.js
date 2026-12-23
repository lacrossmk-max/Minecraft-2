// Bauteile an den Haeusern: Simse, Laeden, Balkone, Tueren, Dachrinnen, Fallrohre, Ortbretter, Firstziegel, Kamine.
// Die Fensterteilung ist dieselbe wie im Fassaden-Shader (materials.js, facade).
import { noTrim } from './ruetli.js';
import * as THREE from 'three';
import { LOOK, pbC, hex, floors } from './fotohaus.js';
import { Parts, bar, PAINT, WOOD, CONCRETE, ZINC, TILE, GLASS, BOX, CYL, GUTTER, SHUTTER, RIDGE, FLORA } from './parts.js';

const F = new Float32Array(1), I = new Uint32Array(F.buffer), bits = v => { F[0] = v; return I[0]; };
export function h21(x, y) { let a = bits(x + 1.5), b = bits(y + 1.5); a = Math.imul(a, 1664525) + 1013904223 >>> 0; b = Math.imul(b, 1664525) + 1013904223 >>> 0; a = a + Math.imul(b, 1664525) >>> 0; b = b + Math.imul(a, 1664525) >>> 0; a = (a ^ a >>> 16) >>> 0; b = (b ^ b >>> 16) >>> 0; a = a + Math.imul(b, 1664525) >>> 0; return ((a ^ a >>> 16) & 0xffffff) / 16777216; }
const fr = v => v - Math.floor(v), C = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), hash = (x, z) => fr(Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 43758.5453);
const OWN = [0, [224, 196, 142], [240, 156, 104], [234, 212, 134], [196, 184, 168]];
const PL = [[.30, 236, 233, 224], [.46, 243, 239, 228], [.60, 232, 219, 190], [.70, 214, 211, 203], [.78, 233, 208, 158], [.85, 226, 192, 166], [.91, 196, 200, 200], [.96, 188, 150, 122], [2, 158, 170, 150]];

export function wallGroups(b, n) {
  const map = new Map(), out = [];
  for (let i = 0; i < n; i += 3) {
    if (b.kind[i * 2] >= 100) continue; let nx = b.nor[i * 3], nz = b.nor[i * 3 + 2]; const l = Math.hypot(nx, nz); if (l < 60) continue; nx /= l; nz /= l;
    const u = b.wall[i * 4] / 100, v = b.wall[i * 4 + 1] / 100, ox = b.pos[i * 3] + nz * u, oy = b.pos[i * 3 + 1] - v, oz = b.pos[i * 3 + 2] - nx * u, k = b.wall[i * 4 + 2] + ',' + b.wall[i * 4 + 3] + ',' + b.kind[i * 2] + ',' + b.kind[i * 2 + 1];
    let L = map.get(k); if (!L) map.set(k, L = []); let g = L.find(g => Math.abs(g.ox - ox) + Math.abs(g.oz - oz) < .2 && g.nx * nx + g.nz * nz > .99);
    if (!g) { g = { ox, oy, oz, nx, nz, len: b.wall[i * 4 + 2] / 100, eave: b.wall[i * 4 + 3] / 100, kd: b.kind[i * 2] % 20, ov: b.kind[i * 2] / 20 | 0, seed: b.kind[i * 2 + 1], t: [], i: [] }; L.push(g); out.push(g); }
    g.i.push(i); g.t.push([0, 1, 2].flatMap(q => [b.wall[(i + q) * 4] / 100, b.wall[(i + q) * 4 + 1] / 100]));
  }
  return out;
}
const inTri = (t, x, y) => { const s = (a, b, c, d) => (x - c) * (b - d) - (a - c) * (y - d), p = s(t[0], t[1], t[2], t[3]), q = s(t[2], t[3], t[4], t[5]), r = s(t[4], t[5], t[0], t[1]), e = .02; return !((p < -e || q < -e || r < -e) && (p > e || q > e || r > e)); };

export function windows(g) {        // Fensterliste [cx, y0, y1, breite, reihe, spalte, id, balkon]
  const door = g.kd > 9.5, kind = g.kd - (door ? 10 : 0), s = g.seed / 255, s2 = fr(s * 13.7), len = g.len, eave = g.eave, out = [], T = g.ov === 2 ? LOOK[g.seed] : null; let bl = -1, br = -1; const D = {};
  if (door) { const gar = kind === 1 || kind === 2, w = gar ? Math.min(2.7, len - .5) : kind === 4 ? 1.8 : 1.1, c0 = gar ? len / 2 : Math.max(1.2, Math.min(len - 1, 1.7 + s2 * (len - 3.4))); bl = c0 - w / 2 - .25; br = c0 + w / 2 + .25; Object.assign(D, { gar, w, c0, h: kind === 2 ? 3.4 : gar ? 2.15 : 2.1 }); }
  if (g.ov === 4 || !(kind < 4.5 && eave > 2.2 && len > 1.9 && !(kind === 1 && len < 4))) return { list: out, door: door && D, kind, T };
  if (T && !T.sp) return { list: out, door: door && D, kind, T };
  let sh = kind === 4 ? 40 : kind === 2 ? 4.2 : 2.8, rows = Math.max(1, Math.floor((eave + .25) / sh)); if (T && kind !== 2) [rows, sh] = floors(T, eave); let cols, ww, y0, y1;
  if (kind === 4) { cols = Math.floor(len / 3.6); ww = 1.1; y0 = 2.2; y1 = Math.min(eave - .9, 7); } else if (kind === 2) { cols = Math.floor(len / 3.4); ww = 2.6; y0 = 1.6; y1 = 2.9; } else { cols = Math.floor((len - .5) / (kind > 2.5 ? 3.1 : 2.75)); ww = kind > 2.5 ? (s2 < .5 ? 1.9 : 1.45) : (s2 < .4 ? 1.35 : 1.1); y0 = .92; y1 = 2.28; }
  let off = 0; if (T) { cols = Math.floor((len - .5) / T.sp); ww = T.ww; y0 = T.y0; y1 = Math.min(T.y1, sh - .4); off = Math.min(T.ph * .8, Math.max(eave + .1 - rows * sh, 0)); if (len < ww + .5) return { list: out, door: door && D, kind, T, rows, off }; }
  const mitte = T && T.treppe && len > 15 && g.nx > .7 ? door ? D.c0 : len / 2 : 0;
  cols = Math.max(cols, 1); const inside = (u, v) => g.t.some(t => inTri(t, u, v));
  if (g.ov === 1 && Math.abs(len - 1.8) < .02) return { list: out, door: door && D, kind, rows };
  for (let r = 0; r <= rows; r++) {
    const attic = r >= rows, cn = attic ? 1 : cols, sp = len / cn, w0 = attic ? 1.1 : ww; if (attic && (g.ov === 1 || kind > 1.5 || len < 5 || r * sh + off + y0 < eave - .4)) continue;
    for (let c = 0; c < cn; c++) {
      const cx = (c + .5) * sp, id = h21(c * 3 + Math.floor(len * 7 + .001), r * 5 + g.seed), tall = (T ? T.bal && len > 4.5 && !attic : kind === 3) && (c % 3 === 1 || (T && cols === 1)) && r > 0, w = tall ? 2.2 : w0, a = tall ? .05 : y0;
      if (g.ov === 1 && (c === 0 || c === 4) && Math.abs(len - 14.91) < .05) continue; if ((!T && id < .14) || (r === 0 && cx + w0 / 2 > bl && cx - w0 / 2 < br)) continue; if (T && ((T.ohne && T.ohne[0] === (g.nz < -.7 ? 'N' : '') && r <= (T.ohne[3] || 0) && cx > (T.ohne[1] + len) % len && cx < (T.ohne[2] + len) % len) || (mitte && Math.abs(cx - mitte) < 1.8))) continue; const v0 = off + r * sh + a, v1 = off + r * sh + y1;
      if (![[-1, v0], [1, v0], [-1, v1], [1, v1]].every(([q, v]) => inside(cx + q * (w / 2 + .05), v))) continue;
      out.push({ cx, v0, v1, w, r, c, id, tall, attic, sp, rows });
    }
  }
  return { list: out, door: door && D, kind, rows, T, off, cols, sh, mitte };
}

const X6 = h => new THREE.Color().setRGB(...hex(h).map(v => v / 255), THREE.SRGBColorSpace);
export function buildHouses(world, scene, q, photo) {
  const P = new Parts(scene, q), b = world.b, G = wallGroups(b, world.nb), Y = [0, 1, 0], white = C(232, 232, 228), zinc = C(150, 156, 160), copper = C(112, 78, 60), conc = C(188, 184, 176), dark = C(48, 50, 52), brass = C(180, 184, 186);
  const byCell = new Map(), key = (x, z) => (x >> 4) + (z >> 4) * 1000;
  for (const g of G) {
    const { nx, nz, len, eave } = g, X = [nz, 0, -nx], s = g.seed / 255, s2 = fr(s * 13.7), s3 = fr(s * 29.3), s4 = fr(s * 51.1), { list, door, kind, T, rows, off, cols, sh } = windows(g);
    const at = (u, v, w) => [g.ox - nz * u + nx * w, g.oy + v, g.oz + nx * u + nz * w], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], N = [nx, 0, nz];
    const put = (sh, t, u, v, w, sx, sy, sz, c, m) => { const p = at(u, v, w); P.add(sh, t, p[0], p[1], p[2], sc(X, sx), [0, sy, 0], sc(N, sz), c, m); };
    const rod = (t, u0, v0, w0, u1, v1, w1, d, c, m) => { const a = at(u0, v0, w0), e = at(u1, v1, w1); bar(P, CYL, t, a, e, d, d, c, m); };
    const pc = PL.find(p => fr(s * 7.31) < p[0]), wallC = T ? X6(T.w) : C(...(g.ov ? OWN[g.ov] : pc.slice(1))), trim = T && T.t ? X6(T.t) : wallC.clone().lerp(new THREE.Color(1, 1, 1), .35).multiplyScalar(.95), wood0 = !T && kind === 0 && s4 > .86 && eave > 4.5;
    for (let u = 0; u <= len; u += 6) { const p = at(Math.min(u, len), 0, 0), k = key(p[0], p[2]); (byCell.get(k) || byCell.set(k, new Set()).get(k)).add(g); }
    if (kind > 4.5) continue;
    const tb = T && T.t ? T.tb ?? .11 : 0, shut = T ? !!T.s : kind === 0 && s3 < .5, sco = T && T.s ? X6(T.s) : s4 < .3 ? C(62, 92, 70) : s4 < .5 ? C(112, 74, 48) : s4 < .68 ? C(128, 48, 42) : C(110, 124, 136), metalSill = s2 > .45;
    for (const w of list) {
      const { cx, v0, v1, id } = w, h = v1 - v0, mv = (v0 + v1) / 2;
      if (!w.tall) { put(BOX, 1, cx, v0 - .035, .045, w.w + .2, metalSill ? .022 : .065, .15, metalSill ? zinc : conc, metalSill ? ZINC : CONCRETE); if (metalSill) for (const e of [-1, 1]) put(BOX, 2, cx + e * (w.w / 2 + .1), v0 - .02, .045, .012, .05, .15, zinc, ZINC); }
      if (kind === 4) continue;
      if (shut && !w.attic) {
        const sw = w.w * .48, op = .05 + .16 * fr(id * 37.7);
        for (const e of [-1, 1]) {       // leicht abstehend, am inneren Rand angeschlagen
          const a = e * op, hx = cx + e * (w.w / 2 + .03 + tb), cu = hx + e * Math.cos(a) * sw / 2, cw = .035 + Math.abs(Math.sin(a)) * sw / 2, p = at(cu, mv, cw), ca = Math.cos(a), sa = Math.sin(a);
          P.add(SHUTTER, 1, p[0], p[1], p[2], [(X[0] * ca - N[0] * sa) * sw, 0, (X[2] * ca - N[2] * sa) * sw], [0, h, 0], [(N[0] * ca + X[0] * sa) * .034, 0, (N[2] * ca + X[2] * sa) * .034], sco, PAINT);
          for (const y of [.2, h - .2]) { put(BOX, 2, hx + e * .07, v0 + y, .056, .15, .028, .01, dark, PAINT); put(CYL, 2, hx - e * .008, v0 + y, .03, .02, .07, .02, dark, PAINT); }
          put(CYL, 2, hx + e * sw * .8, v0 - .03, .045 + Math.sin(op) * sw, .016, .07, .016, dark, PAINT);
        }
      }
      if (T ? tb : !(shut && !w.attic) && !wood0 && kind !== 2 && s2 < .75) {     // geputzte Einfassung
        const t = tb || .11, o = .012; for (const e of [-1, 1]) put(BOX, 1, cx + e * (w.w / 2 + t / 2), mv, o / 2, t, h, .03 + o, trim, CONCRETE); put(BOX, 1, cx, v1 + t / 2, o / 2, w.w + 2 * t, t, .03 + o, trim, CONCRETE);
      }
      if (kind === 0 && w.r > 0 && !w.attic && fr(id * 71.3) < .2) { put(BOX, 1, cx, v0 + .07, .17, w.w * .92, .15, .17, C(108, 62, 40), WOOD); put(FLORA, 1, cx, v0 + .14, .18, w.w * .9, 1, 1, white, PAINT); for (const e of [-.35, .35]) put(BOX, 2, cx + e * w.w, v0 + .01, .12, .015, .015, .25, dark, PAINT); }
      if (w.tall && len > 4.5) balcony(w);
    }
    function balcony(w) {
      const bw = w.sp * .98, d = 1.45, y = w.v0 - .1, cx = w.cx, kindB = T ? 0 : s4 < .35 ? 0 : s4 < .7 ? 1 : 2, pf = T ? X6(pbC(T)) : C(214, 212, 206), rail = kindB ? C(112, 118, 122) : conc;
      put(BOX, 0, cx, y - .06, d / 2, bw, .17, d, conc, CONCRETE); put(BOX, 1, cx, y - .13, d - .015, bw + .02, .04, .05, zinc, ZINC);
      if (kindB === 0) { put(BOX, 0, cx, y + .5, d - .05, bw, .95, .09, pf, T ? PAINT : CONCRETE); for (const e of [-1, 1]) put(BOX, 0, cx + e * (bw / 2 - .045), y + .5, d / 2, .09, .95, d - .1, pf, T ? PAINT : CONCRETE); put(BOX, 1, cx, y + .995, d - .05, bw + .04, .035, .14, zinc, ZINC); }
      else {
        put(BOX, 0, cx, y + 1.03, d - .05, bw, .045, .06, rail, PAINT); for (const e of [-1, 1]) put(BOX, 0, cx + e * (bw / 2 - .03), y + 1.03, d / 2, .05, .045, d - .06, rail, PAINT);
        if (kindB === 2) { const gl = C(150, 178, 176); put(BOX, 0, cx, y + .53, d - .05, bw - .1, .86, .014, gl, GLASS); for (const e of [-1, 1]) put(BOX, 0, cx + e * (bw / 2 - .03), y + .53, d / 2, .014, .86, d - .16, gl, GLASS); for (const e of [-1, 0, 1]) put(BOX, 1, cx + e * (bw / 2 - .03), y + .52, d - .05, .045, 1, .045, rail, PAINT); }
        else { put(BOX, 1, cx, y + .12, d - .05, bw, .035, .035, rail, PAINT); const n = Math.round(bw / .115); for (let i = 0; i <= n; i++) put(BOX, 1, cx - bw / 2 + .03 + i * (bw - .06) / n, y + .56, d - .05, .014, .9, .03, rail, PAINT); for (const e of [-1, 1]) { put(BOX, 1, cx + e * (bw / 2 - .03), y + .12, d / 2, .035, .035, d - .1, rail, PAINT); for (let i = 1; i < 12; i++) put(BOX, 1, cx + e * (bw / 2 - .03), y + .56, i * .115, .03, .9, .014, rail, PAINT); } }
      }
      const t = fr(w.id * 53.1); if (t < .4) { put(CYL, 1, cx - bw * .28, y + .42, .75, .62, .03, .62, white, PAINT); put(CYL, 1, cx - bw * .28, y + .2, .75, .04, .42, .04, dark, PAINT); for (const e of [-.55, .55]) { put(BOX, 1, cx - bw * .28 + e, y + .28, .75, .4, .03, .4, C(96, 70, 48), WOOD); put(BOX, 1, cx - bw * .28 + e * 1.32, y + .52, .75, .03, .5, .4, C(96, 70, 48), WOOD); for (const a of [-.17, .17]) for (const f of [-.17, .17]) put(BOX, 2, cx - bw * .28 + e + a, y + .13, .75 + f, .025, .28, .025, dark, PAINT); } }
      if (t > .3 && t < .75) { put(BOX, 1, cx + bw * .2, y + .16, d - .24, .8, .22, .24, C(120, 72, 52), PAINT); put(FLORA, 1, cx + bw * .2, y + .27, d - .24, .8, 1.3, 1, white, PAINT); }
    }
    if (T && T.band && len > 4.5) for (let r = T.ph > .8 ? 0 : 1; r < rows; r++) {      // durchgehende Balkone
      const d = T.bt ?? .9, y = off + r * sh - .06, c = X6(T.band); put(BOX, 0, len / 2, y - .06, d / 2, len, .18, d, conc, CONCRETE); put(BOX, 0, len / 2, y + .5, d - .05, len, .92, .08, c, PAINT); put(BOX, 1, len / 2, y + .98, d - .05, len, .035, .13, zinc, ZINC);
      for (const e of [.04, len - .04]) put(BOX, 0, e, y + .5, d / 2, .08, .92, d - .1, c, PAINT); for (let c_ = 2; c_ < cols; c_ += 2) put(BOX, 0, c_ * len / cols, y + 1.3, d / 2, .09, 2.55, d - .06, wallC, CONCRETE);
    }
    if (door) {
      const { c0, w, h, gar } = door, fc = C(206, 202, 194);
      for (const e of [-1, 1]) put(BOX, 1, c0 + e * (w / 2 + .05), h / 2 - .1, .02, .1, h + .2, .07, fc, gar ? PAINT : CONCRETE); put(BOX, 1, c0, h + .05, .02, w + .2, .1, .07, fc, gar ? PAINT : CONCRETE);
      if (gar) { put(BOX, 2, c0, .95, .0, .16, .03, .06, dark, PAINT); put(BOX, 1, c0, .02, .06, w + .3, .05, .3, conc, CONCRETE); }
      else {
        put(BOX, 0, c0, -.32, .62, w + .8, .66, 1.24, conc, CONCRETE); put(BOX, 1, c0, -.41, 1.42, w + .8, .66, .4, conc, CONCRETE); put(BOX, 1, c0, .02, .5, w * .8, .018, .55, C(46, 42, 38), CONCRETE);       // Podest, Stufe, Fussmatte
        const gc = s3 > .5; put(BOX, 0, c0, h + .42, .55, w + .8, gc ? .02 : .1, 1.1, gc ? C(170, 190, 190) : C(92, 66, 46), gc ? GLASS : WOOD); for (const e of [-1, 1]) { put(BOX, 1, c0 + e * (w / 2 + .2), h + .37, .52, .04, .05, 1.0, gc ? zinc : C(84, 60, 42), gc ? ZINC : WOOD); rod(1, c0 + e * (w / 2 + .2), gc ? h + .85 : h - .05, .02, c0 + e * (w / 2 + .2), h + .36, .9, .03, gc ? zinc : C(84, 60, 42), gc ? ZINC : WOOD); }
        put(BOX, 2, c0 + .41, 1.04, -.0, .045, .24, .03, brass, ZINC); rod(2, c0 + .41, 1.08, .055, c0 + .28, 1.08, .055, .02, brass, ZINC); rod(2, c0 + .41, 1.08, 0, c0 + .41, 1.08, .06, .02, brass, ZINC);
        put(BOX, 1, c0 + w / 2 + .34, 1.35, .06, .36, .3, .12, C(168, 172, 174), PAINT); put(BOX, 2, c0 + w / 2 + .34, 1.44, .122, .26, .03, .006, dark, PAINT); put(BOX, 2, c0 + w / 2 + .34, 1.31, .122, .2, .05, .006, white, PAINT); put(BOX, 2, c0 + w / 2 + .34, 1.62, .012, .09, .13, .02, brass, ZINC); put(CYL, 2, c0 + w / 2 + .34, 1.64, .02, .024, .02, .024, dark, PAINT);
        put(BOX, 1, c0 - w / 2 - .3, 1.95, .06, .13, .2, .1, C(232, 226, 208), PAINT); put(BOX, 1, c0 - w / 2 - .3, 2.07, .065, .15, .02, .13, dark, PAINT);
      }
    }
  }
  roofs(world, P, byCell, key, photo, { zinc, copper, conc, dark }); P.groups = G; return P;
}

function roofs(world, P, byCell, key, photo, K) {
  const b = world.b, n = world.nb, E = new Map(), r = i => [b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]], k = p => p.map(v => Math.round(v * 20)).join(), T = [], par = [];
  const root = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let i = 0; i < n; i += 3) {
    if (b.kind[i * 2] < 100) continue; const p = [r(i), r(i + 1), r(i + 2)], N = [b.nor[i * 3] / 127, b.nor[i * 3 + 1] / 127, b.nor[i * 3 + 2] / 127], id = T.length; T.push({ p, N, kind: b.kind[i * 2] - 100, seed: b.kind[i * 2 + 1] }); par.push(id); if (N[1] < .1) continue;
    for (let e = 0; e < 3; e++) { const a = p[e], c = p[(e + 1) % 3], ka = k(a), kc = k(c); if (ka === kc) continue; const q = ka < kc ? ka + '|' + kc : kc + '|' + ka, l = E.get(q); if (l) { l.push([id, a, c, p[(e + 2) % 3]]); par[root(id)] = root(l[0][0]); } else E.set(q, [[id, a, c, p[(e + 2) % 3]]]); }
  }
  const best = new Map(), woodC = C(92, 64, 44), S = (a, b_) => a.map((v, i) => v - b_[i]), len = v => Math.hypot(...v), nrm = v => { const l = len(v) || 1; return v.map(q => q / l); }, mul = (v, s) => v.map(q => q * s), ad = (a, b_, s = 1) => a.map((v, i) => v + b_[i] * s), cr = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const box = (sh, t, c, x, y, z, sx, sy, sz, col, m) => P.add(sh, t, c[0], c[1], c[2], mul(x, sx), mul(y, sy), mul(z, sz), col, m);
  for (const l of E.values()) {
    const [id, a, c, o] = l[0], { N, kind, seed } = T[id], d = S(c, a), L = len(d); if (L < .5 || kind === 5) continue; const x = nrm(d), mid = mul(ad(a, c), .5);
    if (l.length === 1) {
      if (mid[1] > 51.9 && noTrim(mid[0], mid[2])) continue;
      // nach aussen zeigende Waagrechte
      let out = nrm([x[2], 0, -x[0]]); if (dot(out, S(o, a)) > 0) out = mul(out, -1); const flat = N[1] > .985, level = Math.abs(d[1]) < .04 * L, down = dot(out, N) > .1;
      if (flat) { box(BOX, 0, ad(ad(mid, out, .0), [0, 1, 0], .02), x, [0, 1, 0], out, L + .06, .2, .14, K.zinc, ZINC); continue; }
      if (level && down) {
        const dn = nrm(cr(x, N)), sl = dot(dn, out) > 0 ? dn : mul(dn, -1), met = fr(seed * .37) < .3 ? K.copper : K.zinc;
        box(BOX, 1, ad(ad(mid, [0, 1, 0], -.1), out, -.05), x, [0, 1, 0], out, L, .17, .03, woodC, WOOD);
        if (L < 1.2) continue;
        box(GUTTER, 0, ad(ad(mid, [0, 1, 0], -.035), out, .06), x, [0, 1, 0], out, L + .04, .07, .07, met, ZINC);
        for (let u = .35; u < L; u += .8) box(BOX, 2, ad(ad(ad(a, x, u), [0, 1, 0], -.11), out, .055), x, [0, 1, 0], out, .025, .012, .15, met, ZINC);
        for (let u = .3; u < L - .1; u += .72) box(BOX, 1, ad(ad(ad(a, x, u), sl, -.42), N, -.115), x, N, sl, .1, .14, .74, woodC, WOOD);        // Sparrenkoepfe
        if (L > 4 && N[1] < .96 && kind !== 1) { for (const h of [.1, .17]) box(BOX, 1, ad(ad(mid, sl, -.75), N, h), x, N, sl, L - .5, .022, .022, K.dark, PAINT); for (let u = .4; u < L - .2; u += .95) box(BOX, 1, ad(ad(ad(a, x, u), sl, -.75), N, .09), x, N, sl, .02, .2, .03, K.dark, PAINT); }
        // Fallrohr zur naechsten parallelen Wand darunter
        if (L > 2.5) {
          let bw = null, bd = 1.7; const cand = new Set(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const g of byCell.get(key(mid[0] + i * 16, mid[2] + j * 16)) || []) cand.add(g);
          for (const g of cand) { if (g.nx * out[0] + g.nz * out[2] < .985 || g.len < 1.5 || g.oy > mid[1] - 1.8) continue; const w = (mid[0] - g.ox) * g.nx + (mid[2] - g.oz) * g.nz, u = -(mid[0] - g.ox) * g.nz + (mid[2] - g.oz) * g.nx; if (w > -.05 && w < bd && u > -L / 2 && u < g.len + L / 2 && g.oy + g.eave > mid[1] - 2.2) { bd = w; bw = g; } }
          if (bw) {
            const g = bw, side = fr(seed * .71) < .5 ? 0 : 1, uu = p => -(p[0] - g.ox) * g.nz + (p[2] - g.oz) * g.nx, ua = uu(a), uc = uu(c), lo = Math.max(.12, Math.min(ua, uc) + .15), hi = Math.min(g.len - .12, Math.max(ua, uc) - .15); if (hi > lo) {
              const u = side ? hi : lo, W = (v, w) => [g.ox - g.nz * u + g.nx * w, v, g.oz + g.nx * u + g.nz * w], top = mid[1] - .1, y1 = top - .12 - bd * .75, gy = world.height(W(0, .1)[0], W(0, .1)[2]) + .05;
              if (y1 - gy > 1.5) { bar(P, CYL, 0, W(top, bd + .06), W(y1, .085), .085, .085, met, ZINC); bar(P, CYL, 0, W(y1 + .03, .085), W(gy, .085), .085, .085, met, ZINC); bar(P, CYL, 1, W(gy + 1.1, .085), W(gy, .085), .115, .115, K.dark, PAINT); for (let y = gy + 1.7; y < y1 - .2; y += 1.9) { bar(P, CYL, 2, W(y, .085), W(y + .035, .085), .11, .11, met, ZINC); box(BOX, 2, W(y + .017, .03), [g.nz, 0, -g.nx], [0, 1, 0], [g.nx, 0, g.nz], .03, .03, .08, met, ZINC); } }
            }
          }
        }
      } else if (!level) {       // Ortgang: Brett und Deckziegel
        const up = nrm(cr(x, out)), u2 = up[1] < 0 ? mul(up, -1) : up; box(BOX, 0, ad(ad(mid, u2, -.09), out, -.01), x, u2, out, L, .21, .035, woodC, WOOD); box(BOX, 1, ad(ad(mid, u2, .02), out, -.04), x, u2, out, L, .03, .15, K.zinc, ZINC);
      } else box(BOX, 1, ad(mid, [0, 1, 0], -.05), x, [0, 1, 0], out, L, .14, .04, woodC, WOOD);
    } else if (l.length === 2) {
      const M = T[l[1][0]].N, o2 = l[1][3]; if (dot(N, M) > .97 || N[1] > .985 || M[1] > .985) continue; const convex = dot(S(o2, a), N) < 0;
      const up = nrm(ad(N, M)), side = nrm(cr(x, up)); if (!convex) { box(BOX, 1, ad(mid, up, .012), x, up, side, L, .012, .22, K.zinc, ZINC); continue; }
      if (L < 1) continue; const pc = photo(mid[0] + N[0] * .9, mid[2] + N[2] * .9), nn = Math.max(1, Math.round(L / .4)), st = L / nn; for (let i = 0; i < nn; i++) { const v = .82 + .36 * hash(mid[0] + i, mid[2]); box(RIDGE, 1, ad(ad(a, x, (i + .5) * st), up, -.045), x, up, side, st, .13, .13, pc.clone().multiplyScalar(v), TILE); }
      if (Math.abs(d[1]) < .05 * L && (kind === 0 || kind === 3)) { const q = root(id), z = best.get(q); if (!z || z.L < L) best.set(q, { L, a, x, N, M, seed, kind }); }
    }
  }
  // Kamine nahe am First
  for (const { L, a, x, N, M, seed, kind } of best.values()) {
    if (L < 4) continue; const h = hash(a[0], a[2]), k_ = kind === 3 && L > 14 ? 2 : 1; for (let i = 0; i < k_; i++) {
      const t = k_ > 1 ? .25 + .5 * i : .22 + .56 * h, S_ = h > .5 ? N : M, hz = nrm([S_[0], 0, S_[2]]), q = ad(ad(a, x, L * t), hz, .75), y = q[1] - .75 * Math.hypot(S_[0], S_[2]) / S_[1], c = [q[0], y, q[2]], br = seed % 5 < 2, w = .52, l = .62 + .4 * h, z = [0, 1, 0], xh = nrm([x[0], 0, x[2]]), zh = nrm(cr(xh, z));
      const cc = br ? C(134, 74, 56) : C(196, 190, 180); box(BOX, 0, [c[0], y + .5, c[2]], xh, z, zh, l, 2.0, w, cc, br ? TILE : CONCRETE); box(BOX, 1, [c[0], y + .12, c[2]], xh, z, zh, l + .1, .5, w + .1, K.zinc, ZINC); box(BOX, 0, [c[0], y + 1.53, c[2]], xh, z, zh, l + .14, .08, w + .14, K.conc, CONCRETE);
      for (const e of [-1, 1]) for (const f of [-1, 1]) box(BOX, 1, ad(ad([c[0], y + 1.68, c[2]], xh, e * l * .4), zh, f * w * .38), xh, z, zh, .03, .24, .03, K.dark, PAINT); box(BOX, 0, [c[0], y + 1.81, c[2]], xh, z, zh, l + .16, .03, w + .16, K.zinc, ZINC); for (const e of l > .8 ? [-.22, .22] : [0]) P.add(CYL, 1, c[0] + xh[0] * e, y + 1.64, c[2] + xh[2] * e, [.2, 0, 0], [0, .2, 0], [0, 0, .2], C(150, 88, 62), TILE);
    }
  }
}
