// Baeume (nah: 3D-Modelle, fern: Impostoren), Hecken, Gras
import * as THREE from 'three';
import { U, NOISE } from './materials.js';

const SPECIES = ['oak', 'ash', 'aspen', 'pine', 'bush'];
const LEAF_TINT = [[.8, .92, .62], [.9, 1.0, .7], [.42, .82, .34], [.62, .74, .6], [.85, .95, .7]];

const SWAY = ['#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 ip = instanceMatrix[3].xyz; float f = position.y * position.y;
    transformed.x += (sin(uT * 1.1 + ip.x) * .012 + sin(uT * 2.7 + ip.z + position.x * 9.) * .004) * f;
    transformed.z += (cos(uT * .9 + ip.z) * .010 + cos(uT * 3.1 + ip.x + position.z * 9.) * .004) * f; }
  #endif`];

export class Vegetation {
  constructor(world, tex, scene, renderer, q) {
    this.world = world; this.scene = scene; this.q = q; this.tex = tex; this.last = new THREE.Vector3(1e9, 0, 0);
    this.models = SPECIES.map((n, i) => this._model(n, i));
    this._impostors(renderer);
    this._hedges();
    if (q.grass) this._grass();
  }

  _geo(m, leaf) {
    const B = this.world.treeModels.bin; let o = m.o; const al = n => (n + 3) & ~3;
    const p = new Int16Array(B, o, m.v * 3); o += al(m.v * 6);
    const u = new Int16Array(B, o, m.v * 2); o += al(m.v * 4);
    const n = new Int8Array(B, o, m.v * 3); o += al(m.v * 3);
    const i = new Uint32Array(B, o, m.i), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 16000), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(u, v => v / 1024), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
    // schwaechere Geraete: einen Teil der Blaetter weglassen
    const thin = leaf && this.q.trees < 100; g.setIndex(new THREE.BufferAttribute(thin ? i.filter((_, k) => (k / 6 | 0) * 7 % 10 < 5) : i, 1));
    return g;
  }

  _model(name, si) {
    const m = this.world.treeModels.meta[name], cap = this.q.trees;
    const bark = new THREE.MeshStandardMaterial({ map: this.tex['bark_' + m.bark], roughness: .95, color: name === 'pine' ? 0xb0a090 : 0xc8c4b8 });
    const leaf = new THREE.MeshStandardMaterial({ map: this.tex['leaf_' + m.leaf], alphaTest: .42, side: THREE.DoubleSide, roughness: .8, color: new THREE.Color(...LEAF_TINT[si]) });
    const lg = this._geo(m.l, true), bg = this._geo(m.b);
    // Blattnormalen nach aussen richten: weiche, plastische Kronenschattierung
    const P = lg.attributes.position, N = new Float32Array(P.count * 3), c = new THREE.Vector3(0, name === 'pine' ? .35 : .55, 0), v = new THREE.Vector3();
    const col = new Float32Array(P.count * 3); let rad = 0;
    for (let i = 0; i < P.count; i++) rad = Math.max(rad, Math.hypot(P.getX(i), P.getZ(i)));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const rr = Math.hypot(v.x, v.z) / rad, ao = Math.min(1, .38 + .5 * rr + .35 * v.y); col.fill(ao, i * 3, i * 3 + 3);
      if (name === 'pine') c.y = v.y - .12;
      v.sub(c).normalize(); v.y += .25; v.normalize(); N.set([v.x, v.y, v.z], i * 3);
    }
    lg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); leaf.vertexColors = true;
    for (const mt of [bark, leaf]) mt.onBeforeCompile = s => {
      s.uniforms.uT = U.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace(...SWAY);
      if (mt === leaf) { s.uniforms.uSunD = U.sunDir; s.uniforms.uSunC = U.sunCol; s.fragmentShader = 'uniform vec3 uSunD, uSunC;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'vec3 sv = normalize((viewMatrix * vec4(uSunD, 0.)).xyz); float bk = pow(max(dot(normalize(-vViewPosition), sv), 0.), 5.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.2, .5) * uSunC * (bk * .38 + .05) * smoothstep(.5, 1., vColor.r);');   // Normale nicht umklappen, Gegenlicht laesst Blaetter leuchten
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
      }
    };
    const mk = (g, mt) => { const im = new THREE.InstancedMesh(g, mt, cap); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; this.scene.add(im); return im; };
    const lm = mk(lg, leaf);
    return { bark: mk(bg, bark), leaf: lm, lg, bg, leafMat: leaf, barkMat: bark, rad };
  }

  _impostors(renderer) {
    // Jede Art aus vier Richtungen in einen Atlas rendern
    const S = 256, V = 4, rt = new THREE.WebGLRenderTarget(S * V, S * 5, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace });
    const sc = new THREE.Scene(), hemi = new THREE.HemisphereLight(0xffffff, 0x8a9080, 2.0), sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(.4, 1, .5); sc.add(hemi, sun);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, -5, 5), old = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x2c3d18, 0); renderer.clear(); renderer.autoClear = false;
    this.models.forEach((m, i) => {
      const w = m.rad * 1.04; m.hw = w; cam.left = -w; cam.right = w; cam.top = 1.02; cam.bottom = -.02; cam.updateProjectionMatrix();
      const a = new THREE.Mesh(m.bg, m.barkMat), b = new THREE.Mesh(m.lg, m.leafMat); sc.add(a, b);
      for (let v = 0; v < V; v++) { cam.position.set(Math.sin(v * 1.5708), 0, Math.cos(v * 1.5708)); cam.lookAt(0, 0, 0); rt.viewport.set(v * S, i * S, S, S); renderer.setRenderTarget(rt); renderer.render(sc, cam); }
      sc.remove(a, b);
    });
    renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(cc, ca); renderer.toneMapping = old; this.atlas = rt.texture;

    const T = this.world.trees, n = T.length, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const p = new Float32Array(n * 4), c = new Float32Array(n * 3), k = new Float32Array(n * 3);
    T.forEach((t, i) => { p.set([t.x, t.y, t.z, t.h], i * 4); const q = this.tint(t); c.set(q, i * 3); k.set([t.s, t.a, this.models[t.s].hw * t.h * this.wide(t)], i * 3); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(k, 3)); g.instanceCount = n;
    this.near = { value: new THREE.Vector3(0, 0, 0) };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uA = { value: this.atlas }; s.uniforms.uN = this.near;
      s.vertexShader = 'attribute vec4 iP; attribute vec3 iC, iK; uniform vec3 uN; varying vec2 vU; varying vec3 vC; varying float vD;\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 toC = isOrthographic ? normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])) : normalize(cameraPosition - iP.xyz - vec3(0., iP.w * .5, 0.)); vec3 objectNormal = normalize(vec3(toC.x * .45, 1., toC.z * .45));')
        .replace('#include <begin_vertex>', /* glsl */`
          float an = atan(toC.x, toC.z) + iK.y; float vi = mod(floor(an / 1.5708 + .5), 4.);
          vU = vec2((vi + position.x * .5 + .5) / 4., (iK.x + position.y) / 5.); vC = iC;
          float hide = step(distance(iP.xz, uN.xy), uN.z);
          vec3 rt = normalize(vec3(toC.z, 0., -toC.x)); vec3 up = normalize(mix(vec3(0., 1., 0.), cross(toC, rt), smoothstep(.35, .9, toC.y) * .85));
          vD = distance(cameraPosition, iP.xyz);
          vec3 transformed = iP.xyz + (rt * position.x * iK.z + up * position.y * iP.w) * (1. - hide);`);
      s.fragmentShader = 'uniform sampler2D uA; varying vec2 vU; varying vec3 vC; varying float vD;\n' + s.fragmentShader.replace('#include <map_fragment>', /* glsl */`
          vec4 t = texture2D(uA, vU, -.6); if (t.a < mix(.42, .22, smoothstep(80., 500., vD))) discard;
          diffuseColor.rgb = t.rgb / max(t.a, .3) * vC;`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    this.imp = new THREE.Mesh(g, m); this.imp.frustumCulled = false; this.scene.add(this.imp);
    if (this.q.far) {   // auch ferne Baeume werfen Schatten
      const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.uniforms.uA = { value: this.atlas }; s.uniforms.uN = this.near; const vs = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: '' }; m.onBeforeCompile(vs); const pre = vs.vertexShader.slice(0, vs.vertexShader.indexOf('\n') + 1), nb = vs.vertexShader.match(/vec3 toC =[^\n]*/)[0].split(' vec3 objectNormal')[0], bv = vs.vertexShader.match(/float an = atan[\s\S]*?\(1\. - hide\);/)[0]; s.vertexShader = pre + s.vertexShader.replace('#include <begin_vertex>', nb + '\n' + bv); s.fragmentShader = 'uniform sampler2D uA; varying vec2 vU;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (texture2D(uA, vU).a < .35) discard;'); };
      this.imp.customDepthMaterial = dm; this.imp.castShadow = true;
    }
  }

  // Kronenfarbe aus dem Luftbild, relativ zum Durchschnitt
  tint(t) {
    const l = (t.r + t.g + t.b) / 3 || 1, b = Math.max(.72, Math.min(1.3, .62 + l / 190)), w = .55;
    return [b * (1 - w + w * t.r / l * 1.12), b * (1 - w + w * t.g / l * .8), b * (1 - w + w * t.b / l * .8)];
  }
  wide(t) { return t.s === 3 ? .95 : t.s === 4 ? 1 : Math.max(.55, 1.12 - t.h * .013); }

  update(x, z, force) {
    if (!force && (x - this.last.x) ** 2 + (z - this.last.z) ** 2 < 9) return;
    this.last.set(x, 0, z);
    const R = this.q.treeR, a = this.world.treesNear(x, z, R).sort((p, q) => p.d - q.d), n = Math.min(a.length, this.q.trees);
    this.near.value.set(x, z, a.length > n ? Math.sqrt(a[n].d) - .001 : R);
    const cnt = [0, 0, 0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const t = a[i], m = this.models[t.s], w = t.h * this.wide(t), k = cnt[t.s]++;
      M.compose(new THREE.Vector3(t.x, t.y, t.z), Q.setFromAxisAngle(Y, t.a), new THREE.Vector3(w, t.h, w));
      m.bark.setMatrixAt(k, M); m.leaf.setMatrixAt(k, M); m.leaf.setColorAt(k, c.setRGB(...this.tint(t)));
    }
    this.models.forEach((m, i) => { m.bark.count = m.leaf.count = cnt[i]; m.bark.instanceMatrix.needsUpdate = m.leaf.instanceMatrix.needsUpdate = true; if (m.leaf.instanceColor) m.leaf.instanceColor.needsUpdate = true; });
  }

  _hedges() {
    // Laubquader mit Blatttextur aussen und dunklem Kern
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).translate(0, .5, 0), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.sin(x * 19 + z * 31 + y * 23) * .06; P.setXYZ(i, x * (1 + r), y * (1 + r * .7), z * (1 + r));
      const v = new THREE.Vector3(x * 1.2, y * .9 + .1, z * 1.2).normalize(); N.setXYZ(i, v.x, v.y, v.z);
    }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.1 + (i / 16 | 0) * .37, uv.getY(i) * 1.1 + (i / 16 | 0) * .21);
    // dichtes Laub: viele zufaellig gedrehte Zweige auf einer kachelbaren Flaeche
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const cx = cv.getContext('2d'); let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 95; k++) { const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.283, s = 95 + rnd() * 60; cx.filter = `brightness(${.55 + .6 * k / 95})`; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (x + ox < -160 || x + ox > 672 || y + oy < -160 || y + oy > 672) continue; cx.save(); cx.translate(x + ox, y + oy); cx.rotate(a); cx.drawImage(this.tex.leaf_ash.image, -s / 2, -s / 2, s, s); cx.restore(); } }
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = this.tex.leaf_ash.anisotropy;
    const mo = new THREE.MeshStandardMaterial({ map, alphaTest: .3, side: THREE.DoubleSide, roughness: .85 }), mi = new THREE.MeshStandardMaterial({ color: 0x18230f, roughness: 1 });
    mi.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (instanceMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .7 + 5. * pow(vn(vW.xz * 11. + vW.y * 13.) * .6 + vn(vW.zy * 23. + vW.x * 9.) * .4, 2.);'); };
    // nach Kacheln gruppieren, damit ausserhalb des Blickfelds nichts gezeichnet wird
    const cells = new Map(); for (const h of this.world.hedges) { const k = (h.x >> 7) + ',' + (h.z >> 7); (cells.get(k) || cells.set(k, []).get(k)).push(h); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); this.hedgeCells = [];
    for (const l of cells.values()) {
      const o = new THREE.InstancedMesh(g, mo, l.length), i = new THREE.InstancedMesh(g, mi, l.length);
      l.forEach((h, j) => {
        const s = Math.abs(Math.sin(h.x * 91.7 + h.z * 37.3) * 4375.85) % 1, w = 1.45 + s * .3; Q.setFromAxisAngle(Y, s * .5);
        M.compose(new THREE.Vector3(h.x, h.y - .1, h.z), Q, new THREE.Vector3(w, h.h * .98 + .1, w)); o.setMatrixAt(j, M);
        M.compose(new THREE.Vector3(h.x, h.y - .1, h.z), Q, new THREE.Vector3(w * .93, h.h * .94 + .1, w * .93)); i.setMatrixAt(j, M);
        const t = this.tint(h); o.setColorAt(j, c.setRGB(t[0] * .95, t[1], t[2] * .8)); i.setColorAt(j, c.setRGB(t[0] * 1.3, t[1] * 1.5, t[2]));
      });
      for (const m of [o, i]) { m.computeBoundingSphere(); m.receiveShadow = true; this.scene.add(m); } i.castShadow = true;
      this.hedgeCells.push([l[0].x, l[0].z, o]);
    }
  }

  _grass() {
    const W = this.world, n = this.q.grass, side = Math.floor(Math.sqrt(n)), cell = this.q.grassR * 2 / side;
    // Buschel aus gebogenen Halmen
    const v = [], idx = [], B = 7;
    for (let b = 0; b < B; b++) {
      const a = b * 2.4, r = .02 + (b % 3) * .05, x = Math.cos(a * 1.7) * r * 1.4, z = Math.sin(a * 1.7) * r * 1.4, w = .007, h = .6 + (b * 37 % 10) / 25, dx = Math.cos(a), dz = Math.sin(a), o = v.length / 3;
      for (const [t, k] of [[0, 1], [.5, .8], [1, 0]]) { const bend = t * t * .09; v.push(x + dz * w * k + dx * bend, t * h, z - dx * w * k + dz * bend, x - dz * w * k + dx * bend, t * h, z + dx * w * k + dz * bend); }
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    const c = new Float32Array(side * side * 2); for (let i = 0; i < side * side; i++) c.set([i % side, (i / side) | 0], i * 2);
    g.setAttribute('iG', new THREE.InstancedBufferAttribute(c, 2)); g.instanceCount = side * side;
    const ht = new THREE.DataTexture(W.H, W.nx, W.nz, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); this.gU = { value: new THREE.Vector3() };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uH: { value: ht }, uO: { value: this.tex.overview }, uM: { value: this.tex.mask }, uC: this.gU, uT: U.time });
      s.vertexShader = `attribute vec2 iG; uniform highp sampler2D uH; uniform sampler2D uO, uM; uniform vec3 uC; uniform float uT; varying vec3 vC;\n${NOISE}
        float hAt(vec2 p){ p *= .5; ivec2 i = ivec2(floor(p)); vec2 f = fract(p);
          return mix(mix(texelFetch(uH, i, 0).r, texelFetch(uH, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(uH, i + ivec2(0,1), 0).r, texelFetch(uH, i + ivec2(1,1), 0).r, f.x), f.y); }\n` + s.vertexShader.replace('#include <begin_vertex>', /* glsl */`
          float cs = ${cell.toFixed(5)}, sd = ${side}.; vec2 base = floor(uC.xz / cs); vec2 gi = base + mod(iG - base, sd) - sd * .5; gi += step(gi, base - sd * .5) * 0.;
          float r1 = h21(gi * .137), r2 = h21(gi * .271 + 3.); vec2 wp = (gi + vec2(r1, r2)) * cs; vec2 uv0 = wp / vec2(${W.w}., ${W.h}.);
          vec3 oc = texture2D(uO, uv0).rgb; vec4 mk = texture2D(uM, uv0);
          float gr = smoothstep(.04, .13, (oc.g - max(oc.r, oc.b)) / (oc.g + .004)) * (1. - smoothstep(.1, .3, mk.g + mk.b)) * (1. - smoothstep(.3, .6, mk.r));
          float d = distance(wp, uC.xz), fd = 1. - smoothstep(${(this.q.grassR * .55).toFixed(1)}, ${(this.q.grassR * .98).toFixed(1)}, d);
          float hh = (.085 + .16 * vn(wp * .5) * r1) * step(.35, gr) * fd; float an = r2 * 6.28, ca = cos(an), sa = sin(an);
          vec3 q = position; q.xz = mat2(ca, sa, -sa, ca) * q.xz * (.8 + hh * 3.); float wv = q.y * q.y * (sin(uT * 1.6 + wp.x * .7 + wp.y * .4) * .05 + sin(uT * 4. + r1 * 9.) * .015);
          vec3 transformed = vec3(wp.x + q.x * step(.001, hh) + wv, hAt(wp) - .01 + q.y * hh, wp.y + q.z * step(.001, hh) + wv * .5);
          oc = mix(oc, vec3(.055, .08, .026), .85 * (1. - smoothstep(.012, .06, dot(oc, vec3(.3, .59, .11))))); vC = oc * mix(.72, 1.55, position.y) * (.85 + .3 * r1) * vec3(1.02, 1., .85); if (r2 > .988 && position.y > .55 && hh > .12) vC = r1 > .5 ? vec3(.75, .5, .02) : vec3(.7);`);
      s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vC;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.scene.add(this.grass);
  }

  frame(cam) {
    if (this.grass) { this.gU.value.copy(cam); this.grass.visible = cam.y - this.world.height(cam.x, cam.z) < 25; }
    for (const h of this.hedgeCells) h[2].visible = (h[0] - cam.x) ** 2 + (h[1] - cam.z) ** 2 < 260 ** 2;
  }
}
