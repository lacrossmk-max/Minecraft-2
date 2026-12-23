// Parkierte Autos: viele gleiche Modelle als Instanzen, nah genau, fern vereinfacht. Jedes laesst sich fahren.
import * as THREE from 'three';
import { carGeo, bodyMat, restMat } from './carmodel.js';

export class Parked {
  constructor(world, scene, q) {
    this.W = world; this.scene = scene; this.near = q.dist > 100 ? (q.dist > 300 ? 60 : 38) : 22; this.far = q.dist > 100 ? 520 : 260; this.at = [1e9, 0]; this.yaw = 9;
    const E = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(), S = new THREE.Vector3();
    this.cars = world.cars.map(([x, z, yaw, L, color, type]) => {
      if (!type) { const r = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; type = L > 4.45 ? (r < .6 ? 3 : 4) : r < .8 ? 0 : 3; }
      const f = [Math.sin(yaw), Math.cos(yaw)], h = (a, b) => world.height(x + f[0] * a + f[1] * b, z + f[1] * a - f[0] * b), k = L / (type === 2 ? 5.1 : 4.25), w = 1.3 * k, fr = (h(w, .8) + h(w, -.8)) / 2, bk = (h(-w, .8) + h(-w, -.8)) / 2, l = (h(1.3, .8) + h(-1.3, .8)) / 2, r = (h(1.3, -.8) + h(-1.3, -.8)) / 2;
      const sc = type === 2 ? Math.min(1.12, Math.max(1, k)) : Math.min(1.06, Math.max(.95, k)), q4 = new THREE.Quaternion().setFromEuler(E.set(-Math.atan2(fr - bk, w * 2), yaw, Math.atan2(l - r, 1.6))), y = (fr + bk) / 2 + .64 * sc + (world.onRoad ? .02 : 0);
      return { x, y, z, yaw, L, color, type, q: q4, m: new THREE.Matrix4().compose(Y.set(x, y, z), q4, S.set(sc, sc, k)), c: new THREE.Color(color), k };
    });
    // je Typ und Detailstufe zwei Instanznetze
    this.sets = [0, 1, 2, 3, 4].map(type => [2, 1, 0, -1].map(lod => carGeo(type, lod, true).map((g, i) => { const n = Math.max(1, this.cars.filter(c => c.type === type).length), m = new THREE.InstancedMesh(g, i ? restMat : bodyMat(type), n); m.count = 0; m.castShadow = lod >= 0; m.receiveShadow = true; m.frustumCulled = false; if (!i) m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m; })));
  }
  update(x, z, yaw, force) {      // hinter dem Ruecken wird ab 25 m nichts gezeichnet
    const all = yaw === null, dy = all !== (this.yaw === null) ? 9 : all ? 0 : Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))); if (!force && (x - this.at[0]) ** 2 + (z - this.at[1]) ** 2 < 36 && dy < .25) return; this.at = [x, z]; this.yaw = yaw; const sx = Math.sin(yaw), sz = Math.cos(yaw); const n0 = (this.near * .32) ** 2, n = this.near ** 2, n2 = (this.near * 2) ** 2, f = this.far ** 2;
    for (const s of this.sets) for (const l of s) for (const m of l) m.count = 0;
    for (const c of this.cars) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d > f || c.gone || !all && d > 625 && ((c.x - x) * sx + (c.z - z) * sz) / Math.sqrt(d) > -.2) continue; const s = this.sets[c.type][d < n0 ? 0 : d < n ? 1 : d < n2 ? 2 : 3]; s.forEach((m, i) => { if (!i) m.setColorAt(m.count, c.c); m.setMatrixAt(m.count++, c.m); }); }
    for (const s of this.sets) for (const l of s) for (const m of l) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; }
  }
  closest(p, r = 3.6) { let b = null, bd = r * r; for (const c of this.cars) { const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2 + (c.z - p.z) ** 2; if (!c.gone && d < bd) { bd = d; b = c; } } return b; }
}
