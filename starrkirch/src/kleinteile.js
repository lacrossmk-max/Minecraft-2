// Kleine Dinge an Haus und Strasse: Dachfenster, Solarfelder, Briefkaesten, Tonnen, Container, Anhaenger, Wohnwagen, Beete, Pflaster.
// Lagen aus assets/dach.json (im Luftbild erkannt, tools/detect_roof.py) und assets/klein.json (tools/kleinteile.py).
import * as THREE from 'three';
import { Kit } from './kits.js';
import { windows } from './house.js';
import { NOISE, BUMP } from './materials.js';
import { PAINT, WOOD, CONCRETE, ZINC, GLASS, BOX, CYL, FLORA, TAPER, BALL, FAR } from './parts.js';

const H = h => new THREE.Color(h), zinc = H(0x9aa1a5), alu = H(0xb4b9bb), dark = H(0x25282a), rubber = H(0x141516), white = H(0xe9e8e2), glass = H(0x1b2428), oak = H(0x7d5c3e), grau = H(0x55595c), conc = H(0xa8a59c), stone = H(0x9a9384), erde = H(0x3a2a1e), red = H(0xa8261c), gruen = H(0x2c5a3a), blau = H(0x2a4f8c), HP = Math.PI / 2;
const pick = (a, s) => a[s % a.length], rnd = s => { let v = s * 7919 + 13; return () => (v = v * 16807 % 2147483647) / 2147483647; };

export function kleinteile(world, P, scene) { dach(world.dach, P); teile(world, P); pflaster(world, scene); }

// ---- Dach ----
function dach(L, P) {
  for (const [art, X, Y, Z, W, Hh, a, p] of L) {
    const ca = Math.cos(a / 1000), sa = Math.sin(a / 1000), cp = Math.cos(p / 1000), sp = Math.sin(p / 1000), x = [ca, 0, -sa], n = [sp * sa, cp, sp * ca], y = [n[1] * x[2], n[2] * x[0] - n[0] * x[2], -n[1] * x[0]], flach = p < 100;
    const put = (t, u, v, w, sx, sy, sz, c, m) => P.add(BOX, t, X / 100 + x[0] * u + y[0] * v + n[0] * w, Y / 100 + x[1] * u + y[1] * v + n[1] * w, Z / 100 + x[2] * u + y[2] * v + n[2] * w, x.map(q => q * sx), y.map(q => q * sy), n.map(q => q * sz), c, m), w = W / 100, h = Hh / 100;
    if (!art) {       // Dachfenster: Blechkragen, Rahmen, Scheibe, Griffleiste
      const b = Math.min(1.2, Math.max(.55, w)), l = Math.min(1.5, Math.max(.75, h));
      put(0, 0, -.03, .03, b + .26, l + .34, .04, H(0x5d6163), ZINC); put(0, 0, 0, .07, b, l, .1, H(0x3d4042), PAINT); put(0, 0, 0, .118, b - .14, l - .16, .012, glass, GLASS); put(2, 0, l / 2 - .05, .125, b, .09, .03, H(0x4a4e50), ZINC);
      continue;
    }
    // Solar: Module von etwa 1.0 x 1.7 m auf Schienen, flach liegend auf Gestell
    const quer = w > h * 5 && h < 1.3, mw = quer ? 1.7 : 1.02, mh = quer ? 1.02 : 1.7, nx = Math.max(1, Math.round(w / mw)), ny = Math.max(1, Math.round(h / mh)), dx = w / nx, dy = h / ny, o = flach ? .2 : .1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const u = -w / 2 + (i + .5) * dx, v = -h / 2 + (j + .5) * dy; put(FAR, u, v, o, dx - .02, dy - .02, .035, H(0x7c8286), ZINC); put(FAR, u, v, o + .019, dx - .07, dy - .07, .006, H(0x0b1322), GLASS); for (const e of [-.17, .17]) put(2, u + dx * e, v, o + .0235, .006, dy - .08, .002, H(0x6c7480), PAINT); for (let k = 1; k < 6; k++) put(2, u, v - dy / 2 + dy * k / 6, o + .0235, dx - .08, .003, .002, H(0x4a5260), PAINT); }
    for (let j = 0; j < ny; j++) for (const e of [-.28, .28]) put(1, 0, -h / 2 + (j + .5 + e) * dy, o - .045, w + .1, .04, .05, alu, ZINC);
    if (flach) for (let i = 0; i <= nx; i += 2) put(1, -w / 2 + i * dx, 0, .06, .3, h, .1, conc, CONCRETE);
  }
}

// ---- Teile auf dem Boden ----
function teile(world, P) {
  const k = new Kit(P), S = world.solids ||= [];
  const rad = (x, z, r, b = .17) => k.put(CYL, 0, x, r, z, 2 * r, b, 2 * r, rubber, PAINT, HP).put(CYL, 1, x, r, z, r * 1.2, b + .015, r * 1.2, alu, ZINC, HP).put(CYL, 2, x, r, z, r * .4, b + .03, r * .4, dark, PAINT, HP);
  const rund = (t, x, y, L, Ho, B, r, c, m = PAINT) => { k.put(BOX, t, x, y, 0, L, Ho - 2 * r, B, c, m).put(BOX, t, x, y, 0, L - 2 * r, Ho, B, c, m); for (const a of [-1, 1]) for (const b of [-1, 1]) k.put(CYL, t, x + a * (L / 2 - r), y + b * (Ho / 2 - r), 0, 2 * r, B, 2 * r, c, m, HP); };
  const deichsel = (x0, x1, y, b) => { for (const s of [-1, 1]) k.rod(1, [x0, y, s * b], [x1, y, 0], .07, zinc, ZINC, BOX); k.put(BOX, 1, x1 + .1, y + .03, 0, .28, .07, .07, dark, PAINT).put(BALL, 1, x1 + .22, y + .02, 0, .1, .09, .1, dark, PAINT).rod(1, [x1 - .12, .1, .1], [x1 - .12, y + .4, .1], .05, zinc, ZINC).put(CYL, 1, x1 - .12, .1, .1, .2, .07, .2, rubber, PAINT, HP).rod(2, [x1 - .12, y + .4, .1], [x1, y + .43, .1], .02, dark, PAINT); };
  const heck = (x, y, b) => { for (const s of [-1, 1]) k.put(BOX, 1, x, y, s * b, .05, .12, .24, H(0xa01a14), PAINT).put(BOX, 1, x - .004, y, s * (b - .06), .05, .1, .07, H(0xc87818), PAINT).put(BOX, 2, x, y - .14, s * b, .04, .08, .08, H(0xc02018), PAINT); };
  // Pflanzen: mat 1 = nur Laub in der angegebenen Farbe, mat 2 = Bluete in der angegebenen Farbe
  const pflanze = (x, y, z, b, u, a, c, m, t = 1) => { const q = k.w(x, y, z), l = Math.hypot(...u), w = v => [v[0] * k.c + v[2] * k.s, v[1], -v[0] * k.s + v[2] * k.c]; u = u.map(e => e / l); let h = Math.abs(u[1]) > .9 ? [Math.cos(a), 0, Math.sin(a)] : [0, 1, 0], v = [u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]; const n = Math.hypot(...v); v = v.map(e => e / n); h = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]; P.add(FLORA, t, q[0], q[1], q[2], w(v).map(e => e * b), w(u).map(e => e * b * 1.25), w(h).map(e => -e * b * 1.9), c, m); };
  const BLUETEN = [H(0xc02a24), H(0xe8c22c), H(0x7c4ab0), H(0xf0eee6), H(0xd85a94), H(0xe07a24)];
  const blume = (x, y, z, b, a, c = BLUETEN[0]) => pflanze(x, y, z, b, [0, 1, 0], a, c, 2);
  const busch = (x, y, z, d, h, c, r) => { k.put(BALL, 0, x, y + h / 2, z, d * .86, h * .9, d * .86, c.clone().multiplyScalar(.35), PAINT); for (let i = 0; i < 11; i++) { const e = 1 - i / 10 * 1.25, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - e * e)), u = [Math.cos(a) * q, e, Math.sin(a) * q]; pflanze(x + u[0] * d * .4, y + h * (.5 + e * .4), z + u[2] * d * .4, d * (.85 + .2 * r()), u, r() * 6, c.clone().multiplyScalar(.75 + .5 * r()), 1, i % 3 ? 1 : 0); } };
  const topf = (x, z, d, h, c, r, art) => { k.put(TAPER, 1, x, h / 2, z, d, h, d, c, CONCRETE, Math.PI).put(CYL, 1, x, h - .02, z, d * 1.06, .05, d * 1.06, c, CONCRETE).put(CYL, 2, x, h + .004, z, d * .9, .02, d * .9, erde, CONCRETE); if (art) busch(x, h - .02, z, d * 1.25, d * 1.3, H(0x3c5a2c), r); else { const f = BLUETEN[r() * 6 | 0]; blume(x, h + .02, z, d * 1.1, r() * 3, f); blume(x, h + .06, z, d * .9, r() * 3 + 1.5, f); } };
  const latt = (t, x, y, z, L, B, n, c) => { for (let i = 0; i < n; i++) k.put(BOX, t, x, y, z + (i + .5 - n / 2) * B / n, L, .03, B / n - .015, c, WOOD); };

  const bau = {
    brief(s) {        // Schweizer Briefkasten: oben Brief-, unten Ablagefach
      const c = pick([alu, white, H(0x3a3f42), alu, H(0x7c1f1c), H(0x5c4634), white], s), n = s % 9 === 0 ? 2 : 1, B = .42 * n, m = c === alu ? ZINC : PAINT, fuss = s % 4;
      if (fuss === 0) k.put(BOX, 1, 0, .3, 0, B + .06, .7, .36, pick([conc, stone], s), CONCRETE).put(BOX, 1, 0, .67, 0, B + .12, .05, .42, conc, CONCRETE);
      else if (fuss === 1) k.put(BOX, 1, 0, .3, 0, .11, .8, .11, oak, WOOD).put(BOX, 1, 0, .68, 0, B * .9, .03, .28, oak, WOOD);
      else for (const e of [-1, 1]) k.put(BOX, 1, e * B * .36, .32, 0, .045, .74, .045, fuss === 2 ? zinc : dark, fuss === 2 ? ZINC : PAINT);
      k.put(BOX, 0, 0, .9, 0, B, .42, .32, c, m).put(BOX, 1, 0, 1.13, .02, B + .05, .035, .4, c.clone().multiplyScalar(.8), m);
      for (let i = 0; i < n; i++) { const x = (i + .5 - n / 2) * .42; k.put(BOX, 2, x, 1.04, .163, .37, .11, .012, c, m).put(BOX, 2, x, 1.065, .171, .3, .035, .006, dark, PAINT).put(BOX, 2, x, .83, .163, .37, .25, .012, c, m).put(CYL, 2, x + .14, .93, .172, .022, .012, .022, zinc, ZINC, HP).put(BOX, 2, x, 1.01, .171, .16, .026, .004, white, PAINT).put(BOX, 2, x, .74, .172, .14, .018, .014, zinc, ZINC); }
      if (s % 3 === 0) k.rod(1, [B / 2 + .05, .8, 0], [B / 2 + .05, .8, .3], .1, zinc, ZINC);       // Zeitungsrohr
    },
    tonne(s) {
      for (let i = 0, n = s % 5 === 0 ? 2 : 1; i < n; i++) { const x = (i + .5 - n / 2) * .62, c = i ? H(0x3a3e40) : pick([gruen, gruen, H(0x34383a)], s); k.put(BOX, 0, x, .5, 0, .5, .86, .5, c, PAINT).put(BOX, 1, x, .84, .02, .56, .1, .6, c, PAINT).put(BOX, 0, x, .97, .02, .58, .06, .64, c.clone().multiplyScalar(1.12), PAINT, -.06).put(BOX, 2, x, 1.01, .02, .4, .03, .44, c, PAINT, -.06); for (const e of [-1, 1]) k.put(CYL, 1, x + e * .25, .1, -.24, .2, .05, .2, rubber, PAINT, 0, HP).put(BOX, 2, x + e * .2, .9, -.32, .04, .06, .1, c, PAINT); k.rod(1, [x - .22, .92, -.36], [x + .22, .92, -.36], .03, c, PAINT).put(BOX, 2, x, .55, .253, .16, .2, .004, white, PAINT); for (const e of [-.14, .14]) k.put(BOX, 2, x + e, .45, .252, .03, .6, .015, c, PAINT); }
    },
    container() {       // verzinkter 800-Liter-Container auf Rollen
      k.put(BOX, 0, 0, .68, 0, 1.26, .92, .92, zinc, ZINC).put(BOX, 1, 0, 1.13, 0, 1.36, .06, 1.02, zinc, ZINC).put(CYL, 0, 0, 1.12, 0, .98, 1.3, .5, zinc, ZINC, 0, HP);
      for (const x of [-.45, -.15, .15, .45]) for (const z of [-1, 1]) k.put(BOX, 1, x, .66, z * .468, .04, .82, .03, zinc, ZINC); for (const a of [-1, 1]) { k.rod(1, [a * .7, .95, -.3], [a * .7, .95, .3], .035, zinc, ZINC); for (const z of [-.33, .33]) k.put(CYL, 1, a * .5, .1, z, .2, .06, .2, rubber, PAINT, HP).put(BOX, 1, a * .5, .2, z, .1, .06, .1, zinc, ZINC); } k.put(BOX, 2, 0, .8, .486, .5, .24, .006, H(0xd8b23a), PAINT);
    },
    wohnwagen(s) {
      const c = H(0xeceae2), st = pick([H(0x47688c), H(0x8a5a3c)], s); rund(FAR, .3, 1.5, 4.3, 2.0, 2.1, .32, c); k.put(BOX, 0, .3, .5, 0, 3.9, .14, 1.96, H(0x4a4d4f), PAINT);
      for (const z of [-1, 1]) { k.put(BOX, 0, .3, 1.02, z * 1.053, 4.24, .16, .008, st, PAINT).put(BOX, 1, .3, .88, z * 1.053, 4.2, .04, .008, st, PAINT).put(BOX, 1, .3, 2.12, z * 1.054, 3.9, .02, .012, alu, ZINC); rad(.45, z * .93, .31); k.put(BOX, 1, .45, .66, z * 1.056, .86, .1, .02, c, PAINT); }
      for (const [x, b] of [[1.45, .95], [-.95, .8]]) k.put(BOX, 0, x, 1.66, 1.056, b + .08, .6, .02, dark, PAINT).put(BOX, 0, x, 1.66, 1.07, b, .52, .012, glass, GLASS); for (const [x, b] of [[1.2, 1.1], [-.6, .9]]) k.put(BOX, 0, x, 1.66, -1.056, b + .08, .6, .02, dark, PAINT).put(BOX, 0, x, 1.66, -1.07, b, .52, .012, glass, GLASS);
      k.put(BOX, 0, .28, 1.4, 1.058, .66, 1.66, .012, H(0xdddbd2), PAINT).put(BOX, 1, .28, 1.4, 1.053, .7, 1.7, .012, H(0x9a9a94), PAINT).put(BOX, 1, .28, 1.78, 1.066, .4, .5, .01, glass, GLASS).put(BOX, 2, .5, 1.3, 1.07, .04, .14, .03, dark, PAINT).put(BOX, 1, .28, .36, 1.25, .5, .04, .3, zinc, ZINC).put(BOX, 1, .28, .18, 1.25, .4, .32, .22, dark, PAINT);
      k.put(BOX, 0, -1.862, 1.72, 0, .03, .56, 1.5, dark, PAINT).put(BOX, 0, -1.88, 1.72, 0, .012, .48, 1.4, glass, GLASS).put(BOX, 1, .9, 2.55, .2, .5, .1, .5, H(0xd9d9d4), PAINT).put(BOX, 1, -.6, 2.54, -.2, .4, .08, .4, H(0xd9d9d4), PAINT).put(CYL, 2, 1.6, 2.56, -.6, .12, .14, .12, H(0xd9d9d4), PAINT);
      heck(2.46, .84, .78); deichsel(-1.85, -2.42, .48, .55); k.put(BOX, 1, -2.05, .68, 0, .36, .34, .9, c, PAINT); for (const x of [-1.5, 2.1]) for (const z of [-.8, .8]) k.rod(1, [x, 0, z], [x, .5, z], .05, zinc, ZINC).put(BOX, 1, x, .02, z, .2, .04, .2, oak, WOOD);
    },
    pferd() {           // Pferdeanhaenger, grau mit weissem Dach
      rund(FAR, .25, 1.3, 2.7, 1.5, 1.6, .22, H(0x9ea3a5)); k.put(BOX, FAR, .3, 2.06, 0, 2.4, .1, 1.62, white, PAINT); k.put(BOX, 0, .25, .52, 0, 2.7, .12, 1.7, grau, ZINC); for (const z of [-1, 1]) { for (const x of [-.12, .62]) rad(x, z * .9, .3); k.put(BOX, 0, .25, .68, z * .93, 1.55, .06, .28, dark, PAINT).put(BOX, 1, .8, 1.72, z * .806, .8, .3, .012, glass, GLASS); for (const x of [-.7, -.1, .5, 1.1]) k.put(BOX, 1, x, 1.3, z * .81, .05, 1.2, .03, alu, ZINC); }
      k.put(BOX, 0, 1.63, 1.05, 0, .07, 1.0, 1.5, oak, WOOD); for (const z of [-.78, .78]) k.put(BOX, 1, 1.63, 1.25, z, .09, 1.5, .07, alu, ZINC); heck(1.68, .56, .68); deichsel(-1.1, -1.75, .5, .5);
    },
    plane(s) {          // Kastenanhaenger mit Plane
      const c = pick([H(0x7d8488), H(0x36506e)], s); k.put(BOX, FAR, .3, 1.35, 0, 2.7, 1.1, 1.5, c, PAINT).put(BOX, 0, .3, 1.92, 0, 2.6, .06, 1.2, c, PAINT); k.put(BOX, 0, .3, .7, 0, 2.74, .34, 1.54, alu, ZINC).put(BOX, 0, .3, .5, 0, 2.6, .08, 1.3, dark, PAINT);
      for (const z of [-1, 1]) { rad(.4, z * .86, .29); k.put(BOX, 1, .4, .66, z * .88, .8, .05, .24, dark, PAINT); for (let i = 0; i < 9; i++) k.put(CYL, 2, -.9 + i * .3, .84, z * .775, .03, .015, .03, dark, PAINT, HP); k.rod(2, [-1.05, .84, z * .782], [1.65, .84, z * .782], .012, white, PAINT); for (const x of [-.6, .3, 1.2]) k.put(BOX, 1, x, 1.4, z * .755, .03, 1, .012, c.clone().multiplyScalar(.8), PAINT); } heck(1.69, .56, .62); deichsel(-1.05, -1.75, .5, .45);
    },
    flach() {
      k.put(BOX, FAR, .3, .62, 0, 2.6, .08, 1.5, oak, WOOD); for (const z of [-1, 1]) { k.put(BOX, 0, .3, .78, z * .76, 2.64, .26, .03, alu, ZINC); rad(.4, z * .66, .26); } for (const x of [-1.01, 1.61]) k.put(BOX, 0, x, .78, 0, .03, .26, 1.52, alu, ZINC); heck(1.65, .55, .6); deichsel(-1, -1.6, .5, .45);
    },
    karre() {           // Ackerwagen mit gruener Blache
      k.put(BOX, FAR, .3, .8, 0, 3, .1, 1.7, oak, WOOD); for (const z of [-1, 1]) { for (let j = 0; j < 3; j++) k.put(BOX, 0, .3, .95 + j * .17, z * .86, 3, .155, .035, oak, WOOD); for (const x of [-.6, 1.2]) rad(x, z * .72, .36, .2); for (const x of [-1.1, .3, 1.7]) k.put(BOX, 1, x, 1.1, z * .89, .06, .6, .04, dark, PAINT); }
      k.put(CYL, FAR, .3, 1.4, 0, .75, 3, 1.72, H(0x3f6a44), PAINT, 0, HP); for (let i = 0; i < 6; i++) k.put(CYL, 1, -.95 + i * .5, 1.4, 0, .78, .03, 1.75, H(0x34583a), PAINT, 0, HP); k.rod(1, [-1.2, .6, 0], [-2, .35, 0], .09, dark, PAINT);
    },
    trampolin() {
      const n = 16, R = 1.55, pt = (i, y, r = R) => [Math.cos(i / n * 6.2832) * r, y, Math.sin(i / n * 6.2832) * r]; k.put(CYL, 0, 0, .74, 0, 2 * R - .4, .02, 2 * R - .4, rubber, PAINT);
      for (let i = 0; i < n; i++) { k.rod(0, pt(i, .76, R - .1), pt(i + 1, .76, R - .1), .2, blau, PAINT).rod(1, pt(i, .7), pt(i + 1, .7), .05, zinc, ZINC).rod(1, pt(i, 2.35), pt(i + 1, 2.35), .025, blau, PAINT); if (i % 2 === 0) k.rod(0, pt(i, 0), pt(i, 2.4), .06, blau, PAINT); for (let j = 1; j < 4; j++) k.rod(2, pt(i + j / 4, .78), pt(i + j / 4, 2.35), .006, dark, PAINT); for (let j = 1; j < 9; j++) k.rod(2, pt(i, .8 + j * .17), pt(i + 1, .8 + j * .17), .005, dark, PAINT); }
    },
    holz(s) {
      const r = rnd(s); for (const x of [-1.55, 1.55]) for (const z of [-.25, .25]) k.put(BOX, 1, x, .7, z, .08, 1.5, .08, oak, WOOD); k.put(BOX, 0, 0, .62, -.06, 2.98, 1.16, .44, H(0x4a3625), WOOD).put(BOX, 0, 0, 1.46, .02, 3.4, .04, .86, H(0x7a7d7c), ZINC, .1);
      for (let j = 0; j < 7; j++) for (let i = 0; i < 18; i++) { const d = .13 + r() * .045, c = H(pick([0xb08a5c, 0x9c7648, 0xc09c6c, 0x8a6a46], r() * 99 | 0)); k.put(CYL, 1, -1.42 + (i + (j & 1) * .5) * .164, .12 + j * .155, .1 + r() * .03, d, .5, d, c, WOOD, HP); }
    },
    beet(s) {
      const r = rnd(s), n = s % 3; k.put(BOX, 1, 0, .03, 0, 2.5, .16, .8, erde, CONCRETE);
      for (const z of [-1, 1]) for (let i = 0; i < 9; i++) k.put(n === 1 ? BALL : BOX, 1, -1.16 + i * .29, .06, z * .43, .27, .2 + (n === 1 ? .1 * r() : 0), n === 1 ? .24 : .1, stone.clone().multiplyScalar(.8 + .4 * r()), CONCRETE); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) k.put(n === 1 ? BALL : BOX, 1, x * 1.26, .06, (i - 1) * .28, .1 + (n === 1 ? .12 : 0), .2, .26, stone.clone().multiplyScalar(.8 + .4 * r()), CONCRETE);
      for (let i = 0; i < 6; i++) blume(-.95 + (i % 3) * .9 + r() * .15, .12, i < 3 ? -.17 : .2, .9 + .35 * r(), r() * 3, BLUETEN[(s + (i % 3 > 1 ? 1 : 0) + (i > 2 ? 2 : 0)) % 6]); const m = 1 + s % 3; for (let i = 0; i < m; i++) busch(-.9 + (i + .5) * 1.8 / m, .08, -.05, .42 + .2 * r(), .5 + .3 * r(), H(pick([0x3c5a2c, 0x4a6632, 0x5a5a34, 0x6a3a44], s + i)), r);
    },
    kuebel(s) { const r = rnd(s), c = pick([H(0xa65a3a), H(0x6c7072), H(0x2c5aa0), H(0x9a4c30), H(0x3a3d40)], s); if (s % 4 === 0) k.put(BOX, 0, 0, .22, 0, 1.3, .44, .46, c, CONCRETE).put(BOX, 1, 0, .43, 0, 1.2, .03, .36, erde, CONCRETE), busch(-.35, .4, 0, .5, .55, H(0x3c5a2c), r), busch(.35, .4, 0, .46, .5, H(0x4a6632), r), blume(0, .45, 0, .7, 0); else { topf(-.42, 0, .5, .46, c, r, s % 2); topf(.12, .05, .38, .34, c, r, 0); topf(.52, -.03, .32, .28, c, r, s % 3 === 0); } },
    velo(s) {
      const c = pick([red, blau, H(0x2e3133), H(0x3d7a5c), white], s); for (const x of [-.52, .52]) { const n = 16; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; k.rod(1, [x + Math.cos(a) * .33, .35 + Math.sin(a) * .33, 0], [x + Math.cos(b) * .33, .35 + Math.sin(b) * .33, 0], .035, rubber, PAINT).rod(2, [x, .35, 0], [x + Math.cos(a) * .32, .35 + Math.sin(a) * .32, 0], .004, alu, ZINC); } k.put(CYL, 2, x, .35, 0, .06, .1, .06, zinc, ZINC, HP); }
      for (const [a, b] of [[[-.1, .3, 0], [-.22, .82, 0]], [[-.1, .3, 0], [.36, .8, 0]], [[-.2, .74, 0], [.35, .86, 0]], [[-.52, .35, 0], [-.1, .3, 0]], [[-.52, .35, 0], [-.2, .74, 0]], [[.52, .35, 0], [.33, .92, 0]]]) k.rod(1, a, b, .035, c, PAINT); k.rod(1, [-.22, .8, 0], [-.25, .95, 0], .025, zinc, ZINC).put(BOX, 1, -.26, .97, 0, .26, .05, .13, dark, PAINT).rod(1, [.33, .9, 0], [.31, 1.04, 0], .03, dark, PAINT).rod(1, [.31, 1.04, -.28], [.31, 1.04, .28], .025, dark, PAINT).put(CYL, 1, -.1, .3, .05, .17, .02, .17, dark, PAINT, HP).rod(2, [-.1, .3, .08], [-.02, .15, .08], .02, zinc, ZINC).rod(1, [-.08, .3, .05], [-.2, .02, .2], .02, dark, PAINT).put(BALL, 2, .42, .9, 0, .08, .08, .08, white, PAINT);
    },
    tisch(s) {
      const g = s % 2, c = g ? oak : H(0xdedcd4), m = g ? WOOD : PAINT; latt(0, 0, .73, 0, 1.3, .8, 6, c); for (const x of [-.55, .55]) for (const z of [-.32, .32]) k.put(BOX, 1, x, .36, z, .05, .72, .05, c, m);
      for (const [x, d] of [[-.35, 1], [.38, 1], [0, -1]]) { const z = d * .56, b = pick([oak, blau, dark], s); k.put(BOX, 1, x, .44, z, .42, .035, .4, b, m).put(BOX, 1, x, .7, z + d * .19, .42, .42, .03, b, m, d * .15); for (const e of [-.18, .18]) for (const f of [-.16, .16]) k.put(BOX, 2, x + e, .21, z + f, .03, .43, .03, zinc, ZINC); }
      if (s % 3 === 0) k.rod(1, [0, 0, 0], [0, 2.3, 0], .045, oak, WOOD).put(TAPER, 0, 0, 2.2, 0, .34, 1.05, .34, pick([white, H(0xb8863c), H(0x7c1f1c)], s), PAINT).put(CYL, 1, 0, .04, 0, .5, .09, .5, conc, CONCRETE);
    },
    bank() { latt(0, 0, .45, .03, 1.7, .42, 4, oak); for (let i = 0; i < 3; i++) k.put(BOX, 0, 0, .6 + i * .13, -.24 - i * .025, 1.7, .1, .03, oak, WOOD, -.18); for (const x of [-.65, .65]) k.put(BOX, 1, x, .22, 0, .1, .46, .42, conc, CONCRETE).put(BOX, 1, x, .65, -.3, .06, .55, .05, dark, PAINT, -.18); },
    fels(s) { const r = rnd(s); for (let i = 0; i < 4; i++) { const d = i ? .3 + r() * .3 : .85 + r() * .25; k.put(BALL, i ? 1 : 0, i ? (r() - .5) * 1.1 : 0, d * .22, i ? (r() - .5) * .8 : 0, d, d * .72, d * (.7 + .25 * r()), stone.clone().multiplyScalar(.75 + .35 * r()), CONCRETE, r() * .5, r() * .5); } },
    pfahl(s) { for (let i = 0; i < 6; i++) k.put(i & 1 ? TAPER : CYL, 0, 0, .12 + i * .27, 0, .24 + (i & 1) * .05, .27, .24 + (i & 1) * .05, oak.clone().multiplyScalar(.8 + (i * 7 + s) % 5 * .09), WOOD); k.put(BALL, 0, 0, 1.75, 0, .27, .32, .27, oak, WOOD).put(CYL, 1, 0, 1.0, 0, .33, .05, .33, H(0x5a4028), WOOD); },
    kugeln() { [[-.5, 0, .3], [0, .2, .22], [.45, -.1, .26], [.1, -.3, .16]].forEach(([x, z, d]) => k.put(BALL, 0, x, d * .48, z, d, d, d, H(0x1c4aa8), GLASS)); for (let i = 0; i < 12; i++) k.put(BALL, 1, -.75 + i * .136, .04, .42 - (i % 3) * .06, .12, .09, .1, white, CONCRETE); },
    schild(s) { for (const x of [-.6, .6]) k.put(CYL, 1, x, .75, 0, .05, 1.6, .05, zinc, ZINC); k.put(BOX, 0, 0, 1.15, 0, 1.4, .8, .04, H(0xd8721c), PAINT).put(BOX, 1, 0, 1.15, .022, 1.3, .7, .006, H(0xe08a34), PAINT); for (const [y, b] of [[1.32, .9], [1.12, .7], [.97, .5]]) k.put(BOX, 1, 0, y, .027, b, .06, .004, white, PAINT); },
    unterstand() {      // gruenes Wartehaeuschen
      const c = H(0x2f6448); for (const x of [-1.45, 1.45]) { for (const z of [-.6, .6]) k.put(BOX, 0, x, 1.2, z, .08, 2.4, .08, c, PAINT); k.put(BOX, 0, x, 1.25, 0, .015, 1.9, 1.1, H(0x7d9490), GLASS); } k.put(BOX, FAR, 0, 2.45, .05, 3.2, .1, 1.7, c, PAINT).put(BOX, 1, 0, 2.38, .9, 3.2, .16, .04, c, PAINT); for (const x of [-.72, .72]) k.put(BOX, 0, x, 1.25, -.62, 1.36, 1.9, .015, H(0x7d9490), GLASS); for (const y of [.3, 2.2]) k.put(BOX, 1, 0, y, -.62, 2.9, .05, .05, c, PAINT); latt(0, 0, .46, -.35, 2.2, .36, 4, oak); for (const x of [-.9, .9]) k.put(BOX, 1, x, .23, -.35, .05, .46, .3, c, PAINT); k.put(BOX, 1, 1.42, 1.5, .1, .03, .8, .6, white, PAINT);
    },
    robidog() { k.put(BOX, 1, 0, .6, 0, .05, 1.3, .05, zinc, ZINC).put(BOX, 0, 0, .72, .06, .3, .5, .24, gruen, PAINT).put(BOX, 1, 0, 1.12, .06, .3, .26, .16, gruen, PAINT).put(BOX, 2, 0, 1.14, .143, .22, .12, .004, white, PAINT).put(BOX, 2, 0, .86, .183, .2, .07, .006, dark, PAINT).put(BOX, 2, 0, .66, .182, .2, .14, .004, white, PAINT); },
  };
  // Koerper fuer die Physik: halbe Laenge, Hoehe, Tiefe
  const K = { brief: [.22, .55, .17], tonne: [.3, .5, .3], container: [.68, .65, .5], wohnwagen: [2.4, 1.25, 1.05], pferd: [1.7, 1.05, .9], plane: [1.7, .95, .85], flach: [1.65, .45, .8], karre: [1.6, .85, .9], trampolin: [1.5, .4, 1.5], holz: [1.65, .75, .35], kuebel: [.7, .25, .25], tisch: [.65, .37, .4], bank: [.85, .23, .25], fels: [.45, .3, .35], pfahl: [.13, .95, .13], robidog: [.15, .6, .15], schild: [.7, .8, .04], unterstand: null };
  // Zugaenge bleiben frei: 1.6 m vor Haustueren, 4 m vor Garagen
  const T = []; for (const g of P.groups) { const { door: d } = windows(g); if (d) T.push([g.ox - g.nz * d.c0, g.oz + g.nx * d.c0, g.nx, g.nz, d.w / 2 + .15, d.gar ? 4 : 1.6]); }
  const imWeg = (x, z, a, w, d) => T.some(([tx, tz, nx, nz, b, t]) => { const dx = x - tx, dz = z - tz; if (dx * dx + dz * dz > 64) return false; const ca = Math.cos(a), sa = Math.sin(a), ru = Math.abs(ca * -nz + sa * nx), rv = Math.abs(ca * nx + sa * nz), u = Math.abs(-nz * dx + nx * dz), v = nx * dx + nz * dz; return u < b + ru * w + rv * d && v > -.5 && v - (rv * w + ru * d) < t; });
  world.kleinWeg = 0;
  for (const [art, x, z, a, f, s] of world.klein.o) {
    { const [w, , d] = art === 'beet' ? [1.3, 0, .45] : K[art] || [.85, 0, .3]; if (imWeg(x, z, a, w, d)) { world.kleinWeg++; continue; } }
    const [w, , d] = K[art] || [.6, 0, .4], ca = Math.cos(a), sa = Math.sin(a); let y = 1e9; for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) y = Math.min(y, world.height(x + (ca * i * w - sa * j * d) * .8, z + (sa * i * w + ca * j * d) * .8)); y = Math.max(y, world.height(x, z) - .15);
    k.at([x, y, z, a + (f < 0 ? Math.PI : 0)]); bau[art](s); const q = K[art]; if (q) S.push([x, y + q[1], z, ...q, -a]);
    if (art === 'unterstand') { const e = k.w(0, 0, -.62); S.push([e[0], y + 1.2, e[2], 1.45, 1.2, .05, -a]); for (const i of [-1.45, 1.45]) { const p = k.w(i, 0, 0); S.push([p[0], y + 1.2, p[2], .05, 1.2, .6, -a]); } }
  }
}

// ---- Pflaster: Flaechen folgen dem Gelaende, Muster und Fugen entstehen im Shader ----
const MUSTER = ['verbund', 'rot', 'dunkel', 'sechseck', 'kopf', 'kies'];
function pflaster(world, scene) {
  const p = [], uv = [], mu = [];
  for (const [m, a, T] of world.klein.p) { const c = Math.cos(a), s = Math.sin(a), n = MUSTER.indexOf(m); for (let i = 0; i < T.length; i += 6) { const t = [0, 2, 4].map(j => [T[i + j] / 100, T[i + j + 1] / 100]), d = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]); if (d > 0) t.reverse(); for (const [x, z] of t) { p.push(x, world.height(x, z) + .03, z); uv.push(x % 256 * c + z % 256 * s, -(x % 256) * s + z % 256 * c); mu.push(n); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(mu, 1)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 aU; attribute float aK; varying vec2 vU; varying float vK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = aU; vK = aK;');
    s.fragmentShader = `varying vec2 vU; varying float vK; float gH;\n${NOISE}${BUMP}
      // x: Abstand zur Fuge in Metern, yz: Stein-Nummer
      vec3 ziegel(vec2 p, vec2 s){ float r = floor(p.y / s.y); p.x += mod(r, 2.) * s.x * .5; vec2 i = vec2(floor(p.x / s.x), r), f = p - i * s; vec2 d = min(f, s - f); return vec3(min(d.x, d.y), i); }
      vec3 fisch(vec2 p, float w){ vec2 q = p / w, i = floor(q), f = q - i; float k = mod(i.x - i.y, 4.); vec2 o = k < 1. ? vec2(0., 0.) : k < 2. ? vec2(1., 0.) : k < 3. ? vec2(0., 0.) : vec2(0., 1.); bool h = k < 2.; vec2 id = i - o; vec2 c = q - id, s = h ? vec2(2., 1.) : vec2(1., 2.); if (!h) { id = k < 3. ? i : i - vec2(0., 1.); c = q - id; } vec2 d = min(c, s - c); return vec3(min(d.x, d.y) * w, id + (h ? 0. : 57.)); }
      vec3 sechs(vec2 p, float w){ vec2 s = vec2(1., 1.7320508), q = p / w; vec2 a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; vec2 e = abs(g); return vec3((.5 - max(e.x, dot(e, s * .5))) * w, floor((q - g) * 2. + .5)); }
      vec3 kopfs(vec2 p, float w, float z){ vec2 q = p / w; q.y += (1. - z) * .35 * sin(q.x * .55); vec2 i = floor(q), f = q - i; float a = 9., b = 9.; vec2 id; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = .5 + mix(.22, .95, z) * (vec2(h21(i + g), h21(i + g + 31.)) - .5); float d = length(g + o - f); if (d < a) { b = a; a = d; id = i + g; } else b = min(b, d); } return vec3((b - a) * w * .5, id); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 j; vec3 c; float fu = .006, ru = .004;
        if (vK < .5) { j = fisch(vU, .1); c = vec3(.30, .29, .27); } else if (vK < 1.5) { j = fisch(vU, .1); c = vec3(.30, .135, .09); } else if (vK < 2.5) { j = ziegel(vU, vec2(.6, .3)); c = vec3(.15, .153, .158); fu = .012; }
        else if (vK < 3.5) { j = sechs(vU, .3); c = vec3(.29, .27, .24); } else if (vK < 4.5) { j = kopfs(vU, .11, 0.); c = vec3(.21, .20, .19); fu = .009; ru = .014; } else { j = kopfs(vU, .032, 1.); c = mix(vec3(.36, .33, .28), vec3(.24, .24, .25), h21(j.yz + 5.)); fu = .003; ru = .008; }
        float fw = max(length(dFdx(vU)), length(dFdy(vU))), nah = 1. - smoothstep(.012, .06, fw), n1 = fbm(vU * .6), n2 = vn(vU * 60.);
        float st = h21(j.yz), fg = smoothstep(fu * .5 - fw * .5, fu + ru * .4 + fw * .5, j.x);
        vec3 stein = c * (.78 + .44 * mix(.5, st, nah)) * (.86 + .28 * n2 * nah); vec3 fuge = mix(vec3(.075, .068, .055), vec3(.07, .085, .03), smoothstep(.5, .7, n1));
        c = mix(mix(fuge, stein, .8), mix(fuge, stein, fg), nah); c *= .8 + .4 * n1; c = mix(c, c * vec3(.7, .72, .6), smoothstep(.55, .75, fbm(vU * .27 + 9.)) * .5);
        diffuseColor.rgb = c; gH = (smoothstep(0., ru + fu, j.x) * ru + n2 * .0006) * nah;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .84;').replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, gH, 1.);');
  };
  const e = new THREE.Mesh(g, m); e.receiveShadow = true; scene.add(e);
}
