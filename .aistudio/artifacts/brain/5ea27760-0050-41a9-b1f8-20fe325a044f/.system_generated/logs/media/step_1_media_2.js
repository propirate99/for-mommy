/* A letter folds itself into a bouquet, and the bouquet is drawn with the words of the letter. Made by Rohit, CodeSmash (@codesmash.rohit) */
(() => {
'use strict';
const $ = id => document.getElementById(id), query = new URLSearchParams(location.search), canvas = $('c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (query.has('clean')) document.body.classList.add('clean');
if (!gl) { $('problem').hidden = false; $('problem').textContent = 'This page needs WebGL 2. Please open it in a newer browser.'; return; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------- shaders ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec3 LIGHT = normalize(vec3(-.62, .78, .74));
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 5.) * .29 + noise(p * 4.3 + 9.) * .16; }
`;
const PLANT_VS = HEAD + `
layout(location=0) in vec3 aOpen; layout(location=1) in vec3 aBud; layout(location=2) in vec3 aN0; layout(location=3) in vec3 aN1; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aUV;
uniform sampler2D uObj; uniform mat4 uVP; uniform float uTime, uGrow, uSpin, uCalm;
out vec3 vPos, vN; out vec4 vCol; out vec2 vUV; flat out int vMat; flat out float vId;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  int id = int(aUV.w + .5); vec4 a = texelFetch(uObj, ivec2(0, id), 0), b = texelFetch(uObj, ivec2(1, id), 0); vMat = int(aUV.z + .5); vId = float(id);
  float t = uGrow - a.w, g = smoothstep(0., 1.5, t), open = smoothstep(.55, 2.5, t); g += .06 * sin(clamp(t / 1.9, 0., 1.) * 3.1416) * step(b.y, .5); open = 1. - pow(1. - open, 1.6);
  vec3 p = mix(aBud, aOpen, open), n = normalize(mix(aN1, aN0, open)), at = a.xyz; float kind = b.y, sway = uCalm * sin(uTime * 1.1 + b.x);
  if (kind < .5) { // flowers and leaves rise out of the paper
    vec3 from = vec3(at.x * .12, .95, at.z * .12); vec3 way = mix(from, at, g); way.xz *= mix(.75, 1., g);
    float k = .012 * sway * g; p.xy = rot(k * 2.2) * p.xy; way.x += k * (at.y - .6) * .8; way.z += uCalm * .010 * sin(uTime * .9 + b.x * 2.) * g * (at.y - .6); p = way + p * mix(.12, 1., g);
  } else if (kind < 1.5) { p = at + p * vec3(1, smoothstep(0., 1., t), 1);
  } else if (kind < 2.5) { float s = smoothstep(0., 1.1, t); s += .12 * sin(s * 3.1416); float low = max(0., -p.y); p.x += uCalm * .035 * low * sin(uTime * 1.2 + low * 2.4); p.z += uCalm * .04 * low * sin(uTime * .9 + low * 2.); p = at + p * vec3(s, mix(.3, 1., s) * step(.001, s), s);
  } else if (kind < 6.5) { // butterflies
    float flap = .95 * sin(uTime * 7.5 + b.x) * (.55 + .45 * sin(uTime * .7 + b.x)) + .25, side = sign(p.x), w = abs(p.x); if (abs(p.x) > .012 && vMat == 6) { p = vec3(side * w * cos(flap), p.y, p.z + w * sin(flap)); n = vec3(-side * sin(flap), 0, cos(flap)); }
    p.yz = rot(-.75) * p.yz; n.yz = rot(-.75) * n.yz; float turn = .8 * sin(b.x * 3.) + .3 * sin(uTime * .5 + b.x); p.xz = rot(turn) * p.xz; n.xz = rot(turn) * n.xz;
    float come = smoothstep(0., 2.6, t); p = p * step(.001, come) + at + vec3(.16 * sin(uTime * .6 + b.x), .12 * sin(uTime * .83 + b.x * 2.), .12 * cos(uTime * .5)) + (1. - come) * vec3(sign(at.x) * 2.4, 1.2, 1.);
  } else { // loose petals
    float life = fract(at.y + (uGrow - 2.) * .055), y = mix(4.4, -1.7, life), r = uTime * 1.1 + b.x * 4.; p.yz = rot(r) * p.yz; n.yz = rot(r) * n.yz; p.xy = rot(r * .6) * p.xy; n.xy = rot(r * .6) * n.xy;
    p = p * smoothstep(0., .06, life) * smoothstep(1., .92, life) * smoothstep(0., .6, t) * step(at.y + (uGrow - 2.) * .055, 60.) + vec3(at.x + .35 * sin(life * 9. + b.x), y, at.z + .25 * cos(life * 7. + b.x));
  }
  p.xz = rot(uSpin) * p.xz; n.xz = rot(uSpin) * n.xz; vPos = p; vN = n; vCol = aCol; vUV = aUV.xy; gl_Position = uVP * vec4(p, 1);
  if (t <= 0.) gl_Position = vec4(9, 9, 9, 1);
}`;
const PAPER_VS = HEAD + `
layout(location=0) in vec2 aGrid;
uniform mat4 uVP; uniform float uFold, uSpin, uTime, uCalm, uRise, uTurn, uIn; uniform vec2 uSheet; uniform vec3 uFlat;
out vec3 vPos, vN; out vec4 vCol; out vec2 vUV; flat out int vMat; flat out float vId;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 place(vec2 g) { // a flat sheet rolled round the point in the middle of its lower edge: it bends but never stretches
  vec2 q = vec2(g.x * .5, g.y) * uSheet * uRise; float rho = length(q) + 1e-5, al = atan(q.x, q.y), f = uFold;
  float beta = mix(1.5708, .452, f), sb = sin(beta), cb = cos(beta), phi = al / sb, tilt = f * 1.5708;
  float out_ = rho * sb, up = rho * cb, k = smoothstep(.35, 1., f);
  out_ = mix(out_, max(out_, .19 + .10 * exp(-rho * 2.)), k); float far = smoothstep(.3, 2.2, rho);
  float pleat = .040 * sin(phi * 7. + 1.3 * sin(phi * 2.) + uTurn * 3.) + .018 * sin(phi * 17. + uTurn) * exp(-rho * .6);
  out_ *= 1. + k * (pleat + uIn + .022 * al); out_ += k * .15 * far * far * min(rho, 1.9) + (1. - f) * f * .10 * sin(q.x * 3. + q.y * 2.);
  up += k * (.03 * sin(phi * 9. + uTurn) * far + .10); up += uCalm * .010 * far * sin(uTime * .9 + phi * 2.) * k;
  float c = cos(tilt), s = sin(tilt), r = out_ * cos(phi);
  vec3 p = vec3(out_ * sin(phi), s * up + c * r, c * up - s * r); p.z += (1. - f) * .05 * sin(q.x * 1.7 + 1.) * sin(q.y * 1.3 + uTime * .8 * uCalm);
  p.xz = rot(uTurn) * p.xz; p = p * mix(uFlat.z, 1., f) + vec3(0, uFlat.x, uFlat.y) * (1. - f); p.xz = rot(uSpin) * p.xz; return p;
}
void main() { vec3 p = place(aGrid); float e = .006, a = aGrid.x > 0. ? -e : e, b = aGrid.y > .5 ? -e : e; vN = normalize(cross((place(aGrid + vec2(a, 0)) - p) / a, (place(aGrid + vec2(0, b)) - p) / b));
  vPos = p; vUV = vec2(aGrid.x * .5 + .5, aGrid.y); vCol = vec4(1); vMat = 4; vId = uTurn; gl_Position = uVP * vec4(p, 1); if (uRise < .01) gl_Position = vec4(9, 9, 9, 1); }`;
const FS = HEAD + `
in vec3 vPos, vN; in vec4 vCol; in vec2 vUV; flat in int vMat; flat in float vId; out vec4 o;
uniform vec3 uCam, uTint; uniform mat4 uSun; uniform highp sampler2DShadow uShade; uniform sampler2D uInk; uniform float uInked, uLetter, uFold, uTime;
float shade(vec3 p, vec3 n) { vec4 q = uSun * vec4(p + n * .035, 1); vec3 c = q.xyz * .5 + .5; float a = hash(gl_FragCoord.xy) * 6.283, s = 0.; for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + .5) / 6.) * .0042, k = a + float(i) * 2.4; s += texture(uShade, vec3(c.xy + r * vec2(cos(k), sin(k)), c.z - .0022)); } return s / 6.; }
void main() {
  vec3 n = normalize(vN), V = normalize(uCam - vPos); bool back = dot(n, V) < 0.; if (back) n = -n;
  vec3 col = vCol.rgb; float ao = vCol.a, thin = .55, gloss = .06, power = 24., word = 1., inked = 0.;
  float s = vUV.x, v = vUV.y;
  if (vMat == 0 || vMat == 7) { float line = pow(.5 + .5 * sin(v * 38. + 5. * noise(vec2(v * 5., s * 3. + vId))), 2.); col *= .86 + .18 * line * (1. - .4 * s) + .07 * noise(vec2(s * 30., v * 14.)); if (back) col = mix(col, vec3(dot(col, vec3(.33))), .12) * .86; }
  else if (vMat == 1) { thin = .28; gloss = .16; word = 2.; }
  else if (vMat == 2) { thin = .10; gloss = .0; word = 3.; col *= .93 + .07 * sin(v * 160.); }
  else if (vMat == 3) { thin = .12; gloss = .10; col *= .7 + .6 * noise(vPos.xy * 46. + vPos.z * 31.); word = 2.; }
  else if (vMat == 5) { thin = .15; gloss = .75; power = 60.; word = 2.; }
  else if (vMat == 6) { thin = .7; gloss = .25; }
  else if (vMat == 4) {
    word = uLetter > .5 ? 4. : 1.; thin = .50; gloss = .03; col = uTint * (.94 + .10 * fbm(vUV * 9. + vId) + .05 * noise(vUV * vec2(240., 60.)));
    if (uLetter > .5) {
      vec2 e = min(vUV, 1. - vUV); col *= 1. - .16 * exp(-min(e.x, e.y) * 26.); 
      float ink = texture(uInk, vec2(back ? 1. - s : s, 1. - v)).r, line = floor((1. - v) * 16.), wet = (line + s) / 16.; inked = min(1., ink * 1.9) * smoothstep(wet - .02, wet, uInked * 1.04); col = mix(col, vec3(.012, .005, .012), inked * .97);
    }
    ao = mix(1., mix(.45, 1., smoothstep(.3, 1.7, vPos.y)), uFold);
  }
  float sh = shade(vPos, n), nl = dot(n, LIGHT), nv = max(dot(n, V), 0.);
  float key = mix(max(nl, 0.), clamp((nl + .35) / 1.35, 0., 1.), .5) * sh, through = max(-nl, 0.) * (.35 + .65 * sh);
  vec3 warm = vec3(1.22, 1.03, .82), cool = vec3(.46, .43, .43), floor_ = vec3(.44, .27, .20);
  vec3 lit = col * (warm * key * .98 * mix(.55, 1., ao) + mix(floor_, cool, .5 + .5 * n.y) * .44 * ao + vec3(.25, .20, .165) * nv * ao);
  lit += pow(max(col, 0.), vec3(1.25)) * warm * through * thin * .85 * ao;
  float rim = pow(1. - nv, 3.); lit += (col * .9 + (vMat == 0 ? .025 : .08)) * rim * vec3(.72, .78, .95) * (.30 + .55 * max(dot(n, normalize(vec3(.8, .35, -.5))), 0.)) * ao;
  lit += warm * gloss * pow(max(dot(n, normalize(LIGHT + V)), 0.), power) * sh * 2.;
  if (vMat == 2) { vec3 h = normalize(LIGHT + V); float hs = dot(n, h); lit += (col * 1.6 + .10) * warm * (.62 * pow(max(hs, 0.), 14.) + .70 * pow(max(hs, 0.), 70.)) * (.35 + .65 * sh); }
  if (vMat == 4 && uLetter > .5) lit *= mix(.56, 1., uFold) * mix(1., .55, inked * (1. - uFold));
  o = vec4(max(lit, 0.), word / 8.);
}`;
const QUAD_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., .99999, 1); }`;
const BACK_FS = HEAD + `uniform vec2 uSize, uMid; uniform float uTime, uGlowing; out vec4 o; void main() { // a dark painted wall, lit from the upper left
  vec2 p = (gl_FragCoord.xy - uMid * uSize) / uSize.y; float r = length(p * vec2(1., .85) - vec2(-.05, .06));
  float paint = fbm(p * vec2(5., 4.) + fbm(p * 3.) * 1.6), brush = noise(vec2(p.x * 9. + p.y * 5., p.y * 42. - p.x * 20.));
  vec3 c = mix(vec3(.0035, .0115, .0170), vec3(.0006, .0024, .0050), smoothstep(.05, .95, r)); c += vec3(.036, .008, .014) * exp(-r * r * 8.) * uGlowing; c *= .62 + .62 * paint + .16 * brush;
  vec2 q = p - vec2(-.62, .62); float a = atan(q.y, q.x); float ray = noise(vec2(a * 11., uTime * .05)) * .6 + noise(vec2(a * 27., 3. - uTime * .04)) * .4; c += vec3(.055, .038, .020) * smoothstep(.35, .95, ray) * exp(-length(q) * 1.9) * smoothstep(-1.5, -.8, a) * smoothstep(.1, -.35, a);
  for (int i = 0; i < 22; i++) { float f = float(i), h = hash(vec2(f, 3.1)), k = hash(vec2(f, 7.7)), m = hash(vec2(f, 1.3)); vec2 at = vec2((h - .5) * 2.3, (k - .5) * 1.05) + .02 * vec2(sin(uTime * .13 + f), cos(uTime * .11 + f * 2.)); float R = .014 + .050 * m * m, d = length(p - at);
    c += mix(vec3(1., .52, .20), vec3(1., .26, .34), step(.62, m)) * smoothstep(R, R * .82, d) * (.55 + .45 * smoothstep(R * .5, R, d)) * .085 * (.55 + .45 * sin(uTime * .5 + f * 4.)) * smoothstep(.12, .55, abs(at.x)) * uGlowing * (1. - .6 * m); }
  o = vec4(c, 0); }`;
const DARK_FS = HEAD + `void main() {}`;
const POST = HEAD + `uniform sampler2D uTex, uDepth, uAO, uGlow, uAtlas, uShape, uWords, uCells; uniform vec2 uStep, uSize, uCell, uGridSize, uLens; uniform float uKnee, uTime, uDraw, uCols, uFar; uniform vec4 uLen; uniform int uEdge; out vec4 o;
`;
const AO_FS = POST + `float z(vec2 u) { float d = textureLod(uDepth, u, 0.).r * 2. - 1.; return 2. * .5 * 40. / (40.5 - d * 39.5); }
vec3 P(vec2 u) { float k = z(u); return vec3((u * 2. - 1.) * uLens * k, -k); }
void main() { vec2 u = gl_FragCoord.xy * uStep; vec3 p = P(u); if (-p.z > 30.) { o = vec4(1); return; }
  vec2 e = uStep; vec3 a = P(u + vec2(e.x, 0)) - p, b = p - P(u - vec2(e.x, 0)), c = P(u + vec2(0, e.y)) - p, d = p - P(u - vec2(0, e.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  float s = 0., k = hash(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 12; i++) { float r = (float(i) + .6) / 12., t = k + float(i) * 2.4; vec2 q = u + vec2(cos(t), sin(t)) * r * .26 / (uLens * -p.z) * .5; vec3 v = P(q) - p; float l = length(v) + 1e-4; s += max(dot(v, n) / l - .12, 0.) * smoothstep(.42, .06, l); }
  o = vec4(clamp(1. - s / 12. * 2.6, 0., 1.)); }`;
const SOFT_FS = POST + `void main() { vec2 u = gl_FragCoord.xy * uStep; float s = 0.; for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) s += textureLod(uTex, u + (vec2(x, y) - .5) * uStep, 0.).r; o = vec4(s / 16.); }`;
const FETCH = `vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec4 scene(vec2 u) { vec4 c = textureLod(uTex, u, 0.); float a = textureLod(uAO, u, 0.).r; c.rgb *= mix(vec3(1), mix(vec3(.16, .07, .07), vec3(1), a), step(.02, c.a)); return c; }
`;
const CELL_FS = POST + FETCH + `// picks one letter for every small cell: a word letter on calm areas, the best fitting shape on edges
void main() { ivec2 c = ivec2(gl_FragCoord.xy); float L[15]; float m = 0., lo = 9., hi = 0.; vec4 mid;
  for (int i = 0; i < 15; i++) { vec2 q = (vec2(c) + (vec2(i % 3, 4 - i / 3) + .5) / vec2(3, 5)) * uCell / uSize; vec4 s = scene(q); if (i == 7) mid = s; float l = dot(pow(film(s.rgb * 1.1), vec3(.4545)), vec3(.35, .5, .15)); L[i] = l; m += l; lo = min(lo, l); hi = max(hi, l); }
  m /= 15.; int kind = int(mid.a * 8. + .5); if (hi < .13) { o = vec4(0); return; }
  if (hi - lo > .20 + .14 * m) { float len = 0.; for (int i = 0; i < 15; i++) { L[i] -= m; len += L[i] * L[i]; } len = inversesqrt(len + 1e-6); float best = -9.; int pick = 0;
    for (int g = 1; g <= uEdge; g++) { float s = 0.; for (int i = 0; i < 15; i++) s += L[i] * texelFetch(uShape, ivec2(i, g), 0).r; if (s > best) { best = s; pick = g; } } o = vec4(float(pick) / 255., 1, 0, 1); return; }
  if (kind < 1) { o = vec4(0); return; } int row = int(uGridSize.y) - 1 - c.y, w = kind - 1, len = int(uLen[w]), at = w == 3 ? (c.x + row * int(uGridSize.x)) % len : (c.x + row * 5) % len; o = vec4(texelFetch(uWords, ivec2(at, w), 0).r, .5, 0, 1); }`;
const DOWN_FS = POST + FETCH + `void main() { vec2 u = gl_FragCoord.xy * uStep, h = uStep * .5; vec3 c = textureLod(uTex, u, 0.).rgb * 4. + textureLod(uTex, u + h, 0.).rgb + textureLod(uTex, u - h, 0.).rgb + textureLod(uTex, u + vec2(h.x, -h.y), 0.).rgb + textureLod(uTex, u + vec2(-h.x, h.y), 0.).rgb; c /= 8.; if (uKnee > 0.) { c = min(c, 4.); c *= smoothstep(uKnee * .5, uKnee * 1.8, max(c.r, max(c.g, c.b))); } o = vec4(c, 1); }`;
const UP_FS = POST + `void main() { vec2 u = gl_FragCoord.xy * uStep; vec3 c = vec3(0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uTex, u + vec2(x, y) * uSize, 0.).rgb * float((2 - abs(x)) * (2 - abs(y))); o = vec4(c / 16., 1); }`;
const FINAL_FS = POST + FETCH + `void main() { vec2 u = gl_FragCoord.xy / uSize; vec4 s = scene(u); vec3 c = s.rgb;
  vec2 g = gl_FragCoord.xy / uCell; ivec2 cell = ivec2(g), px = ivec2(fract(g) * uCell); vec4 k = texelFetch(uCells, cell, 0); int id = int(k.r * 255. + .5); ivec2 a = ivec2(id % 32, id / 32) * ivec2(uCell) + ivec2(px.x, int(uCell.y) - 1 - px.y);
  float ink = id == 0 ? 0. : texelFetch(uAtlas, a, 0).r; vec2 mid = (vec2(cell) + .5) * uCell / uSize; vec3 soft = mix(c, scene(mid).rgb, .55);
  float fill = id == 0 ? 1. : k.g > .75 ? .50 : .62; vec3 drawn = id == 0 || s.a < .06 ? c : c * fill + soft * ink * (k.g > .75 ? 1.55 : 1.35); c = mix(c, drawn, uDraw);
  c += textureLod(uGlow, u, 0.).rgb * .16; vec2 v = u - .5; c *= 1. - .55 * dot(v, v);
  c = film(c * 1.14); float grey = dot(c, vec3(.3, .59, .11)); c = max(mix(vec3(grey), c, 1.16), 0.); c = pow(c, vec3(1. / 2.2)); c += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) / 120.; o = vec4(c, 1); }`;
const FLY_VS = HEAD + `uniform mat4 uVP; uniform float uFly, uTime, uSpin, uPx; uniform vec3 uFlat; uniform vec2 uSheet; uniform float uLenW; uniform sampler2D uWords; flat out int vSlot; out float vA, vK;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() { float i = float(gl_VertexID), a = h(i + .1), b = h(i + .3), c = h(i + .7), d = h(i + .9); // words lift off the page and fly into the flowers
  vec3 from = vec3((a - .5) * uSheet.x * .8, (.15 + .75 * b) * uSheet.y, 0) * uFlat.z + vec3(0, uFlat.x, uFlat.y + .05);
  float th = c * 6.283, e = acos(1. - d * .9); vec3 to = vec3(sin(th) * sin(e), cos(e) * 1.05, cos(th) * sin(e)) * 1.12 + vec3(0, 2., 0); float s = sin(uSpin), co = cos(uSpin); to.xz = mat2(co, s, -s, co) * to.xz;
  float t = clamp((uFly - (1. - b) * 1.5 - c * 1.1) / (1.5 + d * .9), 0., 1.), k = t * t * (3. - 2. * t); vec3 mid = vec3((a - .5) * 4.2, 1.2 + 2.6 * d, 1.2 + c); vec3 p = mix(mix(from, mid, k), mix(mid, to, k), k);
  vK = smoothstep(.12, .5, t); vA = t <= 0. || t >= 1. ? 0. : smoothstep(0., .12, t) * smoothstep(1., .82, t); gl_Position = uVP * vec4(p, 1); gl_PointSize = uPx * (.075 + .06 * c) / gl_Position.w; vSlot = int(texelFetch(uWords, ivec2(gl_VertexID % int(uLenW), 3), 0).r * 255. + .5); if (vA <= 0.) gl_Position = vec4(9, 9, 9, 1); }`;
const FLY_FS = HEAD + `uniform sampler2D uAtlas; uniform vec2 uCell; flat in int vSlot; in float vA, vK; out vec4 o; void main() { vec2 p = gl_PointCoord, q = vec2((p.x - .5) * uCell.y / uCell.x + .5, p.y); if (q.x < 0. || q.x >= 1.) discard; float k = texelFetch(uAtlas, ivec2(vSlot % 32, vSlot / 32) * ivec2(uCell) + ivec2(q * uCell), 0).r; o = vec4(mix(vec3(.16, .07, .06), vec3(1., .76, .42), vK) * k * vA, k * vA * (1. - .6 * vK)); }`;

const STAR_VS = HEAD + `uniform mat4 uVP; uniform float uSpin, uTime, uOn, uPx; out float vA; out vec3 vTint;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() { float i = float(gl_VertexID), a = h(i + .2) * 6.283, b = h(i + .4), c = h(i + .6); vec3 p; bool near_ = gl_VertexID < 34; // glints on the flowers, then a few in the air
  if (near_) { float e = b * 1.35 - .1; p = vec3(cos(e) * sin(a), sin(e) * 1.1, cos(e) * cos(a)) * 1.42 + vec3(0, 2., 0); float s = sin(uSpin), k = cos(uSpin); p.xz = mat2(k, s, -s, k) * p.xz; } else p = vec3((h(i + .8) - .5) * 4.6, -.9 + 5. * b, -1.2 + 1.6 * c);
  float t = pow(max(sin(uTime * (.7 + c) + i * 2.4), 0.), near_ ? 10. : 4.); vA = t * uOn * (near_ ? smoothstep(-.1, .5, p.z) : .55); vTint = mix(vec3(1., .86, .62), vec3(1., .95, .95), c); gl_Position = uVP * vec4(p, 1); gl_PointSize = uPx * (near_ ? .20 + .22 * c : .10 + .13 * c) / gl_Position.w; if (vA < .01) gl_Position = vec4(9, 9, 9, 1); }`;
const STAR_FS = HEAD + `in float vA; in vec3 vTint; out vec4 o; void main() { vec2 p = abs(gl_PointCoord * 2. - 1.); float l = exp(-p.x * 30.) * pow(max(0., 1. - p.y), 2.5) + exp(-p.y * 30.) * pow(max(0., 1. - p.x), 2.5) + 1.2 * exp(-dot(p, p) * 70.) + .10 * exp(-dot(p, p) * 9.) * (1. - max(p.x, p.y)); o = vec4(vTint * l * vA, 0); }`;

function program(vs, fs) {
  const p = gl.createProgram(), at = {};
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return { p, u: n => n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n)) };
}
const P = { plant: program(PLANT_VS, FS), plantDark: program(PLANT_VS, DARK_FS), paper: program(PAPER_VS, FS), paperDark: program(PAPER_VS, DARK_FS), back: program(QUAD_VS, BACK_FS), ao: program(QUAD_VS, AO_FS), soft: program(QUAD_VS, SOFT_FS), cell: program(QUAD_VS, CELL_FS), down: program(QUAD_VS, DOWN_FS), up: program(QUAD_VS, UP_FS), final: program(QUAD_VS, FINAL_FS), fly: program(FLY_VS, FLY_FS), star: program(STAR_VS, STAR_FS) };

/* ---------- shapes on the graphics card ---------- */
const model = buildBouquet(), none = gl.createVertexArray(), plant = gl.createVertexArray(), sheet = gl.createVertexArray();
const fill = (target, data) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); };
gl.bindVertexArray(plant); fill(gl.ARRAY_BUFFER, model.vert); [3, 3, 3, 3, 4, 4].reduce((off, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 80, off); return off + n * 4; }, 0); fill(gl.ELEMENT_ARRAY_BUFFER, model.index);
const SX = 110, SY = 56, sg = [], si = []; for (let i = 0; i <= SY; i++) for (let j = 0; j <= SX; j++) sg.push(j / SX * 2 - 1, Math.pow(i / SY, 1.15)); for (let i = 0; i < SY; i++) for (let j = 0; j < SX; j++) { const a = i * (SX + 1) + j, b = a + SX + 1; si.push(a, a + 1, b, a + 1, b + 1, b); }
gl.bindVertexArray(sheet); fill(gl.ARRAY_BUFFER, new Float32Array(sg)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); fill(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(si)); gl.bindVertexArray(none);

const NEAR = gl.NEAREST, LIN = gl.LINEAR;
function texture(w, h, inner, format, type, data, filter = LIN) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter == NEAR ? NEAR : LIN], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
const objects = texture(2, model.count, gl.RGBA32F, gl.RGBA, gl.FLOAT, model.objects, NEAR);
const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), HDR = half ? gl.RGBA16F : gl.RGBA8, HT = half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
function target(w, h, inner = HDR, format = gl.RGBA, type = HT, filter = LIN) { const tex = texture(w, h, inner, format, type, null, filter), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fb, w, h }; }
const SHADOW = 1536, shadow = { tex: texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null), fb: gl.createFramebuffer() };
gl.bindTexture(gl.TEXTURE_2D, shadow.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);

/* ---------- the letter: ink on paper, and the letters used for drawing ---------- */
const SAMPLE = { to: 'Meera', msg: 'I am not good at saying this out loud, so I wrote it down. You make ordinary days feel like a holiday.', from: 'Kabir' };
let letter = SAMPLE, ink = null, atlas = null, shapes = null, words = null, lens = [1, 1, 1, 1], edgeCount = 0;
const EDGE = [..." .,:;-_=+~\"'^/\\|()[]{}<>!?*#%&@0123456789ABCDEFGHJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"];
const split = text => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter().segment(text)].map(s => s.segment) : [...text];
function writeInk() {
  const w = 1024, h = 1264, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'alphabetic';
  const font = s => `${s}px "La Belle Aurore", "Noto Sans Tamil", "Nirmala UI", cursive`, left = 96, wide = w - 180; let size = 104, lines;
  for (; size > 40; size -= 4) { x.font = font(size); lines = []; let line = ''; for (const word of letter.msg.split(/\s+/)) { const next = line ? line + ' ' + word : word; if (x.measureText(next).width > wide && line) { lines.push(line); line = word; } else line = next; } lines.push(line); if (lines.length * size * 1.16 < 760 && lines.every(l => x.measureText(l).width <= wide)) break; }
  const write = (text, a, y, s) => { x.font = font(s); while (x.measureText(text).width > w - a - 60 && s > 30) x.font = font(s -= 4); x.lineWidth = s * .022; x.fillText(text, a, y); x.strokeText(text, a, y); };
  if (letter.to) write(letter.to + ',', left - 10, 170, 128); const top = letter.to ? 170 + size * 1.5 : 160 + size * .4; lines.forEach((l, i) => write(l, left, top + i * size * 1.16, size)); if (letter.from) write(letter.from, w * .52, Math.min(h - 70, top + lines.length * size * 1.16 + 70), 118);
  if (ink) gl.deleteTexture(ink); ink = texture(w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, red(x, w, h), gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, LIN); gl.generateMipmap(gl.TEXTURE_2D);
}
const red = (x, w, h) => { const d = x.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o; };
function setType() { // one small picture of every letter that is needed, at the exact size of a cell
  const list = [...EDGE], where = new Map(EDGE.map((c, i) => [c, i])), slot = c => { if (!where.has(c)) { if (list.length > 254) return 1; where.set(c, list.length); list.push(c); } return where.get(c); };
  const tight = t => split(t).filter(c => /[\p{L}\p{N}]/u.test(c)), name = tight(letter.to), body = tight(letter.msg), sign = tight(letter.from), rows = [name.length ? [...name] : body, body, sign.length ? sign : body, split(letter.msg.trim().replace(/\s+/g, ' ') + ' ')].map(r => r.length ? r : ['*']);
  const table = new Uint8Array(512 * 4); rows.forEach((r, k) => { lens[k] = Math.min(512, r.length); for (let i = 0; i < lens[k]; i++) table[k * 512 + i] = slot(r[i]); });
  if (words) gl.deleteTexture(words); words = texture(512, 4, gl.R8, gl.RED, gl.UNSIGNED_BYTE, table, NEAR);
  const [cw, ch] = cell, w = cw * 32, h = ch * 8, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `700 ${ch * .92}px Consolas, "DejaVu Sans Mono", Menlo, "Nirmala UI", monospace`;
  list.forEach((g, i) => { const m = x.measureText(g).width, k = Math.min(1.12, cw / Math.max(m, 1)); x.save(); x.beginPath(); x.rect(i % 32 * cw, (i >> 5) * ch, cw, ch); x.clip(); x.translate((i % 32 + .5) * cw, (i >> 5) * ch + ch * .77); x.scale(k, 1); x.fillText(g, 0, 0); x.restore(); });
  const data = red(x, w, h), shape = new Float32Array(15 * EDGE.length); if (atlas) gl.deleteTexture(atlas); atlas = texture(w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data, NEAR);
  for (let g = 1; g < EDGE.length; g++) { const s = new Float32Array(15), n = new Float32Array(15); for (let y = 0; y < ch; y++) for (let q = 0; q < cw; q++) { const k = Math.min(4, y * 5 / ch | 0) * 3 + Math.min(2, q * 3 / cw | 0); s[k] += data[((g >> 5) * ch + y) * w + g % 32 * cw + q]; n[k]++; } let m = 0, l = 0; s.forEach((v, i) => { s[i] = v / (n[i] || 1); m += s[i] / 15; }); s.forEach((v, i) => { s[i] = v - m; l += s[i] * s[i]; }); s.forEach((v, i) => shape[g * 15 + i] = v / Math.sqrt(l + 1)); }
  if (shapes) gl.deleteTexture(shapes); shapes = texture(15, EDGE.length, gl.R32F, gl.RED, gl.FLOAT, shape, NEAR); edgeCount = EDGE.length - 1;
}

/* ---------- picture buffers ---------- */
let W, H, w, h, T = null, quality = 1, cell = [6, 10], grid = [1, 1];
const drop = t => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); };
let film = null;
function resize() {
  const dpr = clamp(devicePixelRatio || 1, 1, 2), k = Math.min(Math.max(dpr, 1500 / innerHeight), 2000 / innerHeight, 2.5, Math.max(1, Math.sqrt(2.6e6 / (innerWidth * innerHeight)))); W = canvas.width = Math.max(2, Math.round(innerWidth * k)); H = canvas.height = Math.max(2, Math.round(innerHeight * k));
  if (film) { [W, H] = film; canvas.width = W; canvas.height = H; }
  w = Math.max(2, Math.round(W * quality * .75)); h = Math.max(2, Math.round(H * quality * .75)); const cw = Math.max(6, Math.round(H / 1920 * 7.4)); cell = [cw, Math.round(cw * 1.7)]; grid = [Math.ceil(W / cell[0]), Math.ceil(H / cell[1])];
  if (T) { [T.flat, T.ao, T.soft, T.cells, ...T.glow].forEach(drop); gl.deleteTexture(T.depth); gl.deleteFramebuffer(T.main); T.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  const samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES) || [0])[0] || 0); T = { main: gl.createFramebuffer(), rb: [], flat: target(w, h), depth: texture(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, NEAR), ao: target(w >> 1, h >> 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), soft: target(w >> 1, h >> 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), cells: target(grid[0], grid[1], gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, NEAR), glow: [] };
  for (const [f, at] of [[HDR, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, T.main); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb); T.rb.push(rb); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.flat.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.depth, 0);
  for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) T.glow.push(target(a, b)); setType();
}

/* ---------- camera ---------- */
const sub = (a, b) => a.map((x, i) => x - b[i]), unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const look = (cam, at) => { const f = unit(sub(at, cam)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f); return [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, cam), -dot(u, cam), dot(f, cam), 1]; };
const L = unit([-.62, .78, .74]), sun = mul([1 / 2.75, 0, 0, 0, 0, 1 / 2.75, 0, 0, 0, 0, -1 / 6, 0, 0, 0, 0, 1], look(L.map((x, i) => x * 6 + [0, 1.4, 0][i]), [0, 1.4, 0]));
const view = { spin: 0, push: 0, lift: 0, liftTo: 0, zoom: 1, zoomTo: 1 };
function camera(t, fold) {
  const fov = Math.tan(13.5 * Math.PI / 180), aspect = W / H, bar = document.body.classList.contains('clean') ? 0 : .10, tall = 5.45 / (1 - bar) / 2, wide = 2.26, far = Math.max(tall / fov, wide / (fov * aspect)) / view.zoom * mix(1, .985, fold);
  const e = .10 * fold + view.lift, mid = mix(1.44 - bar * 2.4, 2.12, smooth(1, 2, view.zoom)), cam = [0, mid + far * Math.sin(e), far * Math.cos(e)], n = .5, z = 40;
  return { cam, vp: mul([1 / (fov * aspect), 0, 0, 0, 0, 1 / fov, 0, 0, 0, 0, -(z + n) / (z - n), -1, 0, 0, -2 * z * n / (z - n), 0], look(cam, [0, mid, 0])), lens: [fov * aspect, fov], px: H / fov };
}

/* ---------- time ---------- */
let clock = 0, last = 0, hold = 1.7, seen = 0, slow = 0;
const begin = (gift) => { clock = 0; view.spin = 0; view.push = 0; view.zoomTo = 1; hold = gift ? clamp(2.4 + letter.msg.length * .022, 2.6, 7) : 2.2; };
const stage = () => { const t = clock - hold, f = clamp(t / 2.5); return { fold: f * f * f * (f * (f * 6 - 15) + 10), grow: t - 1.35, tissue: smooth(1.2, 2.7, t), inked: clamp(clock / Math.min(1.6, hold * .6)), draw: smooth(-.1, 1.3, t), fly: t + .15, spin: smooth(2, 7, t) }; };
function live(dt) { clock += dt; const s = stage(); view.spin += dt * (calm ? 0 : .20 * s.spin / view.zoom) + view.push * dt; view.push *= Math.exp(-dt * 2.2); view.lift += (view.liftTo - view.lift) * (1 - Math.exp(-dt * 7)); view.zoom += (view.zoomTo - view.zoom) * (1 - Math.exp(-dt * 7)); $('bar').classList.toggle('on', s.grow > 2.6); }

/* ---------- drawing ---------- */
const bind = (i, tex, p, name) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u(name), i); }, f1 = (p, n, v) => gl.uniform1f(p.u(n), v), f2 = (p, n, a, b) => gl.uniform2f(p.u(n), a, b);
const SHEET = [3.05, 3.76], FLAT = [-.50, -.4, .98], TISSUE = [[[2.9, 3.0], .38, -.055, [.62, .30, .29]], [[2.8, 3.1], -.46, -.085, [.74, .48, .40]], [[3.2, 3.5], .12, -.115, [.40, .15, .18]]];
let eye;
function solids(vp, s, dark) {
  const spin = view.spin; let p = dark ? P.paperDark : P.paper; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); f1(p, 'uSpin', spin); f1(p, 'uTime', clock); f1(p, 'uCalm', calm ? 0 : 1); gl.uniform3fv(p.u('uFlat'), FLAT);
  if (!dark) { gl.uniform3fv(p.u('uCam'), eye.cam); gl.uniformMatrix4fv(p.u('uSun'), false, sun); bind(0, shadow.tex, p, 'uShade'); bind(1, ink, p, 'uInk'); f1(p, 'uInked', s.inked); }
  gl.bindVertexArray(sheet); const one = (size, turn, inside, tint, fold, rise, isLetter) => { gl.uniform2fv(p.u('uSheet'), size); f1(p, 'uTurn', turn); f1(p, 'uIn', inside); f1(p, 'uFold', fold); f1(p, 'uRise', rise); if (!dark) { gl.uniform3fv(p.u('uTint'), tint); f1(p, 'uLetter', isLetter ? 1 : 0); } gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0); };
  one(SHEET, 0, 0, [.80, .69, .51], s.fold, 1, true); if (s.tissue > 0) for (const [size, turn, inside, tint] of TISSUE) one(size, turn, inside, tint, 1, s.tissue, false);
  if (s.grow > -.7) { p = dark ? P.plantDark : P.plant; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); f1(p, 'uSpin', spin); f1(p, 'uTime', clock); f1(p, 'uGrow', s.grow); f1(p, 'uCalm', calm ? 0 : 1); bind(2, objects, p, 'uObj'); if (!dark) { gl.uniform3fv(p.u('uCam'), eye.cam); gl.uniformMatrix4fv(p.u('uSun'), false, sun); bind(0, shadow.tex, p, 'uShade'); bind(1, ink, p, 'uInk'); } gl.bindVertexArray(plant); gl.drawElements(gl.TRIANGLES, model.index.length, gl.UNSIGNED_INT, 0); }
  gl.bindVertexArray(none);
}
let frame = 0;
function draw() {
  const s = stage(), c = eye = camera(clock, s.fold); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  if (frame++ % 2 == 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); solids(sun, s, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.main); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); solids(c.vp, s, false);
  let p = P.back; gl.useProgram(p.p); f2(p, 'uSize', w, h); f2(p, 'uMid', .5, .55); f1(p, 'uTime', clock); f1(p, 'uGlowing', .5 + .5 * smooth(0, 3, s.grow)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, NEAR); gl.disable(gl.DEPTH_TEST);
  const full = (prog, to, set) => { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); if (to) f2(prog, 'uStep', 1 / to.w, 1 / to.h); set(prog); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  full(P.ao, T.ao, p => { bind(0, T.depth, p, 'uDepth'); gl.uniform2fv(p.u('uLens'), c.lens); }); full(P.soft, T.soft, p => bind(0, T.ao.tex, p, 'uTex'));
  let from = T.flat; T.glow.forEach((to, i) => { full(P.down, to, p => { bind(0, from.tex, p, 'uTex'); f1(p, 'uKnee', i ? 0 : .75); }); from = to; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.glow.length - 1; i > 0; i--) full(P.up, T.glow[i - 1], p => { bind(0, T.glow[i].tex, p, 'uTex'); f2(p, 'uSize', 1 / T.glow[i].w, 1 / T.glow[i].h); }); gl.disable(gl.BLEND);
  full(P.cell, T.cells, p => { bind(0, T.flat.tex, p, 'uTex'); bind(1, T.soft.tex, p, 'uAO'); bind(2, shapes, p, 'uShape'); bind(3, words, p, 'uWords'); f2(p, 'uSize', W, H); f2(p, 'uCell', ...cell); f2(p, 'uGridSize', ...grid); gl.uniform4fv(p.u('uLen'), lens); gl.uniform1i(p.u('uEdge'), edgeCount); });
  full(P.final, null, p => { bind(0, T.flat.tex, p, 'uTex'); bind(1, T.soft.tex, p, 'uAO'); bind(2, T.glow[0].tex, p, 'uGlow'); bind(3, atlas, p, 'uAtlas'); bind(4, T.cells.tex, p, 'uCells'); f2(p, 'uSize', W, H); f2(p, 'uCell', ...cell); f1(p, 'uDraw', s.draw); f1(p, 'uTime', clock); });
  if (s.grow > 2) { p = P.star; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniformMatrix4fv(p.u('uVP'), false, c.vp); f1(p, 'uSpin', view.spin); f1(p, 'uTime', clock); f1(p, 'uPx', c.px); f1(p, 'uOn', smooth(2, 4, s.grow)); gl.drawArrays(gl.POINTS, 0, 64); gl.disable(gl.BLEND); }
  if (s.fly > 0 && s.fly < 5.2) { p = P.fly; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(p.u('uVP'), false, c.vp); f1(p, 'uFly', s.fly); f1(p, 'uTime', clock); f1(p, 'uSpin', view.spin); f1(p, 'uPx', c.px); f1(p, 'uLenW', lens[3]); gl.uniform3fv(p.u('uFlat'), FLAT); gl.uniform2fv(p.u('uSheet'), SHEET); f2(p, 'uCell', ...cell); bind(0, words, p, 'uWords'); bind(1, atlas, p, 'uAtlas'); gl.drawArrays(gl.POINTS, 0, 260); gl.disable(gl.BLEND); }
}
function loop(now) {
  const gap = now - last; last = now; if (!paused) { live(clamp(gap / 1000, 0, .05)); draw(); }
  if (!paused && clock > 1 && gap < 250 && quality > .75) { slow += gap; if (++seen >= 45) { if (slow / seen > 30) { quality *= .8; resize(); draw(); } slow = seen = 0; } }
  requestAnimationFrame(loop);
}
let paused = false;

/* ---------- touch ---------- */
const held = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch {} held.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => { const p = held.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; held.set(e.pointerId, [e.clientX, e.clientY]);
  if (held.size == 1 && stage().fold > .9) { view.spin -= dx * .007; view.push = clamp(-dx * .4, -4, 4); view.liftTo = clamp(view.liftTo + dy * .003, -.18, .75); }
  if (held.size == 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.zoomTo = clamp(view.zoomTo * d / pinch, 1, 3.5); pinch = d; } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { held.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoomTo = clamp(view.zoomTo * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * .0022), 1, 3.5); }, { passive: false });

/* ---------- words and buttons ---------- */
const clean = (v, n) => split((v || '').trim()).slice(0, n).join('').trim();
async function send(next, gift) { letter = next; document.title = next.to ? `For ${next.to}` : 'A letter for you'; paused = true; try { await Promise.race([document.fonts.load('100px "La Belle Aurore"', 'abc'), new Promise(r => setTimeout(r, 2500))]); } catch {} writeInk(); setType(); begin(gift); if (calm) clock = hold + 9; paused = false; }
$('again').addEventListener('click', () => begin(letter !== SAMPLE));
const say = (b, text) => { const old = b.dataset.label || (b.dataset.label = b.textContent); b.textContent = text; clearTimeout(b.wait); b.wait = setTimeout(() => b.textContent = old, 1800); };
$('save').addEventListener('click', () => { draw(); canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `bouquet${letter.to ? ' for ' + letter.to : ''}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say($('save'), 'Saved'); }, 'image/png'); });
addEventListener('resize', () => { resize(); draw(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

const given = { to: clean(query.get('to'), 24), msg: clean(query.get('msg'), 240), from: clean(query.get('from'), 24) }, gift = /[\p{L}\p{N}]/u.test(given.msg);
writeInk(); resize(); send(gift ? given : SAMPLE, gift); requestAnimationFrame(now => { last = now; loop(now); });
window.letterTest = { at: (t, spin) => { paused = true; clock = hold + t; if (spin !== undefined) view.spin = spin; frame = 0; draw(); }, play: () => paused = false, film: (W, H, detail) => { film = [W, H]; quality = detail / .75; paused = true; resize(); }, shot: (t, spin, zoom, lift) => { paused = true; clock = t; view.spin = spin; view.zoom = view.zoomTo = zoom; view.lift = view.liftTo = lift; frame = 0; draw(); }, view, step: dt => { live(dt); draw(); }, state: () => ({ clock, hold, W, H, w, h, quality, cell, grid, half, verts: model.vert.length / 20, error: gl.getError() }) };
})();
