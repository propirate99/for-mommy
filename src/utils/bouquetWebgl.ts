/**
 * WebGL 2 Glyph-Cell 3D Bouquet Renderer
 *
 * Adapted directly from uploaded /assets/aistudio/main_c916780d.js and powered by
 * the uploaded 3D model generator /assets/aistudio/flowers_e1d2fe5b.js (buildBouquet()).
 *
 * Key adaptations per prompt:
 * - Removes the flat paper letter sheet & handwriting (pure bouquet + tissue wrap only).
 * - Renders transparently over the uploaded full-screen background image.
 * - Feeds all 117 "Sorry" languages directly into the glyph-cell shader and flying word particles.
 * - Preserves drag-to-orbit spin/tilt, wheel/pinch zoom, blooming animation, butterflies, and loose petals.
 */

import { SORRY_LANGUAGES } from '../data/sorryLanguages.ts';

interface BouquetModel {
  vert: Float32Array;
  index: Uint32Array;
  objects: Float32Array;
  count: number;
}

declare global {
  interface Window {
    buildBouquet?: () => BouquetModel;
  }
}

export interface BouquetEngineHandle {
  dispose: () => void;
  orbit: (dx: number, dy: number) => void;
  zoomBy: (factor: number) => void;
  replayBloom: () => void;
  pulse: () => void;
  setHighlightedWord: (word: string) => void;
}

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec3 LIGHT = normalize(vec3(-.62, .78, .74));
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 5.) * .29 + noise(p * 4.3 + 9.) * .16; }
`;

const PLANT_VS =
  HEAD +
  `
layout(location=0) in vec3 aOpen; layout(location=1) in vec3 aBud; layout(location=2) in vec3 aN0; layout(location=3) in vec3 aN1; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aUV;
uniform sampler2D uObj; uniform mat4 uVP; uniform float uTime, uGrow, uSpin, uCalm;
out vec3 vPos, vN; out vec4 vCol; out vec2 vUV; flat out int vMat; flat out float vId;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  int id = int(aUV.w + .5); vec4 a = texelFetch(uObj, ivec2(0, id), 0), b = texelFetch(uObj, ivec2(1, id), 0); vMat = int(aUV.z + .5); vId = float(id);
  float t = uGrow - a.w, g = smoothstep(0., 1.4, t), open = smoothstep(.45, 2.3, t); g += .06 * sin(clamp(t / 1.8, 0., 1.) * 3.1416) * step(b.y, .5); open = 1. - pow(1. - open, 1.6);
  vec3 p = mix(aBud, aOpen, open), n = normalize(mix(aN1, aN0, open)), at = a.xyz; float kind = b.y, sway = uCalm * sin(uTime * 1.1 + b.x);
  if (kind < .5) {
    vec3 from = vec3(at.x * .12, .95, at.z * .12); vec3 way = mix(from, at, g); way.xz *= mix(.75, 1., g);
    float k = .012 * sway * g; p.xy = rot(k * 2.2) * p.xy; way.x += k * (at.y - .6) * .8; way.z += uCalm * .010 * sin(uTime * .9 + b.x * 2.) * g * (at.y - .6); p = way + p * mix(.12, 1., g);
  } else if (kind < 1.5) {
    p = at + p * vec3(1, smoothstep(0., 1., t), 1);
  } else if (kind < 2.5) {
    float s = smoothstep(0., 1.05, t); s += .12 * sin(s * 3.1416); float low = max(0., -p.y);
    p.x += uCalm * .035 * low * sin(uTime * 1.2 + low * 2.4); p.z += uCalm * .04 * low * sin(uTime * .9 + low * 2.);
    p = at + p * vec3(s, mix(.3, 1., s) * step(.001, s), s);
  } else if (kind < 6.5) {
    float flap = .95 * sin(uTime * 7.5 + b.x) * (.55 + .45 * sin(uTime * .7 + b.x)) + .25, side = sign(p.x), w = abs(p.x);
    if (abs(p.x) > .012 && vMat == 6) { p = vec3(side * w * cos(flap), p.y, p.z + w * sin(flap)); n = vec3(-side * sin(flap), 0, cos(flap)); }
    p.yz = rot(-.75) * p.yz; n.yz = rot(-.75) * n.yz; float turn = .8 * sin(b.x * 3.) + .3 * sin(uTime * .5 + b.x);
    p.xz = rot(turn) * p.xz; n.xz = rot(turn) * n.xz;
    float come = smoothstep(0., 2.2, t);
    p = p * step(.001, come) + at + vec3(.16 * sin(uTime * .6 + b.x), .12 * sin(uTime * .83 + b.x * 2.), .12 * cos(uTime * .5)) + (1. - come) * vec3(sign(at.x) * 2.4, 1.2, 1.);
  } else {
    float life = fract(at.y + (uGrow - 1.5) * .055), y = mix(4.4, -1.7, life), r = uTime * 1.1 + b.x * 4.;
    p.yz = rot(r) * p.yz; n.yz = rot(r) * n.yz; p.xy = rot(r * .6) * p.xy; n.xy = rot(r * .6) * n.xy;
    p = p * smoothstep(0., .06, life) * smoothstep(1., .92, life) * smoothstep(0., .5, t) + vec3(at.x + .35 * sin(life * 9. + b.x), y, at.z + .25 * cos(life * 7. + b.x));
  }
  p.xz = rot(uSpin) * p.xz; n.xz = rot(uSpin) * n.xz; vPos = p; vN = n; vCol = aCol; vUV = aUV.xy; gl_Position = uVP * vec4(p, 1);
  if (t <= 0.) gl_Position = vec4(9, 9, 9, 1);
}`;

const PAPER_VS =
  HEAD +
  `
layout(location=0) in vec2 aGrid;
uniform mat4 uVP; uniform float uFold, uSpin, uTime, uCalm, uRise, uTurn, uIn; uniform vec2 uSheet; uniform vec3 uFlat;
out vec3 vPos, vN; out vec4 vCol; out vec2 vUV; flat out int vMat; flat out float vId;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 place(vec2 g) {
  vec2 q = vec2(g.x * .5, g.y) * uSheet * uRise; float rho = length(q) + 1e-5, al = atan(q.x, q.y), f = uFold;
  float beta = mix(1.5708, .452, f), sb = sin(beta), cb = cos(beta), phi = al / sb, tilt = f * 1.5708;
  float out_ = rho * sb, up = rho * cb, k = smoothstep(.35, 1., f);
  out_ = mix(out_, max(out_, .19 + .10 * exp(-rho * 2.)), k); float far = smoothstep(.3, 2.2, rho);
  float pleat = .040 * sin(phi * 7. + 1.3 * sin(phi * 2.) + uTurn * 3.) + .018 * sin(phi * 17. + uTurn) * exp(-rho * .6);
  out_ *= 1. + k * (pleat + uIn + .022 * al); out_ += k * .15 * far * far * min(rho, 1.9);
  up += k * (.03 * sin(phi * 9. + uTurn) * far + .10); up += uCalm * .010 * far * sin(uTime * .9 + phi * 2.) * k;
  float c = cos(tilt), s = sin(tilt), r = out_ * cos(phi);
  vec3 p = vec3(out_ * sin(phi), s * up + c * r, c * up - s * r);
  p.xz = rot(uTurn) * p.xz; p = p * mix(uFlat.z, 1., f) + vec3(0, uFlat.x, uFlat.y) * (1. - f); p.xz = rot(uSpin) * p.xz; return p;
}
void main() {
  vec3 p = place(aGrid); float e = .006, a = aGrid.x > 0. ? -e : e, b = aGrid.y > .5 ? -e : e;
  vN = normalize(cross((place(aGrid + vec2(a, 0)) - p) / a, (place(aGrid + vec2(0, b)) - p) / b));
  vPos = p; vUV = vec2(aGrid.x * .5 + .5, aGrid.y); vCol = vec4(1); vMat = 4; vId = uTurn;
  gl_Position = uVP * vec4(p, 1); if (uRise < .01) gl_Position = vec4(9, 9, 9, 1);
}`;

const FS =
  HEAD +
  `
in vec3 vPos, vN; in vec4 vCol; in vec2 vUV; flat in int vMat; flat in float vId; out vec4 o;
uniform vec3 uCam, uTint; uniform mat4 uSun; uniform highp sampler2DShadow uShade;
uniform sampler2D uInk; uniform float uLetter, uInked;
float shade(vec3 p, vec3 n) {
  vec4 q = uSun * vec4(p + n * .035, 1); vec3 c = q.xyz * .5 + .5;
  float a = hash(gl_FragCoord.xy) * 6.283, s = 0.;
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + .5) / 6.) * .0042, k = a + float(i) * 2.4; s += texture(uShade, vec3(c.xy + r * vec2(cos(k), sin(k)), c.z - .0022)); }
  return s / 6.;
}
void main() {
  vec3 n = normalize(vN), V = normalize(uCam - vPos); bool back = dot(n, V) < 0.; if (back) n = -n;
  vec3 col = vCol.rgb; float ao = vCol.a, thin = .55, gloss = .06, power = 24., word = 1.;
  float s = vUV.x, v = vUV.y;
  if (vMat == 0 || vMat == 7) {
    float line = pow(.5 + .5 * sin(v * 38. + 5. * noise(vec2(v * 5., s * 3. + vId))), 2.);
    col *= .86 + .18 * line * (1. - .4 * s) + .07 * noise(vec2(s * 30., v * 14.));
    if (back) col = mix(col, vec3(dot(col, vec3(.33))), .12) * .86;
  } else if (vMat == 1) { thin = .28; gloss = .16; word = 2.; }
  else if (vMat == 2) { thin = .10; gloss = .0; word = 3.; col *= .93 + .07 * sin(v * 160.); }
  else if (vMat == 3) { thin = .12; gloss = .10; col *= .7 + .6 * noise(vPos.xy * 46. + vPos.z * 31.); word = 2.; }
  else if (vMat == 5) { thin = .15; gloss = .75; power = 60.; word = 2.; }
  else if (vMat == 6) { thin = .7; gloss = .25; }
  else if (vMat == 4) {
    word = uLetter > .5 ? 5. : 4.; thin = .46; gloss = .03;
    col = uTint * (.95 + .08 * fbm(vUV * 9. + vId) + .04 * noise(vUV * vec2(240., 60.)));
    if (uLetter > .5) {
      vec2 e = min(vUV, 1. - vUV); col *= 1. - .14 * exp(-min(e.x, e.y) * 24.);
      float ink = texture(uInk, vec2(back ? 1. - s : s, 1. - v)).r;
      float inked = min(1., ink * 2.0) * uInked;
      col = mix(col, vec3(.055, .028, .016), inked * .95);
    }
    ao = mix(.68, 1., smoothstep(.18, 1.50, vPos.y));
  }
  float sh = shade(vPos, n), nl = dot(n, LIGHT), nv = max(dot(n, V), 0.);
  float key = mix(max(nl, 0.), clamp((nl + .35) / 1.35, 0., 1.), .5) * sh, through = max(-nl, 0.) * (.35 + .65 * sh);
  vec3 warm = vec3(1.25, 1.05, .86), cool = vec3(.50, .46, .48), floor_ = vec3(.44, .27, .22);
  vec3 lit = col * (warm * key * 1.04 * mix(.55, 1., ao) + mix(floor_, cool, .5 + .5 * n.y) * .48 * ao + vec3(.28, .22, .18) * nv * ao);
  lit += pow(max(col, 0.), vec3(1.25)) * warm * through * thin * .88 * ao;
  float rim = pow(1. - nv, 3.);
  lit += (col * .9 + (vMat == 0 ? .025 : .08)) * rim * vec3(.80, .84, .98) * (.32 + .55 * max(dot(n, normalize(vec3(.8, .35, -.5))), 0.)) * ao;
  lit += warm * gloss * pow(max(dot(n, normalize(LIGHT + V)), 0.), power) * sh * 2.;
  if (vMat == 2) {
    vec3 h = normalize(LIGHT + V); float hs = dot(n, h);
    lit += (col * 1.6 + .10) * warm * (.62 * pow(max(hs, 0.), 14.) + .70 * pow(max(hs, 0.), 70.)) * (.35 + .65 * sh);
  }
  o = vec4(max(lit, 0.), word / 8.);
}`;

const QUAD_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., .99999, 1); }`;

const DARK_FS = HEAD + `void main() {}`;

const POST =
  HEAD +
  `uniform sampler2D uTex, uDepth, uAO, uGlow, uAtlas, uShape, uWords, uCells;
uniform vec2 uStep, uSize, uCell, uGridSize, uLens;
uniform float uKnee, uTime, uDraw, uFar;
uniform vec4 uLen;
uniform int uEdge;
out vec4 o;
`;

const AO_FS =
  POST +
  `float z(vec2 u) { float d = textureLod(uDepth, u, 0.).r * 2. - 1.; return 2. * .5 * 40. / (40.5 - d * 39.5); }
vec3 P(vec2 u) { float k = z(u); return vec3((u * 2. - 1.) * uLens * k, -k); }
void main() {
  vec2 u = gl_FragCoord.xy * uStep; vec3 p = P(u); if (-p.z > 30.) { o = vec4(1); return; }
  vec2 e = uStep;
  vec3 a = P(u + vec2(e.x, 0)) - p, b = p - P(u - vec2(e.x, 0)), c = P(u + vec2(0, e.y)) - p, d = p - P(u - vec2(0, e.y));
  vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  float s = 0., k = hash(gl_FragCoord.xy) * 6.283;
  for (int i = 0; i < 8; i++) {
    float r = (float(i) + .6) / 8., t = k + float(i) * 2.4;
    vec2 q = u + vec2(cos(t), sin(t)) * r * .26 / (uLens * -p.z) * .5;
    vec3 v = P(q) - p; float l = length(v) + 1e-4;
    s += max(dot(v, n) / l - .12, 0.) * smoothstep(.42, .06, l);
  }
  o = vec4(clamp(1. - s / 8. * 2.4, 0., 1.));
}`;

const SOFT_FS =
  POST +
  `void main() { vec2 u = gl_FragCoord.xy * uStep; float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += textureLod(uTex, u + vec2(x, y) * uStep, 0.).r; o = vec4(s / 9.); }`;

const FETCH = `vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec4 scene(vec2 u) { vec4 c = textureLod(uTex, u, 0.); float a = textureLod(uAO, u, 0.).r; c.rgb *= mix(vec3(1), mix(vec3(.22, .10, .12), vec3(1), a), step(.02, c.a)); return c; }
`;

const CELL_FS =
  POST +
  FETCH +
  `void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); float L[15]; float m = 0., lo = 9., hi = 0.; vec4 mid;
  for (int i = 0; i < 15; i++) {
    vec2 q = (vec2(c) + (vec2(i % 3, 4 - i / 3) + .5) / vec2(3, 5)) * uCell / uSize;
    vec4 s = scene(q); if (i == 7) mid = s;
    float l = dot(pow(film(s.rgb * 1.1), vec3(.4545)), vec3(.35, .5, .15));
    L[i] = l; m += l; lo = min(lo, l); hi = max(hi, l);
  }
  m /= 15.; int kind = int(mid.a * 8. + .5); if (hi < .11 || kind == 5) { o = vec4(0); return; }
  if (hi - lo > .22 + .14 * m) {
    float len = 0.; for (int i = 0; i < 15; i++) { L[i] -= m; len += L[i] * L[i]; }
    len = inversesqrt(len + 1e-6); float best = -9.; int pick = 0;
    for (int g = 1; g <= uEdge; g++) { float s = 0.; for (int i = 0; i < 15; i++) s += L[i] * texelFetch(uShape, ivec2(i, g), 0).r; if (s > best) { best = s; pick = g; } }
    o = vec4(float(pick) / 255., 1, 0, 1); return;
  }
  if (kind < 1) { o = vec4(0); return; }
  int row = int(uGridSize.y) - 1 - c.y, w = kind - 1, len = int(uLen[w]), at = (c.x + row * 7) % len;
  o = vec4(texelFetch(uWords, ivec2(at, w), 0).r, .5, 0, 1);
}`;

const DOWN_FS =
  POST +
  FETCH +
  `void main() {
  vec2 u = gl_FragCoord.xy * uStep, h = uStep * .5;
  vec3 c = textureLod(uTex, u, 0.).rgb * 4. + textureLod(uTex, u + h, 0.).rgb + textureLod(uTex, u - h, 0.).rgb + textureLod(uTex, u + vec2(h.x, -h.y), 0.).rgb + textureLod(uTex, u + vec2(-h.x, h.y), 0.).rgb;
  c /= 8.; if (uKnee > 0.) { c = min(c, 4.); c *= smoothstep(uKnee * .5, uKnee * 1.8, max(c.r, max(c.g, c.b))); }
  o = vec4(c, 1);
}`;

const UP_FS =
  POST +
  `void main() {
  vec2 u = gl_FragCoord.xy * uStep; vec3 c = vec3(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uTex, u + vec2(x, y) * uSize, 0.).rgb * float((2 - abs(x)) * (2 - abs(y)));
  o = vec4(c / 16., 1);
}`;

// Transparent composite so the uploaded full-screen photo shows cleanly behind the 3D bouquet
const FINAL_FS =
  POST +
  FETCH +
  `void main() {
  vec2 u = gl_FragCoord.xy / uSize;
  vec4 s = scene(u);
  bool solid = s.a > .02;
  vec3 c = s.rgb;
  vec2 g = gl_FragCoord.xy / uCell; ivec2 cell = ivec2(g), px = ivec2(fract(g) * uCell);
  vec4 k = texelFetch(uCells, cell, 0); int id = int(k.r * 255. + .5);
  ivec2 a = ivec2(id % 32, id / 32) * ivec2(uCell) + ivec2(px.x, int(uCell.y) - 1 - px.y);
  float ink = id == 0 ? 0. : texelFetch(uAtlas, a, 0).r;
  vec2 mid = (vec2(cell) + .5) * uCell / uSize;
  vec3 soft = mix(c, scene(mid).rgb, .55);
  float fill = id == 0 ? 1. : k.g > .75 ? .54 : .66;
  vec3 drawn = id == 0 || !solid ? c : c * fill + soft * ink * (k.g > .75 ? 1.48 : 1.32);
  c = mix(c, drawn, uDraw);
  vec3 glow = textureLod(uGlow, u, 0.).rgb * .16;
  c = film((c + glow) * 1.18);
  float grey = dot(c, vec3(.3, .59, .11));
  c = max(mix(vec3(grey), c, 1.18), 0.);
  c = pow(c, vec3(1. / 2.2));
  if (solid) {
    o = vec4(c, 1.);
  } else {
    float gLum = max(glow.r, max(glow.g, glow.b));
    float ga = clamp(gLum * 2.2, 0., 0.55);
    o = vec4(c * ga, ga);
  }
}`;

const FLY_VS =
  HEAD +
  `uniform mat4 uVP; uniform float uFly, uTime, uSpin, uPx, uLenW; uniform sampler2D uWords;
flat out int vSlot; out float vA, vK;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_VertexID), a = h(i + .1), b = h(i + .3), c = h(i + .7), d = h(i + .9);
  float life = fract(b + uTime * (0.045 + 0.03 * d));
  float ang = a * 6.283 + uTime * (0.15 + 0.1 * c) + uSpin * 0.4;
  float rad = 1.2 + 1.15 * c + 0.35 * sin(uTime * 0.5 + i);
  vec3 p = vec3(sin(ang) * rad, mix(-0.4, 3.8, life), cos(ang) * rad * 0.85);
  vK = 0.45 + 0.55 * sin(uTime * 0.9 + i * 1.7);
  vA = smoothstep(0., .18, life) * smoothstep(1., .80, life) * smoothstep(0., 1.8, uFly) * 0.56;
  gl_Position = uVP * vec4(p, 1);
  gl_PointSize = uPx * (.042 + .028 * c) / gl_Position.w;
  vSlot = int(texelFetch(uWords, ivec2(gl_VertexID % int(uLenW), 3), 0).r * 255. + .5);
  if (vA <= 0.01) gl_Position = vec4(9, 9, 9, 1);
}`;

const FLY_FS =
  HEAD +
  `uniform sampler2D uAtlas; uniform vec2 uCell; flat in int vSlot; in float vA, vK; out vec4 o;
void main() {
  vec2 p = gl_PointCoord, q = vec2((p.x - .5) * uCell.y / uCell.x + .5, p.y);
  if (q.x < 0. || q.x >= 1.) discard;
  float k = texelFetch(uAtlas, ivec2(vSlot % 32, vSlot / 32) * ivec2(uCell) + ivec2(q * uCell), 0).r;
  vec3 col = mix(vec3(1., .68, .78), vec3(1., .86, .58), vK);
  float a = k * vA;
  o = vec4(col * a, a);
}`;

const STAR_VS =
  HEAD +
  `uniform mat4 uVP; uniform float uSpin, uTime, uOn, uPx; out float vA; out vec3 vTint;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_VertexID), a = h(i + .2) * 6.283, b = h(i + .4), c = h(i + .6);
  vec3 p; bool near_ = gl_VertexID < 34;
  if (near_) {
    float e = b * 1.35 - .1;
    p = vec3(cos(e) * sin(a), sin(e) * 1.1, cos(e) * cos(a)) * 1.42 + vec3(0, 2., 0);
    float s = sin(uSpin), k = cos(uSpin); p.xz = mat2(k, s, -s, k) * p.xz;
  } else {
    p = vec3((h(i + .8) - .5) * 4.6, -.9 + 5. * b, -1.2 + 1.6 * c);
  }
  float t = pow(max(sin(uTime * (.7 + c) + i * 2.4), 0.), near_ ? 10. : 4.);
  vA = t * uOn * (near_ ? smoothstep(-.1, .5, p.z) : .55);
  vTint = mix(vec3(1., .86, .62), vec3(1., .95, .95), c);
  gl_Position = uVP * vec4(p, 1);
  gl_PointSize = uPx * (near_ ? .20 + .22 * c : .10 + .13 * c) / gl_Position.w;
  if (vA < .01) gl_Position = vec4(9, 9, 9, 1);
}`;

const STAR_FS =
  HEAD +
  `in float vA; in vec3 vTint; out vec4 o;
void main() {
  vec2 p = abs(gl_PointCoord * 2. - 1.);
  float l = exp(-p.x * 30.) * pow(max(0., 1. - p.y), 2.5) + exp(-p.y * 30.) * pow(max(0., 1. - p.x), 2.5) + 1.2 * exp(-dot(p, p) * 70.) + .10 * exp(-dot(p, p) * 9.) * (1. - max(p.x, p.y));
  o = vec4(vTint * l * vA, 0);
}`;

const EDGE = [..." .,:;-_=+~\"'^/\\|()[]{}<>!?*#%&@0123456789ABCDEFGHJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const sub = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);
const unit = (v: number[]) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const cross = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a: number[], b: number[]) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    }
  }
  return o;
};
const look = (cam: number[], at: number[]) => {
  const f = unit(sub(at, cam));
  const r = unit(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  return [
    r[0],
    u[0],
    -f[0],
    0,
    r[1],
    u[1],
    -f[1],
    0,
    r[2],
    u[2],
    -f[2],
    0,
    -dot(r, cam),
    -dot(u, cam),
    dot(f, cam),
    1,
  ];
};

function splitGraphemes(text: string): string[] {
  const IntlObj = window.Intl as unknown as {
    Segmenter?: new () => { segment: (s: string) => Iterable<{ segment: string }> };
  };
  if (IntlObj && IntlObj.Segmenter) {
    return [...new IntlObj.Segmenter().segment(text)].map((s) => s.segment);
  }
  return [...text];
}

export function createBouquetWebGL(canvas: HTMLCanvasElement): BouquetEngineHandle | null {
  if (typeof window === 'undefined' || typeof window.buildBouquet !== 'function') {
    return null;
  }

  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererName = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
  const isSoftware = /swiftshader|llvmpipe|software/i.test(rendererName);
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const compileProgram = (vs: string, fs: string) => {
    const p = gl.createProgram();
    if (!p) throw new Error('Unable to create WebGL program');
    const cache: Record<string, WebGLUniformLocation | null> = {};
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type);
      if (!s) throw new Error('Unable to create shader');
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(s) || 'Shader compile error';
        gl.deleteShader(s);
        throw new Error(msg);
      }
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
    }
    return {
      p,
      u: (name: string) => (name in cache ? cache[name] : (cache[name] = gl.getUniformLocation(p, name))),
    };
  };

  let P: Record<string, ReturnType<typeof compileProgram>>;
  try {
    P = {
      plant: compileProgram(PLANT_VS, FS),
      plantDark: compileProgram(PLANT_VS, DARK_FS),
      paper: compileProgram(PAPER_VS, FS),
      paperDark: compileProgram(PAPER_VS, DARK_FS),
      ao: compileProgram(QUAD_VS, AO_FS),
      soft: compileProgram(QUAD_VS, SOFT_FS),
      cell: compileProgram(QUAD_VS, CELL_FS),
      down: compileProgram(QUAD_VS, DOWN_FS),
      up: compileProgram(QUAD_VS, UP_FS),
      final: compileProgram(QUAD_VS, FINAL_FS),
      fly: compileProgram(FLY_VS, FLY_FS),
      star: compileProgram(STAR_VS, STAR_FS),
    };
  } catch (err) {
    console.warn('[bouquet-webgl] shader init failed, falling back to 2D:', err);
    return null;
  }

  const model = window.buildBouquet();
  const noneVao = gl.createVertexArray();
  const plantVao = gl.createVertexArray();
  const sheetVao = gl.createVertexArray();
  const buffers: WebGLBuffer[] = [];

  const fillBuffer = (target: number, data: ArrayBufferView) => {
    const buf = gl.createBuffer();
    if (!buf) throw new Error('Buffer allocation failed');
    buffers.push(buf);
    gl.bindBuffer(target, buf);
    gl.bufferData(target, data as BufferSource, gl.STATIC_DRAW);
  };

  gl.bindVertexArray(plantVao);
  fillBuffer(gl.ARRAY_BUFFER, model.vert);
  [3, 3, 3, 3, 4, 4].reduce((off, n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 80, off);
    return off + n * 4;
  }, 0);
  fillBuffer(gl.ELEMENT_ARRAY_BUFFER, model.index);

  const SX = 90;
  const SY = 46;
  const sg: number[] = [];
  const si: number[] = [];
  for (let i = 0; i <= SY; i++) {
    for (let j = 0; j <= SX; j++) {
      sg.push((j / SX) * 2 - 1, Math.pow(i / SY, 1.15));
    }
  }
  for (let i = 0; i < SY; i++) {
    for (let j = 0; j < SX; j++) {
      const a = i * (SX + 1) + j;
      const b = a + SX + 1;
      si.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  gl.bindVertexArray(sheetVao);
  fillBuffer(gl.ARRAY_BUFFER, new Float32Array(sg));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  fillBuffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(si));
  gl.bindVertexArray(noneVao);

  const NEAR = gl.NEAREST;
  const LIN = gl.LINEAR;

  const makeTexture = (
    w: number,
    h: number,
    inner: number,
    format: number,
    type: number,
    data: ArrayBufferView | null,
    filter: number = LIN,
  ) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === NEAR ? NEAR : LIN);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const objectsTex = makeTexture(2, model.count, gl.RGBA32F, gl.RGBA, gl.FLOAT, model.objects, NEAR);
  const halfFloatOk = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const HDR = halfFloatOk && !isSoftware ? gl.RGBA16F : gl.RGBA8;
  const HT = halfFloatOk && !isSoftware ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  interface Target {
    tex: WebGLTexture | null;
    fb: WebGLFramebuffer | null;
    w: number;
    h: number;
  }

  const makeTarget = (
    w: number,
    h: number,
    inner = HDR,
    format = gl.RGBA,
    type = HT,
    filter: number = LIN,
  ): Target => {
    const tex = makeTexture(w, h, inner, format, type, null, filter);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };

  const SHADOW = isSoftware ? 1024 : 1536;
  const shadowTex = makeTexture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, LIN);
  const shadowFb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);

  let disposed = false;

  // Handwritten Mommy paper card textures mapped onto the bouquet's back cone & front wrap cuff
  const createCardInkTexture = (): WebGLTexture | null => {
    const iw = 1024;
    const ih = 1264;
    const ic = document.createElement('canvas');
    ic.width = iw;
    ic.height = ih;
    const ix = ic.getContext('2d');
    if (!ix) return null;
    ix.fillStyle = '#000';
    ix.fillRect(0, 0, iw, ih);
    ix.fillStyle = '#fff';
    ix.strokeStyle = '#fff';
    ix.textBaseline = 'alphabetic';
    const cardLines = [
      "I'm so sorry I was wrong,",
      "I didn't mean to fuss so long.",
      'I made a mistake and made you sad,',
      'I feel so sorry and so bad.',
      'Please forgive your little one,',
      'You are my brightest, sweetest mom!',
    ];
    const write = (text: string, x: number, y: number, size: number, weight = '400') => {
      ix.font = `${weight} ${size}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      ix.lineWidth = Math.max(1.2, size * 0.025);
      ix.fillText(text, x, y, iw - x - 64);
      ix.strokeText(text, x, y, iw - x - 64);
    };
    // Position heading and opening lines high on the wide flared cream wings behind the blooms
    write('Mommy,', 72, 175, 118, '700');
    ix.textAlign = 'right';
    ix.font = '700 84px "La Belle Aurore", "Cormorant Garamond", cursive';
    ix.lineWidth = 2.2;
    ix.fillText('Sorry...', iw - 72, 170);
    ix.strokeText('Sorry...', iw - 72, 170);
    ix.textAlign = 'left';
    cardLines.forEach((line, i) => {
      write(line, 88, 305 + i * 96, 56, '400');
    });
    ix.textAlign = 'right';
    ix.font = '700 88px "La Belle Aurore", "Cormorant Garamond", cursive';
    ix.lineWidth = 2.4;
    ix.fillText('Punith', iw - 110, 995);
    ix.strokeText('Punith', iw - 110, 995);
    const id = ix.getImageData(0, 0, iw, ih).data;
    const redBuf = new Uint8Array(iw * ih);
    for (let i = 0; i < redBuf.length; i++) redBuf[i] = id[i * 4];
    const tex = makeTexture(iw, ih, gl.R8, gl.RED, gl.UNSIGNED_BYTE, redBuf, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, LIN);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  };

  // Dedicated wide-aspect texture for the curved lower front cuff so text stays legible above the red bow
  const createFrontInkTexture = (): WebGLTexture | null => {
    const iw = 1024;
    const ih = 512;
    const ic = document.createElement('canvas');
    ic.width = iw;
    ic.height = ih;
    const ix = ic.getContext('2d');
    if (!ix) return null;
    ix.fillStyle = '#000';
    ix.fillRect(0, 0, iw, ih);
    ix.fillStyle = '#fff';
    ix.strokeStyle = '#fff';
    ix.textAlign = 'center';
    ix.textBaseline = 'middle';
    const writeC = (text: string, y: number, size: number, weight = '400', maxW = 860) => {
      ix.font = `${weight} ${size}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      ix.lineWidth = Math.max(1.1, size * 0.022);
      ix.fillText(text, iw / 2, y, maxW);
      ix.strokeText(text, iw / 2, y, maxW);
    };
    // Keep text in the wide upper band (v = 0.35..0.90) so the pinched waist above the bow stays clean cream
    writeC('Mommy,', 92, 74, '700', 540);
    writeC("I'm so sorry I was wrong", 168, 44, '400', 620);
    writeC('Please forgive your little one', 228, 38, '400', 520);
    writeC('— Punith', 298, 44, '700', 380);
    const id = ix.getImageData(0, 0, iw, ih).data;
    const redBuf = new Uint8Array(iw * ih);
    for (let i = 0; i < redBuf.length; i++) redBuf[i] = id[i * 4];
    const tex = makeTexture(iw, ih, gl.R8, gl.RED, gl.UNSIGNED_BYTE, redBuf, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, LIN);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  };

  let inkTex: WebGLTexture | null = createCardInkTexture();
  let frontInkTex: WebGLTexture | null = createFrontInkTexture();
  // Refresh both ink textures once the Google handwriting font finishes loading
  if (typeof document !== 'undefined' && document.fonts?.load) {
    void document.fonts
      .load('64px "La Belle Aurore"', 'Mommy Punith sorry')
      .then(() => {
        if (disposed) return;
        const freshBack = createCardInkTexture();
        if (freshBack) {
          if (inkTex) gl.deleteTexture(inkTex);
          inkTex = freshBack;
        }
        const freshFront = createFrontInkTexture();
        if (freshFront) {
          if (frontInkTex) gl.deleteTexture(frontInkTex);
          frontInkTex = freshFront;
        }
      })
      .catch(() => {});
  }

  // Build multilingual "Sorry" glyph atlas from all 117 languages
  const sorryCorpus = SORRY_LANGUAGES.map((l) => l.text.split('/')[0].trim()).join(' ');
  const southCorpus = 'Sorry · ಕ್ಷಮಿಸಿ · மன்னிக்கவும் · క్షమించండి · ക്ഷമിക്കണം · ಕ್ಷಮೆ ಮಲ್ಪುಲೆ · Lo siento · Désolé · ごめんなさい · ';
  let activeHighlight = 'Sorry';

  let atlasTex: WebGLTexture | null = null;
  let shapesTex: WebGLTexture | null = null;
  let wordsTex: WebGLTexture | null = null;
  let lens: [number, number, number, number] = [1, 1, 1, 1];
  let edgeCount = 0;
  let cell: [number, number] = [7, 12];
  let grid: [number, number] = [1, 1];
  let W = 2;
  let H = 2;
  let w = 2;
  let h = 2;

  const setType = () => {
    const list = [...EDGE];
    const where = new Map<string, number>(EDGE.map((c, i) => [c, i]));
    const slot = (ch: string) => {
      if (!where.has(ch)) {
        if (list.length > 254) return 1;
        where.set(ch, list.length);
        list.push(ch);
      }
      return where.get(ch) ?? 1;
    };

    const tight = (t: string) => splitGraphemes(t).filter((c) => /[\p{L}\p{N}]/u.test(c));
    const r0 = tight(`${activeHighlight}Sorry${sorryCorpus.slice(0, 140)}`);
    const r1 = tight(`Sorry${southCorpus}`);
    const r2 = tight(sorryCorpus.slice(0, 220));
    const r3 = splitGraphemes(`${activeHighlight} Sorry ${sorryCorpus.slice(0, 240)} `);
    const rows = [r0, r1, r2, r3].map((r) => (r.length ? r : ['S', 'o', 'r', 'r', 'y']));

    const table = new Uint8Array(512 * 4);
    const nextLens: [number, number, number, number] = [1, 1, 1, 1];
    rows.forEach((r, k) => {
      nextLens[k] = Math.min(512, r.length);
      for (let i = 0; i < nextLens[k]; i++) {
        table[k * 512 + i] = slot(r[i]);
      }
    });
    lens = nextLens;

    if (wordsTex) gl.deleteTexture(wordsTex);
    wordsTex = makeTexture(512, 4, gl.R8, gl.RED, gl.UNSIGNED_BYTE, table, NEAR);

    const [cw, ch] = cell;
    const aw = cw * 32;
    const ah = ch * 8;
    const ac = document.createElement('canvas');
    ac.width = aw;
    ac.height = ah;
    const ax = ac.getContext('2d', { willReadFrequently: true });
    if (!ax) return;
    ax.fillStyle = '#000';
    ax.fillRect(0, 0, aw, ah);
    ax.fillStyle = '#fff';
    ax.textAlign = 'center';
    ax.textBaseline = 'alphabetic';
    ax.font = `700 ${ch * 0.88}px "JetBrains Mono", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", monospace`;
    list.forEach((g, i) => {
      const m = ax.measureText(g).width;
      const k = Math.min(1.12, cw / Math.max(m, 1));
      ax.save();
      ax.beginPath();
      ax.rect((i % 32) * cw, (i >> 5) * ch, cw, ch);
      ax.clip();
      ax.translate((i % 32 + 0.5) * cw, (i >> 5) * ch + ch * 0.77);
      ax.scale(k, 1);
      ax.fillText(g, 0, 0);
      ax.restore();
    });

    const imgData = ax.getImageData(0, 0, aw, ah).data;
    const data = new Uint8Array(aw * ah);
    for (let i = 0; i < data.length; i++) data[i] = imgData[i * 4];

    if (atlasTex) gl.deleteTexture(atlasTex);
    atlasTex = makeTexture(aw, ah, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data, NEAR);

    const shape = new Float32Array(15 * EDGE.length);
    for (let g = 1; g < EDGE.length; g++) {
      const s = new Float32Array(15);
      const n = new Float32Array(15);
      for (let y = 0; y < ch; y++) {
        for (let q = 0; q < cw; q++) {
          const k = Math.min(4, Math.floor((y * 5) / ch)) * 3 + Math.min(2, Math.floor((q * 3) / cw));
          s[k] += data[((g >> 5) * ch + y) * aw + (g % 32) * cw + q];
          n[k]++;
        }
      }
      let m = 0;
      let lenSq = 0;
      for (let i = 0; i < 15; i++) {
        s[i] = s[i] / (n[i] || 1);
        m += s[i] / 15;
      }
      for (let i = 0; i < 15; i++) {
        s[i] -= m;
        lenSq += s[i] * s[i];
      }
      const inv = 1 / Math.sqrt(lenSq + 1);
      for (let i = 0; i < 15; i++) shape[g * 15 + i] = s[i] * inv;
    }

    if (shapesTex) gl.deleteTexture(shapesTex);
    shapesTex = makeTexture(15, EDGE.length, gl.R32F, gl.RED, gl.FLOAT, shape, NEAR);
    edgeCount = EDGE.length - 1;
  };

  interface BuffersSet {
    flat: Target;
    depth: WebGLTexture | null;
    ao: Target;
    soft: Target;
    cells: Target;
    glow: Target[];
  }

  let T: BuffersSet | null = null;
  const dropTarget = (t: Target) => {
    if (t.tex) gl.deleteTexture(t.tex);
    if (t.fb) gl.deleteFramebuffer(t.fb);
  };

  const resize = () => {
    const dpr = clamp(window.devicePixelRatio || 1, 1, isSoftware ? 1 : 1.75);
    W = canvas.width = Math.max(2, Math.round(window.innerWidth * dpr));
    H = canvas.height = Math.max(2, Math.round(window.innerHeight * dpr));
    const scale = isSoftware ? 0.56 : 0.78;
    w = Math.max(2, Math.round(W * scale));
    h = Math.max(2, Math.round(H * scale));
    const cw = Math.max(6, Math.round((H / 1200) * 8.2));
    cell = [cw, Math.round(cw * 1.65)];
    grid = [Math.ceil(W / cell[0]), Math.ceil(H / cell[1])];

    if (T) {
      [T.flat, T.ao, T.soft, T.cells, ...T.glow].forEach(dropTarget);
      if (T.depth) gl.deleteTexture(T.depth);
    }

    const flat = makeTarget(w, h);
    const depth = makeTexture(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, NEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);

    const glow: Target[] = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < 4 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) {
      glow.push(makeTarget(a, b));
    }

    T = {
      flat,
      depth,
      ao: makeTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
      soft: makeTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
      cells: makeTarget(grid[0], grid[1], gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, NEAR),
      glow,
    };

    setType();
  };

  const L = unit([-0.62, 0.78, 0.74]);
  const sun = mul(
    [1 / 2.75, 0, 0, 0, 0, 1 / 2.75, 0, 0, 0, 0, -1 / 6, 0, 0, 0, 0, 1],
    look(
      L.map((x, i) => x * 6 + [0, 1.4, 0][i]),
      [0, 1.4, 0],
    ),
  );

  const view = { spin: 0, push: 0, lift: 0.08, liftTo: 0.08, zoom: 1, zoomTo: 1 };
  let pulseEnergy = 0;

  const camera = () => {
    const fov = Math.tan((14 * Math.PI) / 180);
    const aspect = W / H;
    const tall = 6.0 / 2;
    const wide = 2.65;
    const far = (Math.max(tall / fov, wide / (fov * aspect)) / view.zoom) * (1 - pulseEnergy * 0.035);
    const e = 0.08 + view.lift;
    const mid = mix(1.18, 1.98, smooth(1, 2, view.zoom));
    const cam = [0, mid + far * Math.sin(e), far * Math.cos(e)];
    const n = 0.5;
    const z = 40;
    const proj = [
      1 / (fov * aspect),
      0,
      0,
      0,
      0,
      1 / fov,
      0,
      0,
      0,
      0,
      -(z + n) / (z - n),
      -1,
      0,
      0,
      (-2 * z * n) / (z - n),
      0,
    ];
    return { cam, vp: mul(proj, look(cam, [0, mid, 0])), lens: [fov * aspect, fov] as [number, number], px: H / fov };
  };

  // Outer warm parchment paper card cone + lower front collar + inner sculptural tissue layers
  const CARD_SHEET: [number, number] = [3.42, 4.02];
  const CARD_FRONT: [number, number] = [2.85, 1.56];
  const TISSUE: Array<[[number, number], number, number, [number, number, number]]> = [
    [[2.9, 3.0], 0.38, -0.055, [0.50, 0.24, 0.23]],
    [[2.8, 3.1], -0.46, -0.085, [0.60, 0.38, 0.32]],
    [[3.2, 3.5], 0.12, -0.115, [0.32, 0.12, 0.15]],
  ];
  const FLAT = [-0.5, -0.4, 0.98];

  const bind = (i: number, tex: WebGLTexture | null, p: ReturnType<typeof compileProgram>, name: string) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u(name), i);
  };

  let clock = 0;
  let last = performance.now();
  let frame = 0;
  let rafId = 0;

  const drawSolids = (vp: number[], cam: number[], tissue: number, grow: number, dark: boolean) => {
    const spin = view.spin;
    let p = dark ? P.paperDark : P.paper;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp);
    gl.uniform1f(p.u('uSpin'), spin);
    gl.uniform1f(p.u('uTime'), clock);
    gl.uniform1f(p.u('uCalm'), calm ? 0 : 1);
    gl.uniform3fv(p.u('uFlat'), FLAT);
    if (!dark) {
      gl.uniform3fv(p.u('uCam'), cam);
      gl.uniformMatrix4fv(p.u('uSun'), false, sun);
      bind(0, shadowTex, p, 'uShade');
      bind(1, inkTex, p, 'uInk');
      gl.uniform1f(p.u('uInked'), smooth(0.1, 0.9, clock));
    }
    gl.bindVertexArray(sheetVao);
    if (tissue > 0.01) {
      // Back rolled warm parchment paper card containing the handwritten Mommy note
      gl.uniform2fv(p.u('uSheet'), CARD_SHEET);
      gl.uniform1f(p.u('uTurn'), 0);
      gl.uniform1f(p.u('uIn'), 0);
      gl.uniform1f(p.u('uFold'), 1);
      gl.uniform1f(p.u('uRise'), tissue);
      if (!dark) {
        bind(1, inkTex, p, 'uInk');
        gl.uniform3fv(p.u('uTint'), [0.95, 0.86, 0.68]);
        gl.uniform1f(p.u('uLetter'), 1);
      }
      gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0);

      // Front lower warm parchment wrap cuff displaying the handwritten note above the red bow
      gl.uniform2fv(p.u('uSheet'), CARD_FRONT);
      gl.uniform1f(p.u('uTurn'), Math.PI);
      gl.uniform1f(p.u('uIn'), 0.05);
      gl.uniform1f(p.u('uFold'), 1);
      gl.uniform1f(p.u('uRise'), tissue);
      if (!dark) {
        bind(1, frontInkTex, p, 'uInk');
        gl.uniform3fv(p.u('uTint'), [0.94, 0.85, 0.67]);
        gl.uniform1f(p.u('uLetter'), 1);
      }
      gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0);

      for (const [size, turn, inside, tint] of TISSUE) {
        gl.uniform2fv(p.u('uSheet'), size);
        gl.uniform1f(p.u('uTurn'), turn);
        gl.uniform1f(p.u('uIn'), inside);
        gl.uniform1f(p.u('uFold'), 1);
        gl.uniform1f(p.u('uRise'), tissue);
        if (!dark) {
          gl.uniform3fv(p.u('uTint'), tint);
          gl.uniform1f(p.u('uLetter'), 0);
        }
        gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0);
      }
    }

    p = dark ? P.plantDark : P.plant;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp);
    gl.uniform1f(p.u('uSpin'), spin);
    gl.uniform1f(p.u('uTime'), clock);
    gl.uniform1f(p.u('uGrow'), grow);
    gl.uniform1f(p.u('uCalm'), calm ? 0 : 1);
    bind(2, objectsTex, p, 'uObj');
    if (!dark) {
      gl.uniform3fv(p.u('uCam'), cam);
      gl.uniformMatrix4fv(p.u('uSun'), false, sun);
      bind(0, shadowTex, p, 'uShade');
      bind(1, inkTex, p, 'uInk');
      gl.uniform1f(p.u('uLetter'), 0);
      gl.uniform1f(p.u('uInked'), 0);
    }
    gl.bindVertexArray(plantVao);
    gl.drawElements(gl.TRIANGLES, model.index.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(noneVao);
  };

  const render = () => {
    if (!T) return;
    // Direct lush bouquet bloom (zero letter delay)
    const tissue = smooth(0.0, 1.3, clock);
    const grow = clock * 1.15;
    const drawGlyphs = smooth(0.6, 2.2, clock);
    const c = camera();

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);

    if (frame++ % 2 === 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      drawSolids(sun, c.cam, tissue, grow, true);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, T.flat.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSolids(c.vp, c.cam, tissue, grow, false);

    gl.disable(gl.DEPTH_TEST);
    const full = (prog: ReturnType<typeof compileProgram>, to: Target | null, set: (p: ReturnType<typeof compileProgram>) => void) => {
      gl.useProgram(prog.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
      gl.viewport(0, 0, to ? to.w : W, to ? to.h : H);
      if (to) gl.uniform2f(prog.u('uStep'), 1 / to.w, 1 / to.h);
      set(prog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    full(P.ao, T.ao, (p) => {
      bind(0, T!.depth, p, 'uDepth');
      gl.uniform2fv(p.u('uLens'), c.lens);
    });
    full(P.soft, T.soft, (p) => bind(0, T!.ao.tex, p, 'uTex'));

    let from = T.flat;
    T.glow.forEach((to, i) => {
      full(P.down, to, (p) => {
        bind(0, from.tex, p, 'uTex');
        gl.uniform1f(p.u('uKnee'), i ? 0 : 0.72);
      });
      from = to;
    });

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = T.glow.length - 1; i > 0; i--) {
      full(P.up, T.glow[i - 1], (p) => {
        bind(0, T!.glow[i].tex, p, 'uTex');
        gl.uniform2f(p.u('uSize'), 1 / T!.glow[i].w, 1 / T!.glow[i].h);
      });
    }
    gl.disable(gl.BLEND);

    full(P.cell, T.cells, (p) => {
      bind(0, T!.flat.tex, p, 'uTex');
      bind(1, T!.soft.tex, p, 'uAO');
      bind(2, shapesTex, p, 'uShape');
      bind(3, wordsTex, p, 'uWords');
      gl.uniform2f(p.u('uSize'), W, H);
      gl.uniform2f(p.u('uCell'), cell[0], cell[1]);
      gl.uniform2f(p.u('uGridSize'), grid[0], grid[1]);
      gl.uniform4fv(p.u('uLen'), lens);
      gl.uniform1i(p.u('uEdge'), edgeCount);
    });

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    full(P.final, null, (p) => {
      bind(0, T!.flat.tex, p, 'uTex');
      bind(1, T!.soft.tex, p, 'uAO');
      bind(2, T!.glow[0].tex, p, 'uGlow');
      bind(3, atlasTex, p, 'uAtlas');
      bind(4, T!.cells.tex, p, 'uCells');
      gl.uniform2f(p.u('uSize'), W, H);
      gl.uniform2f(p.u('uCell'), cell[0], cell[1]);
      gl.uniform1f(p.u('uDraw'), drawGlyphs);
      gl.uniform1f(p.u('uTime'), clock);
    });

    // Sparkles around the blooming bouquet
    if (grow > 1.2) {
      const p = P.star;
      gl.useProgram(p.p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(p.u('uVP'), false, c.vp);
      gl.uniform1f(p.u('uSpin'), view.spin);
      gl.uniform1f(p.u('uTime'), clock);
      gl.uniform1f(p.u('uPx'), c.px);
      gl.uniform1f(p.u('uOn'), smooth(1.2, 3.0, grow));
      gl.drawArrays(gl.POINTS, 0, 56);
      gl.disable(gl.BLEND);
    }

    // Orbiting multilingual "Sorry" glyphs
    if (clock > 0.3) {
      const p = P.fly;
      gl.useProgram(p.p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(p.u('uVP'), false, c.vp);
      gl.uniform1f(p.u('uFly'), clock);
      gl.uniform1f(p.u('uTime'), clock);
      gl.uniform1f(p.u('uSpin'), view.spin);
      gl.uniform1f(p.u('uPx'), c.px);
      gl.uniform1f(p.u('uLenW'), lens[3]);
      gl.uniform2f(p.u('uCell'), cell[0], cell[1]);
      bind(0, wordsTex, p, 'uWords');
      bind(1, atlasTex, p, 'uAtlas');
      gl.drawArrays(gl.POINTS, 0, isSoftware ? 72 : 130);
      gl.disable(gl.BLEND);
    }
  };

  let lastDrawTs = 0;
  const loop = (now: number) => {
    if (disposed) return;
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    clock += dt;

    view.spin += dt * (calm ? 0 : 0.16 / view.zoom) + view.push * dt;
    view.push *= Math.exp(-dt * 2.2);
    view.lift += (view.liftTo - view.lift) * (1 - Math.exp(-dt * 7));
    view.zoom += (view.zoomTo - view.zoom) * (1 - Math.exp(-dt * 7));
    pulseEnergy *= Math.exp(-dt * 4.5);

    // Gentle pacing on CPU/software renderers so UI stays silky responsive
    const minFrameMs = isSoftware ? 65 : 16;
    if (now - lastDrawTs >= minFrameMs) {
      lastDrawTs = now;
      render();
    }

    rafId = requestAnimationFrame(loop);
  };

  resize();
  window.addEventListener('resize', resize);
  rafId = requestAnimationFrame(loop);

  return {
    orbit: (dx: number, dy: number) => {
      view.spin -= dx * 0.007;
      view.push = clamp(-dx * 0.35, -3.5, 3.5);
      view.liftTo = clamp(view.liftTo + dy * 0.003, -0.18, 0.72);
    },
    zoomBy: (factor: number) => {
      view.zoomTo = clamp(view.zoomTo * factor, 0.9, 2.8);
    },
    replayBloom: () => {
      clock = 0;
      view.spin = 0;
      view.push = 0;
      view.zoomTo = 1;
      frame = 0;
    },
    pulse: () => {
      pulseEnergy = Math.min(1, pulseEnergy + 0.85);
      view.push += (Math.random() < 0.5 ? -1 : 1) * 0.35;
    },
    setHighlightedWord: (word: string) => {
      activeHighlight = word || 'Sorry';
      if (T) setType();
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (T) {
        [T.flat, T.ao, T.soft, T.cells, ...T.glow].forEach(dropTarget);
        if (T.depth) gl.deleteTexture(T.depth);
      }
      [objectsTex, shadowTex, atlasTex, shapesTex, wordsTex, inkTex, frontInkTex].forEach((tex) => {
        if (tex) gl.deleteTexture(tex);
      });
      if (shadowFb) gl.deleteFramebuffer(shadowFb);
      buffers.forEach((b) => gl.deleteBuffer(b));
      [plantVao, sheetVao, noneVao].forEach((v) => {
        if (v) gl.deleteVertexArray(v);
      });
      Object.values(P).forEach((prog) => gl.deleteProgram(prog.p));
    },
  };
}
