// Materialien: Boden (Luftbild + Nahdetail), Dach, Fassade, Wasser
import * as THREE from 'three';

export const U = { time: { value: 0 }, night: { value: 0 } };   // gemeinsame Uniforms

const NOISE = /* glsl */`
float h21(vec2 p){ uvec2 q = floatBitsToUint(p + 1.5); q = q * 1664525u + 1013904223u; q.x += q.y * 1664525u; q.y += q.x * 1664525u; q ^= q >> 16u; q.x += q.y * 1664525u; return float((q.x ^ (q.x >> 16u)) & 0xffffffu) / 16777216.; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.)*.25 + vn(p*4.1+3.)*.125 + vn(p*8.3)*.0625; }
`;

const WPOS_V = ['#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;'];

export function groundMaterial(map, tex, world) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tD: { value: tex.dirt }, tM: { value: tex.mask }, uSize: { value: new THREE.Vector2(world.w, world.h) } });
    s.vertexShader = 'varying vec3 vW; varying vec3 vG;\n' + s.vertexShader.replace(...WPOS_V).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vG = objectNormal;');
    s.fragmentShader = 'varying vec3 vW; varying vec3 vG; uniform sampler2D tG, tD, tM; uniform vec2 uSize;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        vec3 o = texture2D(map, vMapUv).rgb;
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
        float lum = dot(o, vec3(.3, .59, .11)), shd = 1. - smoothstep(.012, .11, lum);
        o = mix(o, vec3(lum), mk.g * .35);
        o = mix(o, vec3(.155, .155, .158) * (.85 + .3 * n1), shd * mk.g * .8);
        vec3 av = texture2D(map, vMapUv, 5.).rgb; float avG = smoothstep(.08, .22, (av.g - max(av.r, av.b)) / (av.g + .004));   // Umgebung gruen oder befestigt?
        o = mix(o, mix(vec3(.15), vec3(.055, .078, .026), avG) * (.7 + .6 * n1), (1. - smoothstep(.008, .045, lum)) * (1. - mk.g) * (1. - mk.r) * .65);
        // Nahdetail: Struktur je nach Untergrund, Farbe bleibt die des Luftbilds
        float gr = smoothstep(.02, .16, (o.g - max(o.r, o.b)) / (o.g + .004)) * (1. - mk.g);
        vec3 gt = texture2D(tG, vW.xz * .55).rgb; float gl = dot(gt, vec3(.333)) / .052;
        o *= mix(1., clamp(mix(1., gl, .8), .35, 1.9), gr * nearK * (1. - under));
        o *= mix(1., .78 + .5 * n1, gr * midK * .6);
        // Asphalt: Koernung und feine Risse
        float grain = h21(floor(vW.xz * 90.)) * .5 + h21(floor(vW.xz * 34.)) * .5;
        float hard = mk.g * (1. - gr);
        o *= mix(1., .84 + .32 * grain, hard * (1. - smoothstep(4., 26., dist)));
        o *= mix(1., .93 + .16 * n2, hard * midK);
        o *= mix(1., .65 + .8 * h21(floor(vW.xz * 22.)), mk.b * (1. - smoothstep(6., 40., dist)) * .7);
        // Boeschungen und Stuetzmauern: dort ist das Luftbild verschmiert
        float steep = (1. - smoothstep(.72, .92, normalize(vG).y)) * (1. - under) * midK;
        vec2 sq = vec2(abs(vG.x) > abs(vG.z) ? vW.z : vW.x, vW.y);
        vec3 stoneC = vec3(.27, .255, .23) * (.7 + .5 * fbm(sq * vec2(1.6, 3.2))) * (.86 + .28 * h21(floor(sq * 60.)));
        o = mix(o, mix(stoneC, texture2D(tG, sq * .55).rgb * vec3(1.3, 1.35, 1.1), clamp(gr + smoothstep(.45, .6, n1) * .6, 0., 1.)), steep * .9);
        diffuseColor.rgb *= o;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .86, mk.g);');
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}

export function roofMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .85, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW; flat varying vec3 vN2; attribute vec2 aKind; flat varying vec2 vK;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = transformed; vN2 = normal; vK = aKind;');
    s.fragmentShader = 'varying vec3 vW; flat varying vec3 vN2; flat varying vec2 vK;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        vec3 o = texture2D(map, vMapUv).rgb;
        float dist = length(vW - cameraPosition);
        float slope = 1. - vN2.y;
        float bump = 0.;
        if (slope > .035) {
          // Ziegelreihen quer zur Falllinie
          vec2 dn = normalize(vN2.xz + 1e-5); float dw = dot(vW.xz, dn) / max(vN2.y, .3), al = dot(vW.xz, vec2(-dn.y, dn.x));
          float row = dw / .34, ri = floor(row), rf = fract(row);
          float cf = fract(al / .24 + mod(ri, 2.) * .5), cid = h21(vec2(ri, floor(al / .24 + mod(ri, 2.) * .5)));
          float k = 1. - smoothstep(14., 70., dist);
          float sh = mix(1., .62 + .38 * smoothstep(0., .28, 1. - rf), 1.) * (.86 + .14 * sin(cf * 3.1416));
          o *= mix(1., sh * (.88 + .3 * cid) * 1.1, k);
        } else o *= mix(1., .78 + .44 * h21(floor(vW.xz * 26.)), (1. - smoothstep(5., 40., dist)) * .7);
        if (!gl_FrontFacing) o = vec3(.21, .14, .085) * (.75 + .4 * vn(vec2(dot(vW.xz, vec2(7.)), 1.)));  // Dachuntersicht: Holz
        diffuseColor.rgb *= o;`);
  };
  m.customProgramCacheKey = () => 'roof';
  return m;
}

// Fassadenfarben; Reihenfolge und Haeufigkeit siehe PAL im Shader
export function wallMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = U.night;
    s.vertexShader = 'attribute vec4 aWall; attribute vec2 aKind; varying vec2 vA; flat varying vec2 vB; flat varying vec2 vK; varying vec3 vW;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aWall.xy; vB = aWall.zw; vK = aKind; vW = transformed;');
    s.fragmentShader = /* glsl */`
      varying vec2 vA; flat varying vec2 vB; flat varying vec2 vK; varying vec3 vW; uniform float uNight;
      ${NOISE}
      float gRough; vec3 gEmis;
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
      vec3 facade(){
        float u = vA.x, v = vA.y, len = vB.x, eave = vB.y;
        float door = step(9.5, vK.x), kind = vK.x - 10. * door, s = vK.y / 255.;
        vec2 e = max(fwidth(vec2(u, v)), vec2(.004)) * .7;
        float s2 = fract(s * 13.7), s3 = fract(s * 29.3), s4 = fract(s * 51.1);
        vec3 c = plaster(s); gRough = .93; gEmis = vec3(0.);
        float dist = length(vW - cameraPosition), nearK = 1. - smoothstep(10., 45., dist);
        if (kind < 1.5 && kind > .5 && s2 < .55) {                                  // Holzschopf
          float pl = fract(u / .16); c = mix(srgb(122., 88., 58.), srgb(86., 66., 48.), s3) * (.8 + .4 * h21(vec2(floor(u / .16), s)));
          c *= mix(1., .55 + .45 * smoothstep(0., .1, pl), nearK);
        } else if (kind > 1.5 && kind < 2.5) {                                       // Gewerbe: Blechpaneel
          c = mix(srgb(206., 209., 210.), srgb(150., 158., 166.), step(.5, s2));
          c *= mix(1., .88 + .12 * sin(u * 31.4), nearK * .8); gRough = .55;
        } else if (kind > 4.5) {                                                     // Naturstein
          vec2 g = vec2(u / .62, v / .34); float r = floor(g.y); g.x += .5 * mod(r, 2.); vec2 f = fract(g);
          float id = h21(vec2(floor(g.x), r)); c = mix(srgb(168., 158., 138.), srgb(128., 120., 106.), id) * (.85 + .3 * fbm(vec2(u, v) * 5.));
          c *= mix(1., mix(.55, 1., smoothstep(0., .08, f.x) * smoothstep(0., .12, f.y)), 1. - smoothstep(20., 90., dist));
        } else if (kind < .5 && s4 > .86 && eave > 4.5) {                             // Obergeschoss Holz
          float up = smoothstep(2.75 - e.y, 2.75 + e.y, v); float pl = fract(v / .18);
          vec3 w = mix(srgb(120., 82., 50.), srgb(94., 66., 44.), s3) * (.85 + .3 * h21(vec2(floor(v / .18), floor(u / 2.4))));
          c = mix(c, w * mix(1., .6 + .4 * smoothstep(0., .12, pl), nearK), up);
        }
        // Putzstruktur, Regenspuren, Sockel
        if (kind < 4.5) {
          c *= .95 + .09 * fbm(vec2(u * .6, v * .35) + s * 40.);
          c *= mix(1., .93 + .14 * h21(floor(vec2(u, v) * 70.)), nearK * step(kind, 1.5) * .7);
          float so = 1. - smoothstep(.42 - e.y, .42 + e.y, v);
          c = mix(c, srgb(140., 136., 130.) * (.9 + .2 * vn(vec2(u, v) * 9.)), so * step(eave, 60.) * .85);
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
          dc *= .72 + .28 * smoothstep(0., .22, h - v);
          c = mix(c, srgb(206., 202., 194.), fr); c = mix(c, dc, dr); gRough = mix(gRough, .55, dr);
        }
        // ---------- Fenster ----------
        if (kind < 4.5 && eave > 2.2 && len > 1.9 && !(kind > .5 && kind < 1.5 && len < 4.)) {
          float sh = kind > 3.5 ? 40. : (kind > 1.5 && kind < 2.5 ? 4.2 : 2.8);
          float rows = max(1., floor((eave + .25) / sh)), r = floor(v / sh), cols, ww, y0, y1;
          bool attic = false;
          if (kind > 3.5) { cols = floor(len / 3.6); ww = 1.1; y0 = 2.2; y1 = min(eave - .9, 7.); }
          else if (kind > 1.5 && kind < 2.5) { cols = floor(len / 3.4); ww = 2.6; y0 = 1.6; y1 = 2.9; }
          else { cols = floor((len - .5) / (kind > 2.5 ? 3.1 : 2.75)); ww = kind > 2.5 ? (s2 < .5 ? 1.9 : 1.45) : (s2 < .4 ? 1.35 : 1.1); y0 = .92; y1 = 2.28; }
          cols = max(cols, 1.);
          float sp = len / cols, ci = floor(u / sp);
          if (r >= rows) { attic = true; cols = 1.; sp = len; ci = 0.; ww = 1.1; }    // Giebelfenster
          float cx = (ci + .5) * sp, lu = u - cx, lv = v - r * sh;
          float id = h21(vec2(ci * 3.1 + floor(len * 7.), r * 5.7 + vK.y)), on = step(.14, id);
          if (r < 0. || lv < 0.) on = 0.;
          if (r < .5 && cx + ww * .5 > busyL && cx - ww * .5 < busyR) on = 0.;
          if (attic && (kind > 1.5 || r > rows + .5 || len < 5. || vA.y < eave - .4)) on = 0.;
          // Balkontueren bei Mehrfamilienhaeusern
          bool tall = kind > 2.5 && kind < 3.5 && mod(ci, 3.) == 1. && r > .5; if (tall) { y0 = .05; ww = 2.2; }
          vec2 p = vec2(lu, lv), a = vec2(-ww * .5, y0), b = vec2(ww * .5, y1);
          if (kind > 3.5) b.y = y1 - pow(abs(lu) / (ww * .5), 2.) * .7;                // Rundbogen
          if (on > .5) {
            float inW = box(p, a, b, e);
            // Fensterlaeden
            if (kind < .5 && s3 < .5 && !attic) {
              vec3 sc = s4 < .3 ? srgb(62., 92., 70.) : s4 < .5 ? srgb(112., 74., 48.) : s4 < .68 ? srgb(128., 48., 42.) : srgb(110., 124., 136.);
              float sw = ww * .48; float sL = box(p, vec2(a.x - sw - .03, y0), vec2(a.x - .03, y1), e) + box(p, vec2(b.x + .03, y0), vec2(b.x + sw + .03, y1), e);
              sc *= mix(1., .6 + .4 * smoothstep(0., .5, fract(lv / .07)), 1. - smoothstep(5., 22., dist));
              float shd = box(p, vec2(a.x - sw - .03, y0 - .06), vec2(b.x + sw + .1, y1), e * 2.); c *= 1. - .22 * shd * (1. - inW);
              c = mix(c, sc, clamp(sL, 0., 1.));
            } else c = mix(c, c * 1.12, box(p, a - .12, b + .12, e) * .7);               // Einfassung
            float sill = box(p, vec2(a.x - .08, y0 - .07), vec2(b.x + .08, y0), e); c = mix(c, srgb(196., 192., 184.), sill * (tall ? 0. : 1.));
            c *= 1. - .28 * box(p, vec2(a.x - .05, y0 - .3), vec2(b.x + .05, y0 - .07), vec2(e.x, .1)) * (tall ? 0. : 1.);
            // Rahmen, Sprossen, Glas
            vec3 fc = s2 > .8 ? srgb(88., 62., 42.) : srgb(238., 238., 234.);
            float g = 0.; float halfW = (b.x - a.x) * .5; int pn = ww > 1.7 ? 3 : 2; float pw = (b.x - a.x) / float(pn);
            float px = mod(lu - a.x, pw); g = inW * smoothstep(.055 - e.x, .055 + e.x, min(px, pw - px)) * smoothstep(.06 - e.y, .06 + e.y, min(lv - a.y, b.y - lv));
            if (kind > 3.5) fc = srgb(70., 66., 60.);
            c = mix(c, fc, inW);
            float depth = smoothstep(0., .16, b.y - lv) * smoothstep(0., .1, lu - a.x);  // Leibungsschatten
            c *= mix(1., .55 + .45 * depth, inW);
            // Innenraum: Vorhang oder dunkel, Raffstoren
            float id2 = fract(id * 17.3); vec3 room = vec3(.018, .02, .022) + .02 * vn(p * 3. + id * 30.);
            float cur = step(.5, id2) * step(.62, abs(lu) / halfW * .8 + .15 * sin(lu * 40.) * .2 + .1); room = mix(room, vec3(.34, .33, .3) * (.8 + .2 * sin(lu * 55.)), cur * .8);
            float bl = step(.8, id2) * smoothstep(0., .02, lv - mix(y0, y1, fract(id2 * 9.))); room = mix(room, vec3(.42, .42, .4) * (.7 + .3 * smoothstep(0., .5, fract(lv / .08))), bl);
            c = mix(c, room, g); gRough = mix(gRough, .06, g * (1. - bl * .8));
            float lit = step(.52, fract(id * 91.7)) * uNight; gEmis += vec3(1., .67, .34) * g * lit * (.45 + .5 * id2) * (.7 + .3 * cur) * (1. - .6 * bl);
          }
          // Balkonbruestung
          if (kind > 2.5 && kind < 3.5) {
            float bc = floor(u / sp), isB = step(abs(mod(bc, 3.) - 1.), .4) * step(1., r) * step(r, rows - .5) * step(4.5, len);
            float bb = box(vec2(u - (bc + .5) * sp, lv), vec2(-sp * .5, -.14), vec2(sp * .5, .95), e) * isB;
            vec3 bcC = s4 < .5 ? srgb(214., 212., 206.) : srgb(150., 156., 160.); bcC *= lv < .02 ? .72 : (.84 + .16 * smoothstep(.0, .3, abs(fract(u / .11) - .5)));
            c = mix(c, bcC * (.86 + .14 * lv), bb); gRough = mix(gRough, .7, bb); gEmis *= 1. - bb;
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
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmis * 2.2;');
  };
  m.side = THREE.DoubleSide;
  return m;
}

export function waterMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({
    color: [0x23423a, 0x3c4a3c, 0x3fa8b8][kind], roughness: .07, metalness: .05, transparent: true, opacity: [.93, .72, .85][kind],
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time;
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace(...WPOS_V);
    s.fragmentShader = 'varying vec3 vW; uniform float uT;\n' + NOISE + s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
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
export { NOISE };
