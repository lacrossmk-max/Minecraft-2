// Laternen, Baenke, Schilder und andere Strassenmoebel
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color, roughness = .6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export const LIGHTS = { lamp: std(0xfff2d8, .4, 0, { emissive: 0xffc98a, emissiveIntensity: 0 }), head: std(0xf4f6f8, .15, .1, { emissive: 0xfff4e0, emissiveIntensity: 0 }), tail: std(0x8a0c0c, .3, 0, { emissive: 0xff1a10, emissiveIntensity: .1 }) };

export function inst(scene, parts, list, yaw = 0) {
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
  // Picknicktische, Brunnen, Sammelstellen, Infotafeln, Velostaender, Poller
  const wood = std(0x7a5a3a, .8), stone = std(0x9a958b, .9), green = std(0x2f5a3c, .5, .3), y = Math.PI / 2;
  inst(scene, [[mergeGeometries([...[-.3, -.1, .1, .3].map(z => B(1.8, .05, .18, 0, .74, z)), ...[-.72, .72].map(z => B(1.8, .05, .28, 0, .45, z)), ...[-.65, .65].flatMap(x => [B(.08, .06, 1.6, x, .4, 0), B(.08, .06, .8, x, .69, 0), B(.08, .72, .08, x, .36, .32).rotateX(0), B(.08, .72, .08, x, .36, -.32)])]), wood]], F.picnic || []);
  inst(scene, [[mergeGeometries([B(1.9, .62, .12, 0, .31, .42), B(1.9, .62, .12, 0, .31, -.42), B(.12, .62, .96, .95, .31, 0), B(.12, .62, .96, -.95, .31, 0), B(1.9, .1, .9, 0, .05, 0), B(.36, 1.5, .36, -1.25, .75, 0), B(.46, .1, .46, -1.25, 1.52, 0)]), stone], [B(1.8, .02, .78, 0, .54, 0), std(0x2c4a50, .06, .1)], [mergeGeometries([C(.025, .025, .5, 0, 0, 0).rotateZ(y).translate(-.9, 1.0, 0)]), galv]], F.fountain || [], y);
  inst(scene, [[mergeGeometries([-1.4, 0, 1.4].map(z => B(1.1, 1.35, 1.25, 0, .72, z))), green], [mergeGeometries([-1.4, 0, 1.4].flatMap(z => [C(.17, .17, .04, 0, 0, 0, 16).rotateZ(y).translate(.57, 1.05, z - .25), C(.17, .17, .04, 0, 0, 0, 16).rotateZ(y).translate(.57, 1.05, z + .25), B(1.14, .1, 1.29, 0, 1.42, z)])), std(0x1b1d1e, .7)]], F.recycling || []);
  inst(scene, [[mergeGeometries([B(.09, 2.1, .09, 0, 1.05, .62), B(.09, 2.1, .09, 0, 1.05, -.62), B(.3, .06, 1.6, 0, 2.12, 0)]), wood], [B(.05, .9, 1.15, .02, 1.45, 0), std(0xe9e6da, .6)], [B(.052, .5, .7, .022, 1.5, -.12), std(0x7fa06a, .6)]], F.info || []);
  const hoop = new THREE.TorusGeometry(.35, .025, 8, 16, Math.PI).translate(0, .45, 0); inst(scene, [[mergeGeometries([-1.2, -.4, .4, 1.2].flatMap(z => [hoop.clone().translate(0, 0, z), C(.025, .025, .45, .35, .225, z), C(.025, .025, .45, -.35, .225, z)].map(g => { g = g.index ? g.toNonIndexed() : g; return g; }))), galv]], F.bikes || []);
  inst(scene, [[C(.055, .055, .95, 0, .475, 0, 12), std(0xe8e8e4, .5)], [mergeGeometries([C(.057, .057, .12, 0, .82, 0, 12), C(.057, .057, .12, 0, .5, 0, 12)]), std(0xb8141c, .5)]], F.bollard || []);
  // Spielplatz: Schaukel, Rutschturm, Sandkasten
  const po = (x0, y0, z0, x1, y1, z1, r = .05) => { const v = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), g = new THREE.CylinderGeometry(r, r, v.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  inst(scene, [[mergeGeometries([po(-1.7, 2.3, -3, 1.7, 2.3, -3, .06), ...[-1.7, 1.7].flatMap(x => [po(x, 2.3, -3, x * 1.15, 0, -4), po(x, 2.3, -3, x * 1.15, 0, -2)]), ...[-.6, .6].flatMap(x => [-.6, .6].map(z => po(x + 3, 0, z, x + 3, 2.6, z, .06))), B(1.4, .08, 1.4, 3, 1.3, 0), ...[-1.4, 1.4].flatMap(e => [B(2.9, .25, .14, -2, .12, e + 1), B(.14, .25, 2.9, -2 + e, .12, 1)])]), wood], [mergeGeometries([...[-.8, .8].flatMap(x => [po(x - .2, 2.3, -3, x - .2, .5, -3, .012), po(x + .2, 2.3, -3, x + .2, .5, -3, .012)]), ...[.3, .6, .9].map(h => po(3.62, h, -.4, 3.62, h, .4, .025))]), galv], [mergeGeometries([B(.46, .04, .2, -.8, .5, -3), B(.46, .04, .2, .8, .5, -3), B(.5, .05, 2.5, 0, 0, 0).rotateX(.56).translate(3, .66, 1.72), B(.05, .16, 2.5, 0, 0, 0).rotateX(.56).translate(2.74, .72, 1.72), B(.05, .16, 2.5, 0, 0, 0).rotateX(.56).translate(3.26, .72, 1.72)]), std(0xc8281e, .35)], [mergeGeometries([new THREE.ConeGeometry(1.15, .8, 4).rotateY(Math.PI / 4).translate(3, 3, 0)]), std(0x2f6f9f, .5)], [B(2.7, .1, 2.7, -2, .1, 1), std(0xcdb684, 1)]], F.playground || []);
  // Fussballtore
  for (const [x, yy, z, a, k] of world.goals || []) { const w = 3.66 * Math.max(.45, k), h = 2.44 * Math.max(.6, k), g = mergeGeometries([po(0, 0, -w, 0, h, -w, .06), po(0, 0, w, 0, h, w, .06), po(0, h, -w, 0, h, w, .06), po(0, h, -w, -1.4, 0, -w, .02), po(0, h, w, -1.4, 0, w, .02), po(-1.4, .03, -w, -1.4, .03, w, .02)]).rotateY(-a).translate(x, yy, z), m = new THREE.Mesh(g, std(0xf0f0ee, .4)); m.castShadow = true; scene.add(m);
    const nv = []; for (let i = 0; i <= 24; i++) { const q = -w + i / 12 * w; nv.push(0, h, q, -1.4, 0, q); } for (let i = 0; i <= 10; i++) { const t = i / 10; nv.push(-1.4 * t, h * (1 - t), -w, -1.4 * t, h * (1 - t), w); } const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(nv, 3)); ng.rotateY(-a).translate(x, yy, z); scene.add(new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0xd8d8d4, transparent: true, opacity: .55 }))); }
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
