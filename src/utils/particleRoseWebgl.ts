/**
 * WebGL2 3D Particle Rose Engine (Seed & Full 36-Rose Bouquet)
 *
 * Pure TypeScript + WebGL2 port of `rose-bouquet-standalone.html`:
 * - Supports `mode: 'bouquet'` (Page 2): full 31 roses in 4 concentric dome rings + 5 buds,
 *   47 emerald serrated leaves, 36 curved thorny stems, 1800 crimson/peach dust particles,
 *   30-second assembly/unfolding choreography + continuous gentle wind & orbital drift,
 *   plus interactive pointer orbit, wheel/pinch zoom, tap wind/shimmer pulse, and replay.
 * - Supports `mode: 'seed'` (Page 1 Seed): single sculpted crimson particle rose bud seed
 *   with swirling particle halo using the exact same `B6`/`H6` & `G6`/`W6` shaders.
 *   Reactively gathers particles and swells/unfolds as the user holds the seed button.
 */

export type ParticleRoseMode = 'seed' | 'bouquet';

export interface ParticleRoseHandle {
  dispose: () => void;
  orbit: (dx: number, dy: number) => void;
  zoomBy: (factor: number) => void;
  replayBloom: () => void;
  pulse: () => void;
  setHoldState: (state: { progress: number; holding: boolean; bloomT: number }) => void;
}

class V3 {
  constructor(
    public x = 0,
    public y = 0,
    public z = 0,
  ) {}
  clone(): V3 {
    return new V3(this.x, this.y, this.z);
  }
  set(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  add(v: V3): this {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  sub(v: V3): this {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }
  multiplyScalar(s: number): this {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }
  addScaledVector(v: V3, s: number): this {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }
  dot(v: V3): number {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  cross(v: V3): this {
    const ax = this.x;
    const ay = this.y;
    const az = this.z;
    const bx = v.x;
    const by = v.y;
    const bz = v.z;
    this.x = ay * bz - az * by;
    this.y = az * bx - ax * bz;
    this.z = ax * by - ay * bx;
    return this;
  }
  length(): number {
    return Math.hypot(this.x, this.y, this.z);
  }
  normalize(): this {
    const l = this.length();
    return l > 0 ? this.multiplyScalar(1 / l) : this.set(0, 0, 0);
  }
  distanceTo(v: V3): number {
    return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
  }
  toArray(arr: Float32Array, offset: number): void {
    arr[offset] = this.x;
    arr[offset + 1] = this.y;
    arr[offset + 2] = this.z;
  }
}

const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);

function clamp(x: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, x));
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 1831565813) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class CubicBezierCurve3 {
  private lut: number[] = [];
  constructor(
    public p0: V3,
    public p1: V3,
    public p2: V3,
    public p3: V3,
  ) {
    this.buildLut();
  }
  getPoint(t: number): V3 {
    const s = 1 - t;
    const s2 = s * s;
    const t2 = t * t;
    return new V3(
      s2 * s * this.p0.x + 3 * s2 * t * this.p1.x + 3 * s * t2 * this.p2.x + t2 * t * this.p3.x,
      s2 * s * this.p0.y + 3 * s2 * t * this.p1.y + 3 * s * t2 * this.p2.y + t2 * t * this.p3.y,
      s2 * s * this.p0.z + 3 * s2 * t * this.p1.z + 3 * s * t2 * this.p2.z + t2 * t * this.p3.z,
    );
  }
  getTangent(t: number): V3 {
    const s = 1 - t;
    const a = 3 * s * s;
    const b = 6 * s * t;
    const c = 3 * t * t;
    return new V3(
      a * (this.p1.x - this.p0.x) + b * (this.p2.x - this.p1.x) + c * (this.p3.x - this.p2.x),
      a * (this.p1.y - this.p0.y) + b * (this.p2.y - this.p1.y) + c * (this.p3.y - this.p2.y),
      a * (this.p1.z - this.p0.z) + b * (this.p2.z - this.p1.z) + c * (this.p3.z - this.p2.z),
    ).normalize();
  }
  private buildLut(divisions = 64): void {
    this.lut = [0];
    let prev = this.getPoint(0);
    let sum = 0;
    for (let i = 1; i <= divisions; i++) {
      const cur = this.getPoint(i / divisions);
      sum += cur.distanceTo(prev);
      this.lut.push(sum);
      prev = cur;
    }
  }
  getLength(): number {
    return this.lut[this.lut.length - 1];
  }
  mapUtoT(u: number): number {
    const total = this.getLength();
    const target = clamp(u, 0, 1) * total;
    const n = this.lut.length - 1;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.lut[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const l0 = this.lut[i];
    const l1 = this.lut[i + 1] ?? l0;
    const frac = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
    return (i + frac) / n;
  }
}

class CurvePath2Seg {
  private cumLens: number[];
  private totalLen: number;
  constructor(private curves: CubicBezierCurve3[]) {
    let acc = 0;
    this.cumLens = curves.map((c) => {
      acc += c.getLength();
      return acc;
    });
    this.totalLen = acc || 1;
  }
  private locate(u: number): { curve: CubicBezierCurve3; t: number } {
    const d = clamp(u, 0, 1) * this.totalLen;
    let prev = 0;
    for (let i = 0; i < this.curves.length; i++) {
      if (d <= this.cumLens[i] || i === this.curves.length - 1) {
        const segLen = Math.max(1e-6, this.cumLens[i] - prev);
        return { curve: this.curves[i], t: this.curves[i].mapUtoT((d - prev) / segLen) };
      }
      prev = this.cumLens[i];
    }
    return { curve: this.curves[0], t: 0 };
  }
  getPointAt(u: number): V3 {
    const { curve, t } = this.locate(u);
    return curve.getPoint(t);
  }
  getTangentAt(u: number): V3 {
    const { curve, t } = this.locate(u);
    return curve.getTangent(t);
  }
}

// Constants verbatim from rose-bouquet-standalone.html
const TOTAL_DUR = 30;
const DOME_CENTER = v3(0, 1.5, -2.6);
const DOME_RADIUS = 3.55;
const TIE_PT = v3(0.05, -2.7, -1.3);
const STEM_BOTTOM_Y = -7.2;
const DEG = Math.PI / 180;
const GOLDEN_ANG = 2.39996323;

interface RoseSpec {
  id: number;
  p: number;
  a: number;
  size: number;
  appear: number;
  bloom: number;
  dur: number;
  final: number;
  head: V3;
  axis: V3;
  spin: number;
  tone: number;
}

interface LeafSpec {
  id: number;
  base: V3;
  dirv: V3;
  normal: V3;
  size: number;
  appear: number;
  seed: number;
  rose: number;
}

const sphereDir = (pDeg: number, aDeg: number) =>
  v3(
    Math.sin(pDeg * DEG) * Math.cos(aDeg * DEG),
    Math.sin(pDeg * DEG) * Math.sin(aDeg * DEG),
    Math.cos(pDeg * DEG),
  );

function buildBouquetSpecs(): { roses: RoseSpec[]; leaves: LeafSpec[] } {
  const rng = makeRng(2026);
  const jitter = (n: number) => (rng() - 0.5) * 2 * n;
  const rings: [number, number, number][] = [
    [0, 1, 0.66],
    [23, 6, 0.62],
    [45, 11, 0.6],
    [66, 13, 0.57],
  ];
  const raw: Omit<RoseSpec, 'id' | 'head' | 'axis' | 'spin' | 'tone'>[] = [];
  let idx = 0;
  const totalMain = 31;
  rings.forEach(([p, count, size], ringIdx) => {
    for (let o = 0; o < count; o++) {
      const a = (o / count) * 360 + ringIdx * 17 + 90;
      const frac = idx / (totalMain - 1);
      const appear = idx === 0 ? 0.4 : 1.4 + frac * 14.2 + jitter(0.4);
      const bloom = 17 + ringIdx * 1.25 + rng() * 1.6;
      const half = (ringIdx === 2 && o % 4 === 1) || (ringIdx === 3 && o % 5 === 2);
      raw.push({ p, a, size, appear, bloom, dur: 5.6 - ringIdx * 0.4 + jitter(0.5), final: half ? 0.6 : 1 });
      idx++;
    }
  });
  [
    [34, 60],
    [34, 240],
    [56, 150],
    [56, 330],
    [76, 90],
  ].forEach(([p, a], r) => {
    raw.push({
      p,
      a,
      size: 0.38,
      appear: [3.2, 4.6, 11.5, 13, 14.6][r],
      bloom: 21 + r * 0.5,
      dur: 3,
      final: [0.18, 0.3, 0.24, 0.4, 0.2][r],
    });
  });

  const roses: RoseSpec[] = raw.map((spec, id) => {
    const dir = sphereDir(spec.p + jitter(3), spec.a + jitter(4)).normalize();
    const head = DOME_CENTER.clone().addScaledVector(dir, DOME_RADIUS * (spec.size < 0.45 ? 0.95 : 1));
    const axis = dir.clone().add(v3(jitter(0.18), jitter(0.12) + 0.06, jitter(0.08))).normalize();
    return {
      ...spec,
      id,
      size: spec.size * (1 + jitter(0.06)),
      head,
      axis,
      spin: rng() * Math.PI * 2,
      tone: 0.86 + rng() * 0.26,
    };
  });

  const lrng = makeRng(77);
  const nearestRose = (pos: V3) => {
    let best = 0;
    let bestD = 1e9;
    for (const r of roses) {
      const d = r.head.distanceTo(pos);
      if (d < bestD) {
        bestD = d;
        best = r.id;
      }
    }
    return best;
  };
  const leaves: LeafSpec[] = [];
  const leafRings: [number, number][] = [
    ...Array.from({ length: 6 }, (_, i): [number, number] => [12, i * 60 + 30]),
    ...Array.from({ length: 10 }, (_, i): [number, number] => [34, i * 36 + 8]),
    ...Array.from({ length: 12 }, (_, i): [number, number] => [56, i * 30 + 20]),
    ...Array.from({ length: 12 }, (_, i): [number, number] => [77, i * 30 + 5]),
  ];
  leafRings.forEach(([p, a], r) => {
    const nrm = sphereDir(p + (lrng() - 0.5) * 6, a + (lrng() - 0.5) * 10).normalize();
    const base = DOME_CENTER.clone().addScaledVector(nrm, DOME_RADIUS * (p > 70 ? 0.93 : 0.84));
    const flat = v3(nrm.x, nrm.y, 0).normalize();
    if (!isFinite(flat.x) || flat.length() < 0.1) flat.set(Math.cos(a * DEG), Math.sin(a * DEG), 0);
    const dirv = flat.clone().multiplyScalar(0.8).addScaledVector(nrm, 0.55).normalize();
    leaves.push({
      id: r,
      base,
      dirv,
      normal: nrm,
      size: p > 70 ? 0.85 + lrng() * 0.25 : p < 20 ? 0.4 + lrng() * 0.1 : 0.5 + lrng() * 0.18,
      appear: 5.5 + lrng() * 9 + (p > 60 ? 2 : 0),
      seed: lrng(),
      rose: nearestRose(base),
    });
  });
  for (let i = 0; i < 7; i++) {
    const ang = (205 + i * 21) * DEG;
    const base = v3(TIE_PT.x + Math.cos(ang) * 0.35, TIE_PT.y + 1.25 + Math.sin(ang) * 0.2, TIE_PT.z - 0.2 + lrng() * 0.3);
    const dirv = v3(Math.cos(ang) * 0.85, Math.sin(ang) * 0.5 - 0.15, 0.25).normalize();
    leaves.push({
      id: leaves.length,
      base,
      dirv,
      normal: v3(0, 0.35, 1).normalize(),
      size: 0.7 + lrng() * 0.2,
      appear: 7 + lrng() * 6,
      seed: lrng(),
      rose: -1,
    });
  }

  return { roses, leaves };
}

function buildStemCurve(rose: RoseSpec): CurvePath2Seg {
  const p0 = rose.head.clone().addScaledVector(rose.axis, -0.12 * rose.size);
  const p1 = p0.clone().addScaledVector(rose.axis, -1.6);
  const p2 = TIE_PT.clone().add(v3((rose.head.x - TIE_PT.x) * 0.18, 1.2, 0));
  const p3 = TIE_PT.clone().add(v3((rose.head.x - TIE_PT.x) * 0.04, 0, (rose.head.z - TIE_PT.z) * 0.04));
  const end = v3(-(rose.head.x - TIE_PT.x) * 0.12, STEM_BOTTOM_Y, TIE_PT.z + (rose.id % 3) * 0.1);
  const seg1 = new CubicBezierCurve3(p0, p1, p2, p3);
  const seg2 = new CubicBezierCurve3(
    p3,
    p3.clone().add(p3.clone().sub(p2).multiplyScalar(0.5)),
    end.clone().add(v3(0, 1.6, 0)),
    end,
  );
  return new CurvePath2Seg([seg1, seg2]);
}

const petalDensityShape = (u: number) => {
  const x = 2 * Math.pow(u, 1.3) - 1;
  return Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 2.4)));
};

function generateRoseParticles(roses: RoseSpec[], perRoseTarget: number) {
  const cap = Math.ceil(roses.length * perRoseTarget * 1.08);
  const aRoseA = new Float32Array(cap * 4);
  const aRoseB = new Float32Array(cap * 4);
  const aRoseT = new Float32Array(cap * 4);
  const aPetal = new Float32Array(cap * 4);
  const aPetal2 = new Float32Array(cap * 4);
  const aUV = new Float32Array(cap * 4);
  let count = 0;
  const PETAL_LAYERS = 22;

  for (const rose of roses) {
    const rng = makeRng(1000 + rose.id);
    const petals = Array.from({ length: PETAL_LAYERS }, (_, idx) => {
      const k = idx / (PETAL_LAYERS - 1);
      return {
        k,
        theta: idx * GOLDEN_ANG + rose.spin + (rng() - 0.5) * 0.15,
        L: (0.36 + 0.78 * Math.pow(k, 0.8)) * (0.93 + rng() * 0.14),
        W: (0.24 + 0.58 * Math.pow(k, 0.7)) * (0.9 + rng() * 0.2),
        r0: 0.05 + 0.2 * k,
        jit: (rng() - 0.5) * 9,
      };
    });
    const weights = petals.map((p) => p.L * p.W);
    const sumW = weights.reduce((a, b) => a + b, 0);
    const sepalN = Math.round(perRoseTarget * 0.06);
    const coreN = Math.round(perRoseTarget * 0.025);
    const petalTotal = perRoseTarget - sepalN - coreN;

    const push = (
      p: { theta: number; k: number; L: number; W: number; r0: number; jit: number },
      u: number,
      v: number,
      kind: number,
    ) => {
      aRoseA.set([rose.head.x, rose.head.y, rose.head.z, rose.size], count * 4);
      aRoseB.set([rose.axis.x, rose.axis.y, rose.axis.z, rose.spin], count * 4);
      aRoseT.set([rose.appear, rose.bloom, rose.dur, rose.final], count * 4);
      aPetal.set([p.theta, p.k, p.L, p.W], count * 4);
      aPetal2.set([p.r0, p.jit, kind, rose.id], count * 4);
      aUV.set([u, v, rng(), rng()], count * 4);
      count++;
    };

    petals.forEach((p, wIdx) => {
      const n = Math.round((petalTotal * weights[wIdx]) / sumW);
      for (let i = 0; i < n; i++) {
        let u: number;
        let v: number;
        if (i % 9 === 0) {
          u = 0.08 + rng() * 0.92;
          v = (rng() < 0.5 ? -1 : 1) * (0.95 + rng() * 0.05);
          if (rng() < 0.3) {
            u = 0.94 + rng() * 0.06;
            v = rng() * 2 - 1;
          }
        } else {
          do {
            u = rng();
          } while (rng() > petalDensityShape(u) + 0.05);
          v = rng() * 2 - 1;
        }
        push(p, u, v, 0);
      }
    });

    for (let s = 0; s < 5; s++) {
      const sep = { theta: (s / 5) * Math.PI * 2 + rose.spin + 0.4, k: 0.5, L: 1 + rng() * 0.2, W: 0.26, r0: 0.27, jit: 0 };
      for (let i = 0; i < sepalN / 5; i++) push(sep, Math.sqrt(rng()), rng() * 2 - 1, 1);
    }

    const core = { theta: 0, k: 0, L: 0, W: 0, r0: 0, jit: 0 };
    for (let i = 0; i < coreN; i++) push(core, rng(), rng(), 2);
  }

  return {
    count,
    attributes: {
      aRoseA: aRoseA.slice(0, count * 4),
      aRoseB: aRoseB.slice(0, count * 4),
      aRoseT: aRoseT.slice(0, count * 4),
      aPetal: aPetal.slice(0, count * 4),
      aPetal2: aPetal2.slice(0, count * 4),
      aUV: aUV.slice(0, count * 4),
    },
  };
}

function generateFoliageParticles(roses: RoseSpec[], leaves: LeafSpec[], density: number) {
  interface FoliagePt {
    p: V3;
    base: V3;
    rose: number[];
    info: number[];
    param: number[];
    n: V3;
  }
  const items: FoliagePt[] = [];
  const rng = makeRng(4242);
  const roseMeta = (rid: number) =>
    rid < 0 ? [0, 0, 0, -1] : [roses[rid].head.x, roses[rid].head.y, roses[rid].head.z, roses[rid].appear];

  leaves.forEach((leaf) => {
    const nrm = leaf.normal.clone().normalize();
    const fwd = leaf.dirv.clone().addScaledVector(nrm, -leaf.dirv.dot(nrm)).normalize();
    const side = nrm.clone().cross(fwd).normalize();
    const L = 0.95 * leaf.size;
    const W = 0.36 * leaf.size;
    const curl = 0.35 + rng() * 0.2;
    const droop = 0.2 + rng() * 0.25;
    const ptsN = Math.round(2200 * leaf.size * leaf.size * density);
    for (let i = 0; i < ptsN; i++) {
      let u: number;
      let v: number;
      if (i % 10 === 0) {
        u = rng();
        v = (rng() - 0.5) * 0.06;
      } else {
        do {
          u = rng();
        } while (rng() > Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.72))), 0.9) + 0.03);
        v = rng() * 2 - 1;
      }
      const w =
        W *
        Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.72))), 0.9) *
        (1 + 0.05 * Math.sin(u * 40));
      const p = leaf.base
        .clone()
        .addScaledVector(fwd, u * L)
        .addScaledVector(side, v * w)
        .addScaledVector(nrm, curl * Math.abs(v) * w * 0.4 - droop * u * u * L * 0.25);
      items.push({
        p,
        base: leaf.base,
        rose: roseMeta(leaf.rose),
        info: [0, leaf.rose, leaf.appear, leaf.seed],
        param: [u, v, leaf.rose < 0 ? 1 : 0.12, rng()],
        n: nrm,
      });
    }
  });

  roses.forEach((rose) => {
    const curve = buildStemCurve(rose);
    const stemN = Math.round(700 * density);
    const stemR = 0.045;
    const ref = v3(0, 0, 1);
    for (let i = 0; i < stemN; i++) {
      const s = rng();
      const pt = curve.getPointAt(s);
      const tan = curve.getTangentAt(s);
      const x = tan.clone().cross(ref).normalize();
      const y = tan.clone().cross(x).normalize();
      const ang = rng() * Math.PI * 2;
      const rVec = x.clone().multiplyScalar(Math.cos(ang)).addScaledVector(y, Math.sin(ang));
      items.push({
        p: pt.clone().addScaledVector(rVec, stemR),
        base: pt,
        rose: roseMeta(rose.id),
        info: [1, rose.id, rose.appear, rng()],
        param: [s, Math.cos(ang), s, rng()],
        n: rVec,
      });
    }
    for (let t = 0; t < 4; t++) {
      const s = 0.5 + t * 0.1 + rng() * 0.05;
      const pt = curve.getPointAt(s);
      const tan = curve.getTangentAt(s);
      const side = tan.clone().cross(ref).normalize().multiplyScalar(t % 2 ? 1 : -1);
      for (let i = 0; i < 70 * density; i++) {
        const g = rng();
        const tp = pt
          .clone()
          .addScaledVector(side, stemR + g * 0.09)
          .addScaledVector(tan, g * 0.04)
          .addScaledVector(v3(rng() - 0.5, rng() - 0.5, rng() - 0.5), (1 - g) * 0.025);
        items.push({
          p: tp,
          base: pt,
          rose: roseMeta(rose.id),
          info: [2, rose.id, rose.appear, rng()],
          param: [s, g, s, rng()],
          n: side,
        });
      }
    }
  });

  const count = items.length;
  const position = new Float32Array(count * 3);
  const aBase = new Float32Array(count * 3);
  const aRose = new Float32Array(count * 4);
  const aInfo = new Float32Array(count * 4);
  const aParam = new Float32Array(count * 4);
  const aNormal = new Float32Array(count * 3);
  items.forEach((it, i) => {
    it.p.toArray(position, i * 3);
    it.base.toArray(aBase, i * 3);
    aRose.set(it.rose, i * 4);
    aInfo.set(it.info, i * 4);
    aParam.set(it.param, i * 4);
    it.n.toArray(aNormal, i * 3);
  });
  return { count, attributes: { position, aBase, aRose, aInfo, aParam, aNormal } };
}

function generateDustParticles(n = 1800, seedMode = false) {
  const rng = makeRng(seedMode ? 199 : 99);
  const position = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (seedMode) {
      const ang = rng() * Math.PI * 2;
      const rad = 0.35 + rng() * 1.45;
      position.set([Math.cos(ang) * rad, (rng() - 0.5) * 2.2, Math.sin(ang) * rad * 0.6], i * 3);
    } else {
      position.set([(rng() - 0.5) * 16, -8 + rng() * 18, -9 + rng() * 12], i * 3);
    }
    seed[i] = rng();
  }
  return { position, seed, count: n };
}

function perspectiveMat4(fovDeg: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / Math.max(aspect, 0.1),
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) * nf,
    -1,
    0,
    0,
    2 * far * near * nf,
    0,
  ]);
}

function lookAtMat4(eye: V3, target: V3): Float32Array {
  let zx = eye.x - target.x;
  let zy = eye.y - target.y;
  let zz = eye.z - target.z;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl;
  zy /= zl;
  zz /= zl;
  let xx = zz;
  let xy = 0;
  let xz = -zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl;
  xy /= xl;
  xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx,
    yx,
    zx,
    0,
    xy,
    yy,
    zy,
    0,
    xz,
    yz,
    zz,
    0,
    -(xx * eye.x + xy * eye.y + xz * eye.z),
    -(yx * eye.x + yy * eye.y + yz * eye.z),
    -(zx * eye.x + zy * eye.y + zz * eye.z),
    1,
  ]);
}

const easeSineInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

function sampleBouquetCamera(t: number) {
  let m = 1;
  let az = 26;
  let el = 7;
  let ty = 1;
  if (t < 11) {
    const k = easeSineInOut(clamp(t / 11, 0, 1));
    m = 1.6 + (1.22 - 1.6) * k;
    az = -8 + (-20 + 8) * k;
    el = 5 + (9 - 5) * k;
    ty = 1.2 + (0.9 - 1.2) * k;
  } else if (t < 17) {
    const k = easeSineInOut(clamp((t - 11) / 6, 0, 1));
    m = 1.22 + (1.02 - 1.22) * k;
    az = -20 + (-30 + 20) * k;
    el = 9 + (13 - 9) * k;
    ty = 0.9 + (1.1 - 0.9) * k;
  } else if (t < 25) {
    const k = easeSineInOut(clamp((t - 17) / 8, 0, 1));
    m = 1.02 + (0.98 - 1.02) * k;
    az = -30 + (14 + 30) * k;
    el = 13 + (11 - 13) * k;
    ty = 1.1 + (1.0 - 1.1) * k;
  } else if (t < 30) {
    const k = easeSineInOut(clamp((t - 25) / 5, 0, 1));
    m = 0.98 + (1.0 - 0.98) * k;
    az = 14 + (26 - 14) * k;
    el = 11 + (7 - 11) * k;
    ty = 1.0;
  } else {
    const over = t - 30;
    az = 26 * Math.cos(over * 0.1);
    el = 7 + 3 * Math.sin(over * 0.13);
  }
  const uDust = t < 5 ? easeSineInOut(clamp(t / 5, 0, 1)) : 1;
  const uWind = t < 24 ? 0.2 : t < 28 ? 0.2 + 0.8 * easeSineInOut((t - 24) / 4) : 1;
  return { m, az, el, ty, uDust, uWind };
}

// Shared GLSL header (verbatim from rose-bouquet-standalone.html LI with pow base guards)
const COMMON_VERTEX_CHUNK = `
uniform mat4 uView, uProj;
uniform vec3 uCamPos, uDomeC;
uniform float uT, uWind, uSize, uPxScale, uSeedMode, uSpinY, uBloomBurst;

float easeOut(float x) { return 1.0 - pow(max(0.0, 1.0 - x), 3.0); }

float gust(float t) {
  return 1.0
    + 1.3 * pow(max(0.0, 0.5 + 0.5 * sin(t * 0.23 + 1.3)), 8.0)
    + 0.35 * pow(max(0.0, 0.5 + 0.5 * sin(t * 0.61 + 4.0)), 6.0);
}

vec3 windOffset(float id, float t) {
  float x = sin(t * 0.83 + id * 1.37) * 0.55 + sin(t * 1.71 + id * 0.53) * 0.22 + sin(t * 0.31 + id * 2.1) * 0.35 + sin(t * 2.9 + id) * 0.05;
  float z = sin(t * 0.67 + id * 0.91 + 1.0) * 0.45 + sin(t * 1.43 + id * 1.9) * 0.18 + sin(t * 0.27 + id * 0.7) * 0.25;
  return vec3(x, 0.12 * x * z - 0.05 * abs(x), z) * 0.055 * gust(t);
}

vec3 headNow(vec3 head, float appear, float t) {
  float k = smoothstep(0.0, 1.0, clamp((t - appear) / 7.5, 0.0, 1.0));
  return mix(uDomeC + (head - uDomeC) * 0.5, head, k);
}
`;

const ROSE_VS =
  `#version 300 es
precision highp float;
layout(location=0) in vec4 aRoseA;
layout(location=1) in vec4 aRoseB;
layout(location=2) in vec4 aRoseT;
layout(location=3) in vec4 aPetal;
layout(location=4) in vec4 aPetal2;
layout(location=5) in vec4 aUV;
out vec3 vColor;
` +
  COMMON_VERTEX_CHUNK +
  `
float shapeP(float u) {
  float x = 2.0 * pow(max(u, 1e-4), 1.3) - 1.0;
  return sqrt(max(0.0, 1.0 - pow(max(abs(x), 1e-4), 2.4)));
}
float shapeS(float u) {
  return pow(max(1e-4, sin(3.14159265 * pow(max(u, 1e-4), 0.5))), 1.2) * (1.0 - 0.35 * u);
}

vec3 petal(float u, float v, float theta, float r0, float L, float W, float phi, float bend, float wrap, float cup, float roll, float sep) {
  float rho = 0.0, y = 0.0;
  float du = u / 6.0;
  for (int i = 0; i < 6; i++) {
    float s = (float(i) + 0.5) * du;
    float a = phi + bend * pow(max(s, 1e-4), 1.5);
    rho += sin(a) * L * du;
    y += cos(a) * L * du;
  }
  float aU = phi + bend * pow(max(u, 1e-4), 1.5);
  rho += r0;
  float w = W * (sep > 0.5 ? shapeS(u) : shapeP(u));
  float Rw = max(rho, 0.04) / max(wrap, 0.05);
  float al = clamp(v * w / Rw, -2.9, 2.9);
  float ang = theta + al;
  vec2 ec = vec2(cos(ang), sin(ang));
  float off = cup * w * v * v * (0.4 + 0.6 * u) - roll * w * (smoothstep(0.45, 1.0, u) * pow(max(abs(v), 1e-4), 2.5) + 0.45 * smoothstep(0.8, 1.0, u));
  return vec3(cos(theta) * (rho - Rw) + ec.x * Rw - cos(aU) * ec.x * off,
              y + sin(aU) * off,
              sin(theta) * (rho - Rw) + ec.y * Rw - cos(aU) * ec.y * off);
}

vec3 redRamp(float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 c0 = vec3(0.16, 0.01, 0.03);
  vec3 c1 = vec3(0.34, 0.02, 0.06);
  vec3 c2 = vec3(0.55, 0.04, 0.09);
  vec3 c3 = vec3(0.74, 0.07, 0.12);
  vec3 c4 = vec3(0.86, 0.1, 0.13);
  vec3 c5 = vec3(0.98, 0.27, 0.25);
  if (x < 0.2) return mix(c0, c1, x / 0.2);
  if (x < 0.42) return mix(c1, c2, (x - 0.2) / 0.22);
  if (x < 0.64) return mix(c2, c3, (x - 0.42) / 0.22);
  if (x < 0.84) return mix(c3, c4, (x - 0.64) / 0.2);
  return mix(c4, c5, (x - 0.84) / 0.16);
}

void main() {
  float id = aPetal2.w, type = aPetal2.z;
  float appear = aRoseT.x, bloomT = aRoseT.y, dur = aRoseT.z, fin = aRoseT.w;
  float t = uT;

  float asmb = clamp((t - appear - aUV.z * 1.6) / 1.1, 0.0, 1.0);
  if (asmb <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec3(0.0); return; }

  float grow = clamp((t - appear) / max(2.0, bloomT - appear), 0.0, 1.0);
  float scale = aRoseA.w * mix(0.32, 1.0, 1.0 - pow(max(0.0, 1.0 - grow), 2.0));
  if (uSeedMode > 0.5) scale *= 1.0 + uBloomBurst * 0.45;
  float bp = clamp((t - bloomT) / dur, 0.0, 1.0);
  float bloom = fin * (0.5 - 0.5 * cos(3.14159265 * bp));
  bloom += 0.012 * fin * sin(t * 0.9 + id * 1.7) * smoothstep(24.0, 28.0, t);
  float gw = uWind * gust(t);

  float k = aPetal.y, u = aUV.x, v = aUV.y;
  const float D = 0.01745329;
  vec3 l, lu, lv;
  float dv = v > 0.9 ? -0.05 : 0.05;
  if (type < 1.5) {
    float phi, bend, wrap, cup, roll, sep = type;
    if (type < 0.5) {
      float b = clamp((bloom - (1.0 - k) * 0.42) / 0.58, 0.0, 1.0);
      float e = b * b * (3.0 - 2.0 * b);
      float flutter = gw * (0.012 + 0.07 * k * u * u) * sin(t * 2.6 + aUV.w * 0.6 + k * 9.0 + id);
      phi = mix(3.0 + 12.0 * k, 12.0 + 64.0 * pow(max(k, 1e-4), 1.3) + aPetal2.y, e) * D + flutter;
      bend = mix(-(10.0 + 44.0 * k), -14.0 + 52.0 * k, e) * D;
      wrap = mix(1.0, 0.95 - 0.7 * k, e);
      cup = mix(1.0, 0.95 - 0.45 * k, e);
      roll = mix(0.0, 0.42 * k, e);
    } else {
      float se = clamp(bloom * 1.7, 0.0, 1.0);
      se = se * se * (3.0 - 2.0 * se);
      phi = mix(17.0, 122.0, se) * D;
      bend = mix(-44.0, 34.0, se) * D;
      wrap = mix(1.0, 0.2, se);
      cup = mix(0.5, 0.2, se);
      roll = 0.0;
    }
    l = petal(u, v, aPetal.x, aPetal2.x, aPetal.z, aPetal.w, phi, bend, wrap, cup, roll, sep);
    lu = petal(min(u + 0.02, 1.0) - (u > 0.98 ? 0.04 : 0.0), v, aPetal.x, aPetal2.x, aPetal.z, aPetal.w, phi, bend, wrap, cup, roll, sep);
    lv = petal(u, v + dv, aPetal.x, aPetal2.x, aPetal.z, aPetal.w, phi, bend, wrap, cup, roll, sep);
  } else {
    float th = u * 3.14159265, ph = v * 6.2831853;
    l = vec3(sin(th) * cos(ph) * 0.15, -0.06 + cos(th) * 0.13, sin(th) * sin(ph) * 0.15);
    lu = l + vec3(0.0, 0.01, 0.0);
    lv = l + vec3(-sin(ph), 0.0, cos(ph)) * 0.01;
  }

  vec3 wo = windOffset(id, t) * uWind;
  vec3 head = (uSeedMode > 0.5 ? aRoseA.xyz : headNow(aRoseA.xyz, appear, t)) + wo;
  vec3 A = normalize(aRoseB.xyz + vec3(wo.x, 0.0, wo.z) * 1.6);
  vec3 ref = abs(A.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 E = normalize(cross(ref, A));
  vec3 F = cross(E, A);
  float sp = aRoseB.w + uSpinY;
  mat3 M = mat3(E * cos(sp) + F * sin(sp), A, -E * sin(sp) + F * cos(sp));
  vec3 world = head + scale * (M * l);
  vec3 cr = cross(lu - l, lv - l);
  vec3 N = dot(cr, cr) > 1e-14 ? normalize(M * cr) : A;

  vec3 rd = normalize(vec3(aUV.z - 0.5, aUV.w - 0.25, fract(aUV.z * 13.7) - 0.5) + 1e-4);
  float e = easeOut(asmb);
  vec3 pos = mix(world + rd * (0.35 + (uSeedMode > 0.5 ? 0.55 : 1.1) * aUV.w) + vec3(0.0, uSeedMode > 0.5 ? 0.1 : 0.25, 0.0), world, e);
  if (uSeedMode > 0.5 && uBloomBurst > 0.001) {
    pos += rd * (uBloomBurst * uBloomBurst * (0.5 + 1.8 * aUV.w));
    pos.y += uBloomBurst * 0.45 * aUV.w;
  }

  float tone = 0.86 + 0.26 * fract(sin(id * 12.9898) * 43758.5453);
  vec3 base;
  float ao = 1.0;
  if (type < 0.5) {
    float c = 0.14 + 0.56 * u * (0.5 + 0.5 * k) + 0.2 * smoothstep(0.86, 1.0, abs(v)) + 0.14 * smoothstep(0.88, 1.0, u);
    base = redRamp(c * tone);
    ao = mix(0.35, 1.0, smoothstep(0.0, 0.75, u)) * mix(0.55, 1.0, k);
  } else if (type < 1.5) {
    base = mix(vec3(0.05, 0.17, 0.06), vec3(0.24, 0.42, 0.14), u);
    base = mix(base, vec3(0.42, 0.08, 0.05), smoothstep(0.86, 1.0, u));
  } else {
    base = vec3(0.12, 0.3, 0.1);
  }
  base = pow(max(base, 0.0), vec3(2.2));
  vec3 V = normalize(uCamPos - pos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L1 = normalize(vec3(-0.5, 0.75, 0.62));
  vec3 L2 = normalize(vec3(0.75, -0.25, 0.5));
  float diff = max(dot(N, L1), 0.0), fill = max(dot(N, L2), 0.0);
  float rim = pow(max(0.0, 1.0 - abs(dot(N, V))), 3.0);
  vColor = base * (0.22 + 1.25 * diff) * ao
         + base * fill * 0.35
         + vec3(0.5, 0.06, 0.07) * rim * 0.06 * ao
         + (1.0 - e) * vec3(0.16, 0.02, 0.04);

  vec4 mv = uView * vec4(pos, 1.0);
  gl_PointSize = clamp(uSize * (0.75 + 0.5 * fract(aUV.z * 7.31)) * uPxScale / max(0.5, -mv.z) * mix(0.35, 1.0, e), 1.35, 64.0);
  gl_Position = uProj * mv;
}`;

const FOLIAGE_VS =
  `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 aBase;
layout(location=2) in vec3 aNormal;
layout(location=3) in vec4 aRose;
layout(location=4) in vec4 aInfo;
layout(location=5) in vec4 aParam;
out vec3 vColor;
` +
  COMMON_VERTEX_CHUNK +
  `
void main() {
  float kind = aInfo.x, rid = aInfo.y, appear = aInfo.z, seed = aInfo.w;
  float t = uT;
  float gw = uWind * gust(t);
  vec3 delta = vec3(0.0);
  if (aRose.w >= 0.0) delta = (headNow(aRose.xyz, aRose.w, t) - aRose.xyz) + windOffset(rid, t) * uWind;

  vec3 p = position;
  vec3 base;
  float vis = 1.0;
  float u = aParam.x, v = aParam.y;
  if (kind < 0.5) {
    float g = easeOut(clamp((t - appear) / 3.5, 0.0, 1.0));
    float asmb = clamp((t - appear - aParam.w * 1.2) / 1.0, 0.0, 1.0);
    vis = asmb;
    p = aBase + (position - aBase) * mix(0.12, 1.0, g);
    p += aNormal * sin(t * 2.2 + seed * 6.28 + u * 1.7) * 0.07 * u * u * (0.25 + gw) * (0.6 + seed);
    p += aParam.z < 0.5 ? delta * 0.85 : vec3(sin(t * 0.7 + seed * 5.0), 0.0, 0.0) * 0.03 * u * uWind;
    vec3 em = vec3(0.03, 0.24, 0.11), fo = vec3(0.02, 0.14, 0.06), sa = vec3(0.26, 0.4, 0.29);
    base = mix(mix(fo, em, smoothstep(0.0, 0.6, seed)), sa, 0.25 * smoothstep(0.6, 1.0, seed));
    float vein = abs(v) < 0.05 ? 1.0 : step(fract(u * 7.0 - abs(v) * 1.8), 0.07) * step(0.12, abs(v)) * step(abs(v), 0.88);
    base = mix(base, base * 1.7 + vec3(0.03, 0.06, 0.03), vein * 0.55);
    base *= mix(1.0, 0.6, smoothstep(0.88, 1.0, abs(v)));
    p = mix(p + aNormal * 0.35 + vec3(0.0, 0.2, 0.0), p, easeOut(asmb));
  } else {
    float s = aParam.x;
    float grow = clamp((t - appear - 0.8) / 6.0, 0.0, 1.0);
    vis = step(s, grow * 1.02);
    p = position + delta * pow(max(0.0, 1.0 - s), 1.6);
    base = kind < 1.5 ? mix(vec3(0.09, 0.24, 0.09), vec3(0.22, 0.42, 0.16), 0.5 + 0.5 * aParam.y) : mix(vec3(0.42, 0.13, 0.07), vec3(0.2, 0.3, 0.1), v);
  }
  if (vis <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec3(0.0); return; }

  base = pow(max(base, 0.0), vec3(2.2));
  vec3 N = normalize(aNormal);
  vec3 V = normalize(uCamPos - p);
  if (dot(N, V) < 0.0) N = -N;
  float diff = max(dot(N, normalize(vec3(-0.5, 0.75, 0.62))), 0.0);
  float spec = pow(max(dot(N, normalize(normalize(vec3(-0.5, 0.75, 0.62)) + V)), 0.0), 24.0);
  vColor = base * (0.3 + 1.2 * diff) + vec3(0.12, 0.2, 0.12) * spec * 0.3 * (kind < 0.5 ? 1.0 : 0.3);

  vec4 mv = uView * vec4(p, 1.0);
  gl_PointSize = clamp(uSize * (kind < 0.5 ? 0.95 : 0.8) * (0.8 + 0.4 * aParam.w) * uPxScale / max(0.5, -mv.z), 1.0, 48.0);
  gl_Position = uProj * mv;
}`;

const PARTICLE_FS = `#version 300 es
precision highp float;
uniform float uPulseBoost;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.28, d);
  float hl = 1.0 + 0.22 * smoothstep(0.3, 0.0, length(c - vec2(-0.12, -0.12)));
  fragColor = vec4(vColor * hl * (1.0 + uPulseBoost), a);
}`;

const DUST_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float seed;
uniform mat4 uView, uProj;
uniform float uT, uDust, uPxScale, uSeedMode, uSpinY;
out float vA, vS;
void main() {
  vec3 p = position;
  if (uSeedMode > 0.5) {
    float a = seed * 6.28318 + uT * (0.55 + seed * 0.5) + uSpinY * 0.5;
    float r = length(p.xz);
    p.x = cos(a) * r;
    p.z = sin(a) * r * 0.7;
    p.y += sin(uT * 1.3 + seed * 20.0) * 0.2;
  } else {
    p.y = mod(p.y + 8.0 + uT * (0.06 + seed * 0.1), 18.0) - 8.0;
    p.x += sin(uT * 0.2 + seed * 40.0) * 0.4;
    p.z += cos(uT * 0.17 + seed * 23.0) * 0.3;
  }
  vec4 mv = uView * vec4(p, 1.0);
  gl_PointSize = clamp((uSeedMode > 0.5 ? 2.4 + seed * 3.2 : 1.0 + seed * 2.2) * uPxScale * ((uSeedMode > 0.5 ? 5.0 : 18.0) / max(0.5, -mv.z)), 1.0, 22.0);
  vA = uDust * (0.2 + 0.8 * pow(0.5 + 0.5 * sin(uT * (0.6 + seed) + seed * 60.0), 2.0));
  vS = seed;
  gl_Position = uProj * mv;
}`;

const DUST_FS = `#version 300 es
precision highp float;
in float vA, vS;
out vec4 fragColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vA * 0.48;
  vec3 c = mix(vec3(0.9, 0.25, 0.28), vec3(1.0, 0.7, 0.55), vS);
  fragColor = vec4(c * a, a);
}`;

const QUAD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 pos;
out vec2 vUv;
void main() {
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uDir;
uniform float uThresh;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec4 sum = vec4(0.0);
  float w[5];
  w[0] = 0.227027; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.054054; w[4] = 0.016216;
  for (int i = -4; i <= 4; i++) {
    int idx = i < 0 ? -i : i;
    vec4 s = texture(uTex, vUv + uDir * float(i));
    if (uThresh > 0.0) {
      float lum = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
      float keep = smoothstep(uThresh - 0.12, uThresh + 0.14, lum);
      s.rgb *= keep;
    }
    sum += s * w[idx];
  }
  fragColor = sum;
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uSeedMode;
uniform float uOpacity;
in vec2 vUv;
out vec4 fragColor;

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec4 s = texture(uScene, vUv);
  vec3 bloom = texture(uBloom, vUv).rgb * (uSeedMode > 0.5 ? 0.48 : 0.34);

  // Un-premultiply linear RGB at MSAA particle boundaries before gamma so edges have zero dark fringes
  float cov = clamp(sqrt(max(s.a, 0.0)), 0.0, 1.0);
  vec3 linScene = cov > 0.002 ? s.rgb / max(cov, 0.002) : s.rgb;
  vec3 linFull = linScene + bloom;
  vec3 tm = (linFull * (2.51 * linFull + 0.03)) / (linFull * (2.43 * linFull + 0.59) + 0.14);
  vec3 srgb = toSRGB(clamp(tm, 0.0, 1.0));

  float bloomAlpha = clamp(max(bloom.r, max(bloom.g, bloom.b)) * 1.4, 0.0, 1.0);
  float alpha = clamp(max(cov, bloomAlpha), 0.0, 1.0) * uOpacity;

  // Soft circular crop on seed mode so particles feather gently inside button boundary
  if (uSeedMode > 0.5) {
    float r = length(vUv - 0.5);
    alpha *= smoothstep(0.5, 0.38, r);
  }

  fragColor = vec4(srgb * alpha, alpha);
}`;

function compileProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[particleRoseWebgl] shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[particleRoseWebgl] program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export function createParticleRoseWebGL(
  canvas: HTMLCanvasElement,
  options: { mode?: ParticleRoseMode } = {},
): ParticleRoseHandle | null {
  const mode: ParticleRoseMode = options.mode ?? 'bouquet';
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  let disposed = false;
  const rendererInfo = String(gl.getParameter(gl.RENDERER) || '');
  const isSoftware = /SwiftShader|llvmpipe|Software/i.test(rendererInfo);
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
  const density =
    mode === 'seed'
      ? isSoftware
        ? 0.5
        : 0.9
      : isSoftware
        ? 0.25
        : isSmall
          ? 0.52
          : 0.78;

  const seedRoseSpec: RoseSpec[] = [
    {
      id: 0,
      p: 0,
      a: 0,
      size: 0.88,
      appear: 0,
      bloom: 2.2,
      dur: 3.4,
      final: 1,
      head: v3(0, -0.26, 0),
      axis: v3(0, 0.94, 0.34).normalize(),
      spin: 0.4,
      tone: 1.0,
    },
  ];

  const specs = mode === 'bouquet' ? buildBouquetSpecs() : { roses: seedRoseSpec, leaves: [] as LeafSpec[] };
  const perRoseTarget = Math.round((mode === 'seed' ? 8800 : 10200) * density);
  const roseData = generateRoseParticles(specs.roses, perRoseTarget);
  const foliageData =
    mode === 'bouquet' ? generateFoliageParticles(specs.roses, specs.leaves, density) : null;
  const dustData = generateDustParticles(mode === 'seed' ? (isSoftware ? 90 : 180) : isSoftware ? 650 : 1800, mode === 'seed');

  const pRose = compileProgram(gl, ROSE_VS, PARTICLE_FS);
  const pFoliage = foliageData ? compileProgram(gl, FOLIAGE_VS, PARTICLE_FS) : null;
  const pDust = compileProgram(gl, DUST_VS, DUST_FS);
  const pBlur = compileProgram(gl, QUAD_VS, BLUR_FS);
  const pComp = compileProgram(gl, QUAD_VS, COMPOSITE_FS);
  if (!pRose || !pDust || !pBlur || !pComp || (foliageData && !pFoliage)) return null;

  const bufs: WebGLBuffer[] = [];
  const vaos: WebGLVertexArrayObject[] = [];
  const texs: WebGLTexture[] = [];
  const fbos: WebGLFramebuffer[] = [];

  const mkAttr = (loc: number, data: Float32Array, size: number) => {
    const b = gl.createBuffer()!;
    bufs.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };

  const roseVao = gl.createVertexArray()!;
  vaos.push(roseVao);
  gl.bindVertexArray(roseVao);
  mkAttr(0, roseData.attributes.aRoseA, 4);
  mkAttr(1, roseData.attributes.aRoseB, 4);
  mkAttr(2, roseData.attributes.aRoseT, 4);
  mkAttr(3, roseData.attributes.aPetal, 4);
  mkAttr(4, roseData.attributes.aPetal2, 4);
  mkAttr(5, roseData.attributes.aUV, 4);
  gl.bindVertexArray(null);

  let foliageVao: WebGLVertexArrayObject | null = null;
  if (foliageData) {
    foliageVao = gl.createVertexArray()!;
    vaos.push(foliageVao);
    gl.bindVertexArray(foliageVao);
    mkAttr(0, foliageData.attributes.position, 3);
    mkAttr(1, foliageData.attributes.aBase, 3);
    mkAttr(2, foliageData.attributes.aNormal, 3);
    mkAttr(3, foliageData.attributes.aRose, 4);
    mkAttr(4, foliageData.attributes.aInfo, 4);
    mkAttr(5, foliageData.attributes.aParam, 4);
    gl.bindVertexArray(null);
  }

  const dustVao = gl.createVertexArray()!;
  vaos.push(dustVao);
  gl.bindVertexArray(dustVao);
  mkAttr(0, dustData.position, 3);
  mkAttr(1, dustData.seed, 1);
  gl.bindVertexArray(null);

  const quadVao = gl.createVertexArray()!;
  vaos.push(quadVao);
  gl.bindVertexArray(quadVao);
  mkAttr(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), 2);
  gl.bindVertexArray(null);

  const canFloat = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const hdrInternal = canFloat ? gl.RGBA16F : gl.RGBA8;
  const hdrType = canFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const maxSamples = Math.min(4, Number(gl.getParameter(gl.MAX_SAMPLES) || 0));

  interface TexFBO {
    fb: WebGLFramebuffer;
    tex: WebGLTexture;
    w: number;
    h: number;
  }
  interface MsaaFBO {
    fb: WebGLFramebuffer;
    colorRb: WebGLRenderbuffer;
    depthRb: WebGLRenderbuffer;
  }

  let msaa: MsaaFBO | null = null;
  let sceneTex: TexFBO | null = null;
  let bloomA: TexFBO | null = null;
  let bloomB: TexFBO | null = null;
  let vpW = 2;
  let vpH = 2;
  let dprUsed = 1;

  const dropTexFBO = (t: TexFBO | null) => {
    if (!t) return;
    gl.deleteFramebuffer(t.fb);
    gl.deleteTexture(t.tex);
  };
  const dropMsaaFBO = (m: MsaaFBO | null) => {
    if (!m) return;
    gl.deleteFramebuffer(m.fb);
    gl.deleteRenderbuffer(m.colorRb);
    gl.deleteRenderbuffer(m.depthRb);
  };

  const makeTexFBO = (w: number, h: number, withDepth = false): TexFBO => {
    const tex = gl.createTexture()!;
    texs.push(tex);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdrInternal, w, h, 0, gl.RGBA, hdrType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    fbos.push(fb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (withDepth) {
      const drb = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, drb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, drb);
      gl.deleteRenderbuffer(drb);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex, w, h };
  };

  const makeMsaaFBO = (w: number, h: number): MsaaFBO | null => {
    if (maxSamples <= 0) return null;
    const fb = gl.createFramebuffer()!;
    const colorRb = gl.createRenderbuffer()!;
    const depthRb = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, colorRb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, maxSamples, hdrInternal, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, maxSamples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, colorRb, depthRb };
  };

  const resize = () => {
    dprUsed = clamp(window.devicePixelRatio || 1, 1, isSoftware ? 1 : 1.75);
    if (mode === 'seed') {
      const cssW = canvas.clientWidth || 184;
      const cssH = canvas.clientHeight || 184;
      vpW = canvas.width = Math.max(2, Math.round(cssW * dprUsed));
      vpH = canvas.height = Math.max(2, Math.round(cssH * dprUsed));
    } else {
      vpW = canvas.width = Math.max(2, Math.round(window.innerWidth * dprUsed));
      vpH = canvas.height = Math.max(2, Math.round(window.innerHeight * dprUsed));
    }
    dropMsaaFBO(msaa);
    dropTexFBO(sceneTex);
    dropTexFBO(bloomA);
    dropTexFBO(bloomB);
    msaa = makeMsaaFBO(vpW, vpH);
    sceneTex = makeTexFBO(vpW, vpH, !msaa);
    bloomA = makeTexFBO(Math.max(2, vpW >> 1), Math.max(2, vpH >> 1), false);
    bloomB = makeTexFBO(Math.max(2, vpW >> 1), Math.max(2, vpH >> 1), false);
  };
  resize();
  window.addEventListener('resize', resize);

  const getUniforms = (prog: WebGLProgram, names: string[]) => {
    const map: Record<string, WebGLUniformLocation | null> = {};
    for (const n of names) map[n] = gl.getUniformLocation(prog, n);
    return map;
  };
  const sharedNames = [
    'uView',
    'uProj',
    'uCamPos',
    'uDomeC',
    'uT',
    'uWind',
    'uSize',
    'uPxScale',
    'uSeedMode',
    'uSpinY',
    'uBloomBurst',
    'uPulseBoost',
  ];
  const uRose = getUniforms(pRose, sharedNames);
  const uFoliage = pFoliage ? getUniforms(pFoliage, sharedNames) : null;
  const uDust = getUniforms(pDust, ['uView', 'uProj', 'uT', 'uDust', 'uPxScale', 'uSeedMode', 'uSpinY']);
  const uBlur = getUniforms(pBlur, ['uTex', 'uDir', 'uThresh']);
  const uComp = getUniforms(pComp, ['uScene', 'uBloom', 'uSeedMode', 'uOpacity']);

  let simTime = prefersReduced ? 27 : 0;
  let clockSec = 0;
  let lastTs = performance.now();
  let lastDrawTs = 0;
  let rafId = 0;

  // Interactive controls for bouquet
  let userAzOffset = 0;
  let userElOffset = 0;
  let azVel = 0;
  let zoomFactor = 1;
  let zoomTarget = 1;
  let pulseEnergy = 0;

  // Hold state for seed mode
  let holdProgress = 0;
  let isHolding = false;
  let bloomBurst = 0;

  const setCommonUniforms = (
    loc: Record<string, WebGLUniformLocation | null>,
    view: Float32Array,
    proj: Float32Array,
    camPos: V3,
    tVal: number,
    windVal: number,
    ptSize: number,
    pxScale: number,
    spinY: number,
  ) => {
    gl.uniformMatrix4fv(loc.uView, false, view);
    gl.uniformMatrix4fv(loc.uProj, false, proj);
    gl.uniform3f(loc.uCamPos, camPos.x, camPos.y, camPos.z);
    gl.uniform3f(loc.uDomeC, DOME_CENTER.x, DOME_CENTER.y, DOME_CENTER.z);
    gl.uniform1f(loc.uT, tVal);
    gl.uniform1f(loc.uWind, windVal);
    gl.uniform1f(loc.uSize, ptSize);
    gl.uniform1f(loc.uPxScale, pxScale);
    gl.uniform1f(loc.uSeedMode, mode === 'seed' ? 1 : 0);
    gl.uniform1f(loc.uSpinY, spinY);
    gl.uniform1f(loc.uBloomBurst, bloomBurst);
    gl.uniform1f(loc.uPulseBoost, pulseEnergy * 0.45 + (mode === 'seed' ? holdProgress * 0.35 : 0));
  };

  const render = () => {
    if (!sceneTex || !bloomA || !bloomB) return;

    const aspect = vpW / Math.max(1, vpH);
    let camPos: V3;
    let camTgt: V3;
    let uT = simTime;
    let uWind = 0.25;
    let uDustVal = 1.0;
    let pxScale = vpH / 1920;
    let ptSize = 58;
    let spinY = 0;

    if (mode === 'seed') {
      // Seed mode: rose bud swells, gathers particles & starts unfolding as holdProgress rises
      const pSmooth = holdProgress * holdProgress * (3 - 2 * holdProgress);
      uT = 2.15 + pSmooth * 2.05 + bloomBurst * 1.85 + Math.sin(clockSec * 1.4) * 0.06;
      uWind = 0.22 + pSmooth * 0.75 + bloomBurst * 0.4;
      uDustVal = 0.45 + pSmooth * 0.55;
      spinY = clockSec * (0.35 + pSmooth * 2.2 + bloomBurst * 3.0);
      pxScale = vpH / 320;
      ptSize = 26;
      const dist = 2.85 - pSmooth * 0.32 - bloomBurst * 0.5;
      camTgt = v3(0, 0.08, 0);
      camPos = v3(0, 0.42, dist);
    } else {
      const cam = sampleBouquetCamera(simTime);
      uWind = cam.uWind + pulseEnergy * 0.8;
      uDustVal = cam.uDust;
      const tanHalfFov = Math.tan((38 * Math.PI) / 360);
      const baseDist = Math.max(12.2 / (2 * tanHalfFov), 8.6 / (2 * tanHalfFov * Math.max(aspect, 0.45)));
      const d = (baseDist * cam.m) / zoomFactor;
      const az = (cam.az + userAzOffset) * DEG;
      const el = clamp(cam.el + userElOffset, -14, 52) * DEG;
      camTgt = v3(0, cam.ty, -0.9);
      camPos = v3(
        camTgt.x + d * Math.sin(az) * Math.cos(el),
        camTgt.y + d * Math.sin(el),
        camTgt.z + d * Math.cos(az) * Math.cos(el),
      );
      pxScale = vpH / 1350;
      ptSize = 58;
    }

    const view = lookAtMat4(camPos, camTgt);
    const proj = perspectiveMat4(38, aspect, 0.1, 200);

    // 1. Render particles into MSAA FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa ? msaa.fb : sceneTex.fb);
    gl.viewport(0, 0, vpW, vpH);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    if (msaa) {
      gl.disable(gl.BLEND);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    } else {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    if (foliageData && foliageVao && pFoliage && uFoliage) {
      gl.useProgram(pFoliage);
      setCommonUniforms(uFoliage, view, proj, camPos, uT, uWind, ptSize, pxScale, spinY);
      gl.bindVertexArray(foliageVao);
      gl.drawArrays(gl.POINTS, 0, foliageData.count);
    }

    gl.useProgram(pRose);
    setCommonUniforms(uRose, view, proj, camPos, uT, uWind, ptSize, pxScale, spinY);
    gl.bindVertexArray(roseVao);
    gl.drawArrays(gl.POINTS, 0, roseData.count);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    // Dust pass (additive inside MSAA buffer so it depth-occludes cleanly against petals)
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(pDust);
    gl.uniformMatrix4fv(uDust.uView, false, view);
    gl.uniformMatrix4fv(uDust.uProj, false, proj);
    gl.uniform1f(uDust.uT, mode === 'seed' ? clockSec * 1.4 : uT);
    gl.uniform1f(uDust.uDust, uDustVal);
    gl.uniform1f(uDust.uPxScale, pxScale);
    gl.uniform1f(uDust.uSeedMode, mode === 'seed' ? 1 : 0);
    gl.uniform1f(uDust.uSpinY, spinY);
    gl.bindVertexArray(dustVao);
    gl.drawArrays(gl.POINTS, 0, dustData.count);
    gl.bindVertexArray(null);
    gl.depthMask(true);

    if (msaa) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneTex.fb);
      gl.blitFramebuffer(0, 0, vpW, vpH, 0, 0, vpW, vpH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }

    // 2. Half-res Bloom blur (threshold 0.55..0.7)
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(quadVao);
    gl.useProgram(pBlur);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
    gl.viewport(0, 0, bloomA.w, bloomA.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex.tex);
    gl.uniform1i(uBlur.uTex, 0);
    gl.uniform2f(uBlur.uDir, 1.5 / bloomA.w, 0);
    gl.uniform1f(uBlur.uThresh, mode === 'seed' ? 0.35 : 0.62);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
    gl.viewport(0, 0, bloomB.w, bloomB.h);
    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform2f(uBlur.uDir, 0, 1.5 / bloomB.h);
    gl.uniform1f(uBlur.uThresh, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 3. Composite transparent particle rose onto canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, vpW, vpH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex.tex);
    gl.uniform1i(uComp.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomB.tex);
    gl.uniform1i(uComp.uBloom, 1);
    gl.uniform1f(uComp.uSeedMode, mode === 'seed' ? 1 : 0);
    gl.uniform1f(uComp.uOpacity, mode === 'seed' ? Math.max(0, 1 - bloomBurst * 1.15) : 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  };

  const loop = (now: number) => {
    if (disposed) return;
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    clockSec += dt;

    if (mode === 'bouquet') {
      if (!prefersReduced) {
        simTime += dt;
      } else if (simTime < TOTAL_DUR) {
        simTime = TOTAL_DUR;
      }
      userAzOffset += azVel * dt;
      azVel *= Math.exp(-dt * 2.8);
      zoomFactor += (zoomTarget - zoomFactor) * (1 - Math.exp(-dt * 7));
    }
    pulseEnergy *= Math.exp(-dt * 3.8);

    const minFrameMs = isSoftware ? 55 : 16;
    if (now - lastDrawTs >= minFrameMs) {
      lastDrawTs = now;
      render();
    }
    rafId = requestAnimationFrame(loop);
  };

  render();
  rafId = requestAnimationFrame(loop);

  return {
    orbit: (dx: number, dy: number) => {
      userAzOffset -= dx * 0.25;
      azVel = clamp(-dx * 12, -80, 80);
      userElOffset = clamp(userElOffset + dy * 0.16, -24, 42);
    },
    zoomBy: (factor: number) => {
      zoomTarget = clamp(zoomTarget * factor, 0.58, 2.25);
    },
    replayBloom: () => {
      simTime = 0;
      userAzOffset = 0;
      userElOffset = 0;
      azVel = 0;
      zoomTarget = 1;
    },
    pulse: () => {
      pulseEnergy = Math.min(1, pulseEnergy + 0.85);
      azVel += (Math.random() < 0.5 ? -1 : 1) * 14;
    },
    setHoldState: ({ progress, holding, bloomT }) => {
      holdProgress = clamp(progress, 0, 1);
      isHolding = holding;
      bloomBurst = clamp(bloomT, 0, 1);
      if (isHolding && holdProgress > 0.01) {
        pulseEnergy = Math.max(pulseEnergy, holdProgress * 0.4);
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      dropMsaaFBO(msaa);
      dropTexFBO(sceneTex);
      dropTexFBO(bloomA);
      dropTexFBO(bloomB);
      bufs.forEach((b) => gl.deleteBuffer(b));
      vaos.forEach((v) => gl.deleteVertexArray(v));
      texs.forEach((t) => gl.deleteTexture(t));
      fbos.forEach((f) => gl.deleteFramebuffer(f));
      [pRose, pFoliage, pDust, pBlur, pComp].forEach((p) => {
        if (p) gl.deleteProgram(p);
      });
    },
  };
}
