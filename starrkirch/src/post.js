// Bildnachbearbeitung: HDR mit MSAA, Umgebungsverdeckung (AO), Lichthof, Sonnenstrahlen, Luftperspektive, Farbabstimmung
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }';
const DEPTH = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uPI; uniform vec2 uNF;
float linZ(float d){ float z = d * 2. - 1.; return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
vec3 vpos(vec2 uv){ vec2 sz = vec2(textureSize(tDepth, 0)); uv = (floor(uv * sz) + .5) / sz; float d = textureLod(tDepth, uv, 0.).r; vec4 p = uPI * vec4(uv * 2. - 1., d * 2. - 1., 1.); return p.xyz / p.w; }
`;

export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.ao2 = this.ao.clone();
    this.ray = new THREE.WebGLRenderTarget(4, 4, o); this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    const dU = () => ({ tDepth: { value: this.main.depthTexture }, uPI: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2() } });
    const mk = (fs, u, x = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, ...x }); return m; };
    this.mAO = mk(DEPTH + /* glsl */`
      uniform vec2 uPx; uniform mat4 uP;
      void main(){
        float d = textureLod(tDepth, vUv, 0.).r; float z = linZ(d); if (d >= 1. || z > 170.) { gl_FragColor = vec4(1.); return; }
        vec3 p = vpos(vUv), r = vpos(vUv + vec2(uPx.x, 0.)), l = vpos(vUv - vec2(uPx.x, 0.)), t = vpos(vUv + vec2(0., uPx.y)), b = vpos(vUv - vec2(0., uPx.y));
        vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b, n = normalize(cross(dx, dy));
        ivec2 bi = ivec2(gl_FragCoord.xy) & 3; float ig = fract(float((bi.x * 5 + bi.y * 7 + bi.x * bi.y * 3) & 15) / 16. + .03), sum = 0.;
        // zwei Radien: Fugen und Kanten sowie grosse Hohlraeume
        for (int k = 0; k < 2; k++) { float R = k == 0 ? .45 : 2.2, pr = min(R * uP[1][1] * .5 / z, .22); float s = 0.;
          for (int i = 0; i < ${q.ao}; i++) { float a = (float(i) + ig) * 2.39996 + float(k), f = sqrt((float(i) + .5 + ig * .5) / float(${q.ao}));
            vec2 su = vUv + vec2(cos(a) * uP[0][0] / uP[1][1], sin(a)) * f * pr; if (su.x < 0. || su.y < 0. || su.x > 1. || su.y > 1.) continue; vec3 v = vpos(su) - p; float vv = dot(v, v), vn = dot(v, n) - .008 * z * .12 - .012; s += max(0., vn) / (vv + .02 * R) * R * (1. - smoothstep(0., R * R * 3., vv)); }
          sum += s / float(${q.ao}) * (k == 0 ? .8 : 1.15); }
        float ao = 1. / (1. + sum * 1.5); gl_FragColor = vec4(mix(ao, 1., smoothstep(90., 170., z)));
      }`, { ...dU(), uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Matrix4() } });
    this.mBlur = mk(DEPTH + /* glsl */`
      uniform sampler2D tA; uniform vec2 uD;
      void main(){ float z = linZ(textureLod(tDepth, vUv, 0.).r), s = 0., w = 0.;
        for (int i = -3; i <= 3; i++) { vec2 q = vUv + uD * float(i); float k = exp(-float(i * i) * .1) * exp(-abs(linZ(textureLod(tDepth, q, 0.).r) - z) / (.02 * z + .04)); s += texture2D(tA, q).r * k; w += k; }
        gl_FragColor = vec4(s / w); }`, { ...dU(), tA: { value: null }, uD: { value: new THREE.Vector2() } });
    this.mDown = mk(/* glsl */`uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst;
      vec3 S(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * uPx).rgb, vec3(60.)); return uFirst > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .25) : c; }
      void main(){ vec3 c = S(vec2(0.)) * .125 + (S(vec2(-2., 2.)) + S(vec2(2., 2.)) + S(vec2(-2., -2.)) + S(vec2(2., -2.))) * .03125 + (S(vec2(0., 2.)) + S(vec2(-2., 0.)) + S(vec2(2., 0.)) + S(vec2(0., -2.))) * .0625 + (S(vec2(-1., 1.)) + S(vec2(1., 1.)) + S(vec2(-1., -1.)) + S(vec2(1., -1.))) * .125; gl_FragColor = vec4(max(c, 0.), 1.); }`, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = mk(/* glsl */`uniform sampler2D tA; uniform vec2 uPx;
      vec3 S(float x, float y){ return texture2D(tA, vUv + vec2(x, y) * uPx).rgb; }
      void main(){ gl_FragColor = vec4((S(0., 0.) * 4. + (S(-1., 0.) + S(1., 0.) + S(0., 1.) + S(0., -1.)) * 2. + S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.)) / 16., 1.); }`, { tA: { value: null }, uPx: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ad = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    // Augenanpassung: mittlere Helligkeit, zeitlich geglaettet
    this.mAd = mk(/* glsl */`uniform sampler2D tA, tP; uniform float uK; void main(){ float s = 0., w = 0.; for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) { vec2 q = (vec2(x, y) + .5) / 8.; float k = 1.2 - length(q - .5); s += log(max(dot(texture2D(tA, q).rgb, vec3(.3, .59, .11)), 1e-3)) * k; w += k; } gl_FragColor = vec4(mix(texture2D(tP, vec2(.5)).r, exp(s / w), uK)); }`, { tA: { value: this.mips[5].texture }, tP: { value: null }, uK: { value: 1 } });
    this.mRay = mk(/* glsl */`uniform sampler2D tDepth; uniform vec2 uSun; uniform float uAsp;
      void main(){ vec2 d = (uSun - vUv) / 28.; float ig = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., w = 1.; vec2 q = vUv + d * ig;
        for (int i = 0; i < 28; i++) { vec2 e = (q - uSun) * vec2(uAsp, 1.); s += step(1., textureLod(tDepth, q, 0.).r) * exp(-dot(e, e) * 5.) * w; w *= .965; q += d; }
        gl_FragColor = vec4(s / 28.); }`, { tDepth: { value: this.main.depthTexture }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
    this.mOut = mk(DEPTH + /* glsl */`
      uniform sampler2D tC, tAO, tB, tR, tE; uniform vec2 uPx; uniform vec3 uSunV, uSunC; uniform float uRay, uAOon, uT, uDay;
      void main(){
        vec3 c = texture2D(tC, vUv).rgb; float d = textureLod(tDepth, vUv, 0.).r, z = linZ(d);
        // leicht nachschaerfen, gegen Ueberschwinger begrenzt
        vec3 a = texture2D(tC, vUv + vec2(uPx.x, 0.)).rgb, b = texture2D(tC, vUv - vec2(uPx.x, 0.)).rgb, e = texture2D(tC, vUv + vec2(0., uPx.y)).rgb, f = texture2D(tC, vUv - vec2(0., uPx.y)).rgb;
        c = clamp(c + (c * 4. - a - b - e - f) * .11, min(c, min(min(a, b), min(e, f))), max(c, max(max(a, b), max(e, f))));
        if (uAOon > .5) { float ao = texture2D(tAO, vUv).r, l = dot(c, vec3(.3, .59, .11)); ao = mix(ao, 1., smoothstep(1., 4., l) * .6); c *= mix(vec3(ao), vec3(1.), (1. - ao) * c / (c + .6)); }
        // Dunst: Fernes wird heller, gegen die Sonne waermer
        vec4 vp = uPI * vec4(vUv * 2. - 1., 1., 1.); float cs = max(dot(normalize(vp.xyz), uSunV), 0.);
        if (d < 1.) c += uSunC * (1. - exp(-z * .00022)) * (.015 + .16 * pow(cs, 6.));
        c += uSunC * texture2D(tR, vUv).r * uRay;
        c = mix(c, texture2D(tB, vUv).rgb / 3., mix(.05, .035, uDay));
        float av = texture2D(tE, vec2(.5)).r; c *= mix(1., clamp(pow(.42 / max(av, .01), .6), .85, 2.3), uDay);
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * .42;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(.2126, .7152, .0722)); float sat = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b));
        g = mix(vec3(l), g, 1.07 - .16 * sat);
        g = mix(g * vec3(.965, .99, 1.05), g * vec3(1.03, 1.005, .96), smoothstep(.02, .5, l));
        gl_FragColor.rgb = max(g, 0.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + uT, vec2(.06711056, .00583715)))) - .5) * .009;
      }`, { ...dU(), tC: { value: this.main.texture }, tAO: { value: this.ao.texture }, tB: { value: this.mips[0].texture }, tR: { value: this.ray.texture }, tE: { value: null }, uPx: { value: new THREE.Vector2() }, uSunV: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uRay: { value: 0 }, uAOon: { value: q.ao ? 1 : 0 }, uT: { value: 0 }, uDay: { value: 1 } });
    this.fs = new FullScreenQuad();
  }
  size() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()); if (this.w === s.x && this.h === s.y) return; this.w = s.x; this.h = s.y;
    this.main.setSize(s.x, s.y); const h = k => [Math.max(2, Math.ceil(s.x / k)), Math.max(2, Math.ceil(s.y / k))];
    this.ao.setSize(...h(this.q.aoFull ? 1 : 2)); this.ao2.setSize(...h(this.q.aoFull ? 1 : 2)); this.ray.setSize(...h(4)); this.mips.forEach((m, i) => m.setSize(...h(2 << i)));
  }
  pass(m, rt) { this.fs.material = m; this.r.setRenderTarget(rt); this.fs.render(this.r); }
  render(scene, cam, sunDir, sunCol, day, t, dt = 1) {
    const r = this.r, ac = r.autoClear; this.size(); r.setRenderTarget(this.main); r.render(scene, cam); r.autoClear = false;
    for (const m of [this.mAO, this.mBlur, this.mOut]) { m.uniforms.uPI.value.copy(cam.projectionMatrixInverse); m.uniforms.uNF.value.set(cam.near, cam.far); }
    if (this.q.ao) {
      const u = this.mAO.uniforms; u.uP.value.copy(cam.projectionMatrix); u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); this.pass(this.mAO, this.ao);
      const b = this.mBlur.uniforms; b.tA.value = this.ao.texture; b.uD.value.set(1 / this.ao.width, 0); this.pass(this.mBlur, this.ao2); b.tA.value = this.ao2.texture; b.uD.value.set(0, 1 / this.ao.height); this.pass(this.mBlur, this.ao);
    }
    let src = this.main; this.mips.forEach((m, i) => { const u = this.mDown.uniforms; u.tA.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; this.pass(this.mDown, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const u = this.mUp.uniforms, m = this.mips[i]; u.tA.value = m.texture; u.uPx.value.set(1 / m.width, 1 / m.height); this.pass(this.mUp, this.mips[i - 1]); }
    const au = this.mAd.uniforms; au.tP.value = this.ad[0].texture; au.uK.value = this.first ? 1 - Math.exp(-dt * 1.6) : 1; this.first = 1; this.pass(this.mAd, this.ad[1]); this.ad.reverse(); this.mOut.uniforms.tE.value = this.ad[0].texture;
    const o = this.mOut.uniforms, v = sunDir.clone().transformDirection(cam.matrixWorldInverse), p = sunDir.clone().multiplyScalar(1000).add(cam.position).project(cam), k = v.z < 0 && this.q.rays ? THREE.MathUtils.smoothstep(-v.z, .1, .5) : 0;
    if (k > 0) { this.mRay.uniforms.uSun.value.set(p.x * .5 + .5, p.y * .5 + .5); this.mRay.uniforms.uAsp.value = cam.aspect; this.pass(this.mRay, this.ray); }
    o.uRay.value = k * .11; o.uSunV.value.copy(v); o.uSunC.value.copy(sunCol); o.uPx.value.set(1 / this.w, 1 / this.h); o.uT.value = t % 1 * 97 | 0; o.uDay.value = day; this.pass(this.mOut, null); r.autoClear = ac;
  }
}
