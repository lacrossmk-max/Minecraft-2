// Materialien: Boden (Luftbild + Nahdetail), Dach, Fassade, Wasser
import * as THREE from 'three';
import { lookTexture } from './fotohaus.js';

export const U = { time: { value: 0 }, night: { value: 0 }, balc: { value: 150 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, sky: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };   // gemeinsame Uniforms

export const NOISE = /* glsl */`
float h21(vec2 p){ uvec2 q = floatBitsToUint(p + 1.5); q = q * 1664525u + 1013904223u; q.x += q.y * 1664525u; q.y += q.x * 1664525u; q ^= q >> 16u; q.x += q.y * 1664525u; return float((q.x ^ (q.x >> 16u)) & 0xffffffu) / 16777216.; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.)*.25 + vn(p*4.1+3.)*.125 + vn(p*8.3)*.0625; }
`;

// Oberflaechenrelief aus einer Hoehe in Metern
export const BUMP = /* glsl */`
vec3 bump(vec3 n, vec3 p, float h, float k){ vec3 a = dFdx(p), b = dFdy(p); vec3 r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k; float l = abs(det); float m = length(g) / max(l, 1e-9); g *= m > 1.4 ? 1.4 / m : 1.; return normalize(l * n - g); }
`;
// Einfache Himmels- und Horizontspiegelung fuer Glas und Wasser
export const REFL = /* glsl */`
uniform vec3 uSky, uHor, uSunD, uSunC;
vec3 skyRefl(vec3 r){ float az = atan(r.z, r.x); float hz = .05 + .13 * vn(vec2(az * 5., 1.)) + .05 * vn(vec2(az * 23., 4.));
  vec3 s = mix(uHor, uSky, pow(clamp(r.y, 0., 1.), .55)); s *= .85 + .5 * smoothstep(.45, .7, fbm(r.xz / (abs(r.y) + .25) * 1.6));
  return mix(uHor * vec3(.16, .19, .12), s, smoothstep(hz - .015, hz + .015, r.y)) + uSunC * pow(max(dot(r, uSunD), 0.), 900.) * 6.; }
`;
const RU = s => { s.uniforms.uSky = U.sky; s.uniforms.uHor = U.hor; s.uniforms.uSunD = U.sunDir; s.uniforms.uSunC = U.sunCol; };

const WPOS_V = ['#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;'];

export function groundMaterial(map, tex, world, hole) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }); if (hole) m.defines = { ...m.defines, HOLE: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tD: { value: tex.dirt }, tS: { value: tex.stones }, tM: { value: tex.mask }, uSize: { value: new THREE.Vector2(world.w, world.h) } });
    s.vertexShader = 'varying vec3 vW; varying vec3 vG;\n' + s.vertexShader.replace(...WPOS_V).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vG = objectNormal;');
    s.fragmentShader = 'varying vec3 vW; varying vec3 vG; uniform sampler2D tG, tD, tM, tS; uniform vec2 uSize; vec2 gN; float gR;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        #ifdef HOLE
          { vec2 q = vW.xz - vec2(903.03, 633.09); float ha = q.x * .9186 - q.y * .395, hd = q.x * .395 + q.y * .9186; if (ha > -11.15 && ha < 12.55 && hd > .12 && hd < (ha < 0. ? 8. : 10.95)) discard; }
        #endif
        vec3 o = texture2D(map, vMapUv).rgb; gN = vec2(0.);
        o = max(o + (o - texture2D(map, vMapUv, 1.6).rgb) * .7, o * .45);      // Luftbild nachschaerfen
        vec4 mk = texture2D(tM, vW.xz / uSize);
        float dist = length(vW - cameraPosition);
        float nearK = 1. - smoothstep(12., 90., dist);
        float midK = 1. - smoothstep(80., 420., dist);
        float n1 = fbm(vW.xz * .35), n2 = fbm(vW.xz * 2.3);
        // Laubboden unter Baeumen: das Luftbild zeigt dort nur die Kronen von oben
        vec3 dirt = texture2D(tD, vW.xz * .31).rgb;
        vec3 floorC = mix(dirt * vec3(1.1, 1.12, .9), vec3(.075, .085, .03) * (.6 + n2), smoothstep(.35, .62, n1));
        float under = smoothstep(.25, .75, mk.r) * (1. - mk.g) * (1. - .85 * smoothstep(70., 190., dist));
        o = mix(o, floorC, under * .92);
        // im Luftbild eingebrannte Schlagschatten aufhellen (Schatten kommen aus der Echtzeitsonne)
        vec3 av = texture2D(map, vMapUv, 5.).rgb; float avG = smoothstep(.035, .13, (av.g - max(av.r, av.b)) / (av.g + .004));   // Umgebung gruen oder befestigt?
        float sat = (max(o.r, max(o.g, o.b)) - min(o.r, min(o.g, o.b))) / (max(o.r, max(o.g, o.b)) + .01);
        mk.g = max(mk.g, (1. - avG) * (1. - mk.r) * (1. - mk.b) * (1. - smoothstep(.22, .45, sat)) * midK);      // auch Plaetze und Einfahrten sind Belag
        float lum = dot(o, vec3(.3, .59, .11)), la = max(dot(av, vec3(.3, .59, .11)), .1), shd = max(1. - smoothstep(.012, .11, lum), 1. - smoothstep(.4, .95, lum / la));
        o = mix(o, vec3(lum), mk.g * .35);
        o = mix(o, vec3(.155, .155, .158) * (.85 + .3 * n1), shd * mk.g * .88);
        o = mix(o, mix(vec3(.15), vec3(.055, .078, .026), avG) * (.7 + .6 * n1), (1. - smoothstep(.008, .045, lum)) * (1. - mk.g) * (1. - mk.r) * .65);
        // Nahdetail: Struktur je nach Untergrund, Farbe bleibt die des Luftbilds
        vec3 og = mix(o, av, .5); float gr = smoothstep(.02, .13, (og.g - max(og.r, og.b)) / (og.g + .004)) * (1. - mk.g);
        float clo = 1. - smoothstep(10., 42., dist);
        // ausgefranster statt verschwommener Rand zwischen Gras und Belag
        gr = mix(gr, smoothstep(.36, .62, gr + (h21(floor(vW.xz * 45.)) * .4 + vn(vW.xz * 7.) * .6 - .5) * .75), nearK);
        // in der Naehe traegt das unscharfe Luftbild nur noch den Farbton bei
        { float lo_ = clamp(dot(o, vec3(.3, .59, .11)), .03, .3), pl_ = clamp(dot(av, vec3(.3, .59, .11)) / .2, .6, 1.4); vec3 as_ = vec3(.15, .149, .147) * pl_ * (.82 + .36 * n1); as_ = mix(as_, vec3(dot(o, vec3(.333))) * vec3(1.02, 1., .97), .35);
          vec3 gs_ = mix(vec3(.062, .092, .026), vec3(.13, .125, .05), smoothstep(.42, .75, fbm(vW.xz * .8 + 5.)) * .55) * (.72 + lo_ * 2.2); gs_ = mix(gs_, o, .3); o = mix(o, mix(as_, gs_, gr), clo * .85 * (1. - under) * (1. - mk.b * .7)); }
        vec2 gu = vW.xz * .55, gv = mat2(.8, .6, -.6, .8) * vW.xz * .23; vec3 gt = mix(texture2D(tG, gu).rgb, texture2D(tG, gv).rgb, .42); float gl = dot(gt, vec3(.333)) / .052;
        o *= mix(1., clamp(mix(1., gl, .8), .35, 1.9), gr * nearK * (1. - under));
        o *= mix(1., .78 + .5 * n1, gr * midK * .6);
        // Asphalt: Koernung und feine Risse
        vec4 s1 = texture2D(tS, vW.xz * 1.35), s2 = texture2D(tS, mat2(.8, .6, -.6, .8) * vW.xz * .47);
        float grain = clamp((s1.r * .7 + s2.r * .3) * 1.7 - .5, 0., 1.6);
        float hard = mk.g * (1. - gr);
        float hk = hard * (1. - smoothstep(9., 48., dist)); { float moss = smoothstep(.55, .75, fbm(vW.xz * 1.7 + 9.)) * smoothstep(.05, .4, avG + .15) * clo * hard; o = mix(o, o * vec3(.55, .68, .36), moss * .7); float wet = smoothstep(.62, .78, n1) * hard * clo; o *= 1. - .22 * wet; }
        float chip = smoothstep(.62, .95, s1.r); o *= mix(1., (.5 + .8 * pow(grain, 1.3)) * (.82 + .36 * texture2D(tS, vW.xz * 4.1).r), hk); o += vec3(.09, .088, .083) * chip * s1.a * hk;
        // Haarrisse und Flickstellen
        vec2 cq = vW.xz * .42 + n2 * .5; float cr = abs(vn(cq) - .5) + abs(vn(cq * 2.1 + 5.) - .5) * .35; o *= 1. - .42 * hk * (1. - smoothstep(.004, .017, cr)) * smoothstep(.42, .58, n1);
        gN += ((s1.gb - .502) * 2. + (s2.gb - .502) * .9) * hk;
        float gk = nearK * (1. - mk.g), ge = 1. / 512.; if (gk > .01) { vec2 du = vW.xz * .31; vec2 gg = vec2(dot(texture2D(tG, gu + vec2(ge * 2., 0.)).rgb - texture2D(tG, gu - vec2(ge * 2., 0.)).rgb, vec3(1.)), dot(texture2D(tG, gu + vec2(0., ge * 2.)).rgb - texture2D(tG, gu - vec2(0., ge * 2.)).rgb, vec3(1.))) * 2.2 * gr * (1. - under);
          gg += vec2(dot(texture2D(tD, du + vec2(ge * 2., 0.)).rgb - texture2D(tD, du - vec2(ge * 2., 0.)).rgb, vec3(1.)), dot(texture2D(tD, du + vec2(0., ge * 2.)).rgb - texture2D(tD, du - vec2(0., ge * 2.)).rgb, vec3(1.))) * 2. * under; gN += gg * gk; }
        gR = mix(1., .8 - .16 * s1.a, mk.g * (1. - gr));
        o *= mix(1., .93 + .16 * n2, hard * midK);
        o *= mix(1., .65 + .8 * h21(floor(vW.xz * 22.)), mk.b * (1. - smoothstep(6., 40., dist)) * .7);
        gN += (texture2D(tS, vW.xz * .33).gb - .502) * 2.6 * mk.b * (1. - smoothstep(10., 50., dist));
        // Boeschungen und Stuetzmauern: dort ist das Luftbild verschmiert
        float steep = (1. - smoothstep(.72, .92, normalize(vG).y)) * (1. - under) * midK;
        vec2 sq = vec2(abs(vG.x) > abs(vG.z) ? vW.z : vW.x, vW.y);
        vec3 stoneC = vec3(.27, .255, .23) * (.7 + .5 * fbm(sq * vec2(1.6, 3.2))) * (.86 + .28 * h21(floor(sq * 60.)));
        o = mix(o, mix(stoneC, texture2D(tG, sq * .55).rgb * vec3(1.3, 1.35, 1.1), clamp(gr + smoothstep(.45, .6, n1) * .6, 0., 1.)), steep * .9);
        diffuseColor.rgb *= o;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}

export function roofMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .85, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW; flat varying vec3 vN2; attribute vec2 aKind; flat varying vec2 vK;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = transformed; vN2 = normal; vK = aKind;');
    s.fragmentShader = 'varying vec3 vW; flat varying vec3 vN2; flat varying vec2 vK; float gH;\n' + NOISE + BUMP + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        vec3 o = texture2D(map, vMapUv).rgb;
        float dist = length(vW - cameraPosition);
        float slope = 1. - vN2.y; { vec3 ob = texture2D(map, vMapUv, 3.6).rgb; float lb = dot(ob, vec3(.333)), lo = dot(o, vec3(.333)); o = mix(o, ob * clamp(lo / lb, .82, 1.2), 1. - smoothstep(40., 160., dist)); if (o.g > o.r * 1.02) o = mix(o, vec3(.17, .105, .075) * (.6 + lb * 2.), .75 * (1. - smoothstep(60., 220., dist)) * step(.035, slope)); }
        gH = 0.;
        if (slope > .035) {
          // Ziegelreihen quer zur Falllinie
          vec2 dn = normalize(vN2.xz + 1e-5); float dw = dot(vW.xz, dn) / max(vN2.y, .3), al = dot(vW.xz, vec2(-dn.y, dn.x));
          float row = dw / .34, ri = floor(row), rf = fract(row);
          float cf = fract(al / .24 + mod(ri, 2.) * .5), cid = h21(vec2(ri, floor(al / .24 + mod(ri, 2.) * .5)));
          float k = 1. - smoothstep(14., 70., dist);
          float sh = mix(1., .62 + .38 * smoothstep(0., .28, 1. - rf), 1.) * (.86 + .14 * sin(cf * 3.1416));
          float g2 = vn(vW.xz * 31. + vW.y * 17.), g3 = vn(vec2(al, dw) * 120.); o *= mix(1., sh * (.62 + .62 * cid) * (.82 + .36 * g3) * 1.12, k);
          float li = smoothstep(.6, .72, g2) * smoothstep(.42, .7, vn(vW.xz * 1.9 + 3.)) * k; o = mix(o, mix(vec3(.3, .3, .23), vec3(.36, .26, .05), step(.72, h21(vec2(ri, 3.)))), li * .6);
          o *= 1. - .3 * smoothstep(.5, .8, vn(vec2(al * 3.1, dw * .22))) * (1. - smoothstep(60., 160., dist)); o = mix(o, vec3(.05, .075, .02), smoothstep(.55, .75, vn(vec2(al * 6., dw * 2.))) * smoothstep(.0, .3, rf - .62) * .55 * k);
          float fw = fwidth(dw / .34); gH = ((1. - rf) * .03 * (1. - smoothstep(.0, .12 + fw, rf - .88 + fw)) + .022 * abs(sin(cf * 3.1416)) + .009 * cid + .0022 * g3 + .003 * li) * (1. - smoothstep(10., 45., dist)) * (1. - smoothstep(.12, .4, max(fw, fwidth(al / .24))));
        } else o *= mix(1., .78 + .44 * h21(floor(vW.xz * 26.)), (1. - smoothstep(5., 40., dist)) * .7);
        if (!gl_FrontFacing) o = vec3(.21, .14, .085) * (.75 + .4 * vn(vec2(dot(vW.xz, vec2(7.)), 1.)));  // Dachuntersicht: Holz
        diffuseColor.rgb *= o;`)
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, gH, 1.);');
  };
  m.customProgramCacheKey = () => 'roof';
  return m;
}

// Fassadenfarben; Reihenfolge und Haeufigkeit siehe PAL im Shader
let look;
export function wallMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = U.night; s.uniforms.uBalc = U.balc; s.uniforms.uLook = { value: look ||= lookTexture() }; RU(s);
    s.vertexShader = 'attribute vec4 aWall; attribute vec2 aKind; flat varying vec3 vN2; varying vec2 vA; flat varying vec2 vB; flat varying vec2 vK; varying vec3 vW;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aWall.xy; vB = aWall.zw; vK = aKind; vW = transformed; vN2 = normal;');
    s.fragmentShader = /* glsl */`
      flat varying vec3 vN2; varying vec2 vA; flat varying vec2 vB; flat varying vec2 vK; varying vec3 vW; uniform float uNight, uBalc; uniform sampler2D uLook;
      ${NOISE}${BUMP}${REFL}
      float gRough, gH; vec3 gEmis, gRefl;
      vec3 srgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
      vec3 plaster(float s){
        float r = fract(s * 7.31);
        if (r < .30) return srgb(236., 233., 224.);
        if (r < .46) return srgb(243., 239., 228.);
        if (r < .60) return srgb(232., 219., 190.);
        if (r < .70) return srgb(214., 211., 203.);
        if (r < .78) return srgb(233., 208., 158.);
        if (r < .85) return srgb(226., 192., 166.);
        if (r < .91) return srgb(196., 200., 200.);
        if (r < .96) return srgb(188., 150., 122.);
        return srgb(158., 170., 150.);
      }
      // weiche Rechteckmaske; e = Kantenbreite in Metern (Antialiasing)
      float box(vec2 p, vec2 a, vec2 b, vec2 e){ vec2 q = smoothstep(a - e, a + e, p) * (1. - smoothstep(b - e, b + e, p)); return q.x * q.y; }
      // Zimmer hinter der Scheibe: Strahl gegen Boden, Decke und Waende
      vec3 room3(vec2 o, vec3 d, float w, float id, out float lamp){
        vec3 q = vec3(o.x + w * .5, o.y, 0.); vec3 iv = 1. / (abs(d) + 1e-4) * sign(d + 1e-6);
        float tx = ((d.x > 0. ? w : 0.) - q.x) * iv.x, ty = ((d.y > 0. ? 2.55 : 0.) - q.y) * iv.y, dp = 3. + 1.6 * id, tz = dp * iv.z, t = min(tx, min(ty, tz)); vec3 h = q + d * t;
        vec3 wc = mix(vec3(.62, .58, .5), vec3(.5, .54, .56), step(.5, fract(id * 7.))), c = wc;
        if (t == ty) c = d.y > 0. ? vec3(.72) : mix(vec3(.3, .18, .09), vec3(.36, .33, .3), step(.6, fract(id * 3.7))) * (.8 + .3 * h21(vec2(floor(h.x * 7.), id)));
        else if (t == tz) { vec2 g = abs(h.xy - vec2(w * (.3 + .4 * fract(id * 5.3)), 1.55)); if (g.x < .42 && g.y < .3) c = g.x < .37 && g.y < .25 ? vec3(.2 + .5 * fract(id * 13.), .35, .2 + .4 * fract(id * 19.)) * (.6 + .5 * vn(h.xy * 6.)) : vec3(.07); if (h.y < .08) c = vec3(.7); }
        // ein Moebelstueck davor
        float fz = 1.2 + fract(id * 9.) * 1.2, ft = fz * iv.z; vec3 f = q + d * ft; float fh = .75 + 1.1 * step(.6, fract(id * 23.)), fx = w * (.2 + .6 * fract(id * 31.));
        if (ft < t && f.y < fh && abs(f.x - fx) < .55) { c = mix(vec3(.26, .15, .08), vec3(.42, .4, .38), step(.5, fract(id * 41.))); h = f; }
        lamp = .35 + 1.3 / (1. + 1.1 * dot(h - vec3(w * .5, 2.1, 1.7), h - vec3(w * .5, 2.1, 1.7)));
        return c * exp(-h.z * .5);
      }
      // Wandmaterial aus der Haustabelle: Bretter, Schindeln, Platten, Backstein, Blech
      vec3 cladding(float m, vec3 c, float u, float v, float dist){
        float pt = m < 1.5 ? .17 : m < 2.5 ? .15 : m < 3.5 ? .3 : m < 4.5 ? 3. : m < 5.5 ? .1 : .5, nk = 1. - smoothstep(.12, .42, max(fwidth(u), fwidth(v)) / pt);
        if (m < 1.5) { float p = v / .17, f = fract(p); c *= .9 + .18 * h21(vec2(floor(p), floor(u / 3.1))); c *= mix(1., .5 + .5 * smoothstep(0., .13, f), nk); c *= .96 + .08 * vn(vec2(u * 1.6, v * 46.)); gH = .014 * smoothstep(0., .13, f); }
        else if (m < 2.5) { float p = u / .15, f = fract(p); c *= .8 + .36 * h21(vec2(floor(p), 3.)); c *= mix(1., .42 + .58 * smoothstep(0., .1, f), nk); c *= .86 + .26 * vn(vec2(u * 44., v * 1.4)); gH = .014 * smoothstep(0., .1, f); }
        else if (m < 3.5) { vec2 q = vec2(u + v, v - u) / .3, f = fract(q); c *= .9 + .18 * h21(floor(q)); float j = smoothstep(0., .07, f.x) * smoothstep(0., .07, f.y); c *= mix(1., .62 + .38 * j, nk); gH = .008 * j * (1.2 - f.y); }
        else if (m < 4.5) { vec2 q = vec2(u / 2.4, v / 2.8), f = min(fract(q), 1. - fract(q)) * vec2(2.4, 2.8); float w = max(.012, max(fwidth(u), fwidth(v))), j = smoothstep(w * .4, w * 1.5, min(f.x, f.y)); c *= .95 + .08 * h21(floor(q)); c *= .6 + .4 * j; c *= .94 + .1 * vn(vec2(u, v) * 7.); gH = .006 * j; }
        else if (m < 5.5) { vec2 q = vec2(u / .26, v / .078); float r = floor(q.y); q.x += .5 * mod(r, 2.); vec2 f = fract(q); float j = smoothstep(0., .05, f.x) * smoothstep(0., .15, f.y); c *= .74 + .46 * h21(vec2(floor(q.x), r)); c = mix(c, mix(vec3(.42, .39, .35), c, j), nk * .8); gH = .005 * j; }
        else { float f = fract(u / .5); c *= .96 + .06 * h21(vec2(floor(u / .5), 1.)); c *= mix(1., .7 + .3 * smoothstep(0., .035, min(f, 1. - f)), nk); gRough = .45; gH = .012 * smoothstep(0., .04, min(f, 1. - f)); }
        gH *= nk; return c;
      }
      vec3 facade(){
        float u = vA.x, v = vA.y, len = vB.x, eave = vB.y;
        float ov = floor(vK.x / 20. + .01), kx = vK.x - 20. * ov, door = step(9.5, kx), kind = kx - 10. * door, s = vK.y / 255.;
        vec2 e = max(fwidth(vec2(u, v)), vec2(.004)) * .7;
        float s2 = fract(s * 13.7), s3 = fract(s * 29.3), s4 = fract(s * 51.1);
        gH = 0.; gRough = .93; vec3 c = plaster(s); if (ov > .5) c = ov < 1.5 ? srgb(224., 196., 142.) : ov < 3.5 ? srgb(234., 212., 134.) : srgb(196., 184., 168.); float stoneH = 0.;
        bool T = ov > 1.5 && ov < 2.5; vec4 l0 = vec4(0.), l1 = l0, l2 = l0, l3 = l0, l4 = l0, l5 = l0, l6 = l0, l7 = l0, l8 = l0; float mat = 0., ph = .42; int fl = 0;
        if (T) { int rw = int(vK.y + .5); vec3 G = vec3(2.2);
          l0 = texelFetch(uLook, ivec2(0, rw), 0); l1 = texelFetch(uLook, ivec2(1, rw), 0); l2 = texelFetch(uLook, ivec2(2, rw), 0); l3 = texelFetch(uLook, ivec2(3, rw), 0); l4 = texelFetch(uLook, ivec2(4, rw), 0); l5 = texelFetch(uLook, ivec2(5, rw), 0); l6 = texelFetch(uLook, ivec2(6, rw), 0); l7 = texelFetch(uLook, ivec2(7, rw), 0) * 255.; l8 = texelFetch(uLook, ivec2(8, rw), 0) * 255.;
          l1.rgb = pow(l1.rgb, G); l2.rgb = pow(l2.rgb, G); l3.rgb = pow(l3.rgb, G); l4.rgb = pow(l4.rgb, G); l5.rgb = pow(l5.rgb, G); fl = int(l8.y + .5); ph = l3.a * 5.1;
          bool up = l7.x > .5 && v > (l7.x > 254. ? eave : l7.x / 40.); c = pow(up ? l6.rgb : l0.rgb, G); mat = floor((up ? l6.a : l0.a) * 255. + .5);
        }
        bool west = vK.y > 22.5, hof = ov > .5 && ov < 1.5 && (west ? vN2.z > .6 || vN2.x < -.6 : vN2.x < -.6 || (vN2.z > .6 && v > 2.9));
        if (hof) {                        // Rütli zum Hof: verputzt, am Haupthaus oben rotbraunes Holz
          c = west ? srgb(232., 206., 144.) : srgb(226., 176., 104.); if (!west && vN2.z > .6) c = cladding(2., srgb(128., 66., 50.), u, v, length(vW - cameraPosition)); stoneH = gH;
        } else if (ov > .5 && ov < 1.5) {        // gelber Sandstein mit rostigen Baendern, Giebel aus Holz
          vec2 g = vec2(u / .72, v / .36); float r = floor(g.y); g.x += .5 * mod(r, 2.) + .3 * h21(vec2(r, 4.)); vec2 f = fract(g); float id = h21(vec2(floor(g.x), r)), jw = max(.012, fwidth(g.x)), jh = max(.022, fwidth(g.y)); float jt = smoothstep(0., jw, min(f.x, 1. - f.x)) * smoothstep(0., jh, min(f.y, 1. - f.y)), nk = 1. - smoothstep(20., 90., length(vW - cameraPosition));
          vec2 w = vec2(u, v) + id * 9.; float bd = smoothstep(.45, .8, vn(vec2(w.x * 1.1 + 1.6 * vn(w * 1.3), w.y * 9. + 2. * vn(w * vec2(1.7, 1.))))); c *= .78 + .36 * id; c = mix(c, srgb(206., 150., 88.), bd * .42); c = mix(c, srgb(236., 212., 150.), smoothstep(.6, .8, vn(w * vec2(1.7, 3.) + 8.)) * .4); c *= mix(1., mix(.8, 1., jt), nk); stoneH = .009 * jt;
          if (v > eave + .5) { float pl = fract(u / .15); c = srgb(168., 122., 72.) * (.75 + .4 * h21(vec2(floor(u / .15), 2.))) * mix(1., .55 + .45 * smoothstep(0., .1, pl), nk); c *= .85 + .3 * vn(vec2(u * 40., v * 1.5)); stoneH = .01 * smoothstep(0., .1, pl); }
        } gRough = .93; gEmis = gRefl = vec3(0.); gH = stoneH; vec3 rd = normalize(vW - cameraPosition), rt = vec3(dot(rd, vec3(-vN2.z, 0., vN2.x)), rd.y, max(-dot(rd, vN2), .06));
        float dist = length(vW - cameraPosition), nearK = 1. - smoothstep(10., 45., dist);
        if (T) { if (mat > .5) c = cladding(mat, c, u, v, dist); }
        else if (kind < 1.5 && kind > .5 && s2 < .55) {                                  // Holzschopf
          float pl = fract(u / .16); c = mix(srgb(122., 88., 58.), srgb(86., 66., 48.), s3) * (.8 + .4 * h21(vec2(floor(u / .16), s)));
          c *= mix(1., .55 + .45 * smoothstep(0., .1, pl), nearK); gH = .012 * smoothstep(0., .1, pl);
        } else if (kind > 1.5 && kind < 2.5) {                                       // Gewerbe: Blechpaneel
          c = mix(srgb(206., 209., 210.), srgb(150., 158., 166.), step(.5, s2));
          c *= mix(1., .88 + .12 * sin(u * 31.4), nearK * .8); gRough = .5; gH = .018 * sin(u * 31.4);
        } else if (kind > 4.5) {                                                     // Naturstein
          vec2 g = vec2(u / .62, v / .34); float r = floor(g.y); g.x += .5 * mod(r, 2.); vec2 f = fract(g);
          float id = h21(vec2(floor(g.x), r)); c = mix(srgb(168., 158., 138.), srgb(128., 120., 106.), id) * (.85 + .3 * fbm(vec2(u, v) * 5.));
          gH = .03 * smoothstep(0., .1, f.x) * smoothstep(0., .16, f.y) * (.6 + .6 * vn(vec2(u, v) * 9.)); c *= mix(1., mix(.55, 1., smoothstep(0., .08, f.x) * smoothstep(0., .12, f.y)), 1. - smoothstep(20., 90., dist));
        } else if (kind < .5 && s4 > .86 && eave > 4.5) {                             // Obergeschoss Holz
          float up = smoothstep(2.75 - e.y, 2.75 + e.y, v); float pl = fract(v / .18);
          vec3 w = mix(srgb(120., 82., 50.), srgb(94., 66., 44.), s3) * (.85 + .3 * h21(vec2(floor(v / .18), floor(u / 2.4))));
          c = mix(c, w * mix(1., .6 + .4 * smoothstep(0., .12, pl), nearK), up);
        }
        // Putzstruktur, Regenspuren, Sockel
        if (kind < 4.5) {
          c *= .95 + .09 * fbm(vec2(u * .6, v * .35) + s * 40.);
          c *= mix(1., .93 + .14 * h21(floor(vec2(u, v) * 70.)), nearK * step(kind, 1.5) * .7);
          if (kind < 4. && mat < .5 && (T || kind < .5 || kind > 2.5)) {
            vec2 q = vec2(u, v); float pk = (1. - smoothstep(5., 24., dist)) * (1. - smoothstep(.0035, .014, max(fwidth(u), fwidth(v)))), a1 = vn(q * 62. + 9. * vn(q * 11.)), a2 = vn(q * 150.), a3 = vn(q * 21.), pg = a1 * .55 + a2 * .3 + a3 * .15;
            if (s3 > .55 && (ov < .5 || ov > 1.5 || hof)) { float st = vn(vec2(u * 26. + a3 * 2., v * 120.)); pg = mix(pg, st, .55); }                      // Kellenzug
            gH += .0055 * pg * pk + .004 * vn(q * 2.4); c *= mix(1., .72 + .5 * pg, pk * .75);
            float dk = T ? .4 : 1.; c *= 1. - dk * (.12 - .2 * fbm(q * 1.1 + s * 17.)); c = mix(c, c * vec3(.93, .9, .8), smoothstep(.45, .8, fbm(q * .55 + s * 31.)) * .7 * dk);
            float ck = abs(vn(q * vec2(.95, .3) + s * 50. + .1 * vn(q * 5.) + .03 * vn(q * 23.)) - .5) / .9, cw = max(.0022, fwidth(ck)); float cr = (1. - smoothstep(cw * .4, cw * 1.6, ck)) * smoothstep(.56, .66, vn(q * .43 + s * 23.)) * pk; c *= 1. - .5 * cr; gH -= .003 * cr;
            float gb = (1. - smoothstep(.1, 1.3, v + .8 * vn(q * vec2(3.1, 1.3)))) * smoothstep(.3, .7, fbm(q * 2.2 + 4.)); c = mix(c, c * vec3(.5, .56, .38), gb * (T ? .25 : .55));
            float ur = smoothstep(.0, 1.6, v) * smoothstep(1.7, .15, max(eave - v, 0.)) * smoothstep(.45, .8, vn(vec2(u * 5.3 + s * 11., v * .35))); c *= 1. - (T ? .07 : .24) * ur; }
          c *= 1. - .07 * smoothstep(.55, .85, vn(vec2(u * 2.6, v * .16) + s * 9.)) * smoothstep(0., 2.5, v);   // Laeufer vom Regen
          float so = 1. - smoothstep(ph - e.y, ph + e.y, v);
          vec3 soc = (T ? l3.rgb * 1.25 : srgb(140., 136., 130.)) * (.62 + .3 * vn(vec2(u, v) * 9.) + .4 * mix(.5, vn(vec2(u, v) * 88.), 1. - smoothstep(.0035, .014, max(fwidth(u), fwidth(v))))); soc = mix(soc, soc * vec3(.55, .62, .4), smoothstep(.35, .7, fbm(vec2(u * 2., v * 4.) + 8.)) * .7); c = mix(c, soc, so * step(eave, 60.) * .9); float fk = 1. - smoothstep(.0035, .014, max(fwidth(u), fwidth(v))); gH += .012 * so + .006 * so * vn(vec2(u, v) * 70.) * nearK * fk;
        }
        // ---------- Tuer / Tor ----------
        float busyL = -1., busyR = -1.;
        if (door > .5) {
          bool gar = kind > .5 && kind < 2.5;
          float w = gar ? min(2.7, len - .5) : (kind > 3.5 && kind < 4.5 ? 1.8 : 1.1), h = kind > 1.5 && kind < 2.5 ? 3.4 : (gar ? 2.15 : 2.1);
          float c0 = gar ? len * .5 : clamp(1.7 + s2 * (len - 3.4), 1.2, len - 1.0);
          busyL = c0 - w * .5 - .25; busyR = c0 + w * .5 + .25;
          float fr = box(vec2(u, v), vec2(c0 - w*.5 - .09, -1.), vec2(c0 + w*.5 + .09, h + .09), e);
          float dr = box(vec2(u, v), vec2(c0 - w*.5, -1.), vec2(c0 + w*.5, h), e);
          vec3 dc = gar ? mix(srgb(222., 222., 218.), srgb(120., 92., 66.), step(.6, s3)) : (s3 < .35 ? srgb(98., 62., 38.) : s3 < .6 ? srgb(58., 74., 66.) : s3 < .8 ? srgb(226., 226., 222.) : srgb(96., 40., 36.));
          if (gar) dc *= .82 + .18 * smoothstep(0., .1, fract(v / .45));
          else {
            float gl = box(vec2(u, v), vec2(c0 - .22, 1.2), vec2(c0 + .22, 1.85), e); dc = mix(dc, vec3(.03, .04, .045), gl);
            dc = mix(dc, vec3(.5), box(vec2(u, v), vec2(c0 + .36, 1.0), vec2(c0 + .46, 1.06), e));
          }
          dc *= .72 + .28 * smoothstep(0., .22, h - v); gH = mix(gH, gar ? -.06 + .012 * smoothstep(0., .1, fract(v / .45)) : -.08, dr);
          c = mix(c, srgb(206., 202., 194.), fr); c = mix(c, dc, dr); gRough = mix(gRough, .55, dr);
        }
        // ---------- Fenster ----------
        if (ov < 3.5 && kind < 4.5 && eave > 2.2 && len > (T ? l7.y / 50. + .5 : 1.9) && len > 1.9 && !(T && l8.x < .5) && !(kind > .5 && kind < 1.5 && len < 4.)) {
          float sh = kind > 3.5 ? 40. : (kind > 1.5 && kind < 2.5 ? 4.2 : 2.8);
          float rows = max(1., floor((eave + .25) / sh)), off, r, cols, ww, y0, y1;
          if (T && sh < 3.) { float nn = floor(l8.z * .5 + .01), ra = floor((eave + .251) / 2.8), rb = floor((eave + .251) / 2.55); rows = max(1., max(ra, rb)); if (rb > ra && rb > 1.) sh = (eave + .25) / rb; if (nn > .5) { rows = nn; sh = min(3.3, (eave + .25) / nn); } }
          off = T ? min(ph * .8, max(eave + .1 - rows * sh, 0.)) : 0.; r = floor((v - off) / sh);
          bool attic = false;
          if (kind > 3.5) { cols = floor(len / 3.6); ww = 1.1; y0 = 2.2; y1 = min(eave - .9, 7.); }
          else if (kind > 1.5 && kind < 2.5) { cols = floor(len / 3.4); ww = 2.6; y0 = 1.6; y1 = 2.9; }
          else { cols = floor((len - .5) / (kind > 2.5 ? 3.1 : 2.75)); ww = kind > 2.5 ? (s2 < .5 ? 1.9 : 1.45) : (s2 < .4 ? 1.35 : 1.1); y0 = .92; y1 = 2.28; }
          if (T) { cols = floor((len - .5) / (l8.x / 40.)); ww = l7.y / 50.; y0 = l7.z / 50.; y1 = min(l7.w / 50., sh - .4); }
          cols = max(cols, 1.);
          float sp = len / cols, ci = floor(u / sp);
          if (r >= rows) { attic = true; cols = 1.; sp = len; ci = 0.; ww = 1.1; }    // Giebelfenster
          float cx = (ci + .5) * sp, lu = u - cx, lv = v - off - r * sh;
          float id = h21(vec2(ci * 3. + floor(len * 7. + .001), r * 5. + vK.y)), on = T ? 1. : step(.14, id);
          if (r < 0. || lv < 0.) on = 0.;
          if (r < .5 && cx + ww * .5 > busyL && cx - ww * .5 < busyR) on = 0.;
          if (attic && ((ov > .5 && ov < 1.5) || kind > 1.5 || r > rows + .5 || len < 5. || vA.y < eave - .4)) on = 0.;
          if (ov > .5 && ov < 1.5 && abs(len - 14.91) < .05 && ci > 3.5) on = 0.;      // am Rütli haengen dort die Wappen
          // Balkontueren bei Mehrfamilienhaeusern
          bool tall = (T ? (fl & 8) > 0 && len > 4.5 && !attic : kind > 2.5 && kind < 3.5) && (mod(ci, 3.) == 1. || (T && cols < 1.5)) && r > .5; if (tall) { y0 = .05; ww = 2.2; }
          vec2 p = vec2(lu, lv), a = vec2(-ww * .5, y0), b = vec2(ww * .5, y1);
          if (kind > 3.5) b.y = y1 - pow(abs(lu) / (ww * .5), 2.) * .7;                // Rundbogen
          if (T && l5.a > .5 && !attic && r > -.5 && r < rows - .5) {      // farbige Felder zwischen den Fenstern
            float pm = (fl & 16) > 0 ? box(vec2(u, lv), vec2(.35, y0), vec2(len - .35, y1), e) : step(abs(lu), ww * .5) * (lv < y0 ? 1. : step(y1, lv) * step(r, rows - 1.5)); c = mix(c, l5.rgb * (.93 + .1 * vn(vec2(u, v) * 5.)), pm); gRough = mix(gRough, .6, pm);
          }
          if (T && mod(floor(l8.z + .5), 2.) > .5 && r > .5 && r < rows + .5) c = mix(c, l5.rgb, box(vec2(0., lv), vec2(-1., -.02), vec2(1., .2), e));
          if (on > .5) {
            float inW = box(p, a, b, e);
            // Fensterlaeden
            float tb = l2.a * 2.55; if (tb > 0.) c = mix(c, l2.rgb, box(p, a - tb, b + tb, e));
            if ((T ? l1.a > .5 : kind < .5 && s3 < .5) && !attic) {
              vec3 sc = s4 < .3 ? srgb(62., 92., 70.) : s4 < .5 ? srgb(112., 74., 48.) : s4 < .68 ? srgb(128., 48., 42.) : srgb(110., 124., 136.); if (T) sc = l1.rgb;
              float sw = ww * .48; float sL = box(p, vec2(a.x - sw - .03 - tb, y0), vec2(a.x - .03 - tb, y1), e) + box(p, vec2(b.x + .03 + tb, y0), vec2(b.x + sw + .03 + tb, y1), e);
              sc *= mix(1., .6 + .4 * smoothstep(0., .5, fract(lv / .07)), 1. - smoothstep(5., 22., dist));
              float shd = box(p, vec2(a.x - sw - .03, y0 - .06), vec2(b.x + sw + .1, y1), e * 2.); c *= 1. - .22 * shd * (1. - inW);
              sL = clamp(sL, 0., 1.); c = mix(c, sc, sL); gH = mix(gH, .035 + .0025 * abs(fract(lv / .07) - .5), sL); gRough = mix(gRough, .6, sL);
            } else if (!T) c = mix(c, c * 1.12, box(p, a - .12, b + .12, e) * .7);               // Einfassung
            float sill = box(p, vec2(a.x - .08, y0 - .07), vec2(b.x + .08, y0), e); c = mix(c, srgb(196., 192., 184.), sill * (tall ? 0. : 1.)); gH = mix(gH, .05, sill);
            c *= 1. - .28 * box(p, vec2(a.x - .05, y0 - .3), vec2(b.x + .05, y0 - .07), vec2(e.x, .1)) * (tall ? 0. : 1.);
            if (!tall) { float dr_ = smoothstep(.12, .0, abs(abs(lu) - ww * .5 - .04)) + .45 * step(abs(lu), ww * .5); float dv = y0 - .07 - lv; c *= 1. - .34 * dr_ * smoothstep(-.02, .02, dv) * exp(-max(dv, 0.) * 1.7) * smoothstep(.3, .75, vn(vec2(u * 24., v * .8) + id * 20.)); }
            // Tiefe: Fenster liegt hinter der Fassade, die Leibung wird sichtbar
            float D = (kind > 3.5 ? .34 : .13) * (1. - smoothstep(45., 90., dist)); vec2 ps = p + rt.xy / rt.z * D; float inO = box(ps, a, b, e); vec3 wallC = c;
            lu = ps.x; lv = ps.y;
            // Rahmen, Sprossen, Glas
            vec3 fc = T ? ((fl & 2) > 0 ? srgb(58., 61., 65.) : (fl & 4) > 0 ? srgb(98., 68., 46.) : srgb(240., 240., 236.)) : s2 > .8 ? srgb(88., 62., 42.) : srgb(238., 238., 234.);
            float g = 0.; float halfW = (b.x - a.x) * .5; int pn = ww > 1.7 ? 3 : 2; float pw = (b.x - a.x) / float(pn);
            float px = mod(lu - a.x, pw); g = inW * smoothstep(.055 - e.x, .055 + e.x, min(px, pw - px)) * smoothstep(.06 - e.y, .06 + e.y, min(lv - a.y, b.y - lv));
            if (kind > 3.5) fc = srgb(70., 66., 60.);
            c = mix(c, fc, inW);
            float depth = smoothstep(0., .16, b.y - lv) * smoothstep(0., .1, lu - a.x);  // Leibungsschatten
            c *= mix(1., .62 + .38 * depth, inW);
            // Innenraum: Vorhang oder dunkel, Raffstoren
            float id2 = fract(id * 17.3); float lamp; vec3 rm = room3(vec2(lu, lv + (kind > 3.5 ? -1. : 0.)), rt, max(sp, 2.6), id, lamp); vec3 room = rm * .11;
            float cur = step(.42, id2) * step(.62, abs(lu) / halfW * .8 + .15 * sin(lu * 40.) * .2 + .1); room = mix(room, vec3(.34, .33, .3) * (.8 + .2 * sin(lu * 55.)), cur * .8);
            float bl = step(T ? 1. - l4.a : .8, id2) * smoothstep(0., .02, lv - mix(y0, y1, fract(id2 * 9.))); vec3 lc = mix(rm * lamp, vec3(.62, .55, .42), cur * .8); lc = mix(lc, vec3(.3, .27, .2), bl); room = mix(room, (T ? l4.rgb : vec3(.42, .42, .4)) * (.7 + .3 * smoothstep(0., .5, fract(lv / .08))), bl);
            c = mix(c, room, g); gRough = mix(gRough, .07, g);
            c = mix(c, wallC * (abs(ps.x) > ww * .5 ? .62 : (ps.y > b.y ? .4 : .8)), inW * (1. - inO)); g *= inO;
            float lit = step(.52, fract(id * 91.7)) * uNight; gEmis += vec3(1., .7, .4) * lc * g * lit * (.7 + .8 * id2);
            vec3 gn = normalize(vN2 + .006 * vec3(vn(ps * 3. + id * 9.) - .5, vn(ps * 2.3 + 4.) - .5, vn(ps * 2.7 + id) - .5) * 2.); float fr = .07 + .93 * pow(1. - clamp(dot(-rd, gn), 0., 1.), 5.); gRefl += skyRefl(reflect(rd, gn)) * min(fr * 1.7, 1.) * g * (T ? 1. - .85 * bl : 1.); gH = mix(gH, 0., inW);
          }
          // Balkonbruestung
          if (T ? (fl & 9) > 0 : kind > 2.5 && kind < 3.5) {
            bool bd = (fl & 1) > 0; float bc = floor(u / sp), isB = (bd || (T && cols < 1.5) ? 1. : step(abs(mod(bc, 3.) - 1.), .4)) * step(bd && ph > .8 ? 0. : 1., r) * step(r, rows - .5) * step(4.5, len) * smoothstep(uBalc * .85, uBalc, dist);
            float bb = box(vec2(u - (bc + .5) * sp, lv), vec2(-sp * .5, -.14) - (bd ? e.x * 3. : 0.), vec2(sp * .5 + (bd ? e.x * 3. : 0.), .95), e) * isB;
            vec3 bcC = s4 < .5 ? srgb(214., 212., 206.) : srgb(150., 156., 160.); if (T) bcC = l5.rgb; bcC *= lv < .02 ? .72 : (.84 + .16 * smoothstep(.0, .3, abs(fract(u / .11) - .5)));
            c = mix(c, bcC * (.86 + .14 * lv), bb); gRough = mix(gRough, .7, bb); gEmis *= 1. - bb; gRefl *= 1. - bb; gH = mix(gH, .06 + .01 * step(.15, abs(fract(u / .11) - .5)), bb);
          }
        }
        // Umgebungsverschattung am Boden und unter der Traufe
        c *= .62 + .38 * smoothstep(-.1, 1.1, v);
        c *= .74 + .26 * smoothstep(0., .7, max(eave - v, v - eave - .1));
        return c;
      }
    ` + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = facade();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmis * 2.2 + gRefl;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, gH * (1. - smoothstep(14., 55., length(vViewPosition))), 1.);');
  };
  m.side = THREE.DoubleSide;
  return m;
}

export function waterMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({
    color: [0x23423a, 0x3c4a3c, 0x3fa8b8][kind], roughness: .07, metalness: .05, transparent: true, opacity: [.93, .72, .85][kind],
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time; RU(s);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace(...WPOS_V);
    s.fragmentShader = 'varying vec3 vW; uniform float uT;\n' + NOISE + REFL + s.fragmentShader.replace('#include <emissivemap_fragment>', 'vec3 wv = normalize(vW - cameraPosition); float wf = .03 + .97 * pow(1. - clamp(dot(-wv, wn), 0., 1.), 5.); totalEmissiveRadiance += skyRefl(reflect(wv, wn)) * wf; diffuseColor.a = mix(diffuseColor.a, 1., wf);').replace('#include <normal_fragment_maps>', /* glsl */`
      vec2 q = vW.xz * 1.1; float ee = .08;
      #define WV(p) (vn((p) + vec2(uT * .5, uT * .22)) + .5 * vn((p) * 2.3 - vec2(uT * .4, uT * .7)))
      float w0 = WV(q); vec3 wn = normalize(vec3((w0 - WV(q + vec2(ee, 0.))) * .9, 1., (w0 - WV(q + vec2(0., ee))) * .9));
      normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`);
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}

export function farMaterial(map, world) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace(...WPOS_V);
    s.fragmentShader = 'varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>',
      `if (vW.x > 3. && vW.x < ${world.w - 3}. && vW.z > 3. && vW.z < ${world.h - 3}.) discard;\n#include <map_fragment>`);
  };
  return m;
}
