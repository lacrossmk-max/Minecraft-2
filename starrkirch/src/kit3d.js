// Baukasten fuer Innenraeume: sammelt Dreiecke in ein Netz, dazu Material mit eigener Raumbeleuchtung
import * as THREE from 'three';
import { NOISE, BUMP } from './materials.js';

export const M = { PAINT: 0, WOODX: 1, WOODY: 2, TILE: 3, PARQUET: 4, SLATE: 5, LEATHER: 6, FABRIC: 7, METAL: 8, COPPER: 9, RUBBLE: 10, CERAMIC: 11, WTILE: 12, LEAF: 13, GLOW: 14, RUNNER: 15, PIC: 16, SAND: 17, GLOSS: 18 };
const cc = new Map(), col = h => { let c = cc.get(h); if (!c) { const q = new THREE.Color(h); cc.set(h, c = [q.r, q.g, q.b]); } return c; };

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.r = []; this.room = 0; this.at(0, 0, 0); this.set(0xffffff, 0); this.cols = []; this.shade = []; }
  at(x, y, z, a = 0) { this.o = [x, y, z, Math.cos(a), Math.sin(a), a]; return this; }
  set(c, m = this.mt) { this.cl = typeof c === 'number' ? col(c) : c; this.mt = m; return this; }
  P(p) { const o = this.o; return [o[0] + p[0] * o[3] + p[2] * o[4], o[1] + p[1], o[2] - p[0] * o[4] + p[2] * o[3]]; }
  N(p) { const o = this.o; return [p[0] * o[3] + p[2] * o[4], p[1], -p[0] * o[4] + p[2] * o[3]]; }
  v(p, n, c) { this.p.push(...this.P(p)); this.n.push(...this.N(n)); this.c.push(...(c || this.cl)); this.m.push(this.mt); this.r.push(this.room); }
  poly(q, out, cs) {       // ebene Flaeche; out zeigt nach aussen
    const [a, b, c] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-9) return; n = n.map(v => v / l);
    const f = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0; if (f) n = n.map(v => -v);
    for (let i = 1; i < q.length - 1; i++) for (const k of f ? [0, i + 1, i] : [0, i, i + 1]) this.v(q[k], n, cs && cs[k]);
  }
  // Quader mit gebrochenen Kanten b; lz/lx neigt die Oberseite
  box(x0, y0, z0, x1, y1, z1, b = 0, lz = 0, lx = 0) {
    const L = [x0, y0, z0], H = [x1, y1, z1], cx = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], tl = p => { const t = (p[1] - y0) / (y1 - y0); return [p[0] + lx * t, p[1], p[2] + lz * t]; };
    const pt = (s, ax) => tl([0, 1, 2].map(i => { const e = s[i] ? H[i] : L[i]; return i === ax || !b ? e : e + (s[i] ? -b : b); })), sg = s => s.map(v => v ? 1 : -1);
    for (let i = 0; i < 3; i++) for (const e of [0, 1]) { const j = (i + 1) % 3, k = (i + 2) % 3, q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, w]) => { const s = []; s[i] = e; s[j] = u; s[k] = w; return pt(s, i); }), o = [0, 0, 0]; o[i] = e * 2 - 1; this.poly(q, o); }
    if (!b) return this;
    for (let i = 0; i < 3; i++) for (const e of [0, 1]) for (const f of [0, 1]) { const j = (i + 1) % 3, k = (i + 2) % 3, S = t => { const s = []; s[i] = t; s[j] = e; s[k] = f; return s; }, o = [0, 0, 0]; o[j] = e * 2 - 1; o[k] = f * 2 - 1; this.poly([pt(S(0), j), pt(S(1), j), pt(S(1), k), pt(S(0), k)], o); }
    for (let i = 0; i < 8; i++) { const s = [i & 1, i >> 1 & 1, i >> 2 & 1]; this.poly([pt(s, 0), pt(s, 1), pt(s, 2)], sg(s)); }
    return this;
  }
  // Drehkoerper aus [Radius, Hoehe]
  lathe(x, y, z, f, n = 14) {
    for (let i = 0; i < f.length - 1; i++) {
      const [r0, h0] = f[i], [r1, h1] = f[i + 1], l = Math.hypot(r1 - r0, h1 - h0) || 1, ny = -(r1 - r0) / l, nr = (h1 - h0) / l;
      for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), A = [x + ca * r0, y + h0, z + sa * r0], B = [x + cb * r0, y + h0, z + sb * r0], C = [x + cb * r1, y + h1, z + sb * r1], D = [x + ca * r1, y + h1, z + sa * r1], na = [ca * nr, ny, sa * nr], nb = [cb * nr, ny, sb * nr];
        if (r1 > 1e-5) { this.v(A, na); this.v(D, na); this.v(C, nb); } if (r0 > 1e-5) { this.v(A, na); this.v(C, nb); this.v(B, nb); } }
    } return this;
  }
  rod(a, b, r, n = 8, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w = d.map(v => v / l), t = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const N = k => { const g = k / n * 6.2832, c = Math.cos(g), s = Math.sin(g); return [0, 1, 2].map(i => u[i] * c + v[i] * s); }, at = (p, q, m) => [0, 1, 2].map(i => p[i] + q[i] * m);
    for (let k = 0; k < n; k++) { const p = N(k), q = N(k + 1), A = at(a, p, r), B = at(a, q, r), C = at(b, q, r2), D = at(b, p, r2); this.v(A, p); this.v(B, q); this.v(C, q); this.v(A, p); this.v(C, q); this.v(D, p); if (k > 1) { this.poly([at(a, N(0), r), at(a, N(k - 1), r), at(a, N(k), r)], w.map(v => -v)); this.poly([at(b, N(0), r2), at(b, N(k - 1), r2), at(b, N(k), r2)], w); } }
    if (n > 2) { this.poly([at(a, N(0), r), at(a, N(n - 1), r), at(a, N(1), r)], w.map(v => -v)); } return this;
  }
  // Kollisionsquader und weicher Bodenschatten
  col(x0, y0, z0, x1, y1, z1, sh = .5) { const o = this.o, c = this.P([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); this.cols.push([...c, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, o[5]]); if (sh) this.sh(x0, z0, x1, z1, sh); return this; }
  sh(x0, z0, x1, z1, k = .5) { const c = this.P([(x0 + x1) / 2, 0, (z0 + z1) / 2]); this.shade.push([c[0], c[1], c[2], x1 - x0, z1 - z0, this.o[5], k]); return this; }
  geo() {
    const p = this.p, n = this.n, sw = (a, i, j) => { for (let k = 0; k < 3; k++) { const t = a[i + k]; a[i + k] = a[j + k]; a[j + k] = t; } };       // Drehsinn an die Normale anpassen
    for (let i = 0; i < p.length; i += 9) { const a = p[i + 3] - p[i], b = p[i + 4] - p[i + 1], c = p[i + 5] - p[i + 2], d = p[i + 6] - p[i], e = p[i + 7] - p[i + 1], f = p[i + 8] - p[i + 2]; if ((b * f - c * e) * (n[i] + n[i + 3] + n[i + 6]) + (c * d - a * f) * (n[i + 1] + n[i + 4] + n[i + 7]) + (a * e - b * d) * (n[i + 2] + n[i + 5] + n[i + 8]) < 0) { sw(p, i + 3, i + 6); sw(n, i + 3, i + 6); sw(this.c, i + 3, i + 6); } }
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', this.p, 3); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, v => Math.round(v * 127)), 3, true)); f('color', this.c, 3);
    g.setAttribute('aMat', new THREE.BufferAttribute(Uint8Array.from(this.m), 1)); g.setAttribute('aRoom', new THREE.BufferAttribute(Uint8Array.from(this.r), 1)); return g;
  }
}

// S: { rooms: [{ lo, hi, lamps, wins }], ang, org, pics, ao }
export function roomMaterial(S, U) {
  const L = [], P = [], R = [], lo = [], hi = [], V = (...a) => new THREE.Vector4(...a), V3 = a => new THREE.Vector3(...a);
  for (const r of S.rooms) { R.push(V(L.length, L.length + r.lamps.length, P.length, P.length + r.wins.length)); for (const l of r.lamps) L.push(V(...l)); for (const w of r.wins) P.push(V(...w)); lo.push(V3(r.lo)); hi.push(V3(r.hi)); }
  const NL = Math.max(1, L.length), NP = Math.max(1, P.length); if (!L.length) L.push(V(0, 0, 0, 0)); if (!P.length) P.push(V(0, 0, 0, 0));
  const uni = { uL: { value: L }, uP: { value: P }, uR: { value: R }, uLo: { value: lo }, uHi: { value: hi }, uPic: { value: S.pics }, uAO: { value: S.ao }, uDay: U.day, uLamp: U.lamp, uCam: U.cam, uTurn: { value: new THREE.Vector2(Math.cos(S.ang), Math.sin(S.ang)) }, uFl: { value: new THREE.Vector4(...S.floors, 0, 0) }, uMap: { value: V(...S.map) } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = `attribute float aMat, aRoom; flat varying float vMat, vRoom; varying vec3 vL, vLN, vO;
      #ifdef USE_INSTANCING
      attribute float iRoom;
      #endif
      ` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat = aMat; vRoom = aRoom; vL = position; vLN = normal; vO = position;
      #ifdef USE_INSTANCING
      vL = (instanceMatrix * vec4(position, 1.)).xyz; vLN = mat3(instanceMatrix) * normal; vRoom = iRoom;
      #endif`);
    const code = `flat varying float vMat, vRoom; varying vec3 vL, vLN, vO; uniform vec4 uL[${NL}], uP[${NP}], uR[${R.length}], uFl, uMap; uniform vec3 uLo[${R.length}], uHi[${R.length}], uCam, uDay; uniform float uLamp; uniform vec2 uTurn; uniform sampler2D uPic, uAO;
      ${NOISE}${BUMP}
      float gR, gM, gH, gGlow; vec3 gA;
      void surf(vec3 c){
        int m = int(vMat + .5); vec3 q = vO, an = abs(vLN); vec2 p = an.y > .6 ? q.xz : an.x > .6 ? q.zy : q.xy; float fw = max(fwidth(p.x), fwidth(p.y)), k = 1. - smoothstep(.002, .02, fw), kk = 1. - smoothstep(.0006, .005, fw); gR = .85; gM = 0.; gH = 0.; gGlow = 0.;
        if (m == 0) { float n = vn(p * 90.) * .6 + vn(p * 210.) * .4; gH = .0011 * n * k; c *= .96 + .06 * fbm(p * 1.3); }
        else if (m == 1 || m == 2) { vec2 w = m == 1 ? p : p.yx; float g = vn(vec2(w.x * 1.7, w.y * 34. + 3. * vn(w * vec2(1.1, 5.)))), f = vn(vec2(w.x * 9., w.y * 260.)); c *= .74 + .42 * g + .12 * (f - .5) * k; gH = .0006 * f * kk; gR = .42 + .2 * f; }
        else if (m == 3) { vec2 g = p / .6, f = fract(g), i = floor(g); float e = max(.006, fwidth(g.x)); float j = smoothstep(0., e, min(f.x, 1. - f.x)) * smoothstep(0., e, min(f.y, 1. - f.y)); c *= .86 + .16 * h21(i) + .3 * (fbm(p * 2.6 + i * 3.) - .47); c *= mix(.72, 1., j); gH = .0012 * j; gR = .3 + .22 * fbm(p * 6.); }
        else if (m == 4) { float r = floor(p.y / .14); vec2 w = vec2(p.x + r * .77, p.y); float b = floor(w.x / 1.6), id = h21(vec2(b, r)); vec2 f = vec2(fract(w.x / 1.6) * 1.6, fract(p.y / .14) * .14); float e = max(.0016, fw), j = smoothstep(0., e, min(f.x, 1.6 - f.x)) * smoothstep(0., e, min(f.y, .14 - f.y)); float g = vn(vec2(w.x * 2. + id * 40., w.y * 60. + 3. * vn(w * vec2(1.5, 8.)))); c *= (.72 + .34 * id) * (.8 + .32 * g) * mix(.6, 1., mix(.7, j, k)); gH = .001 * j; gR = .34 + .16 * g; }
        else if (m == 5) { vec2 g = p / vec2(.62, .9), f = fract(g), i = floor(g); float e = max(.008, fwidth(g.x)), j = smoothstep(0., e, min(f.x, 1. - f.x)) * smoothstep(0., e, min(f.y, 1. - f.y)); vec2 w = p * 3. + h21(i) * 20.; float n = fbm(w + 1.6 * fbm(w * 1.4)); float v = 1. - smoothstep(.0, .05, abs(n - .47)); c *= .6 + .9 * n; c = mix(c, vec3(.42, .43, .42), v * .5); c *= mix(.45, 1., j); gH = .006 * n * k + .003 * j; gR = .42; }
        else if (m == 6) { float n = vn(p * 170.) * .6 + vn(p * 330.) * .4; gH = .0007 * n * kk; c *= .85 + .3 * vn(p * 7.); gR = .36 + .14 * n; }
        else if (m == 7) { float t = sin(p.x * 2100.) * sin(p.y * 2100.); c *= 1. + .12 * t * kk; c *= .92 + .14 * fbm(p * 5.); gH = .0005 * t * kk; gR = .95; }
        else if (m == 8) { gM = 1.; gR = .26 + .1 * vn(vec2(p.x * 4., p.y * 300.)); }
        else if (m == 9) { gM = 1.; float n = vn(p * 22.) + .4 * vn(p * 51.); gH = .002 * n * k; c = mix(c, c * vec3(.55, .42, .4), smoothstep(.5, .8, fbm(p * 2.4))); gR = .26; }
        else if (m == 10) { vec2 w = p * 4.6, i = floor(w), f = fract(w); float d1 = 9., d2 = 9.; vec2 id; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), h = vec2(h21(i + o), h21(i + o + 31.)) * .8 + .1; float d = length(o + h - f); if (d < d1) { d2 = d1; d1 = d; id = i + o; } else d2 = min(d2, d); } float j = smoothstep(.04, .13, d2 - d1); c = mix(vec3(.16, .11, .08), c * (.75 + .4 * h21(id + 5.)) * (.85 + .3 * fbm(p * 11.)), j); gH = .012 * j * k; }
        else if (m == 11) { gR = .1; }
        else if (m == 12) { vec2 g = p / vec2(.3, .2), f = fract(g); float e = max(.012, fwidth(g.x)), j = smoothstep(0., e, min(f.x, 1. - f.x)) * smoothstep(0., e * 1.5, min(f.y, 1. - f.y)); c *= mix(.72, 1., j); gH = .001 * j; gR = .14; }
        else if (m == 13) { c *= .8 + .5 * vn(q.xz * 40. + q.y * 9.); gR = .5; }
        else if (m == 14) gGlow = 1.;
        else if (m == 15) { float s = smoothstep(.45, .55, fract(p.x * 16.)); c *= .82 + .22 * s; gR = .7 - .2 * s; }
        else if (m == 16) { c = texture2D(uPic, vColor.rg).rgb; gR = .7; }
        else if (m == 17) { vec2 g = p / vec2(.42, .26); g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g); float j = smoothstep(0., .04, min(f.x, 1. - f.x)) * smoothstep(0., .06, min(f.y, 1. - f.y)), b = vn(vec2(p.x * 2.2, p.y * 15. + 2. * vn(p * 2.))); c *= (.75 + .3 * h21(floor(g))) * mix(.62, 1., j); c = mix(c, c * vec3(.86, .62, .4), smoothstep(.5, .85, b) * .6); gH = .004 * j * k + .001 * vn(p * 80.) * k; }
        else if (m == 18) { gR = .16; }
        gA = c;
      }
      vec3 inside(vec3 N, float ro){
        int r = int(vRoom + .5); vec3 P = vL, V = normalize(uCam - P), F0 = mix(vec3(.04), gA, gM), Rf = reflect(-V, N); ivec4 R = ivec4(uR[r]); vec3 lo = uLo[r], hi = uHi[r];
        vec3 e0 = 1. - .42 * exp(-max(P - lo, 0.) * 4.2) * (1. - abs(N)), e1 = 1. - .42 * exp(-max(hi - P, 0.) * 4.2) * (1. - abs(N)); float ao = e0.x * e0.y * e0.z * e1.x * e1.y * e1.z, fl = step(uFl.y - .2, P.y), fy = P.y - (fl > .5 ? uFl.y : uFl.x);
        if (abs(fy) < .03 && N.y > .7) { vec2 t = (P.xz - uMap.xy) / uMap.zw; ao *= texture2D(uAO, vec2(t.x, (t.y + fl) * .5)).r; } else ao *= .8 + .2 * smoothstep(0., .7, fy);
        vec3 E = vec3(0.), S = vec3(0.); float sum = 0., win = 0., pw = 2. / max(ro * ro * ro * ro, .0004), sn = (pw + 8.) * .04; vec3 lc = vec3(1., .8, .58) * uLamp;
        for (int i = R.x; i < R.y; i++) { vec3 d = uL[i].xyz - P; float d2 = dot(d, d) + .12; vec3 l = d / sqrt(d2); float cone = smoothstep(.12, .75, l.y) + .12, a = uL[i].w * cone / d2, nl = max(dot(N, l), 0.); E += lc * a * nl; S += lc * a * nl * min(sn, 60.) * pow(max(dot(N, normalize(l + V)), 0.), pw); sum += uL[i].w; }
        for (int i = R.z; i < R.w; i++) {      // Fenster als Flaechenlicht; w = +-Breite, ganzzahliger Teil 10/20 = Achse
          vec4 q = uP[i]; float ax = step(15., abs(q.w)), w = abs(q.w) - 10. - 10. * ax, sg = sign(q.w), A = w * 1.3; vec3 n = ax > .5 ? vec3(sg, 0., 0.) : vec3(0., 0., sg), d = q.xyz - P; float d2 = dot(d, d); vec3 l = d / sqrt(d2 + .01); E += uDay * A * max(dot(N, l) * .85 + .15, 0.) * max(-dot(l, n), 0.) / (2.6 * d2 + A) * 3.4; win += A;
          float dn = dot(Rf, n), t = -dot(P - q.xyz, n) / dn; if (dn < -.02 && t > 0.) { vec3 h = P + Rf * t - q.xyz; float u = ax > .5 ? h.z : h.x, b = .02 + ro * ro * t * .9; S += uDay * 1.5 * smoothstep(b, -b, abs(u) - w * .5) * smoothstep(b, -b, abs(h.y) - .65) * (.04 / (.04 + b * .12)); }
        }
        vec3 sz = hi - lo; float ar = sz.x * sz.z; vec3 am = lc * sum / ar * .85 + uDay * win / ar * 1.05 + vec3(.012); E += am * (.8 + .2 * N.y * -1.); S += am * .5;
        vec3 F = F0 + (1. - F0) * pow(1. - max(dot(N, V), 0.), 5.) * (1. - ro) * .8; if (gM > .5) { vec3 h = abs(Rf); S += am * (1.1 + .9 * smoothstep(-.2, .8, Rf.y)); }
        return (gA * (1. - gM) * E * ao + S * F * mix(1., ao, .7));
      }
    `;
    s.fragmentShader = s.fragmentShader.replace('void main() {', () => code + 'void main() {')
      .replace('#include <color_fragment>', 'surf(vColor.rgb); diffuseColor.rgb = gA;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, gH, 1.);')
      .replace('#include <emissivemap_fragment>', `vec3 wN = inverseTransformDirection(normal, viewMatrix), lN = normalize(vec3(wN.x * uTurn.x - wN.z * uTurn.y, wN.y, wN.x * uTurn.y + wN.z * uTurn.x)); totalEmissiveRadiance = inside(lN, gR); if (gGlow > .5) { totalEmissiveRadiance = vColor.rgb * uLamp * 5.; diffuseColor.rgb = vec3(0.); }`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_POINT_LIGHTS > 0 \) && defined/, '0 > 1 ) && defined'))
      .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
  };
  m.customProgramCacheKey = () => 'room' + NL + '_' + NP + '_' + R.length; return m;
}
