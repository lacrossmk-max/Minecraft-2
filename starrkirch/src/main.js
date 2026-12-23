// Starrkirch-Wil in 3D: Aufbau der Szene, Spielschleife, Steuerung
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { World, PLACES, A } from './data.js';
import { kleinteile } from './kleinteile.js';
import { groundMaterial, roofMaterial, wallMaterial, waterMaterial, farMaterial, U } from './materials.js';
import { Vegetation } from './vegetation.js';
import { Physics, R } from './physics.js';
import { buildRoads, trafficSigns, trafficLight, railways, powerLines, fences } from './roads.js';
import { buildHouses } from './house.js';
import { strassenrand } from './strassenrand.js';
import { Parked } from './cars.js';
import { makeCar, SHINY } from './carmodel.js';
import { inst, furniture, LIGHTS, ballTexture, crateTexture } from './props.js';
import { Audio } from './audio.js';
import { Post } from './post.js';
import { Ruetli } from './ruetli.js';
import { stones } from './detail.js';
import { SunLight } from 'three/addons/lights/SunLight.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches || /[?&]touch/.test(location.search);
const PRESETS = {
  low:  { pr: 1, shadow: 1024, far: 0, dist: 90, post: 0, trees: 24, treeR: 34, grass: 0, grassR: 0, hi: 0, near: 1, aniso: 2 },
  mid:  { pr: 1.5, shadow: 2048, far: 1, dist: 190, post: { msaa: 4, ao: 6, rays: 1 }, trees: 60, treeR: 48, grass: 14000, grassR: 15, hi: 1, near: 1, aniso: 4 },
  high: { pr: 2, shadow: 4096, far: 1, dist: 320, post: { msaa: 4, ao: 10, rays: 1 }, trees: 160, treeR: 75, grass: 70000, grassR: 27, hi: 1, near: 1, aniso: 16 },
  ultra: { pr: 2, shadow: 4096, far: 1, dist: 420, post: { msaa: 8, ao: 16, aoFull: 1, rays: 1 }, trees: 320, treeR: 115, grass: 170000, grassR: 40, hi: 1, near: 1, aniso: 16 },
};
const qs = new URLSearchParams(location.search), store = k => { try { return localStorage.getItem(k); } catch { return null; } };
const qName = qs.get('q') || store('sw_quality') || (touch ? 'mid' : 'high'), Q = PRESETS[qName] || PRESETS.mid;

class App {
  async start() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !Q.post, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(68, 1, .08, 14000);
    this.resize(); addEventListener('resize', () => this.resize());
    const bar = p => { $('bar').style.width = p * 100 + '%'; }, say = t => { $('step').textContent = t; };
    say('Lade Gelände, Gebäude und Bäume …');
    this.world = new World(); await this.world.load(p => bar(p * .5));
    say('Lade Luftbilder und Texturen …'); await this.textures(p => bar(.5 + p * .3));
    say('Baue Starrkirch-Wil auf …'); await new Promise(f => setTimeout(f, 20));
    this.sky(); this.terrain(); this.buildings(); this.water(); this.houses = buildHouses(this.world, this.scene, Q, this.photo()); U.balc.value = 150 * this.houses.k; this.lettering(); furniture(this.world, this.scene, this.houses); this.edges = buildRoads(this.world, this.world.roadBuf, this.lo, this.tex.stones, this.tiles, this.scene); trafficSigns(this.world, this.scene, inst, this.houses); railways(this.world, this.scene, inst, this.tex.stones, this.edges); powerLines(this.world, this.scene); fences(this.world, this.scene, this.houses); strassenrand(this.world, this.houses, this.scene); kleinteile(this.world, this.houses, this.scene); this.houses.finish(); this.parked = new Parked(this.world, this.scene, Q); bar(.88);
    this.veg = new Vegetation(this.world, this.tex, this.scene, r, Q); bar(.94);
    this.phys = new Physics(); await this.phys.init(this.world, this.scene, this.edges, this.parked);
    this.ruetli = new Ruetli(this.scene, this.phys, Q, R, Q.aniso); this.actors(); this.audio = new Audio(); this.input(); this.menu(); this.minimap(); this.setTime(+(qs.get('t') || 17.4));
    let back = ''; try { back = sessionStorage.getItem('sw_pos') || ''; sessionStorage.removeItem('sw_pos'); } catch { /* privat */ }
    const p = (qs.get('pos') || back).split(',').map(Number);
    if (p.length >= 3) { this.goto(p[0], p[1], p[2]); if (p[3]) { this.fly = true; this.pos.y = p[3]; } this.pitch = p[4] ? p[4] * Math.PI / 180 : 0; } else this.goto(...this.free(PLACES[0][1], PLACES[0][2]), PLACES[0][3]);
    if (Q.post) this.post = new Post(r, Q.post);
    bar(1); this.last = performance.now(); this.frames = 0;
    $('load').classList.add('gone'); r.setAnimationLoop(t => this.loop(t)); window.app = this;
  }

  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  async textures(prog) {
    const L = new THREE.TextureLoader(), T = this.tex = {}; let n = 0;
    const jobs = { mask: ['mask.png', 0, 0], overview: ['overview.webp', 1, 0], far: ['far.webp', 1, 0], grass: ['tex/grass.webp', 1, 1], dirt: ['tex/dirt.webp', 1, 1] };
    for (const k of ['ash', 'aspen', 'oak', 'pine']) jobs['leaf_' + k] = [`tex/leaf_${k}.webp`, 1, 0, 1];
    for (const k of ['birch', 'oak', 'pine']) jobs['bark_' + k] = [`tex/bark_${k}.webp`, 1, 1, 1];
    T.stones = stones(512, 46, Q.aniso); this.lo = []; const tot = Object.keys(jobs).length + 72;
    const ld = async (u, srgb, rep, flip) => { const t = await L.loadAsync(A + u); t.flipY = !!flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q.aniso; prog(++n / tot); return t; };
    await Promise.all([...Object.entries(jobs).map(async ([k, j]) => { T[k] = await ld(...j); }), ...Array.from({ length: 72 }, async (_, i) => { this.lo[i] = await ld(`ortho/l_${i % 6}_${(i / 6) | 0}.webp`, 1); })]);
  }

  sky() {
    const s = this.skyM = new Sky(); s.material.fragmentShader = s.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( min( texColor, vec3( 60. ) ), 1.0 );'); s.scale.setScalar(12000); const u = s.material.uniforms; u.rayleigh.value = 1.1; u.mieCoefficient.value = .0035; u.mieDirectionalG.value = .8; u.cloudCoverage.value = .38; u.cloudDensity.value = .45; this.scene.add(s);
    const L = this.sun = new SunLight(0xffffff, 3); L.castShadow = true; L.shadow.mapSize.set(Q.shadow, Q.shadow); L.shadow.camera.far = Q.dist; L.shadow.bias = -.00025; L.shadow.normalBias = .05; L.shadow.radius = 1.4; this.scene.add(L);
    this.hemi = new THREE.HemisphereLight(0xe4ecf6, 0x8a8468, .6); this.scene.add(this.hemi); this.scene.fog = new THREE.FogExp2(0xbfd2e6, .00013);
    this.pm = new THREE.PMREMGenerator(this.renderer); this.envS = new THREE.Scene();
    const g = new THREE.BufferGeometry(), v = []; for (let i = 0; i < 900; i++) { const p = new THREE.Vector3().randomDirection(); if (p.y > .02) v.push(p.x * 9000, p.y * 9000, p.z * 9000); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.15, sizeAttenuation: false, transparent: true, fog: false })); this.scene.add(this.stars);
    this.pool = Array.from({ length: touch ? 3 : 6 }, () => { const l = new THREE.PointLight(0xffc68c, 0, 26, 1.6); this.scene.add(l); return l; });
  }

  setTime(h) {
    this.hour = h; $('time').value = h; $('tlab').textContent = `${String(h | 0).padStart(2, '0')}:${String(h % 1 * 60 | 0).padStart(2, '0')}`;
    // Sonnenstand Mai, 47.35 Grad Nord (x Ost, z Sued)
    const ha = (h - 13.4) / 24 * 2 * Math.PI, dec = 17 * Math.PI / 180, la = 47.35 * Math.PI / 180, sy = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha);
    const d = this.sd = new THREE.Vector3(-Math.cos(dec) * Math.sin(ha), sy, Math.sin(la) * Math.cos(dec) * Math.cos(ha) - Math.cos(la) * Math.sin(dec)).normalize();
    const day = THREE.MathUtils.smoothstep(d.y, -.08, .12), warm = 1 - THREE.MathUtils.smoothstep(d.y, .02, .38); this.day = day;
    this.skyM.material.uniforms.sunPosition.value.copy(d);
    const moon = d.y < -.05; this.ld = moon ? new THREE.Vector3(.45, .75, .35).normalize() : d.clone().setY(Math.max(d.y, .04)).normalize();
    this.sun.color.setRGB(1, 1 - warm * .32, 1 - warm * .62); this.sun.intensity = moon ? .55 : 6.2 * THREE.MathUtils.smoothstep(d.y, -.04, .16); if (moon) this.sun.color.set(0x9db8ff);
    this.hemi.intensity = .5 + .35 * day; this.scene.fog.color.setRGB(.012 + .60 * day, .018 + (.72 - warm * .16) * day, .035 + (.86 - warm * .34) * day);
    U.night.value = 1 - THREE.MathUtils.smoothstep(d.y, -.06, .1); LIGHTS.lamp.emissiveIntensity = U.night.value * 9; LIGHTS.head.emissiveIntensity = U.night.value * 4; this.stars.material.opacity = U.night.value; this.stars.visible = U.night.value > .02;
    U.sunDir.value.copy(this.ld); U.sunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 6.2); const sk = THREE.MathUtils.lerp(.012, 1, day); U.sky.value.setRGB(.26 * sk, .5 * sk, 1.05 * sk); U.hor.value.setRGB((1.05 + warm * .25) * sk, (1.1 - warm * .12) * sk, (1.2 - warm * .5) * sk);
    // Umgebungslicht und Spiegelungen aus dem Himmel ableiten
    const sun = this.skyM.material.uniforms.showSunDisc; sun.value = 0; this.envS.add(this.skyM); if (this.env) this.env.dispose(); this.env = this.pm.fromScene(this.envS, 0, 1, 20000); this.scene.environment = this.env.texture; this.scene.add(this.skyM); sun.value = 1;
    for (const [m, k] of SHINY) { m.envMap = this.env.texture; m.envMapIntensity = k * (.25 + .4 * day); } this.scene.environmentIntensity = .1 + .02 * day; this.renderer.toneMappingExposure = .46 + .59 * U.night.value;
  }

  // ---------- Gelaende ----------
  tileGeo(i, j, step) {
    const W = this.world, n = 128 / step, m = n + 1, x0 = i * 128, z0 = j * 128, P = [], N = [], T = [], I = [], h = (x, z) => W.H[Math.min(W.nz - 1, Math.max(0, z)) * W.nx + Math.min(W.nx - 1, Math.max(0, x))];
    const pt = (a, b, dy) => { const x = x0 + a * step, z = z0 + b * step, nx = h(x - 1, z) - h(x + 1, z), nz = h(x, z - 1) - h(x, z + 1), l = Math.hypot(nx, 4, nz); P.push(x * 2, h(x, z) - dy, z * 2); N.push(nx / l, 4 / l, nz / l); T.push((a * step * 2 + 16) / 288, (b * step * 2 + 16) / 288); };
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) pt(a, b, 0);
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const o = b * m + a; I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); }
    // Schuerze gegen Spalten zwischen den Detailstufen
    const sk = (f, e, rev) => { for (let k = 0; k < m; k++) { const [a, b] = f(k); pt(a, b, e); } const s = P.length / 3 - m; for (let k = 0; k < n; k++) { const [a, b] = f(k), [c, d] = f(k + 1), p = b * m + a, q = d * m + c; if (rev) I.push(p, q, s + k, q, s + k + 1, s + k); else I.push(p, s + k, q, q, s + k, s + k + 1); } };
    sk(k => [k, 0], j === 0 ? 60 : 4, true); sk(k => [k, n], j === 11 ? 60 : 4, false); sk(k => [0, k], i === 0 ? 60 : 4, false); sk(k => [n, k], i === 5 ? 60 : 4, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
  }
  terrain() {
    const W = this.world; this.tiles = []; const hi = new Set(W.hi.map(h => h.join()));
    for (let k = 0; k < 72; k++) {
      const i = k % 6, j = (k / 6) | 0, mat = groundMaterial(this.lo[k], this.tex, W, k === 15), far = new THREE.Mesh(this.tileGeo(i, j, 4), mat); far.receiveShadow = true; this.scene.add(far);
      this.tiles.push({ i, j, mat, far, near: null, roof: null, hasHi: hi.has(i + ',' + j), hi: null });
    }
    // Fernpanorama 13 x 13 km
    const n = 261, P = [], T = [], I = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { P.push(-6000 + a * 50, W.far[b * n + a] / 10 - W.base, -5650 + b * 50); T.push(a / 260, b / 260); }
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const o = b * n + a; I.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); this.scene.add(new THREE.Mesh(g, farMaterial(this.tex.far, W)));
  }
  lod(x, z) {
    for (const t of this.tiles) {
      const dx = Math.max(t.i * 256 - x, 0, x - t.i * 256 - 256), dz = Math.max(t.j * 256 - z, 0, z - t.j * 256 - 256), d = Math.hypot(dx, dz);
      if (d < 170 && !t.near && !this.built) { t.near = new THREE.Mesh(this.tileGeo(t.i, t.j, 1), t.mat); t.near.receiveShadow = true; this.scene.add(t.near); this.built = true; }
      if (t.near) { t.near.visible = d < 200; t.far.visible = !t.near.visible; if (t.road) for (const m of t.road) m.visible = t.near.visible; }
      if (d > 420 && t.near) { this.scene.remove(t.near); t.near.geometry.dispose(); t.near = null; t.far.visible = true; if (t.road) for (const m of t.road) m.visible = false; }
      const want = Q.hi && t.hasHi && d < (touch ? 60 : 200);
      if (want && !t.hi) { t.hi = 1; new THREE.TextureLoader().load(`${A}ortho/h_${t.i}_${t.j}.webp`, q => { q.flipY = false; q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = Q.aniso; t.hi = q; t.mat.map = q; if (t.roof) t.roof.material.map = q; }, undefined, () => { t.hi = null; }); }
      if (t.hi && t.hi !== 1 && d > (touch ? 160 : 520)) { const l = this.lo[t.j * 6 + t.i]; t.mat.map = l; if (t.roof) t.roof.material.map = l; t.hi.dispose(); t.hi = null; }
    }
    this.built = false;
  }

  photo() {      // Farbe des Luftbilds an einem Ort
    const im = this.tex.overview.image, c = document.createElement('canvas'), w = c.width = Math.min(im.width, 1536), h = c.height = w * 2, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, k = w / this.world.w;
    return (x, z) => { const i = (Math.min(h - 1, Math.max(0, z * k | 0)) * w + Math.min(w - 1, Math.max(0, x * k | 0))) * 4; return new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); };
  }
  buildings() {
    const { b, ranges } = this.world, wm = wallMaterial();
    ranges.forEach(([s, e], k) => {
      if (e <= s) return; const wall = k & 1, t = this.tiles[k >> 1], n = (e - s) * 3, g = new THREE.BufferGeometry(), sl = (a, c) => a.subarray(s * 3 * c, e * 3 * c);
      g.setAttribute('position', new THREE.BufferAttribute(sl(b.pos, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(sl(b.nor, 3), 3, true)); g.setAttribute('aKind', new THREE.BufferAttribute(sl(b.kind, 2), 2));
      if (wall) g.setAttribute('aWall', new THREE.BufferAttribute(Float32Array.from(sl(b.wall, 4), v => v / 100), 4));
      else { const uv = new Float32Array(n * 2), p = sl(b.pos, 3); for (let i = 0; i < n; i++) { uv[i * 2] = (p[i * 3] - t.i * 256 + 16) / 288; uv[i * 2 + 1] = (p[i * 3 + 2] - t.j * 256 + 16) / 288; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      const m = new THREE.Mesh(g, wall ? wm : roofMaterial(this.lo[k >> 1])); m.castShadow = m.receiveShadow = true; if (!wall) t.roof = m; this.scene.add(m);
    });
  }
  lettering() {     // Schriftzug am Restaurant Rütli, an der laengsten Strassenwand
    const G = this.houses.groups.filter(g => g.ov === 1 && g.nz < -.6).sort((a, b) => b.len - a.len)[0]; if (!G) return; const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d'); x.font = 'italic 600 62px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#4a2a14'; x.fillText('Restaurant Rütli Steak-House', 512, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const w = Math.min(8.2, G.len * .75), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 96 / 1024), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    const u = G.len / 2; m.position.set(G.ox - G.nz * u + G.nx * .02, G.oy + 2.74, G.oz + G.nx * u + G.nz * .02); m.rotation.y = Math.atan2(G.nx, G.nz); this.scene.add(m);
  }
  water() {
    for (let k = 0; k < 3; k++) { const v = this.world.water.filter(w => w.t === k).flatMap(w => w.v); if (!v.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const mt = waterMaterial(k); mt.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mt); m.receiveShadow = true; this.scene.add(m); }
  }

  // ---------- Figuren, Autos, Gegenstaende ----------
  actors() {
    const P = this.phys, W = this.world; this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; P.player(800, 100, 600);
    const road = (x, z, off = 1.7) => { let best = 1e9, r; for (const n in W.streets) for (const l of W.streets[n]) for (let i = 0; i < l.length - 3; i += 2) { const mx = (l[i] + l[i + 2]) / 2, mz = (l[i + 1] + l[i + 3]) / 2, d = (mx - x) ** 2 + (mz - z) ** 2; if (d < best) { best = d; const a = Math.atan2(l[i + 2] - l[i], l[i + 3] - l[i + 1]); r = [mx - Math.cos(a) * off, mz + Math.sin(a) * off, a]; } } return r; };
    const cols = [0xa01218, 0x1d3c66, 0xe8e9ea, 0x30363a, 0x4a6b52, 0xb9bcc0];
    [[900, 640], [870, 1030], [715, 1300], [1062, 610], [880, 1500], [845, 2690]].forEach(([x, z], i) => { const c = makeCar(cols[i], [4, 3, 0, 1, 3, 0][i]), r = road(x, z); P.car(c.mesh, c.wheels, ...r); });
    this.ballG = new THREE.SphereGeometry(.11, 24, 16); this.ballM = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: .45 });
    const cg = new THREE.BoxGeometry(.7, .7, .7), cm = new THREE.MeshStandardMaterial({ map: crateTexture(), roughness: .85 });
    const pile = (x, z) => { const y = W.height(x, z); for (const [a, b, c] of [[0, 0, 0], [.76, 0, .05], [-.76, 0, 0], [.38, 1, 0], [-.38, 1, .03], [0, 2, 0]]) P.add(new THREE.Mesh(cg, cm), R.ColliderDesc.cuboid(.35, .35, .35), { x: x + a, y: y + .45 + b * .72, z: z + c }, { density: 28, rest: .05 }); };
    pile(880, 1020); pile(895, 622); const kg = new THREE.ConeGeometry(.16, .5, 20).translate(0, .02, 0), km = new THREE.MeshStandardMaterial({ color: 0xe8501a, roughness: .6 });
    for (let i = 0; i < 7; i++) { const x = 884 + i * 1.6, z = 616 + (i % 2); P.add(new THREE.Mesh(kg, km), R.ColliderDesc.cone(.25, .16), { x, y: W.height(x, z) + .35, z }, { density: 40 }); }
    this.spot = new THREE.SpotLight(0xfff0d8, 0, 60, .5, .5, 1.3); this.scene.add(this.spot, this.spot.target);
  }
  // freien, einigermassen flachen Platz in der Naehe suchen (nicht im Busch oder auf einem Dach landen)
  free(x, z) {
    const W = this.world, P = this.phys; for (let r = 0; r < 45; r += 1.5) for (let k = 0, n = r ? 10 : 1; k < n; k++) { const a = k / n * 6.283 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (X < 5 || Z < 5 || X > W.w - 5 || Z > W.h - 5) continue;
      const h = W.height(X, Z); if (Math.hypot(W.height(X + 2, Z) - W.height(X - 2, Z), W.height(X, Z + 2) - W.height(X, Z - 2)) > 1.4 || W.treesNear(X, Z, 3.6).length || P.ray({ x: X, y: h + 50, z: Z }, { x: 0, y: -1, z: 0 }, 60) < 49) continue; return [X, Z]; }
    return [x, z];
  }
  goto(x, z, deg = 0, fy = 0) {
    if (this.car) this.leave(); const y = fy ? fy + .95 : Math.max(this.world.height(x, z), this.phys.ray({ x, y: this.world.height(x, z) + 60, z }, { x: 0, y: -1, z: 0 }, 60) < 58.5 ? this.world.height(x, z) + 60 - this.phys.ray({ x, y: this.world.height(x, z) + 60, z }, { x: 0, y: -1, z: 0 }, 60) : 0) + 1;
    this.phys.teleport(x, y, z); this.pos.set(x, y + .72, z); this.yaw = -deg * Math.PI / 180; this.pitch = 0; this.phys.vel.set(0, 0, 0);
    for (let i = 0; i < 12; i++) this.lod(x, z); this.veg.update(x, z, true); this.phys.refresh(x, z); this.parked.update(x, z, null, true);
  }
  throwBall() { const d = this.dir(), v = d.clone().multiplyScalar(13); v.y += 2.5; const m = new THREE.Mesh(this.ballG, this.ballM), o = this.phys.add(m, R.ColliderDesc.ball(.11), this.pos.clone().addScaledVector(d, .7), { density: 78, rest: .72, ld: .12, vel: v }); o.temp = true; this.audio.kick(); }
  dir() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  nearCar() { let b = null, bd = 16; for (const c of this.phys.cars) { const d = c.mesh.position.distanceToSquared(this.pos); if (d < bd) { bd = d; b = c; } } return b || this.parked.closest(this.pos); }
  useCar() { if (this.car) return this.leave(); let c = this.nearCar(); if (!c) return; if (!c.b) { const p = c; p.gone = true; const m = makeCar(p.color, p.type); c = this.phys.car(m.mesh, m.wheels, p.x, p.z, p.yaw); this.parked.update(this.pos.x, this.pos.z, null, true); this.phys.refresh(this.pos.x, this.pos.z, true); this.setTime(this.hour); } this.car = c; c.driven = true; c.b.wakeUp(); this.fly = false; this.camYaw = 0; this.pitch = -.12; this.phys.pc.setEnabled(false); this.toast('Einsteigen: WASD fahren · Leertaste Handbremse · R aufrichten · E aussteigen'); document.body.classList.add('driving'); }
  leave() {
    const c = this.car; this.car = null; c.driven = false; c.thr = 0; c.st = 0; c.hand = false; this.phys.pc.setEnabled(true); document.body.classList.remove('driving'); const s = new THREE.Vector3(1.7, .8, 0).applyQuaternion(c.mesh.quaternion).add(c.mesh.position);
    s.y = Math.max(s.y, this.world.height(s.x, s.z) + 1); this.phys.teleport(s.x, s.y, s.z); this.pos.copy(s); this.phys.vel.set(0, 0, 0); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.mesh.quaternion); this.yaw = Math.atan2(-f.x, -f.z); this.pitch = 0; this.audio.engine(0, false);
  }

  // ---------- Eingabe ----------
  input() {
    const K = this.K = {}, cv = $('c'); this.mv = { x: 0, y: 0 };
    addEventListener('keydown', e => { if (e.repeat) return; K[e.code] = 1; this.audio.wake(); const c = e.code;
      if (c === 'KeyE') this.useCar(); if (c === 'KeyF') this.toggleFly(); if (c === 'KeyB' || c === 'KeyG') this.throwBall(); if (c === 'KeyM') this.showMenu(); if (c === 'KeyR' && this.car) this.flip(); if (c === 'KeyV') this.cockpit = !this.cockpit; if (['Space', 'ArrowUp', 'ArrowDown'].includes(c)) e.preventDefault(); });
    addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
    cv.addEventListener('click', () => { this.audio.wake(); if (!touch) cv.requestPointerLock?.()?.catch?.(() => {}); });
    const look = (dx, dy, s) => { if (this.car) { this.camYaw -= dx * s; this.lookT = 2; } else this.yaw -= dx * s; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * s)); };
    addEventListener('mousemove', e => { if (document.pointerLockElement === cv) look(e.movementX, e.movementY, .0021); });
    addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement === cv) this.throwBall(); });
    addEventListener('wheel', e => { this.flyV = Math.max(4, Math.min(160, (this.flyV || 22) * (e.deltaY < 0 ? 1.2 : .83))); }, { passive: true });
    if (touch) {
      document.body.classList.add('touch'); const joy = $('joy'), nub = $('nub'); let jid = null, lid = null, o, l;
      cv.addEventListener('touchstart', e => { e.preventDefault(); this.audio.wake(); for (const t of e.changedTouches) if (jid === null && t.clientX < innerWidth * .45) { jid = t.identifier; o = [t.clientX, t.clientY]; joy.style.left = o[0] - 60 + 'px'; joy.style.top = o[1] - 60 + 'px'; joy.style.opacity = 1; } else if (lid === null) { lid = t.identifier; l = [t.clientX, t.clientY]; } }, { passive: false });
      cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === jid) { let x = (t.clientX - o[0]) / 50, y = (t.clientY - o[1]) / 50; const n = Math.max(1, Math.hypot(x, y)); x /= n; y /= n; this.mv = { x, y }; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; } if (t.identifier === lid) { look(t.clientX - l[0], t.clientY - l[1], .0052); l = [t.clientX, t.clientY]; } } }, { passive: false });
      const end = e => { for (const t of e.changedTouches) { if (t.identifier === jid) { jid = null; this.mv = { x: 0, y: 0 }; nub.style.transform = ''; joy.style.opacity = 0; } if (t.identifier === lid) lid = null; } }; cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
    }
    const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); K[k] = 1; }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => { K[k] = 0; }); };
    hold('bjump', 'Space'); hold('bdown', 'KeyC'); $('bcar').onclick = () => this.useCar(); $('bball').onclick = () => this.throwBall(); $('bfly').onclick = () => this.toggleFly();
  }
  toggleFly() { if (this.car) return; this.fly = !this.fly; document.body.classList.toggle('flying', this.fly); this.toast(this.fly ? 'Flugmodus: Leertaste hoch · C runter · Mausrad Tempo' : 'Zu Fuss'); if (!this.fly) { this.phys.teleport(this.pos.x, this.pos.y - .72, this.pos.z); this.phys.vel.set(0, 0, 0); } }
  flip() { const b = this.car.b, p = b.translation(), f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.car.mesh.quaternion), a = Math.atan2(f.x, f.z); b.setTranslation({ x: p.x, y: Math.max(p.y, this.world.height(p.x, p.z)) + 1, z: p.z }, true); b.setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }

  // ---------- Oberflaeche ----------
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 4200); }
  showMenu(v = $('menu').hidden) { $('menu').hidden = !v; if (v) document.exitPointerLock?.(); }
  menu() {
    for (const [n, x, z, a, y] of PLACES) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { this.fly = false; document.body.classList.remove('flying'); this.goto(...(y ? [x, z] : this.free(x, z)), a, y); this.showMenu(false); }; $('places').append(b); }
    $('time').oninput = e => this.setTime(+e.target.value); $('bmenu').onclick = () => this.showMenu(); $('close').onclick = () => this.showMenu(false);
    $('qual').value = qName; $('qual').onchange = e => { try { localStorage.setItem('sw_quality', e.target.value); } catch { /* privat */ } try { sessionStorage.setItem('sw_pos', [this.pos.x.toFixed(0), this.pos.z.toFixed(0), (-this.yaw * 180 / Math.PI).toFixed(0)]); } catch { /* privat */ } qs.has('q') ? location.search = '' : location.reload(); };
    $('snd').onchange = e => this.audio.mute(!e.target.checked);
  }
  minimap() {
    const c = this.bigmap = document.createElement('canvas'), W = this.world; c.width = 768; c.height = 1536; const g = c.getContext('2d'); g.drawImage(this.tex.overview.image, 0, 0, 768, 1536); g.strokeStyle = 'rgba(255,70,60,.9)'; g.lineWidth = 3; g.setLineDash([8, 5]); g.beginPath(); for (let i = 0; i < W.border.length; i += 2) g.lineTo(W.border[i] / 2, W.border[i + 1] / 2); g.stroke();
    const m = $('map'); m.width = 384; m.height = 768; const h = m.getContext('2d'); this.drawBig = () => { h.drawImage(c, 0, 0, 384, 768); h.fillStyle = '#fff'; h.strokeStyle = '#d22'; h.lineWidth = 3; h.beginPath(); h.arc(this.pos.x / 4, this.pos.z / 4, 6, 0, 7); h.fill(); h.stroke(); };
    m.onclick = e => { const r = m.getBoundingClientRect(); this.goto(...this.free((e.clientX - r.left) / r.width * W.w, (e.clientY - r.top) / r.height * W.h), -this.yaw * 180 / Math.PI); this.showMenu(false); };
    this.mm = $('mini').getContext('2d');
  }
  hud(dt) {
    this.ht = (this.ht || 0) - dt; if (this.ht > 0) return; this.ht = .15; const g = this.mm, s = 160, a = this.car ? this.heading : this.yaw, p = this.pos; g.save(); g.clearRect(0, 0, s, s); g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, 7); g.clip(); g.translate(s / 2, s / 2); g.rotate(a); g.scale(1.6, 1.6); g.drawImage(this.bigmap, -p.x / 2, -p.z / 2); g.restore(); g.save(); g.translate(s / 2, s / 2); g.fillStyle = '#fff'; g.strokeStyle = '#1259c3'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.rotate(a); g.fillStyle = '#fff'; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText('N', 0, -s / 2 + 15); g.restore();
    this.sn = (this.sn || 0) + 1; if (this.sn % 4 === 1) { let n = this.world.streetAt(p.x, p.z); for (const [q, x, z, , y] of PLACES) if (!y && (x - p.x) ** 2 + (z - p.z) ** 2 < 900) n = q; const ri = this.ruetli.roomAt(p); if (ri) n = 'Restaurant Rütli · ' + ri; $('street').textContent = n || 'Starrkirch-Wil'; $('alt').textContent = `${(this.world.height(p.x, p.z) + this.world.base).toFixed(0)} m ü. M.`; }
    $('speed').textContent = this.car ? `${Math.abs(this.car.speed * 3.6).toFixed(0)} km/h` : ''; $('hint').textContent = !this.car && this.nearCar() ? (touch ? '🚗 tippen zum Einsteigen' : 'E: ins Auto einsteigen') : ''; $('bcar').classList.toggle('on', !!this.car || !!this.nearCar());
    if (!$('menu').hidden) this.drawBig();
  }

  // ---------- Schleife ----------
  loop(t) {
    const dt = Math.min(.1, (t - this.last) / 1000); this.last = t; this.tick(dt); this.draw(dt); this.frames++;
    // faellt die Bildrate dauerhaft, zuerst die Aufloesung senken
    this.fps = (this.fps || 60) * .97 + .03 / Math.max(dt, .001); if (this.frames % 150 === 0 && this.frames > 200) { const pr = this.renderer.getPixelRatio(), mx = Math.min(devicePixelRatio, Q.pr); if (this.fps < 34 && pr > .7) this.renderer.setPixelRatio(pr * .85); else if (this.fps > 57 && pr < mx) this.renderer.setPixelRatio(Math.min(mx, pr * 1.08)); }
  }
  draw(dt) { if (this.post) this.post.render(this.scene, this.cam, this.ld, this.day > .02 ? U.sunCol.value : new THREE.Color(0), this.day, U.time.value, dt); else this.renderer.render(this.scene, this.cam); }
  tick(dt) {
    const K = this.K, P = this.phys, c = this.cam; U.time.value += dt; this.skyM.material.uniforms.time.value = U.time.value;
    const fx = Math.max(-1, Math.min(1, (K.KeyD || K.ArrowRight || 0) - (K.KeyA || K.ArrowLeft || 0) + this.mv.x)), fz = Math.max(-1, Math.min(1, (K.KeyS || K.ArrowDown || 0) - (K.KeyW || K.ArrowUp || 0) + this.mv.y));
    if (this.car) { const q = this.car; q.thr = -fz; q.st = -fx; q.hand = !!K.Space; }
    const run = K.ShiftLeft || K.ShiftRight || Math.hypot(this.mv.x, this.mv.y) > .97, s = Math.sin(this.yaw), k = Math.cos(this.yaw), len = Math.max(1, Math.hypot(fx, fz));
    const wish = new THREE.Vector3((fx * k + fz * s) / len, 0, (-fx * s + fz * k) / len);
    P.step(dt, h => { if (!this.car && !this.fly) { P.move(wish.clone().multiplyScalar(run ? 6.2 : 2.6), !!K.Space, h); } });
    if (this.car) {
      const q = this.car, f = new THREE.Vector3(0, 0, 1).applyQuaternion(q.mesh.quaternion); this.heading = Math.atan2(-f.x, -f.z); this.pos.copy(q.mesh.position); this.lookT = Math.max(0, (this.lookT || 0) - dt); if (!this.lookT) { this.camYaw *= Math.exp(-dt * 2.5); this.pitch += (-.12 - this.pitch) * Math.min(1, dt * 1.5); }
      if (this.cockpit) { c.position.copy(new THREE.Vector3(.36, .78, .05).applyQuaternion(q.mesh.quaternion).add(q.mesh.position)); c.quaternion.copy(q.mesh.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch + .1, Math.PI + this.camYaw, 0, 'YXZ'))); }
      else {
        this.cy = this.cy === undefined ? this.heading : this.cy + Math.atan2(Math.sin(this.heading - this.cy), Math.cos(this.heading - this.cy)) * Math.min(1, dt * 4.5); const a = this.cy + this.camYaw, el = -this.pitch + .12, D = 6.2 + Math.abs(q.speed) * .05, d = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), o = q.mesh.position.clone(); o.y += 1.15;
        let m = Math.max(1.6, P.ray({ x: o.x + d.x * 2.6, y: o.y + d.y * 2.6, z: o.z + d.z * 2.6 }, d, D - 2.6) + 2.4); c.position.copy(o).addScaledVector(d, m); c.position.y = Math.max(c.position.y, this.world.height(c.position.x, c.position.z) + .35); c.lookAt(o);
      }
      this.audio.engine(Math.abs(q.speed), true, q.thr);
    } else {
      this.cy = undefined;
      if (this.fly) { const v = (this.flyV || 22) * (run ? 2.6 : 1), d = this.dir(); this.pos.addScaledVector(d, -fz * v * dt); this.pos.x += fx * k * v * dt; this.pos.z -= fx * s * v * dt; this.pos.y += ((K.Space || 0) - (K.KeyC || 0)) * v * .7 * dt; const W = this.world; this.pos.x = Math.max(3, Math.min(W.w - 3, this.pos.x)); this.pos.z = Math.max(3, Math.min(W.h - 3, this.pos.z)); this.pos.y = Math.max(W.height(this.pos.x, this.pos.z) + 1, Math.min(900, this.pos.y)); }
      else {
        const p = P.pb.translation(), e = p.y + .74, sp = Math.hypot(P.vel.x, P.vel.z); this.pos.x = p.x; this.pos.z = p.z; this.pos.y = Math.abs(e - this.pos.y) > 1.2 ? e : this.pos.y + (e - this.pos.y) * Math.min(1, dt * 16);
        if (P.grounded && sp > .4) { const o = this.bob || 0; this.bob = o + sp * dt * (run ? 1.05 : 1.55); if (Math.floor(this.bob / Math.PI) !== Math.floor(o / Math.PI)) this.audio.foot(run); }
      }
      c.position.copy(this.pos); const w = this.fly ? 0 : Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5); c.position.y += Math.sin((this.bob || 0) * 2) * .035 * w; c.rotation.set(this.pitch, this.yaw, Math.sin(this.bob || 0) * .003 * w, 'YXZ');
    }
    const fov = 68 + (this.car ? Math.min(12, Math.abs(this.car.speed) * .35) : run && !this.fly && Math.hypot(fx, fz) > .1 ? 5 : 0); if (Math.abs(c.fov - fov) > .1) { c.fov += (fov - c.fov) * Math.min(1, dt * 6); c.updateProjectionMatrix(); }
    P.refresh(this.pos.x, this.pos.z); const fd = c.getWorldDirection(this.fd ||= new THREE.Vector3()); this.parked.update(c.position.x, c.position.z, Math.abs(fd.y) > .5 ? null : Math.atan2(-fd.x, -fd.z)); trafficLight(U.time.value); this.lod(c.position.x, c.position.z); this.houses.update(c.position.x, c.position.z); this.ruetli.update(c.position, dt, this.day, this.renderer.toneMappingExposure); this.veg.update(c.position.x, c.position.z); this.veg.frame(c.position);
    this.sun.position.copy(this.ld);
    this.night(dt); this.hud(dt); this.audio.ambient(this.day, dt, Math.hypot(P.vel.x, P.vel.z)); if (P.landed) { this.audio.foot(true); P.landed = 0; }
  }
  night(dt) {
    this.nt = (this.nt || 0) - dt; const n = U.night.value, sp = this.spot; sp.intensity = 0;
    if (this.car && n > .05) { const m = this.car.mesh; sp.intensity = 260 * n; sp.position.copy(new THREE.Vector3(0, .5, 2.2).applyQuaternion(m.quaternion).add(m.position)); sp.target.position.copy(new THREE.Vector3(0, -1.4, 16).applyQuaternion(m.quaternion).add(m.position)); }
    if (this.nt > 0) return; this.nt = .4; if (n < .05) { for (const l of this.pool) l.intensity = 0; return; }
    const p = this.pos, a = this.world.lamps.map(l => [(l[0] - p.x) ** 2 + (l[2] - p.z) ** 2, l]).sort((x, y) => x[0] - y[0]); this.pool.forEach((l, i) => { const q = a[i][1]; l.position.set(q[0] + Math.cos(q[3]) * 1.1, q[1] + 5.9, q[2] + Math.sin(q[3]) * 1.1); l.intensity = 55 * n; });
  }
}
new App().start().catch(e => { console.error(e); $('step').textContent = 'Fehler beim Laden: ' + e.message; });
