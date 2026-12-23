// Automodell: eine durchgehende, gerundete Karosserie; Scheiben, Fugen, Leuchten und Grill entstehen im Shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE } from './materials.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const SHINY = [];   // bekommen eine kraeftigere Himmelsspiegelung
// Seitenansicht: Dachlinie [z, y]; belt = Fensterunterkante; ws/rw = Front-/Heckscheibe [z unten, z oben]; pil = Tuersaeulen; roof = halbe Dachbreite
const BODY = [
  { top: [[-2.1, .3], [-2.04, .56], [-1.86, .72], [-1.52, 1.0], [-1.15, 1.09], [-.5, 1.13], [.05, 1.09], [.42, .97], [1.08, .57], [1.55, .46], [1.95, .33], [2.09, .12]], belt: .55, ws: [1.02, .3], rw: [-1.84, -1.42], pil: [-.34, -1.12], side: [.86, -1.5], tum: .24 },             // Kompakt
  { top: [[-2.1, .36], [-2.05, .7], [-1.94, .92], [-1.72, 1.2], [-1.3, 1.29], [-.5, 1.32], [.1, 1.28], [.46, 1.15], [1.08, .72], [1.6, .63], [1.96, .5], [2.09, .22]], belt: .67, ws: [1.02, .34], rw: [-1.93, -1.66], pil: [-.34, -1.16], side: [.86, -1.72], tum: .2 },            // SUV
  { top: [[-2.1, .5], [-2.09, 1.2], [-2.02, 1.46], [-1.5, 1.53], [-.3, 1.55], [.55, 1.5], [.9, 1.33], [1.52, .74], [1.75, .6], [1.98, .42], [2.09, .14]], belt: .68, ws: [1.42, .84], rw: [-2.4, -2.3], pil: [.16, -9], side: [1.22, .14], tum: .1, van: 1 },                         // Lieferwagen
  { top: [[-2.1, .3], [-2.05, .6], [-1.95, .74], [-1.74, 1.0], [-1.4, 1.08], [-.5, 1.12], [.02, 1.08], [.4, .96], [1.08, .56], [1.55, .46], [1.95, .33], [2.09, .12]], belt: .54, ws: [1.02, .28], rw: [-1.94, -1.66], pil: [-.34, -1.1], side: [.86, -1.7], tum: .24 },             // Kombi
  { top: [[-2.1, .34], [-2.04, .56], [-1.8, .63], [-1.48, .66], [-1.02, .96], [-.7, 1.05], [-.3, 1.08], [.06, 1.05], [.42, .93], [1.1, .55], [1.55, .46], [1.95, .33], [2.09, .12]], belt: .53, ws: [1.02, .3], rw: [-1.44, -.96], pil: [-.34, -9], side: [.86, -1.14], tum: .24 },   // Limousine
];
const WHEELS = [[.78, 1.32], [-.78, 1.32], [.78, -1.3], [-.78, -1.3]], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function curve(p, x) {      // monotone kubische Interpolation
  let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const d = k => (p[k + 1][1] - p[k][1]) / (p[k + 1][0] - p[k][0]), m = k => k <= 0 ? d(0) : k >= p.length - 1 ? d(p.length - 2) : d(k - 1) * d(k) <= 0 ? 0 : 2 / (1 / d(k - 1) + 1 / d(k));
  const h = p[i + 1][0] - p[i][0], t = Math.min(1, Math.max(0, (x - p[i][0]) / h)), t2 = t * t, t3 = t2 * t; return p[i][1] * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + p[i + 1][1] * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2);
}
function shell(b, lod) {
  const nz = [13, 26, 48, 84][lod + 1], lo = [2, 4, 9, 16][lod + 1], hi = [4, 9, 14, 26][lod + 1], P = [], U = [], I = [], m = (lo + hi) * 2 + 3, sill = -.37, zs = [];
  for (let i = 0; i <= nz; i++) { const t = i / nz * 2 - 1; zs.push(2.1 * Math.sign(t) * (Math.abs(t) * .72 + .28 * Math.sin(Math.abs(t) * Math.PI / 2))); }     // an den Enden dichter
  const ring = (z, k, dz) => {
    const top = curve(b.top, z), end = Math.max(0, (Math.abs(z) - 1.45) / .65), W = .905 * (1 - .2 * end ** 3.2) * (b.van && z < 0 ? 1.0 / (1 - .2 * end ** 3.2) * (1 - .05 * end ** 8) : 1), cab = ss(.05, .3, top - b.belt), belt = Math.min(b.belt, top - .1), sl = sill + .05 * end ** 2, cx = [[0, sl, -1.1]];
    for (let i = 0; i <= lo; i++) { const t = i / lo, y = sl + (belt - sl) * t; cx.push([W * (1 - .07 * (1 - t) ** 3 - .035 * t ** 4 + .013 * Math.exp(-(((t - .8) / .07) ** 2)) - .012 * Math.exp(-(((t - .52) / .2) ** 2)) + .014 * Math.exp(-(((t - .16) / .09) ** 2))), y, -1 + t]); }
    const wb = cx[lo + 1][0]; for (let i = 1; i <= hi; i++) { const a = i / hi * Math.PI / 2, e = 3 + cab * 2.6, c = Math.cos(a) ** (2 / e), s = Math.sin(a) ** (2 / e); cx.push([wb * (i === hi ? 0 : c) * (1 - (b.tum * cab) * s), belt + (top - belt) * s * (1 - .02 * (1 - c)), i / hi]); }
    const mid = (sl + top) / 2, put = (q, s) => { P.push(s * q[0] * k, mid + (q[1] - mid) * k, z + dz); U.push(q[2], cab); }; for (let i = 0; i < cx.length; i++) put(cx[i], 1); for (let i = cx.length - 2; i >= 0; i--) put(cx[i], -1);
  };
  const cap = lod < 0 ? [[0, .02]] : [[.0, .035], [.55, .035], [.86, .025], [.96, .012]], rows = []; for (const [k, d] of cap) { ring(-2.1, k, -d); rows.push(1); } zs.forEach(z => { ring(z, 1, 0); rows.push(1); }); for (const [k, d] of [...cap].reverse()) { ring(2.1, k, d); rows.push(1); }
  for (let s = 0; s < rows.length - 1; s++) for (let i = 0; i < m - 1; i++) { const a = s * m + i, c = a + m; I.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function bodyMaterial(type, color) {
  const b = BODY[type], m = new THREE.MeshPhysicalMaterial({ color, roughness: .34, metalness: .35, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), f = v => v.toFixed(3); SHINY.push([m, .62]);
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 aU; varying vec3 vP; varying vec2 vU; varying vec3 vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vU = aU; vNo = normal;');
    s.fragmentShader = `varying vec3 vP; varying vec2 vU; varying vec3 vNo; float cR, cM, cE, cC; vec3 cEm; ${NOISE}
      float bx(vec2 p, vec2 a, vec2 b, float r){ vec2 c = (a + b) * .5, h = (b - a) * .5 - r, d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
      float cov(float d){ return 1. - smoothstep(-.5, .5, d / max(fwidth(d), 1e-5)); }
      float ln(float d, float w){ float f = fwidth(d); return (1. - smoothstep(w, w + f + 1e-5, abs(d))) * min(1., w * 2.2 / (f + w)); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 p = vP; float ax = abs(p.x), u = vU.x, cab = vU.y; vec3 n0 = normalize(vNo); cR = roughness; cM = metalness; cE = 0.; cC = 1.; cEm = vec3(0.);
        // Radausschnitte
        float wh = min(length(p.zy - vec2(1.32, -.3)), length(p.zy - vec2(-1.3, -.3))); if (wh < .392 && ax > .45) discard;
        vec3 col = diffuseColor.rgb; float gl = 0.;
        float side = step(.02, cab) * smoothstep(0., .03, cab);
        // Seitenscheiben: folgen der Dachlinie, getrennt durch Saeulen
        float dy = max(.055 - u, u - ${b.van ? '.40' : '.43'}) * .75, sw = max(dy, max(p.z - (${f(b.side[0])} - max(0., u - .05) * .9), ${f(b.side[1])} + max(0., u - .1) * .5 - p.z)); sw = max(sw, ${f(.035)} - abs(p.z - (${f(b.pil[0])}))); sw = max(sw, .03 - abs(p.z - (${f(b.pil[1])}) - u * .15));
        float trim = max(dy - .022, max(p.z - (${f(b.side[0])} + .02 - max(0., u - .05) * .9), ${f(b.side[1])} - .025 + max(0., u - .1) * .5 - p.z));
        // Front- und Heckscheibe
        float wsd = max((.50 - u) * .8, max(${f(b.ws[1])} - p.z, p.z - ${f(b.ws[0])})), rwd = max((.52 - u) * .8, max(${f(b.rw[0])} - p.z, p.z - (${f(b.rw[1])})));
        ${b.van ? 'rwd = max(max(-p.z - 9., p.z + 2.02), max(bx(vec2(ax, p.y), vec2(.09, .82), vec2(.68, 1.26), .05), 0. - 1.));' : ''}
        float gs = max(cov(min(sw, min(wsd, rwd))) * side${b.van ? ', cov(rwd)' : ', 0.'}); float tr = max(cov(trim) * side, max(cov(min(wsd, rwd) - .022)${b.van ? '' : ' * side'}, 0.));
        col = mix(col, vec3(.012), tr); cR = mix(cR, .28, tr); cM = mix(cM, 0., tr);
        // Fugen: Tueren, Haube, Heckklappe, Tankdeckel
        float low = step(-.26, p.y) * (1. - tr), d1 = ln(p.z - ${b.van ? '1.02' : '.80 + .05 * smoothstep(.0, .5, p.y)'}, .0035) * step(u, .06), d2 = ln(p.z - (${f(b.pil[0])}), .0035) * step(u, .06), d3 = ${b.van ? 'ln(p.z + 1.12, .0035) * step(u, .3)' : 'ln(p.z + 1.02 + .26 * smoothstep(-.1, .42, p.y), .0035) * step(u, .04)'};
        float sd = step(.55, abs(n0.x)); float seam = max(max(d1, d2), d3) * sd * low; seam = max(seam, ln(p.y + .262, .003) * sd * step(-1.0, p.z) * step(p.z, .98) * .8);
        float hood = ln(ax - .70 + .1 * smoothstep(1.4, 2., p.z), .0035) * step(${f(b.ws[0] + .02)}, p.z) * step(p.z, 1.93) * step(.3, n0.y); hood = max(hood, ln(p.z - 1.93, .0035) * step(ax, .63) * step(.0, n0.y)); seam = max(seam, hood);
        float tail = ln(bx(vec2(ax, p.y), vec2(-1., .1), vec2(.60, ${b.van ? '1.5' : '9.'}), .04), .0035) * step(p.z, -1.7) * step(n0.z, -.25); ${b.van ? 'tail = max(tail, ln(p.x, .0035) * step(n0.z, -.5));' : ''} seam = max(seam, tail * (1. - tr));
        seam = max(seam, ln(length(vec2(p.z + 1.62, p.y - .36)) - .075, .0025) * step(.6, n0.x) * .8);
        col *= 1. - .93 * seam; cC *= 1. - seam;
        // Kunststoff unten, Stossfaenger
        float clad = smoothstep(-.255, -.265, p.y + ${type === 1 ? '(-.07) - .09 * (1. - smoothstep(.0, .05, wh - .43))' : '0.'}); col = mix(col, vec3(.018), clad); cR = mix(cR, .7, clad); cC *= 1. - clad; cM *= 1. - clad;
        // Kuehlergrill mit Waben
        float fr = step(.35, n0.z) * step(1.8, p.z), gy = ${type === 1 ? '.16' : type === 2 ? '.13' : '.05'}; float gr = cov(bx(vec2(ax, p.y), vec2(-1., gy - .075), vec2(.42, gy + .075), .03)) * fr, g2 = cov(bx(vec2(ax, p.y), vec2(-1., -.21), vec2(.6, -.12), .02)) * fr;
        vec2 hc = vec2(p.x * 26., p.y * 34.); hc.x += step(1., mod(hc.y, 2.)) * .5; float hx = length(fract(hc) - .5); vec3 grc = mix(vec3(.055), vec3(.004), smoothstep(.5, .3, hx)); col = mix(col, grc, max(gr, g2)); cR = mix(cR, .4, max(gr, g2)); cC *= 1. - max(gr, g2) * .8; cM *= 1. - max(gr, g2);
        float rim = ln(bx(vec2(ax, p.y), vec2(-1., gy - .075), vec2(.42, gy + .075), .03), .006) * fr; col = mix(col, vec3(.75), rim * .9); cM = mix(cM, 1., rim); cR = mix(cR, .15, rim);
        // Scheinwerfer: klares Glas, dunkles Gehaeuse, zwei Linsen, Tagfahrlicht
        float hy = gy + .105, hl = cov(bx(vec2(ax * .8 + (2.1 - p.z) * .75, p.y - (ax - .5) * .08), vec2(.375, hy - .055), vec2(.90, hy + .055), .035)) * step(1.5, p.z) * step(.25, max(n0.z, abs(n0.x) * .9)) * step(.36, ax);
        if (hl > .0) { vec2 q = vec2(ax, p.y - hy - (ax - .5) * .08); float l1 = length(q - vec2(.54, 0.)), l2 = length(q - vec2(.67, 0.)), l = min(l1, l2); vec3 h = mix(vec3(.05), vec3(.5), smoothstep(.045, .038, l)); h = mix(h, vec3(.9), smoothstep(.024, .0, l)); h += .35 * smoothstep(.012, .004, abs(l - .043)); float drl = smoothstep(.009, .004, abs(q.y + .043)); h = mix(h, vec3(.95), drl); col = mix(col, h, hl); cR = mix(cR, .12, hl); cM = mix(cM, .2, hl); cEm += hl * (drl * .25 + smoothstep(.04, .0, l) * .1) * vec3(1., .98, .92); }
        // Rueckleuchten
        float ty = ${b.van ? '.55' : type === 1 ? '.56' : '.42'}, tl = cov(bx(vec2(ax * .8 + (p.z + 2.1) * .8, p.y), vec2(${b.van ? '.57' : '.42'}, ty - ${b.van ? '.2' : '.065'}), vec2(.86, ty + ${b.van ? '.2' : '.065'}), .03)) * step(p.z, -1.6) * step(.2, max(-n0.z, abs(n0.x) * .9));
        if (tl > 0.) { vec2 q = vec2(p.x * 60., p.y * 60.); float rb = .75 + .25 * sin(q.x) * sin(q.y); float bar = smoothstep(.016, .01, abs(p.y - ty)); vec3 r = mix(vec3(.30, .006, .008) * rb, vec3(.75, .03, .03), bar); r = mix(r, vec3(.5, .47, .45) * rb, step(ty + .028, p.y) * step(.62, ax)); col = mix(col, r, tl); cR = mix(cR, .1, tl); cM *= 1. - tl; cEm += tl * vec3(.12, .004, .004) * (.4 + bar * 2.); }
        // Glas mit angedeutetem Innenraum
        if (gs > 0.) { vec3 g = vec3(.010, .012, .013); float st = smoothstep(.02, .0, bx(vec2(abs(p.x) - .36, p.y - .1), vec2(-.14, ${f(b.belt - .2)}), vec2(.14, ${f(b.belt + .23)}), .06)); g += vec3(.018, .017, .016) * st * step(abs(n0.x), .6); col = mix(col, g, gs); cR = mix(cR, .02, gs); cM *= 1. - gs; cC = mix(cC, 1., gs); }
        // etwas Strassenstaub unten
        vec2 sq = abs(n0.x) > .6 ? p.zy : abs(n0.y) > .6 ? p.xz : p.xy; float cd = length(vViewPosition), ck = 1. - smoothstep(3., 14., cd);
        float d1n = fbm(sq * vec2(5., 9.)), d2n = vn(sq * 160.), run = vn(vec2(sq.x * 34., sq.y * 2.2));
        float spray = max(exp(-pow(length(p.zy - vec2(1.02, -.42)) * 2.6, 2.)), exp(-pow(length(p.zy - vec2(-1.62, -.42)) * 2.6, 2.))) * step(.55, ax);      // Spritzer hinter den Raedern
        float dust = (smoothstep(.12, -.36, p.y + .22 * (d1n - .4)) * .2 + spray * smoothstep(.3, .75, d1n + .35 * d2n) * .6) * (1. - gs * .7); dust += .05 * smoothstep(.4, .7, run) * smoothstep(.6, -.1, p.y) * step(.5, abs(n0.x)); dust += smoothstep(.45, .75, fbm(p.xz * 3.)) * .03 * step(.7, n0.y);
        col = mix(col, vec3(.17, .155, .135) * (.8 + .4 * d2n), clamp(dust, 0., .75)); cC *= 1. - clamp(dust * 1.2, 0., .9); cR = mix(cR, .8, clamp(dust, 0., 1.) * .8);
        // Metallicflitter und eingetrocknete Tropfen
        float met = step(.2, metalness) * (1. - gs) * (1. - tr) * (1. - clad); col *= 1. + met * (1. - smoothstep(1.5, 5., cd)) * (.22 * h21(floor(sq * 1400.)) - .11);
        vec2 wc = sq * 38., wi = floor(wc), wf = fract(wc) - .5 - .5 * (vec2(h21(wi), h21(wi + 7.)) - .5); float wr = .08 + .2 * h21(wi + 3.), wl = length(wf); float ring = smoothstep(.05, .0, abs(wl - wr)) * step(.55, h21(wi + 11.)); col += vec3(.016, .015, .014) * ring * ck * (1. - dust); cR += .12 * ring * ck;
        if (!gl_FrontFacing) { col = vec3(.006); cR = 1.; cM = 0.; cC = 0.; cEm = vec3(0.); }
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cM;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cEm;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= cC;');
  };
  m.customProgramCacheKey = () => 'car' + type; return m;
}
const mats = []; export const bodyMat = type => mats[type] ||= bodyMaterial(type, 0xffffff);

const paintV = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function wheelGeo(lod, s) {      // Reifen mit Profil, Felge mit Doppelspeichen, Bremsscheibe
  const o = [], add = (g, c) => o.push(paintV(g, c)), R = Math.PI / 2, T = 0x111213, A = 0x8b8f93;
  if (!lod) { add(new THREE.CylinderGeometry(.336, .336, .2, 16).rotateZ(R), T); add(new THREE.CylinderGeometry(.215, .215, .21, 12).rotateZ(R), 0x7d8184); return mergeGeometries(o); }
  const pr = lod < 2 ? [[.215, -.085], [.29, -.108], [.336, -.078], [.336, .078], [.29, .108], [.215, .085]] : [[.215, -.085], [.235, -.1], [.29, -.108], [.322, -.098], [.336, -.078], [.337, -.03], [.331, -.026], [.331, -.018], [.337, -.014], [.337, .014], [.331, .018], [.331, .026], [.337, .03], [.336, .078], [.322, .098], [.29, .108], [.235, .1], [.215, .085]];
  add(new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), lod > 1 ? 36 : 20).rotateZ(R), T);
  add(new THREE.LatheGeometry([[.2, -.08], [.206, .0], [.21, .082], [.224, .09], [.226, .097], [.214, .094], [.2, .07]].map(([r, y]) => new THREE.Vector2(r, y)), lod > 1 ? 40 : 20).rotateZ(-R * s), A);
  add(new THREE.CylinderGeometry(.15, .15, .018, 28).rotateZ(R).translate(-s * .01, 0, 0), 0x6a6765); add(new THREE.BoxGeometry(.05, .12, .06).translate(-s * .01, .06, .12), 0x2c2d2f);
  for (let i = 0; i < 5; i++) for (const e of [-.028, .028]) { const g = new THREE.BoxGeometry(.028, .165, .021); g.translate(0, .128, 0); g.rotateZ(s * .12).rotateX(e * 5).translate(s * .058, 0, e * .5).rotateX(i * 1.25664); add(g, A); }
  add(new THREE.CylinderGeometry(.042, .055, .05, 20).rotateZ(-R * s).translate(s * .068, 0, 0), A); add(new THREE.CylinderGeometry(.026, .026, .008, 16).rotateZ(R).translate(s * .095, 0, 0), 0x1a1b1c); if (lod > 1) for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.006, .006, .01, 6).rotateZ(R).translate(s * .09, Math.cos(i * 1.2566 + .6) * .034, Math.sin(i * 1.2566 + .6) * .034), 0x3a3b3c);
  return mergeGeometries(o);
}
function trimGeo(type, lod) {     // Kennzeichen, Spiegel, Griffe, Radkaesten, Unterboden
  const b = BODY[type], o = [], add = (g, c) => o.push(paintV(g, c)), rb = (w, h, d, r) => lod ? new RoundedBoxGeometry(w, h, d, lod, r) : new THREE.BoxGeometry(w, h, d);
  for (const [x, z] of WHEELS) { const s = Math.sign(x); add(new THREE.CylinderGeometry(.4, .4, .36, lod ? 28 : 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * .68, -.3, z), 0x060606); add(new THREE.CircleGeometry(.4, 20, 0, Math.PI).rotateY(s * Math.PI / 2).translate(s * .5, -.3, z), 0x040404); }
  add(new THREE.BoxGeometry(1.0, .04, 3.8).translate(0, -.34, 0), 0x050505);
  const py = b.van ? .3 : type === 1 ? .34 : type === 4 ? .4 : .14; add(new THREE.BoxGeometry(.5, .11, .012).translate(0, py, -2.143), 0xf4f4f1); add(new THREE.BoxGeometry(.3, .08, .012).translate(0, -.03, 2.143), 0xf4f4f1);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.045, .055, .004).translate(s * .2, py, -2.151), 0xc01a20); if (lod) { add(new THREE.CylinderGeometry(.03, .03, .1, 14).rotateX(Math.PI / 2).translate(s * .5, -.33, -2.08), 0x8c8c8c); for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(.016, .06, .004).translate(-.12 + i * .055, py, -2.151), 0x161616); break; } }
  if (type === 1 || type === 3) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.014, .014, 1.35, 8).rotateX(Math.PI / 2).translate(s * .585, (type === 1 ? 1.235 : 1.035), -.62), 0x9a9d9f);
  if (lod && b.rw[0] > -2.2) add(new THREE.BoxGeometry(.42, .012, .012).rotateZ(.06).translate(.1, b.belt + .1, b.rw[0] - .03), 0x101010);
  return mergeGeometries(o);
}
function painted(type, lod) {     // lackierte Anbauteile: Spiegel und Tuergriffe
  const b = BODY[type], o = [], rb = (w, h, d, r) => lod ? new RoundedBoxGeometry(w, h, d, lod, r) : new THREE.BoxGeometry(w, h, d), z = b.van ? 1.08 : .74;
  for (const s of [-1, 1]) { o.push(rb(.2, b.van ? .24 : .135, .1, .045).translate(s * .985, b.belt + .1, z)); o.push(new THREE.BoxGeometry(.12, .03, .05).translate(s * .87, b.belt + .035, z)); if (lod) for (const h of b.van ? [.3] : [-.2, -.98]) o.push(rb(.03, .028, .17, .012).translate(s * .9, b.belt - .1, h)); }
  const gs = o.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) u[i * 2] = .5; g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); return g; });
  return mergeGeometries(gs);
}
export const restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35, side: THREE.DoubleSide }); SHINY.push([restMat, .8]);
// [Karosserie, Rest]; Raeder nur bei withWheels
export function carGeo(type, lod, withWheels) {     // lod: 2 nah, 1 mittel, 0 weiter weg, -1 fern
  if (lod < 0) { const w = WHEELS.map(([x, z]) => paintV(new THREE.CylinderGeometry(.336, .336, .22, 9).rotateZ(Math.PI / 2).translate(x, -.3, z), 0x2a2b2c)); return [shell(BODY[type], lod).toNonIndexed(), mergeGeometries([...w, paintV(new THREE.BoxGeometry(1.3, .05, 3.8).translate(0, -.34, 0), 0x050505)])]; }
  const body = mergeGeometries([shell(BODY[type], lod).toNonIndexed(), painted(type, lod)]), rest = [trimGeo(type, lod)]; if (withWheels) for (const [x, z] of WHEELS) rest.push(wheelGeo(lod, Math.sign(x)).translate(x + Math.sign(x) * .02, -.3, z)); return [body, mergeGeometries(rest)];
}
export function makeCar(color, type = 0) {
  const car = new THREE.Group(), [b, r] = carGeo(type, 2, false), m = bodyMaterial(type, color), add = (g, mt, p = car) => { const o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; p.add(o); return o; }; add(b, m); add(r, restMat); const wheels = [];
  for (const [x, z] of WHEELS) { const w = new THREE.Group(), sp = new THREE.Group(); w.add(sp); w.position.set(x + Math.sign(x) * .02, -.3, z); add(wheelGeo(2, Math.sign(x)), restMat, sp); car.add(w); wheels.push(w); }
  return { mesh: car, wheels };
}
