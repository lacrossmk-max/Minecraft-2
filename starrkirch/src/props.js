// Auto, Laternen, Baenke, Schilder und andere Strassenmoebel
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const std = (color, roughness = .6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export const LIGHTS = { lamp: std(0xfff2d8, .4, 0, { emissive: 0xffc98a, emissiveIntensity: 0 }), head: std(0xf4f6f8, .15, .1, { emissive: 0xfff4e0, emissiveIntensity: 0 }), tail: std(0x8a0c0c, .3, 0, { emissive: 0xff1a10, emissiveIntensity: .1 }) };

// Karosserie als Schale: Querschnitte entlang der Laengsachse
function shell(sections, n = 14) {
  const v = [], idx = [];
  for (const [z, w, y0, y1, tum, e = 3.4] of sections) for (let i = 0; i <= n; i++) {
    const a = -.12 + (Math.PI + .24) * i / n, c = Math.cos(a), s = Math.sin(a), sx = Math.sign(c) * Math.abs(c) ** (2 / e), sy = Math.max(0, Math.sign(s) * Math.abs(s) ** (2 / e));
    v.push(sx * w * (1 - tum * sy), y0 + (y1 - y0) * sy, z);
  }
  const m = n + 1; for (let s = 0; s < sections.length - 1; s++) for (let i = 0; i < n; i++) { const a = s * m + i, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const s of [0, sections.length - 1]) { const o = v.length / 3, q = sections[s]; v.push(0, (q[2] + q[3]) / 2, q[0]); for (let i = 0; i < n; i++) idx.push(...(s ? [o, s * m + i, s * m + i + 1] : [o, i + 1, i])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export const SHINY = [];   // bekommen eine kraeftigere Himmelsspiegelung
export function makeCar(color) {
  const car = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color, roughness: .32, metalness: .45, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b0f12, roughness: .03, metalness: .1, clearcoat: 1, side: THREE.DoubleSide }), dark = std(0x141516, .75), chrome = std(0xc8ccd0, .18, 1);
  SHINY.push([paint, .55], [glass, .9], [chrome, 1.3]);
  const add = (g, m, x = 0, y = 0, z = 0, p = car) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  // Unterkoerper
  add(shell([[-2.12, .74, -.12, .38, .05], [-2.02, .84, -.2, .52, .06], [-1.6, .89, -.22, .57, .06], [-.6, .9, -.22, .57, .05], [.7, .9, -.22, .55, .05], [1.35, .89, -.22, .5, .07], [1.85, .84, -.2, .4, .1], [2.08, .72, -.14, .24, .1]]), paint);
  // Kabine: Glas, darueber lackiertes Dach
  add(shell([[-1.78, .72, .5, .56, .05], [-1.32, .78, .5, .98, .17], [-.8, .79, .5, 1.08, .2], [.1, .79, .5, 1.08, .2], [.52, .78, .5, .98, .18], [1.18, .72, .46, .52, .05]]), glass);
  add(shell([[-1.3, .64, .97, 1.0, .1], [-1.0, .67, .99, 1.075, .12], [-.2, .68, .99, 1.1, .12], [.3, .66, .98, 1.06, .12], [.5, .63, .96, .99, .1]]), paint);
  for (const s of [-1, 1]) {
    for (const [z, a] of [[-.32, .03]]) { const b = add(new THREE.BoxGeometry(.04, .56, .1), paint, s * .725, .78, z); b.rotation.z = s * .27; }
    for (const [z, rx, l] of [[.86, -.93, .74], [-1.5, .82, .62]]) { const b = add(new THREE.BoxGeometry(.055, l, .075), paint, s * .69, .77, z); b.rotation.set(rx, 0, s * .16); }
    add(new RoundedBoxGeometry(.2, .13, .1, 2, .04), paint, s * .97, .62, .62);
    add(new RoundedBoxGeometry(.34, .13, .16, 2, .05), LIGHTS.head, s * .62, .2, 1.96).rotation.y = s * .35;
    add(new RoundedBoxGeometry(.3, .13, .1, 2, .04), LIGHTS.tail, s * .62, .34, -2.05).rotation.y = -s * .25;
    add(new THREE.BoxGeometry(.01, .02, .16), chrome, s * .905, .36, .02); add(new THREE.BoxGeometry(.01, .02, .16), chrome, s * .9, .36, -.95);
    add(new THREE.BoxGeometry(.03, .1, 2), dark, s * .89, -.2, 0);
    for (const z of [.72, -.36]) add(new THREE.BoxGeometry(.006, .62, .012), dark, s * .898, .18, z);
  }
  add(new RoundedBoxGeometry(1.0, .2, .08, 2, .03), dark, 0, .02, 2.03); add(new RoundedBoxGeometry(1.3, .16, .1, 2, .03), dark, 0, -.1, -2.08);
  const plate = std(0xf2f2f0, .5); add(new THREE.BoxGeometry(.5, .11, .02), plate, 0, .14, -2.13); add(new THREE.BoxGeometry(.3, .08, .02), plate, 0, -.06, 2.09);
  // Raeder
  const wheels = [], tire = new THREE.TorusGeometry(.245, .092, 12, 32).rotateY(Math.PI / 2), rim = new THREE.CylinderGeometry(.215, .215, .14, 24).rotateZ(Math.PI / 2), arch = new THREE.CylinderGeometry(.4, .4, .3, 24).rotateZ(Math.PI / 2);
  for (const [x, z] of [[.78, 1.32], [-.78, 1.32], [.78, -1.3], [-.78, -1.3]]) {
    add(arch, dark, x * .985, -.12, z).castShadow = false;
    const w = new THREE.Group(), sp = new THREE.Group(); w.add(sp); w.position.set(x, -.3, z); const s = Math.sign(x);
    add(tire, std(0x17181a, .9), s * .05, 0, 0, sp); add(rim, std(0x2a2c2e, .5, .6), s * .04, 0, 0, sp);
    for (let i = 0; i < 5; i++) { const b = add(new THREE.BoxGeometry(.03, .21, .06), std(0xb9bdc1, .28, .9), s * .115, 0, 0, sp); b.position.y = Math.cos(i * 1.2566) * .1; b.position.z = Math.sin(i * 1.2566) * .1; b.rotation.x = i * 1.2566; }
    car.add(w); wheels.push(w);
  }
  return { mesh: car, wheels };
}

function inst(scene, parts, list, yaw = 0) {
  if (!list.length) return;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  // in Zellen gruppieren, damit das Frustum-Culling greift
  const cells = new Map(); for (const l of list) { const k = (l[0] >> 8) + ',' + (l[2] >> 8); (cells.get(k) || cells.set(k, []).get(k)).push(l); }
  for (const c of cells.values()) for (const [g, m] of parts) {
    const im = new THREE.InstancedMesh(g, m, c.length); im.castShadow = true; im.receiveShadow = true;
    c.forEach((l, i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(l[0], l[1], l[2]), Q.setFromAxisAngle(Y, -l[3] + yaw), one))); im.computeBoundingSphere(); scene.add(im);
  }
}
const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), C = (r0, r1, h, x, y, z, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);

export function furniture(world, scene) {
  const galv = std(0x8d9295, .45, .75), F = world.furniture;
  inst(scene, [[mergeGeometries([C(.045, .075, 6, 0, 3, 0), C(.03, .035, 1.1, 0, 0, 0).rotateZ(Math.PI / 2 - .12).translate(.5, 6.02, 0), B(.62, .07, .2, 1.1, 6.1, 0)]), galv], [B(.46, .02, .15, 1.1, 6.055, 0), LIGHTS.lamp]], world.lamps);
  // rote Holzbaenke
  const slats = []; for (let i = 0; i < 4; i++) slats.push(B(.09, .035, 1.8, -.16 + i * .11, .45, 0)); for (let i = 0; i < 3; i++) slats.push(B(.03, .09, 1.8, -.25 - i * .03, .58 + i * .12, 0));
  inst(scene, [[mergeGeometries(slats), std(0xa3271d, .6)], [mergeGeometries([B(.42, .05, .06, 0, .41, .7), B(.42, .05, .06, 0, .41, -.7), B(.05, .42, .06, .12, .2, .7), B(.05, .42, .06, .12, .2, -.7), B(.05, .9, .06, -.25, .43, .7), B(.05, .9, .06, -.25, .43, -.7)]), std(0x2e3032, .6, .5)]], F.bench || []);
  inst(scene, [[mergeGeometries([C(.11, .13, .75, 0, .38, 0), new THREE.SphereGeometry(.12, 12, 8).translate(0, .77, 0), C(.05, .05, .34, 0, 0, 0).rotateX(Math.PI / 2).translate(0, .55, 0), C(.15, .15, .05, 0, .03, 0)]), std(0xb3201a, .45)]], F.fire_hydrant || []);
  inst(scene, [[mergeGeometries([C(.2, .18, .7, 0, .6, 0, 16)]), std(0x4a5054, .4, .7)]], F.waste_basket || []);
  inst(scene, [[mergeGeometries([B(.3, .55, .42, 0, 1.15, 0), B(.08, .9, .08, 0, .45, 0)]), std(0xf2c200, .45)]], F.post_box || []);
  // Haltestelle
  inst(scene, [[C(.035, .035, 2.8, 0, 1.4, 0), galv], [B(.03, .5, .5, 0, 2.6, .27), std(0x1450a0, .5)], [B(.034, .3, .3, 0, 2.6, .27), std(0xf4f4f4, .5)], [B(.03, .7, .45, 0, 1.5, .25), std(0xf0f0ec, .6)]], F.bus_stop || []);
  // Gittermasten
  const t = [], bar = (a, b, r) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, v.length(), 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); t.push(g); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const wd = y => 2.6 * (1 - y / 38) + .35, S = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let y = 0; y < 32; y += 4) for (let i = 0; i < 4; i++) { const a = S[i], b = S[(i + 1) % 4], p = wd(y), q = wd(y + 4); bar(V(a[0] * p, y, a[1] * p), V(a[0] * q, y + 4, a[1] * q), .09); bar(V(a[0] * p, y, a[1] * p), V(b[0] * q, y + 4, b[1] * q), .045); bar(V(b[0] * p, y, b[1] * p), V(a[0] * q, y + 4, a[1] * q), .045); }
  for (const y of [22, 27, 31.5]) for (const s of [-1, 1]) { bar(V(0, y + 1, 0), V(0, y, s * 6), .07); bar(V(0, y, 0), V(0, y, s * 6), .07); bar(V(0, y, s * 5.8), V(0, y - 1.6, s * 5.8), .08); }
  inst(scene, [[mergeGeometries(t), std(0x7d8583, .6, .5)]], F.power_tower || []);
  signs(world, scene);
}

// Blaue Strassenschilder mit echtem Namen
function signs(world, scene) {
  const names = [...new Set(world.signs.map(s => s[4]))], cv = document.createElement('canvas'), W = 512, H = 80; cv.width = W * 4; cv.height = H * Math.ceil(names.length / 4); const g = cv.getContext('2d');
  names.forEach((n, i) => { const x = i % 4 * W, y = (i >> 2) * H; g.fillStyle = '#0f3f8c'; g.fillRect(x, y, W, H); g.strokeStyle = '#f4f4f4'; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, W - 12, H - 12); g.fillStyle = '#f8f8f8'; g.font = '600 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + W / 2, y + H / 2 + 2, W - 40); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const gs = [], ps = [];
  for (const [x, y, z, a, n] of world.signs) {
    const i = names.indexOf(n), u0 = i % 4 / 4, v1 = 1 - (i >> 2) * H / cv.height, v0 = v1 - H / cv.height;
    for (const s of [0, Math.PI]) { const p = new THREE.PlaneGeometry(1.15, .18), uv = p.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, u0 + uv.getX(k) / 4, v0 + uv.getY(k) * (v1 - v0)); p.translate(0, 0, .012).rotateY(s - a).translate(x, y + 2.35, z); gs.push(p); }
    ps.push(C(.03, .03, 2.5, x, y + 1.25, z, 8));
  }
  scene.add(new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ map: t, roughness: .4 }))); const p = new THREE.Mesh(mergeGeometries(ps), std(0x8d9295, .45, .7)); p.castShadow = true; scene.add(p);
}

export function ballTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f3f3f0'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#17181a';
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) * .5) * 85.3 + 20, y = 32 + j * 64; g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(k * 1.2566 - 1.57) * 17 / Math.max(.45, Math.sin(y / 256 * Math.PI)), y + Math.sin(k * 1.2566 - 1.57) * 17); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function crateTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#9b7447'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${30 + i % 3 * 2},${36 + i % 2 * 6}%,${42 + (i * 37 % 9)}%)`; g.fillRect(0, i * 43, 256, 40); g.fillStyle = 'rgba(40,24,10,.7)'; g.fillRect(0, i * 43 + 40, 256, 3); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(60,36,16,${.05 + k % 4 * .03})`; g.fillRect((k * 71) % 256, i * 43 + (k * 13) % 38, 60 + k * 9, 1.5); } }
  g.fillStyle = '#86623a'; for (const [x, y, w, h] of [[0, 0, 256, 26], [0, 230, 256, 26], [0, 0, 26, 256], [230, 0, 26, 256]]) { g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(30,18,8,.6)'; g.strokeRect(x, y, w, h); }
  g.fillStyle = '#2a2a2a'; for (const x of [13, 243]) for (const y of [13, 243]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
