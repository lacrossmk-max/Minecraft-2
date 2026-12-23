// Bauteile in Kameranaehe: viele kleine Teile als Instanzen, nach Reichweite gestaffelt.
// Jedes Teil ist Form + Matrix + Farbe + Material; Fasen, Maserung, Rost und Schmutz entstehen im Shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, BUMP } from './materials.js';

export const PAINT = 0, WOOD = 1, CONCRETE = 2, ZINC = 3, TILE = 4, GLASS = 5;
export const BOX = 0, CYL = 1, GUTTER = 2, SHUTTER = 3, RIDGE = 4, FLORA = 5, TAPER = 6, BALL = 7;
export const TIERS = [150, 62, 24, 420], FAR = 3;         // Sichtweite in Metern: Grossform, Bauteil, Kleinteil, weithin sichtbar
const CELL = 20;

const plain = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; };
function pipe(r0, r1, a0, a1, n, len, x0 = 0) {     // offenes Rohrsegment laengs x, mit Wandstaerke
  const p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), P = (a, r, x) => [x, Math.sin(a) * r, Math.cos(a) * r];
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; quad(P(a, r0, x0), P(b, r0, x0), P(b, r0, x0 + len), P(a, r0, x0 + len)); quad(P(b, r1, x0), P(a, r1, x0), P(a, r1, x0 + len), P(b, r1, x0 + len)); for (const x of [x0, x0 + len]) quad(P(a, r0, x), P(b, r0, x), P(b, r1, x), P(a, r1, x)); }
  for (const a of [a0, a1]) quad(P(a, r0, x0), P(a, r0, x0 + len), P(a, r1, x0 + len), P(a, r1, x0));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function shell(r, a0, a1, n, x, len) {      // Halbschale mit Stirnseite
  const p = [], P = (a, r, x) => [x, Math.sin(a) * r, Math.cos(a) * r]; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; p.push(...P(a, r, x), ...P(b, r, x), ...P(b, r, x + len), ...P(a, r, x), ...P(b, r, x + len), ...P(a, r, x + len), x, 0, 0, ...P(b, r, x), ...P(a, r, x), x + len, 0, 0, ...P(a, r, x + len), ...P(b, r, x + len)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function shapes() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), S = [];
  S[BOX] = new THREE.BoxGeometry(1, 1, 1); S[CYL] = new THREE.CylinderGeometry(.5, .5, 1, 12);
  S[TAPER] = new THREE.CylinderGeometry(.32, .5, 1, 14); S[BALL] = new THREE.SphereGeometry(.5, 14, 10);
  S[GUTTER] = pipe(1, .94, Math.PI * .97, Math.PI * 2.03, 6, 1, -.5);
  // Laden: Rahmen mit schraegen Lamellen
  const sl = [box(.13, 1, 1, -.435, 0, 0), box(.13, 1, 1, .435, 0, 0), box(.74, .06, 1, 0, .47, 0), box(.74, .06, 1, 0, -.47, 0), box(.74, .045, 1, 0, 0, 0)];
  for (let i = 0; i < 24; i++) { const y = -.42 + i * .84 / 23; if (Math.abs(y) < .03) continue; const g = new THREE.PlaneGeometry(.74, 1.05).rotateX(-Math.PI / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - p.getZ(k) * .03 + y); g.computeVertexNormals(); sl.push(g); }
  S[SHUTTER] = mergeGeometries(sl.map(plain));
  S[RIDGE] = mergeGeometries([shell(1, 0, Math.PI, 6, -.5, 1), shell(1.12, 0, Math.PI, 6, -.5, .12)].map(plain));
  // Geranien: Blaetter und Blueten
  let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, fl = [], fc = [];
  for (let i = 0; i < 150; i++) { const b = i > 96, a = rnd() * 6.28, t = rnd() * 1.1 - .2, r = b ? .028 : .045, c = [rnd() - .5, (b ? .13 : .03) + rnd() * .14, (rnd() - .5) * .22 + (b ? .03 : 0)], ux = [Math.cos(a), 0, Math.sin(a)], vx = [-Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)], q = (s, o) => c.map((v, k) => v + (ux[k] * s + vx[k] * o) * r); fl.push(...q(-1, -.4), ...q(0, -1), ...q(1, -.4), ...q(-1, -.4), ...q(1, -.4), ...q(.6, .8), ...q(-1, -.4), ...q(.6, .8), ...q(-.6, .8)); const k = .6 + rnd() * .5, col = b ? [.62 * k, .02 * k, .035 * k] : [.045 * k, .13 * k, .025 * k]; for (let j = 0; j < 9; j++) fc.push(...col); }
  S[FLORA] = new THREE.BufferGeometry(); S[FLORA].setAttribute('position', new THREE.Float32BufferAttribute(fl, 3)); S[FLORA].setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); S[FLORA].computeVertexNormals();
  return S.map(plain);
}

function material(shape) {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, metalness: 0, side: THREE.DoubleSide, vertexColors: shape === FLORA });
  m.onBeforeCompile = s => {
    s.vertexShader = (shape === FLORA ? 'varying vec3 vIc, vRc;\n' : '') + 'attribute float aM; varying float vM; varying vec3 vL, vHs, vNl, vWp; varying float vSeed;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      ${shape === FLORA ? 'vIc = instanceColor; vRc = color;' : ''}
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position * sc; vHs = sc * .5; vNl = normal; vM = aM; vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 437.5); vWp = (instanceMatrix * vec4(position, 1.)).xyz;`);
    s.fragmentShader = `${shape === FLORA ? 'varying vec3 vIc, vRc;' : ''} varying float vM; varying vec3 vL, vHs, vNl, vWp; varying float vSeed; float gH, cR, cM; vec3 gB;\n${NOISE}${BUMP}
      float tri(vec3 p, vec3 n){ n = abs(n); return n.x > n.y && n.x > n.z ? vn(p.zy) : n.y > n.z ? vn(p.xz) : vn(p.xy); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 c = diffuseColor.rgb; float dist = length(vWp - cameraPosition), nk = 1. - smoothstep(4., 18., dist); gH = 0.; cR = .6; cM = 0.; gB = vec3(0.);
        vec3 p = vL + vSeed * 7.; vec3 an = abs(vNl); float edge = 0.;
        ${shape === BOX ? /* glsl */`{ float r = min(.011, .3 * min(vHs.x, min(vHs.y, vHs.z))); vec3 d = 1. - clamp((vHs - abs(vL)) / r, 0., 1.); d *= step(an, vec3(.5)); gB = sign(vL) * d * d * .9; edge = max(d.x, max(d.y, d.z)); }` : ''}
        float g1 = tri(p * 9., vNl), g2 = tri(p * 47., vNl), g3 = mix(.5, tri(p * 210., vNl), nk);
        if (vM < .5) {            // Lack: Orangenhaut, abgeplatzte Kanten, Schmutz
          c *= .93 + .12 * g1; cR = .42 + .25 * g1; gH = .00025 * g3 + .0003 * g2; float ch = smoothstep(.62, .7, g2 * .5 + g1 * .3 + edge * .32) * step(.05, edge); c = mix(c, vec3(.2, .16, .12), ch * .75 * nk); gH -= .0006 * ch; cR = mix(cR, .85, ch);
        } else if (vM < 1.5) {    // Holz: Maserung laengs der langen Seite, Risse, Verwitterung
          vec3 q = p; vec2 w = vHs.x > max(vHs.y, vHs.z) ? vec2(q.x, q.y + q.z) : vHs.y > vHs.z ? vec2(q.y, q.x + q.z) : vec2(q.z, q.x + q.y);
          float ri = vn(vec2(w.x * 1.3, w.y * 26. + 2.5 * vn(w * vec2(1.7, 7.)))), fi = vn(vec2(w.x * 9., w.y * 260.)); float cr = smoothstep(.70, .8, vn(vec2(w.x * 2.2, w.y * 95.)));
          c *= .72 + .42 * ri + .22 * (fi - .5) * nk; c *= 1. - .4 * cr * nk; c = mix(c, vec3(dot(c, vec3(.33))) * 1.3, .1 + .16 * g1); c *= 1.12; gH = (.0011 * ri + .0007 * fi - .0016 * cr) * nk; cR = .82;
        } else if (vM < 2.5) {    // Beton, Kunststein
          float pit = smoothstep(.8, .92, tri(p * 118., vNl)) * smoothstep(.35, .6, g1); c *= .86 + .2 * g1 + .12 * (g3 - .5); c *= 1. - .35 * pit * nk; c = mix(c, c * vec3(.62, .66, .5), smoothstep(.55, .8, tri(p * 2.3, vNl)) * .45 * step(.3, vNl.y + .5)); gH = (.0006 * g3 + .0008 * g2 - .0025 * pit) * nk; cR = .9;
        } else if (vM < 3.5) {    // Zinkblech: Blumen, Laeufer
          float sp = h21(floor(p.xy * 38. + 3. * vec2(g1, g2)) + floor(p.z * 38.)); c *= .82 + .22 * sp * nk + .1 * g1; float st = smoothstep(.55, .8, vn(vec2(p.x * 21. + p.z * 21., p.y * 1.1))); c *= 1. - .22 * st; cR = .38 + .22 * g1 + .2 * st; cM = .65; gH = .0004 * g2;
        } else if (vM < 4.5) {    // Tonziegel mit Flechten
          c *= .75 + .3 * g1 + .25 * (g3 - .5); float li = smoothstep(.66, .74, tri(p * 26., vNl)) * smoothstep(.4, .7, tri(p * 3.1, vNl)); c = mix(c, mix(vec3(.42, .42, .32), vec3(.45, .33, .07), step(.6, vSeed)), li * .75); gH = (.0012 * g3 + .0014 * g2 + .0015 * li) * nk; cR = .9;
        } else { cR = .06; c *= .9; }
        c *= mix(1., .8 + .2 * smoothstep(0., .5, vL.y / max(vHs.y, .001) + 1.), step(vM, 3.5) * .6);
        ${shape === FLORA ? 'bool bl = vRc.r > vRc.g * 1.15; c = vM < .5 ? vColor.rgb : vM < 1.5 ? vIc * (bl ? 1.35 : .85) : bl ? vIc : vRc; c *= .75 + .5 * g2; cR = .7; gH = 0.;' : ''}
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cM;')
      .replace('#include <normal_fragment_maps>', 'if (dot(gB, gB) > 0.) { vec3 e1 = dFdx(vL), e2 = dFdy(vL), v1 = dFdx(-vViewPosition), v2 = dFdy(-vViewPosition); vec3 fn = normalize(vNl); mat3 A = mat3(e1, e2, fn), V = mat3(v1, v2, normal * (gl_FrontFacing ? 1. : 1.)); float dt = determinant(A); if (abs(dt) > 1e-14) normal = normalize(normal + (V * (inverse(A) * gB)) * 1.); } normal = bump(normal, -vViewPosition, gH, 1.);');
  };
  m.customProgramCacheKey = () => 'part' + shape; return m;
}

// Stab von a nach e, Laengsachse y
export function bar(P, sh, t, a, e, dx, dz, c, m) {
  const y = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], l = Math.hypot(...y) || 1, q = Math.abs(y[1] / l) > .95 ? [1, 0, 0] : [0, 1, 0]; let x = [y[1] * q[2] - y[2] * q[1], y[2] * q[0] - y[0] * q[2], y[0] * q[1] - y[1] * q[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl); const z = [(x[1] * y[2] - x[2] * y[1]) / l, (x[2] * y[0] - x[0] * y[2]) / l, (x[0] * y[1] - x[1] * y[0]) / l];
  P.add(sh, t, (a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2, x.map(v => v * dx), y, z.map(v => v * dz), c, m);
}

export class Parts {
  constructor(scene, q) {
    this.k = q.dist < 100 ? .45 : q.dist < 200 ? .62 : q.dist < 400 ? 1 : 1.35; this.at = [1e9, 0]; this.cells = new Map(); this.col = new THREE.Color();
    this.sets = shapes().map((g, i) => ({ g, cap: 0, mesh: null, mat: material(i), scene }));
  }
  // Teil eintragen: Matrix als 12 Zahlen (Achsen + Ort), Farbe linear
  add(shape, tier, x, y, z, ax, ay, az, color, mat) {
    const k = (x / CELL | 0) + (z / CELL | 0) * 512; let c = this.cells.get(k); if (!c) this.cells.set(k, c = { x: ((x / CELL | 0) + .5) * CELL, z: ((z / CELL | 0) + .5) * CELL, d: [] });
    (c.d[shape * 4 + tier] ||= []).push(ax[0], ax[1], ax[2], 0, ay[0], ay[1], ay[2], 0, az[0], az[1], az[2], 0, x, y, z, 1, color.r, color.g, color.b, mat);
  }
  finish() { for (const c of this.cells.values()) c.d.forEach((a, i) => { const n = a.length / 20, m = new Float32Array(n * 16), k = new Float32Array(n * 3), t = new Float32Array(n); for (let j = 0; j < n; j++) { for (let q = 0; q < 16; q++) m[j * 16 + q] = a[j * 20 + q]; for (let q = 0; q < 3; q++) k[j * 3 + q] = a[j * 20 + 16 + q]; t[j] = a[j * 20 + 19]; } c.d[i] = { n, m, k, t }; }); }
  grow(s, n) {
    if (s.mesh) { s.scene.remove(s.mesh); s.mesh.dispose(); } s.cap = Math.ceil(n * 1.4 + 64); const g = s.g.clone(); g.setAttribute('aM', new THREE.InstancedBufferAttribute(new Float32Array(s.cap), 1));
    const m = s.mesh = new THREE.InstancedMesh(g, s.mat, s.cap); m.setColorAt(0, this.col); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; s.scene.add(m);
  }
  update(x, z) {
    if ((x - this.at[0]) ** 2 + (z - this.at[1]) ** 2 < 25) return; this.at = [x, z]; const near = [];
    const R = TIERS.map(r => r * this.k + CELL * .72); for (const c of this.cells.values()) { const d = Math.hypot(c.x - x, c.z - z); if (d < R[3]) near.push([d, c]); }
    this.sets.forEach((s, i) => {
      const l = []; let n = 0; for (const [d, c] of near) for (let t = 0; t < 4; t++) { const q = d < R[t] && c.d[i * 4 + t]; if (q) { l.push(q); n += q.n; } }
      if (n > s.cap || !s.mesh) this.grow(s, n); const m = s.mesh, a = m.geometry.attributes.aM; let o = 0; for (const q of l) { m.instanceMatrix.array.set(q.m, o * 16); m.instanceColor.array.set(q.k, o * 3); a.array.set(q.t, o); o += q.n; }
      m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = a.needsUpdate = true;
    });
  }
}
