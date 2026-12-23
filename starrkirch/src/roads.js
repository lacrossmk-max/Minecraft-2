// Strassenraum: Fahrbahn, Trottoir, Markierungen, Signale, Gleise, Leitungen, Zaeune
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, BUMP } from './materials.js';
import { Kit } from './kits.js';
import { PAINT, CONCRETE, ZINC, BOX, CYL, BALL } from './parts.js';

const std = (color, roughness = .6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);

// kind: 0 Fahrbahn, 1 Trottoir, 2 Randstein, 3 weiss, 4 gelb, 5 Stufen
function roadMaterial(kind, map, stones, i, j) {
  const flat = kind === 2 || kind === 5, m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, flatShading: flat, side: flat ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: kind > 2 && kind < 5 ? -4 : -2, polygonOffsetUnits: kind > 2 && kind < 5 ? -8 : -4 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tO: { value: map }, tS: { value: stones }, uT: { value: new THREE.Vector2(i * 256 - 16, j * 256 - 16) } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `#define KIND ${kind}\nvarying vec3 vW; uniform sampler2D tO, tS; uniform vec2 uT; vec2 gN; float gR, gH;\n` + NOISE + BUMP + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        float dist = length(vW - cameraPosition), k = 1. - smoothstep(9., 55., dist); gN = vec2(0.); gR = .88; gH = 0.;
        vec3 ph = textureLod(tO, (vW.xz - uT) / 288., 3.).rgb; float pl = clamp(dot(ph, vec3(.3, .59, .11)) / .2, .55, 1.35);     // Grundton aus dem Luftbild
        float n1 = fbm(vW.xz * .35), n2 = fbm(vW.xz * 2.3);
        vec4 s1 = texture2D(tS, vW.xz * 1.35), s2 = texture2D(tS, mat2(.8, .6, -.6, .8) * vW.xz * .47); float grain = clamp((s1.r * .7 + s2.r * .3) * 1.7 - .5, 0., 1.6);
        #if KIND == 0 || KIND == 3 || KIND == 4
          vec3 o = vec3(.138, .138, .142) * mix(1., pl, .6) * (.84 + .32 * n1);
          // Flickstellen mit Fugen und Haarrisse
          vec2 pc = floor(vW.xz / vec2(9., 7.)), pf = fract(vW.xz / vec2(9., 7.)); float ph1 = h21(pc), pin = step(.86, ph1) * step(.2, pf.x) * step(pf.x, .2 + .5 * h21(pc + 3.)) * step(.25, pf.y) * step(pf.y, .25 + .4 * h21(pc + 9.)); o *= mix(1., .74, pin);
          // Risse mit Tiefe: verzweigt, ausgefranst, Kanten fangen Licht
          vec2 cw = vW.xz + (vec2(vn(vW.xz * 3.1), vn(vW.xz * 3.1 + 9.)) - .5) * .34 + (vec2(vn(vW.xz * 17.), vn(vW.xz * 17. + 5.)) - .5) * .05; vec2 cq = cw * .3; float c1 = abs(vn(cq) - .5) / 1.1, c2 = abs(vn(cq * 1.9 + 5.) - .5) / 1.6; float zone = smoothstep(.57, .68, n1), cr = min(c1, c2 + (1. - smoothstep(.0, .12, c1)) * -.0 + (1. - smoothstep(.5, .62, vn(cq * .6 + 3.))) * .2) + (1. - zone) * .05;
          float cdp = 1. - smoothstep(.0005, .0024 + fwidth(cr) * .6, cr); float ck = 1. - smoothstep(18., 70., dist); o *= 1. - .72 * cdp * ck; gH = -.012 * cdp * ck; o *= 1. - .18 * (1. - smoothstep(.0, .02, cr)) * ck;
          // einzelne Gesteinskoerner: helle, dunkle und polierte
          float chip = smoothstep(.62, .95, s1.r), fine = texture2D(tS, vW.xz * 4.1).r; o *= mix(1., (.42 + .95 * pow(grain, 1.35)) * (.8 + .4 * fine), k); o += vec3(.13, .128, .122) * chip * s1.a * k * (1. - cdp); gN = ((s1.gb - .502) * 2.3 + (s2.gb - .502) * .9) * k; gR = mix(.82, .82 - .2 * s1.a - .22 * chip, k);
          #if KIND > 2
            float wear = smoothstep(.12, .5, fbm(vW.xz * 5.) + .28 - .3 * (1. - grain) * k); vec3 pc2 = KIND == 3 ? vec3(.62, .62, .6) : vec3(.72, .47, .035); o = mix(o, pc2 * (.86 + .2 * n1), .35 + .6 * wear); gN *= .5; gR = .62;
          #endif
        #elif KIND == 1
          vec3 o = vec3(.185, .183, .18) * mix(1., pl, .35) * (.86 + .28 * n1); o *= mix(1., .66 + .68 * grain, k); gN = ((s1.gb - .502) * 1.5 + (s2.gb - .502) * .8) * k; gR = .86 - .1 * s1.a;
          { float ck = 1. - smoothstep(14., 50., dist); vec2 cw = vW.xz + .12 * vec2(vn(vW.xz * 4.1), vn(vW.xz * 4.1 + 7.)); float c1 = abs(vn(cw * .55 + 11.) - .5), cz = smoothstep(.5, .62, vn(vW.xz * .21 + 4.)); float cd = (1. - smoothstep(.001, .004 + fwidth(c1) * 1.6, c1)) * cz * ck; o *= 1. - .6 * cd; gH = -.01 * cd * (1. - smoothstep(3., 9., dist)); vec2 gc = floor(vW.xz * 1.7), gf = fract(vW.xz * 1.7) - .5 - .6 * (vec2(h21(gc), h21(gc + 5.)) - .5); float gum = (1. - smoothstep(.016, .03, length(gf) * (.8 + .4 * vn(vW.xz * 60.)))) * step(.72, h21(gc + 9.)); o = mix(o, vec3(.075), gum * .7 * ck);
            o *= 1. - .25 * smoothstep(.55, .75, fbm(vW.xz * .9 + 20.)); o = mix(o, o * vec3(.6, .72, .4), smoothstep(.6, .78, fbm(vW.xz * 2.6 + 3.)) * .55 * ck); }
        #elif KIND == 2
          // Granit-Randsteine, 1 m lang
          vec3 o = vec3(.36, .355, .34) * (.72 + .5 * vn(vW.xz * 42.)) * (.85 + .25 * n1); vec2 jq = vec2(vW.x + vW.z * .02, vW.z + vW.x * .02); vec2 fj = abs(fract(jq) - .5); float jo = max(smoothstep(.485, .497, fj.x) * step(abs(dFdx(jq.x)) + abs(dFdy(jq.x)), .08), smoothstep(.485, .497, fj.y) * step(abs(dFdx(jq.y)) + abs(dFdy(jq.y)), .08)); o *= 1. - .35 * jo * k; o *= mix(1., .75 + .5 * grain, k); gR = .7;
        #else
          vec3 o = vec3(.34, .33, .31) * (.8 + .3 * n1) * mix(1., .75 + .5 * grain, k); gR = .85;
        #endif
        diffuseColor.rgb = o;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz); normal = bump(normal, -vViewPosition, gH, 1.);');
  };
  m.customProgramCacheKey = () => 'road' + kind; return m;
}

export function buildRoads(world, buf, lo, stones, tiles, scene) {
  const tri = { v: [], i: [], n: 0 };
  for (const [i, j, kind, off, nv, ni] of world.roads) {
    const q = new Uint16Array(buf, off, nv * 3), ix = new Uint32Array(buf.slice(off + nv * 6, off + nv * 6 + ni * 4)), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), x0 = i * 256, z0 = j * 256;
    for (let k = 0; k < nv; k++) {
      const x = P[k * 3] = x0 + q[k * 3] / 240, y = q[k * 3 + 1] / 160, z = P[k * 3 + 2] = z0 + q[k * 3 + 2] / 240; P[k * 3 + 1] = y;
      const a = (world.height(x - 2, z) - world.height(x + 2, z)) / 4, b = (world.height(x, z - 2) - world.height(x, z + 2)) / 4, l = Math.hypot(a, 1, b); N[k * 3] = a / l; N[k * 3 + 1] = 1 / l; N[k * 3 + 2] = b / l;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const t = tiles[j * 6 + i], m = new THREE.Mesh(g, roadMaterial(kind, lo[j * 6 + i], stones, i, j)); m.receiveShadow = true; m.castShadow = kind === 5; m.visible = false; scene.add(m); (t.road ||= []).push(m);
    if (kind === 1 || kind === 2 || kind === 5) { for (const v of P) tri.v.push(v); for (const v of ix) tri.i.push(v + tri.n); tri.n += nv; }
  }
  covers(world, tiles, scene);
  return tri;    // begehbare Kanten fuer die Physik
}

// ---------- Signale nach Schweizer Norm ----------
const KIND = ['yield', 'stop', 'main', 'zone30', 'zone30end', 'zebra', 'parking', 'town'], SIZE = { yield: [.9, .9], stop: [.8, .8], main: [.72, .72], zone30: [.7, .7], zone30end: [.7, .7], zebra: [.62, .62], parking: [.6, .6], town: [1.35, 1.35] };
function atlas(names) {
  const S = 256, all = [...KIND.slice(0, 7), ...names.map(n => 'town:' + n)], c = document.createElement('canvas'); c.width = S * all.length; c.height = S * 2; const g = c.getContext('2d');
  const RED = '#c4121c', BLUE = '#0b4ea2', T = (t, x, y, s, col, w) => { g.fillStyle = col; g.font = `700 ${s}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, w); };
  const poly = (p, f) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, rr = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  all.forEach((k, i) => {
    g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.translate(i * S, 0);
    if (k === 'yield') { poly([[6, 20], [250, 20], [128, 232]], '#f4f4f4'); poly([[14, 24], [242, 24], [128, 222]], RED); poly([[56, 48], [200, 48], [128, 174]], '#f6f6f4'); }
    if (k === 'stop') { const o = r => Array.from({ length: 8 }, (_, a) => [128 + r * Math.cos((a + .5) * Math.PI / 4), 128 + r * Math.sin((a + .5) * Math.PI / 4)]); poly(o(124), '#f6f6f4'); poly(o(115), RED); T('STOP', 128, 132, 78, '#fff', 200); }
    if (k === 'main') { poly([[128, 4], [252, 128], [128, 252], [4, 128]], '#fbfbf7'); poly([[128, 12], [244, 128], [128, 244], [12, 128]], '#17181a'); poly([[128, 17], [239, 128], [128, 239], [17, 128]], '#fbfbf7'); poly([[128, 58], [198, 128], [128, 198], [58, 128]], '#f3b800'); }
    if (k === 'zone30' || k === 'zone30end') { rr(6, 6, 244, 244, 12, '#f6f6f4'); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(14, 14, 228, 228); const e = k !== 'zone30'; disc(128, 104, 80, e ? '#9a9a98' : RED); disc(128, 104, 60, '#f6f6f4'); T('30', 128, 110, 78, e ? '#8c8c8a' : '#161616'); T('ZONE', 128, 216, 46, e ? '#8c8c8a' : '#161616'); if (e) { g.strokeStyle = '#161616'; g.lineWidth = 7; for (const o of [-14, 0, 14]) { g.beginPath(); g.moveTo(30 + o, 226); g.lineTo(226 + o, 30); g.stroke(); } } }
    if (k === 'zebra') { rr(4, 4, 248, 248, 14, '#f4f4f2'); rr(11, 11, 234, 234, 10, BLUE); poly([[128, 34], [228, 216], [28, 216]], '#f6f6f4'); g.fillStyle = '#141414'; for (let q = 0; q < 5; q++) poly([[62 + q * 27, 204], [76 + q * 27, 204], [82 + q * 22, 190], [70 + q * 22, 190]], '#141414'); disc(132, 86, 11, '#141414'); g.strokeStyle = '#141414'; g.lineCap = 'round'; const L = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], a) => a ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }; L(17, [130, 108], [127, 140]); L(11, [127, 144], [146, 164], [150, 186]); L(11, [126, 144], [112, 166], [98, 184]); L(8, [130, 108], [150, 124], [160, 136]); L(8, [128, 108], [110, 124], [104, 140]); }
    if (k === 'parking') { rr(4, 4, 248, 248, 14, '#f4f4f2'); rr(11, 11, 234, 234, 10, BLUE); T('P', 128, 138, 200, '#fff'); }
    if (k.startsWith('town:')) { rr(2, 58, 252, 140, 10, '#f6f6f4'); rr(8, 64, 240, 128, 7, BLUE); T(k.slice(5), 128, 112, 46, '#fff', 224); T('SO', 128, 162, 30, '#fff'); }
    g.restore();
  });
  g.drawImage(c, 0, 0, c.width, S, 0, S, c.width, S); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#8d9295'; g.fillRect(0, S, c.width, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, idx: k => all.indexOf(k), n: all.length };
}
export const TL = [std(0x2a0505, .3, 0, { emissive: 0xff2010 }), std(0x2a1c05, .3, 0, { emissive: 0xffa010 }), std(0x052a10, .3, 0, { emissive: 0x20ff70 })];
export function trafficSigns(world, scene, inst, P) {
  const kt = new Kit(P), steel = new THREE.Color(0x9aa1a5), conc = new THREE.Color(0xa29c90), black = new THREE.Color(0x222426);
  const L = world.tsigns, at = atlas([...new Set(L.filter(s => s[0] === 'town').map(s => s[5]))]), gs = [], ps = [];
  for (const [k, x, y, z, a, txt] of L) {
    const [w, h] = SIZE[k], i = at.idx(k === 'town' ? 'town:' + txt : k), cy = 2.25 + (k === 'town' ? .25 : h / 2);
    for (const back of [0, 1]) { const p = new THREE.PlaneGeometry(w, h), uv = p.attributes.uv; for (let q = 0; q < 4; q++) uv.setXY(q, (i + (back ? 1 - uv.getX(q) : uv.getX(q))) / at.n, (back ? 0 : .5) + uv.getY(q) / 2); if (back) p.rotateY(Math.PI); p.translate(0, cy, back ? .036 : .042).rotateY(a).translate(x, y, z); gs.push(p); }
    ps.push(cyl(.03, .03, cy + h * .4, 0, (cy + h * .4) / 2, 0, 8).translate(x, y, z)); ps.push(cyl(.034, .034, .02, x, y + cy + h * .4, z, 8));
    kt.at([x, y, z, -a]).put(CYL, 1, 0, .01, 0, .22, .1, .22, conc, CONCRETE).put(CYL, 2, 0, .09, 0, .075, .07, .075, black, PAINT);      // Fundament, Rohrschellen, Randprofil
    for (const e of [-.3, .3]) { kt.put(CYL, 1, 0, cy + e * h, 0, .078, .035, .078, steel, ZINC).put(BOX, 1, 0, cy + e * h, .026, Math.min(w * .5, .4), .03, .014, steel, ZINC); for (const q of [-.05, .05]) kt.bolt(q, cy + e * h, -.03, 'z'); }
    if (k === 'town') for (const s of [-.5, .5]) ps.push(cyl(.03, .03, cy + .3, s, (cy + .3) / 2, 0, 8).rotateY(a).translate(x, y, z));
  }
  const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ map: at.t, alphaTest: .5, roughness: .38 })); m.castShadow = m.receiveShadow = true; scene.add(m);
  const p = new THREE.Mesh(mergeGeometries(ps), std(0x8d9295, .42, .75)); p.castShadow = true; scene.add(p);
  // Lichtsignale (y-Winkel wie Schilder)
  const T = world.lights.map(l => [l[1], l[2], l[3], -l[4]]), dark = std(0x16181a, .5);
  inst(scene, [[mergeGeometries([cyl(.06, .07, 3.4, 0, 1.7, 0), box(.32, .95, .2, 0, 2.95, .1)]), dark], ...[3.24, 2.95, 2.66].map((y, i) => [new THREE.CylinderGeometry(.105, .105, .03, 20).rotateX(Math.PI / 2).translate(0, y, .21), TL[i]]), [mergeGeometries([3.24, 2.95, 2.66].map(y => new THREE.CylinderGeometry(.13, .13, .16, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, y, .27))), new THREE.MeshStandardMaterial({ color: 0x101112, side: THREE.DoubleSide })]], T);
}
export const trafficLight = t => { const p = t % 30, on = p < 14 ? [1, 0, 0] : p < 15.5 ? [1, 1, 0] : p < 27 ? [0, 0, 1] : [0, 1, 0]; TL.forEach((m, i) => { m.emissiveIntensity = on[i] * 3.2; }); };

// ---------- Gleise, Leitungen, Zaeune ----------
function ribbon(line, prof) {    // Querschnitt entlang einer Linie ziehen; prof: [[seitlich, hoch], ...]
  const n = line.length / 3, m = prof.length, v = [], ix = [];
  for (let k = 0; k < n; k++) { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = line[b * 3] - line[a * 3], dz = line[b * 3 + 2] - line[a * 3 + 2], l = Math.hypot(dx, dz) || 1; for (const [s, h] of prof) v.push(line[k * 3] - dz / l * s, line[k * 3 + 1] + h, line[k * 3 + 2] + dx / l * s); }
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < m - 1; i++) { const a = k * m + i, b = a + m; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g;
}
export function railways(world, scene, inst, gravel, tri) {
  if (!world.rails.length) return; const beds = [], rails = [], sl = [], masts = [], wire = [], pts = [], deck = [];
  for (const l of world.rails) for (let k = 0; k < l.length; k += 3) pts.push([l[k], l[k + 2], l]);
  const near = (x, z, own) => pts.some(p => p[2] !== own && (p[0] - x) ** 2 + (p[1] - z) ** 2 < 7);
  for (const l of world.rails) {
    const b = ribbon(l, [[-2.5, -.25], [-1.55, .2], [1.55, .2], [2.5, -.25]]); beds.push(b); for (const v of b.attributes.position.array) tri.v.push(v); for (const v of b.index.array) tri.i.push(v + tri.n); tri.n += b.attributes.position.count;
    for (const s of [-.75, .75]) rails.push(ribbon(l, [[s - .075, .22], [s - .012, .25], [s - .012, .33], [s - .036, .34], [s - .036, .38], [s + .036, .38], [s + .036, .34], [s + .012, .33], [s + .012, .25], [s + .075, .22]]));
    let acc = 0, ma = 20;
    // Bruecke, wo das Gelaende unter dem Gleis wegfaellt (Unterfuehrungen)
    for (let k = 0, s = -1; k <= l.length; k += 3) { const up = k < l.length && l[k + 1] - world.height(l[k], l[k + 2]) > .8; if (up && s < 0) s = Math.max(0, k - 6); if (!up && s >= 0) { const q = l.slice(s, Math.min(l.length, k + 6)); if (q.length > 5) deck.push(ribbon(q, [[-2.7, -.2], [-2.7, .32], [-2.95, .32], [-2.95, -1.05], [2.95, -1.05], [2.95, .32], [2.7, .32], [2.7, -.2]]));  s = -1; } }
    for (let k = 0; k < l.length - 3; k += 3) {
      const dx = l[k + 3] - l[k], dy = l[k + 4] - l[k + 1], dz = l[k + 5] - l[k + 2], L = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      for (; acc < L; acc += .62) sl.push([l[k] + dx * acc / L, l[k + 1] + dy * acc / L, l[k + 2] + dz * acc / L, a]); acc -= L;
      if ((ma += L) > 55) for (const s of [-1, 1]) { const x = l[k] - dz / L * 2.9 * s, z = l[k + 2] + dx / L * 2.9 * s; if (!near(x, z, l)) { ma = 0; masts.push([x, l[k + 1], z, Math.atan2(-dx * s, dz * s)]); break; } }
    }
    for (let k = 0; k < l.length - 3; k += 3) for (const h of [5.6, 6.9]) wire.push(l[k], l[k + 1] + h, l[k + 2], l[k + 3], l[k + 4] + h, l[k + 5]);
  }
  const bed = mergeGeometries(beds); bed.computeVertexNormals(); const uv = [], p = bed.attributes.position; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * .9, p.getZ(i) * .9); bed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const gm = new THREE.MeshStandardMaterial({ color: 0x8a7f74, roughness: .95, side: THREE.DoubleSide }); gm.onBeforeCompile = s => { s.uniforms.tS = { value: gravel }; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = transformed;'); s.fragmentShader = 'varying vec3 vW; uniform sampler2D tS; vec4 gs;\n' + s.fragmentShader.replace('#include <map_fragment>', 'gs = texture2D(tS, vW.xz * .32); diffuseColor.rgb *= .35 + 1.05 * gs.r;').replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4((gs.g - .5) * 3., 0., (gs.b - .5) * 3., 0.)).xyz);'); };
  const bm = new THREE.Mesh(bed, gm); bm.receiveShadow = true; scene.add(bm);
  if (deck.length) { const dg = mergeGeometries(deck); dg.computeVertexNormals(); const dm = new THREE.Mesh(dg, std(0x8f8c86, .9, 0, { side: THREE.DoubleSide })); dm.castShadow = dm.receiveShadow = true; scene.add(dm); }
  const rg = mergeGeometries(rails); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, std(0x8b8580, .32, .85, { side: THREE.DoubleSide })); rm.receiveShadow = true; scene.add(rm);
  inst(scene, [[box(.24, .12, 2.5, 0, .2, 0), std(0x77736c, .9)]], sl);
  // Mast steht seitlich, Ausleger zeigt zum Gleis (+x)
  inst(scene, [[mergeGeometries([box(.2, 7.6, .2, 0, 3.8, 0), box(3, .05, .05, 1.45, 6.9, 0), box(.05, 1.3, .05, 2.9, 6.25, 0), cyl(.03, .03, 2.5, 0, 0, 0).rotateZ(-1.05).translate(1.1, 6.2, 0)]), std(0x7b8583, .5, .6)]], masts);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2623 })));
}
export function powerLines(world, scene) {
  const v = [];
  for (const [x0, y0, z0, a0, x1, y1, z1, a1] of world.wires) {
    const flip = Math.cos(a0 - a1) < 0 ? -1 : 1, L = Math.hypot(x1 - x0, z1 - z0), sag = L * L * .00009;
    for (const h of [20.4, 25.4, 29.9]) for (const s of [-5.8, 5.8]) { const p = [x0 - Math.sin(a0) * s, y0 + h, z0 + Math.cos(a0) * s], q = [x1 - Math.sin(a1) * s * flip, y1 + h, z1 + Math.cos(a1) * s * flip]; let o = p; for (let k = 1; k <= 14; k++) { const t = k / 14, c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t), p[2] + (q[2] - p[2]) * t]; v.push(...o, ...c); o = c; } }
  }
  if (!v.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3d40 })));
}
export function fences(world, scene, P) {
  const k = new Kit(P), C = h => new THREE.Color(h), steel = C(0x9aa1a5), green = C(0x3f4a44), conc = C(0xa29c90);
  const f = [], w = [];
  for (const [t, ...l] of world.fences) {
    for (let k_ = 0; k_ < l.length - 3; k_ += 3) {
      const dx = l[k_ + 3] - l[k_], dy = l[k_ + 4] - l[k_ + 1], dz = l[k_ + 5] - l[k_ + 2], L = Math.hypot(dx, dz), put = (g, o) => { g.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, dy / L, 0, 0, 0)); g.rotateY(-Math.atan2(dz, dx)).translate(l[k_], l[k_ + 1], l[k_ + 2]); o.push(g); };
      if (t) put(box(L, 1.3, .25, L / 2, .5, 0), w), k.at([l[k_], l[k_ + 1], l[k_ + 2], Math.atan2(dz, dx)]).put(BOX, 0, L / 2, 1.17 + dy / 2, 0, L + .04, .06, .34, conc, CONCRETE, 0, Math.atan2(dy, L)); else { k.at([l[k_], l[k_ + 1], l[k_ + 2], Math.atan2(dz, dx)]).put(CYL, 1, 0, .02, 0, .16, .1, .16, conc, CONCRETE).put(BALL, 1, 0, 1.2, 0, .075, .05, .075, green, PAINT); for (const y of [.25, .65, 1.08]) k.put(CYL, 2, 0, y, 0, .074, .03, .074, steel, ZINC).bolt(.0, y, .042, 'z'); put(cyl(.03, .03, 1.2, 0, .6, 0, 6), f); for (const y of [.25, .65, 1.08]) put(box(L, .035, .02, L / 2, y, 0), f); for (let q = .12; q < L; q += .13) put(box(.012, .85, .012, q, .66, 0), f); }
    }
  }
  for (const [g, m] of [[f, std(0x4c5552, .5, .6)], [w, std(0xa7a196, .9)]]) if (g.length) { const o = new THREE.Mesh(mergeGeometries(g), m); o.castShadow = o.receiveShadow = true; scene.add(o); }
}

// Schachtdeckel und Schieberkappen auf der Fahrbahn, als Relief gezeichnet
function covers(world, tiles, scene) {
  const n = 512, cv = document.createElement('canvas'); cv.width = n * 2; cv.height = n; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n * 2, n); g.translate(n / 2, n / 2);
  const ci = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; ci(250, '#9a9a9a'); ci(214, '#202020'); ci(206, '#8a8a8a'); g.save(); g.beginPath(); g.arc(0, 0, 190, 0, 7); g.clip(); ci(190, '#5a5a5a'); g.fillStyle = '#b4b4b4'; for (let y = -200; y < 200; y += 34) for (let x = -200; x < 200; x += 34) { const o = ((x + y) / 34 & 1); g.save(); g.translate(x + 17, y + 17); g.rotate(o ? .785 : -.785); g.fillRect(-15, -5, 30, 10); g.restore(); } g.restore(); ci(62, '#8a8a8a'); ci(54, '#555'); g.fillStyle = '#c8c8c8'; g.font = '700 30px Arial'; g.textAlign = 'center'; g.fillText('VONROLL', 0, 11, 96); for (const a of [0, 3.1416]) { g.fillStyle = '#111'; g.fillRect(Math.cos(a) * 150 - 24, -10, 48, 20); }
  const px = g.getImageData(0, 0, n * 2, n).data, N = new Uint8Array(n * 2 * n * 4), C_ = new Uint8Array(N.length), L = (x, y) => px[(Math.min(n - 1, Math.max(0, y)) * n * 2 + Math.min(n * 2 - 1, Math.max(0, x))) * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n * 2; x++) { const Y = n - 1 - y, o = (y * n * 2 + x) * 4, h = L(x, Y), a = (L(x - 1, Y) - L(x + 1, Y)) * .02, b = (L(x, Y + 1) - L(x, Y - 1)) * .02, k = 1 / Math.hypot(a, b, 1), r = Math.sin(x * 12.98 + y * 78.23) * 43758.5, q = r - Math.floor(r), rust = .5 + .5 * Math.sin(x * .021 + Math.sin(y * .017) * 2) * Math.cos(y * .019); N.set([127 + a * k * 127, 127 + b * k * 127, 127 + k * 127, 255], o); const c = 12 + h * .42 + q * 16; C_.set([c * (1.02 + .07 * rust), c, c * (.97 - .05 * rust), x < n && Math.hypot(x - n / 2, y - n / 2) > 250 ? 0 : 255], o); }
  const T = (d, s) => { const t = new THREE.DataTexture(d, n * 2, n); if (s) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const mt = new THREE.MeshStandardMaterial({ map: T(C_, 1), normalMap: T(N), roughness: .5, metalness: .55, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }), G = [], put = (x, y, z, nx, nz, ang, s, k) => { const w = .5 * s, p = new THREE.PlaneGeometry(w * 1.3, w * 1.3), uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) / 2 + k / 2); p.rotateX(-Math.PI / 2).rotateY(ang); const P = p.attributes.position; for (let i = 0; i < 4; i++) P.setXYZ(i, P.getX(i) + x, y + .012 - (P.getX(i) * nx + P.getZ(i) * nz), P.getZ(i) + z); G.push(p); };
  const seen = new Map(), free = (x, z, d, o) => { const a = Math.floor(x / d), b = Math.floor(z / d); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of seen.get(o + (a + i) + ',' + (b + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < d) return false; const k = o + a + ',' + b; (seen.get(k) || seen.set(k, []).get(k)).push([x, z]); return true; };
  for (const t of tiles) for (const m of t.road || []) { const kd = m.material.customProgramCacheKey(), P = m.geometry.attributes.position.array, I = m.geometry.index.array; if (kd !== 'road0') continue;
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      const A = Math.abs((P[b] - P[a]) * (P[c + 2] - P[a + 2]) - (P[c] - P[a]) * (P[b + 2] - P[a + 2])) / 2; if (A < 1.1) continue;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], ny = u[2] * v[0] - u[0] * v[2]; if (Math.abs(ny) < .1) continue; const nx = (u[1] * v[2] - u[2] * v[1]) / ny, nz = (u[0] * v[1] - u[1] * v[0]) / ny, h = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 4375.5) % 1; if (h < .5 && free(x, z, 34, 'm')) put(x, y, z, nx, nz, h * 6, 1, 0); else if (h > .8 && free(x, z, 47, 'k')) put(x, y, z, nx, nz, h * 6, .5, 0); } }
  const o = new THREE.Mesh(mergeGeometries(G), mt); o.receiveShadow = true; scene.add(o); world.covers = G.length;
}
