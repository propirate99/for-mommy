/**
 * WebGL2 3D "Sorry" Word-Flower Background Engine
 *
 * Pure TypeScript + WebGL2 port of `sorry-words-flower.html`:
 * - Loads all 37 subsetted script fonts (`public/fonts/wp-*.woff2`) and packs all 117
 *   native "Sorry" phrases into a mipmapped 4096px canvas atlas.
 * - Generates curved 3D instanced sentence ribbons along the stem spiral, 3 veined leaves,
 *   5 sepals, 72 unfolding petals, and 2 phyllotaxis centre spirals.
 * - Renders alpha-tested / MSAA-antialiased text petals + additive flying word halo +
 *   700 floating stardust particles + reflective floor plane + half-res bloom & vignette.
 */

export interface SorryFlowerHandle {
  dispose: () => void;
  setScrollProgress: (scroll01: number) => void;
}

interface FlowerPhraseEntry {
  lang: string;
  text: string;
  font: string;
  rtl?: boolean;
}

interface PackedAtlasEntry {
  id: number;
  lang: string;
  text: string;
  aspect: number;
  uv: [number, number, number, number];
}

interface FontEntrySpec {
  family: string;
  key: string;
  file: string;
}

const FONT_MANIFEST: FontEntrySpec[] = [
  { family: 'wp-arabic-0', key: 'arabic', file: 'wp-arabic-0.woff2' },
  { family: 'wp-armenian-0', key: 'armenian', file: 'wp-armenian-0.woff2' },
  { family: 'wp-bengali-0', key: 'bengali', file: 'wp-bengali-0.woff2' },
  { family: 'wp-devanagari-0', key: 'devanagari', file: 'wp-devanagari-0.woff2' },
  { family: 'wp-ethiopic-0', key: 'ethiopic', file: 'wp-ethiopic-0.woff2' },
  { family: 'wp-georgian-0', key: 'georgian', file: 'wp-georgian-0.woff2' },
  { family: 'wp-greek-0', key: 'greek', file: 'wp-greek-0.woff2' },
  { family: 'wp-gujarati-0', key: 'gujarati', file: 'wp-gujarati-0.woff2' },
  { family: 'wp-gurmukhi-0', key: 'gurmukhi', file: 'wp-gurmukhi-0.woff2' },
  { family: 'wp-hebrew-0', key: 'hebrew', file: 'wp-hebrew-0.woff2' },
  { family: 'wp-jp-0', key: 'jp', file: 'wp-jp-0.woff2' },
  { family: 'wp-kannada-0', key: 'kannada', file: 'wp-kannada-0.woff2' },
  { family: 'wp-khmer-0', key: 'khmer', file: 'wp-khmer-0.woff2' },
  { family: 'wp-kr-0', key: 'kr', file: 'wp-kr-0.woff2' },
  { family: 'wp-kr-1', key: 'kr', file: 'wp-kr-1.woff2' },
  { family: 'wp-kr-2', key: 'kr', file: 'wp-kr-2.woff2' },
  { family: 'wp-kr-3', key: 'kr', file: 'wp-kr-3.woff2' },
  { family: 'wp-lao-0', key: 'lao', file: 'wp-lao-0.woff2' },
  { family: 'wp-latin-0', key: 'latin', file: 'wp-latin-0.woff2' },
  { family: 'wp-latin-1', key: 'latin', file: 'wp-latin-1.woff2' },
  { family: 'wp-latin-2', key: 'latin', file: 'wp-latin-2.woff2' },
  { family: 'wp-latin-3', key: 'latin', file: 'wp-latin-3.woff2' },
  { family: 'wp-latin-4', key: 'latin', file: 'wp-latin-4.woff2' },
  { family: 'wp-malayalam-0', key: 'malayalam', file: 'wp-malayalam-0.woff2' },
  { family: 'wp-myanmar-0', key: 'myanmar', file: 'wp-myanmar-0.woff2' },
  { family: 'wp-oriya-0', key: 'oriya', file: 'wp-oriya-0.woff2' },
  { family: 'wp-sc-0', key: 'sc', file: 'wp-sc-0.woff2' },
  { family: 'wp-sc-1', key: 'sc', file: 'wp-sc-1.woff2' },
  { family: 'wp-sinhala-0', key: 'sinhala', file: 'wp-sinhala-0.woff2' },
  { family: 'wp-tamil-0', key: 'tamil', file: 'wp-tamil-0.woff2' },
  { family: 'wp-tc-0', key: 'tc', file: 'wp-tc-0.woff2' },
  { family: 'wp-tc-1', key: 'tc', file: 'wp-tc-1.woff2' },
  { family: 'wp-tc-2', key: 'tc', file: 'wp-tc-2.woff2' },
  { family: 'wp-telugu-0', key: 'telugu', file: 'wp-telugu-0.woff2' },
  { family: 'wp-thai-0', key: 'thai', file: 'wp-thai-0.woff2' },
  { family: 'wp-tibetan-0', key: 'tibetan', file: 'wp-tibetan-0.woff2' },
  { family: 'wp-urdu-0', key: 'urdu', file: 'wp-urdu-0.woff2' },
];

const FLOWER_PHRASES: FlowerPhraseEntry[] = [
  { lang: 'English', text: 'Sorry', font: 'latin' },
  { lang: 'Kannada', text: 'ಕ್ಷಮಿಸಿ', font: 'kannada' },
  { lang: 'Tamil', text: 'மன்னிக்கவும்', font: 'tamil' },
  { lang: 'Telugu', text: 'క్షమించండి', font: 'telugu' },
  { lang: 'Malayalam', text: 'ക്ഷമിക്കണം', font: 'malayalam' },
  { lang: 'Tulu', text: 'ಕ್ಷಮೆ ಮಲ್ಪುಲೆ', font: 'kannada' },
  { lang: 'Hindi', text: 'माफ़ कीजिए', font: 'devanagari' },
  { lang: 'Sanskrit', text: 'क्षम्यताम्', font: 'devanagari' },
  { lang: 'Marathi', text: 'माफ करा', font: 'devanagari' },
  { lang: 'Gujarati', text: 'માફ કરજો', font: 'gujarati' },
  { lang: 'Bengali', text: 'ক্ষমা করবেন', font: 'bengali' },
  { lang: 'Punjabi', text: 'ਮਾਫ਼ ਕਰਨਾ', font: 'gurmukhi' },
  { lang: 'Odia', text: 'କ୍ଷମା କରିବେ', font: 'oriya' },
  { lang: 'Assamese', text: 'ক্ষমা কৰিব', font: 'bengali' },
  { lang: 'Urdu', text: 'معاف کیجیے', font: 'urdu', rtl: true },
  { lang: 'Konkani', text: 'माफ करात', font: 'devanagari' },
  { lang: 'Kashmiri', text: 'معاف کٔریو', font: 'arabic', rtl: true },
  { lang: 'Sindhi', text: 'معاف ڪجو', font: 'arabic', rtl: true },
  { lang: 'Nepali', text: 'माफ गर्नुहोस्', font: 'devanagari' },
  { lang: 'Sinhala', text: 'සමාවෙන්න', font: 'sinhala' },
  { lang: 'Spanish', text: 'Lo siento', font: 'latin' },
  { lang: 'French', text: 'Désolé', font: 'latin' },
  { lang: 'German', text: 'Es tut mir leid', font: 'latin' },
  { lang: 'Italian', text: 'Mi dispiace', font: 'latin' },
  { lang: 'Portuguese', text: 'Desculpe', font: 'latin' },
  { lang: 'Dutch', text: 'Het spijt me', font: 'latin' },
  { lang: 'Russian', text: 'Простите', font: 'latin' },
  { lang: 'Japanese', text: 'ごめんなさい', font: 'jp' },
  { lang: 'Korean', text: '죄송합니다', font: 'kr' },
  { lang: 'Mandarin Chinese', text: '对不起', font: 'sc' },
  { lang: 'Cantonese', text: '對唔住', font: 'tc' },
  { lang: 'Arabic', text: 'آسف', font: 'arabic', rtl: true },
  { lang: 'Turkish', text: 'Özür dilerim', font: 'latin' },
  { lang: 'Persian', text: 'ببخشید', font: 'arabic', rtl: true },
  { lang: 'Thai', text: 'ขอโทษ', font: 'thai' },
  { lang: 'Vietnamese', text: 'Xin lỗi', font: 'latin' },
  { lang: 'Indonesian', text: 'Maaf', font: 'latin' },
  { lang: 'Malay', text: 'Minta maaf', font: 'latin' },
  { lang: 'Filipino', text: 'Pasensya na', font: 'latin' },
  { lang: 'Swahili', text: 'Samahani', font: 'latin' },
  { lang: 'Greek', text: 'Συγγνώμη', font: 'greek' },
  { lang: 'Polish', text: 'Przepraszam', font: 'latin' },
  { lang: 'Ukrainian', text: 'Вибачте', font: 'latin' },
  { lang: 'Czech', text: 'Promiňte', font: 'latin' },
  { lang: 'Slovak', text: 'Prepáčte', font: 'latin' },
  { lang: 'Hungarian', text: 'Sajnálom', font: 'latin' },
  { lang: 'Romanian', text: 'Îmi pare rău', font: 'latin' },
  { lang: 'Bulgarian', text: 'Извинете', font: 'latin' },
  { lang: 'Serbian', text: 'Опрости', font: 'latin' },
  { lang: 'Croatian', text: 'Oprostite', font: 'latin' },
  { lang: 'Slovenian', text: 'Oprostite', font: 'latin' },
  { lang: 'Swedish', text: 'Förlåt', font: 'latin' },
  { lang: 'Norwegian', text: 'Unnskyld', font: 'latin' },
  { lang: 'Danish', text: 'Undskyld', font: 'latin' },
  { lang: 'Finnish', text: 'Anteeksi', font: 'latin' },
  { lang: 'Icelandic', text: 'Fyrirgefðu', font: 'latin' },
  { lang: 'Hebrew', text: 'סליחה', font: 'hebrew', rtl: true },
  { lang: 'Amharic', text: 'ይቅርታ', font: 'ethiopic' },
  { lang: 'Yoruba', text: 'Má bínú', font: 'latin' },
  { lang: 'Igbo', text: 'Ndo', font: 'latin' },
  { lang: 'Hausa', text: 'Yi hakuri', font: 'latin' },
  { lang: 'Zulu', text: 'Uxolo', font: 'latin' },
  { lang: 'Xhosa', text: 'Uxolo', font: 'latin' },
  { lang: 'Afrikaans', text: 'Ek is jammer', font: 'latin' },
  { lang: 'Somali', text: 'Waan ka xumahay', font: 'latin' },
  { lang: 'Malagasy', text: 'Miala tsiny', font: 'latin' },
  { lang: 'Burmese', text: 'တောင်းပန်ပါတယ်', font: 'myanmar' },
  { lang: 'Khmer', text: 'សូមទោស', font: 'khmer' },
  { lang: 'Lao', text: 'ຂໍໂທດ', font: 'lao' },
  { lang: 'Mongolian', text: 'Уучлаарай', font: 'latin' },
  { lang: 'Tibetan', text: 'དགོངས་དག་', font: 'tibetan' },
  { lang: 'Dzongkha', text: 'དགོངས་མ་ཁྲེལ་', font: 'tibetan' },
  { lang: 'Kazakh', text: 'Кешіріңіз', font: 'latin' },
  { lang: 'Uzbek', text: 'Kechirasiz', font: 'latin' },
  { lang: 'Kyrgyz', text: 'Кечиресиз', font: 'latin' },
  { lang: 'Tajik', text: 'Бубахшед', font: 'latin' },
  { lang: 'Turkmen', text: 'Bagyşlaň', font: 'latin' },
  { lang: 'Azerbaijani', text: 'Bağışlayın', font: 'latin' },
  { lang: 'Armenian', text: 'Կներեք', font: 'armenian' },
  { lang: 'Georgian', text: 'ბოდიში', font: 'georgian' },
  { lang: 'Albanian', text: 'Më fal', font: 'latin' },
  { lang: 'Macedonian', text: 'Извинете', font: 'latin' },
  { lang: 'Bosnian', text: 'Izvinite', font: 'latin' },
  { lang: 'Montenegrin', text: 'Izvinite', font: 'latin' },
  { lang: 'Estonian', text: 'Vabandust', font: 'latin' },
  { lang: 'Latvian', text: 'Atvainojiet', font: 'latin' },
  { lang: 'Lithuanian', text: 'Atsiprašau', font: 'latin' },
  { lang: 'Belarusian', text: 'Прабачце', font: 'latin' },
  { lang: 'Irish', text: 'Tá brón orm', font: 'latin' },
  { lang: 'Scottish Gaelic', text: 'Tha mi duilich', font: 'latin' },
  { lang: 'Welsh', text: "Mae'n ddrwg gen i", font: 'latin' },
  { lang: 'Breton', text: 'Digarez', font: 'latin' },
  { lang: 'Basque', text: 'Barkatu', font: 'latin' },
  { lang: 'Catalan', text: 'Ho sento', font: 'latin' },
  { lang: 'Galician', text: 'Síntoo', font: 'latin' },
  { lang: 'Maltese', text: 'Skużani', font: 'latin' },
  { lang: 'Luxembourgish', text: 'Entschëllegt', font: 'latin' },
  { lang: 'Esperanto', text: 'Pardonu', font: 'latin' },
  { lang: 'Latin', text: 'Ignosce mihi', font: 'latin' },
  { lang: 'Hawaiian', text: 'E kala mai iaʻu', font: 'latin' },
  { lang: 'Maori', text: 'Aroha mai', font: 'latin' },
  { lang: 'Samoan', text: 'Faʻamalie atu', font: 'latin' },
  { lang: 'Tongan', text: 'Kātaki', font: 'latin' },
  { lang: 'Fijian', text: 'Vosota', font: 'latin' },
  { lang: 'Tahitian', text: 'Eita i rā', font: 'latin' },
  { lang: 'Pashto', text: 'بخښنه غواړم', font: 'arabic', rtl: true },
  { lang: 'Kurdish', text: 'Bibore', font: 'latin' },
  { lang: 'Uyghur', text: 'كەچۈرۈڭ', font: 'arabic', rtl: true },
  { lang: 'Javanese', text: 'Nyuwun pangapunten', font: 'latin' },
  { lang: 'Sundanese', text: 'Punten', font: 'latin' },
  { lang: 'Cebuano', text: 'Pasayloa ko', font: 'latin' },
  { lang: 'Ilocano', text: 'Pakawanennak', font: 'latin' },
  { lang: 'Chichewa', text: 'Pepani', font: 'latin' },
  { lang: 'Shona', text: 'Ndine urombo', font: 'latin' },
  { lang: 'Kinyarwanda', text: 'Mbabarira', font: 'latin' },
  { lang: 'Wolof', text: 'Baal ma', font: 'latin' },
  { lang: 'Quechua', text: 'Pampachaway', font: 'latin' },
];

const FALLBACK_STACK =
  '"Nirmala UI","Noto Sans","Segoe UI","Yu Gothic","Malgun Gothic","Microsoft YaHei","Leelawadee UI",serif';

const FONT_SIZE_BASE = 84;
const CELL_H = 128;
const ATLAS_PAD = 16;
const ATLAS_W = 4096;
const FONT_SCALE: Record<string, number> = {
  latin: 1.18,
  greek: 1.06,
  urdu: 0.78,
  jp: 0.95,
  kr: 0.95,
  sc: 0.95,
  tc: 0.95,
  arabic: 1.1,
  hebrew: 1.05,
};

// Lightweight 3D vector, matrix4, quaternion, color (linear-sRGB), and cubic Bezier helpers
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
  copy(v: V3): this {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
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
  lengthSq(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length(): number {
    return Math.hypot(this.x, this.y, this.z);
  }
  normalize(): this {
    const len = this.length();
    return len > 0 ? this.multiplyScalar(1 / len) : this.set(0, 0, 0);
  }
  distanceTo(v: V3): number {
    return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
  }
  lerp(v: V3, alpha: number): this {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
    return this;
  }
  applyMatrix4(m: Float32Array): this {
    const x = this.x;
    const y = this.y;
    const z = this.z;
    const w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15] || 1);
    this.x = (m[0] * x + m[4] * y + m[8] * z + m[12]) * w;
    this.y = (m[1] * x + m[5] * y + m[9] * z + m[13]) * w;
    this.z = (m[2] * x + m[6] * y + m[10] * z + m[14]) * w;
    return this;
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

function smoothstep(x: number, min: number, max: number): number {
  if (x <= min) return 0;
  if (x >= max) return 1;
  const t = (x - min) / (max - min);
  return t * t * (3 - 2 * t);
}

function ceilPowerOfTwo(value: number): number {
  return Math.pow(2, Math.ceil(Math.log(Math.max(1, value)) / Math.LN2));
}

function quatComposeMat4(pos: V3, from: V3, to: V3): Float32Array {
  let r = from.dot(to) + 1;
  let qx = 0;
  let qy = 0;
  let qz = 0;
  let qw = 1;
  if (r < 1e-6) {
    r = 0;
    if (Math.abs(from.x) > Math.abs(from.z)) {
      qx = -from.y;
      qy = from.x;
      qz = 0;
      qw = r;
    } else {
      qx = 0;
      qy = -from.z;
      qz = from.y;
      qw = r;
    }
  } else {
    const c = from.clone().cross(to);
    qx = c.x;
    qy = c.y;
    qz = c.z;
    qw = r;
  }
  const l = Math.hypot(qx, qy, qz, qw) || 1;
  qx /= l;
  qy /= l;
  qz /= l;
  qw /= l;

  const x2 = qx + qx;
  const y2 = qy + qy;
  const z2 = qz + qz;
  const xx = qx * x2;
  const xy = qx * y2;
  const xz = qx * z2;
  const yy = qy * y2;
  const yz = qy * z2;
  const zz = qz * z2;
  const wx = qw * x2;
  const wy = qw * y2;
  const wz = qw * z2;

  return new Float32Array([
    1 - (yy + zz),
    xy + wz,
    xz - wy,
    0,
    xy - wz,
    1 - (xx + zz),
    yz + wx,
    0,
    xz + wy,
    yz - wx,
    1 - (xx + yy),
    0,
    pos.x,
    pos.y,
    pos.z,
    1,
  ]);
}

class LinearColor {
  r = 1;
  g = 1;
  b = 1;
  constructor(hex: string) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    const sr = ((n >> 16) & 255) / 255;
    const sg = ((n >> 8) & 255) / 255;
    const sb = (n & 255) / 255;
    const toLin = (c: number) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
    this.r = toLin(sr);
    this.g = toLin(sg);
    this.b = toLin(sb);
  }
  lerp(c: LinearColor, t: number): this {
    this.r += (c.r - this.r) * t;
    this.g += (c.g - this.g) * t;
    this.b += (c.b - this.b) * t;
    return this;
  }
  multiplyScalar(s: number): this {
    this.r *= s;
    this.g *= s;
    this.b *= s;
    return this;
  }
}

class CubicBezierCurve3 {
  constructor(
    public p0: V3,
    public p1: V3,
    public p2: V3,
    public p3: V3,
  ) {}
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

class PhrasePicker {
  private bag: PackedAtlasEntry[] = [];
  constructor(
    private entries: PackedAtlasEntry[],
    private rnd: () => number,
  ) {}
  private refill(): void {
    const copy = this.entries.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    this.bag.push(...copy);
  }
  next(maxAspect = Infinity): PackedAtlasEntry | null {
    if (this.bag.length < 24) this.refill();
    for (let i = 0; i < 24; i++) {
      if (this.bag[i].aspect <= maxAspect) {
        return this.bag.splice(i, 1)[0];
      }
    }
    return null;
  }
}

const COMP = { STEM: 0, LEAF: 1, CENTRE: 2, PETAL: 3, SEPAL: 4 };
const DEG = Math.PI / 180;
const GOLDEN_ANG = 137.50776 * DEG;

const COLOR_STOPS: Record<string, [number, string][]> = {
  petal: [
    [0, '#3f0619'],
    [0.2, '#7c0f38'],
    [0.42, '#bf1f5c'],
    [0.64, '#e4517f'],
    [0.84, '#f594b1'],
    [1, '#fcd6df'],
  ],
  innerPetal: [
    [0, '#4a0626'],
    [0.4, '#9a1050'],
    [0.75, '#d43c78'],
    [1, '#f287ac'],
  ],
  edge: [
    [0, '#f6a9bf'],
    [0.55, '#fbc9d3'],
    [1, '#f1cf9f'],
  ],
  centre: [
    [0, '#fbedc8'],
    [0.5, '#ecc58a'],
    [1, '#c9607f'],
  ],
  stem: [
    [0, '#0d3524'],
    [0.5, '#1d6a45'],
    [1, '#4f9d6e'],
  ],
  leaf: [
    [0, '#13492f'],
    [0.45, '#2f8f5c'],
    [1, '#a8d8b0'],
  ],
  sepal: [
    [0, '#164a31'],
    [1, '#86c196'],
  ],
};

function sampleRamp(stops: [number, string][], t: number): LinearColor {
  const x = clamp(t, 0, 1);
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      return new LinearColor(c0).lerp(new LinearColor(c1), (x - t0) / (t1 - t0));
    }
  }
  return new LinearColor(stops[stops.length - 1][1]);
}

const STEM_BEZ = {
  P0: v3(0, 0, 0),
  P1: v3(0.75, 2.2, -0.4),
  P2: v3(-0.6, 4.25, 0.4),
  P3: v3(0.05, 6, 0.12),
};

interface PoseSample {
  P: V3;
  T: V3;
  N: V3;
  cx: number;
  cy: number;
  len: number;
}

interface PlacedPhrase {
  pose: [PoseSample, PoseSample];
  h: number;
  ph: PackedAtlasEntry;
  tc: number;
  ab: [number, number];
  comp: number;
  color: LinearColor;
  hinge: V3;
  delay: number;
  open?: number;
  sway?: number;
  aux?: number;
}

const PS = 0.001;

function fillStrip(
  ctx: { picker: PhrasePicker; rnd: () => number; out: PlacedPhrase[] },
  opts: {
    S: (u: number, v: number, m: number) => V3;
    line: (t: number) => [number, number];
    next?: (t: number) => [number, number];
    t0: number;
    t1: number;
    fill?: number;
    minH?: number;
    maxH?: number;
    gap?: number;
    hScale?: (t: number) => number;
    decorate: (p: PlacedPhrase) => void;
  },
): void {
  const { S, line, next, t0, t1, fill = 1.3, minH = 0.012, maxH = 1, gap = 0.2, hScale = () => 1, decorate } = opts;
  const { picker, rnd } = ctx;
  const pt = (t: number, m = 1) => {
    const [a, b] = line(t);
    return S(a, b, m);
  };
  const speed = (t: number) => pt(t).distanceTo(pt(t + PS)) / PS;
  const heightAt = (t: number) => {
    if (!next) return hScale(t);
    const p = pt(t);
    const dir = pt(t + PS).sub(pt(t - PS)).normalize();
    const [na, nb] = next(t);
    const diff = S(na, nb, 1).sub(p);
    diff.addScaledVector(dir, -diff.dot(dir));
    return Math.min(maxH, diff.length() * fill * hScale(t));
  };

  let g = t0 + rnd() * 0.05 * (t1 - t0);
  let iter = 0;
  while (g < t1 && iter++ < 500) {
    const sp = speed(g);
    if (sp < 1e-5) break;
    const h = heightAt(g) * (0.84 + rnd() * 0.3);
    if (h < minH) {
      g += (minH * 2.5) / sp;
      continue;
    }
    const ph = picker.next(((t1 - g) * sp) / h);
    if (!ph) break;
    const arcW = ph.aspect * h;
    let dt = arcW / sp;
    dt = arcW / speed(g + dt / 2);
    if (g + dt > t1) break;

    const tc = (g + (g + dt)) / 2;
    const [fa, fb] = line(tc);
    const pose: [PoseSample, PoseSample] = [0, 1].map((m) => {
      const pA = pt(g, m);
      const pB = pt(g + dt, m);
      const P = S(fa, fb, m);
      const du = S(fa + PS, fb, m).sub(S(fa - PS, fb, m)).multiplyScalar(1 / (2 * PS));
      const dv = S(fa, fb + PS, m).sub(S(fa, fb - PS, m)).multiplyScalar(1 / (2 * PS));
      const T = pB.clone().sub(pA).normalize();
      if (!isFinite(T.x) || T.lengthSq() < 0.5) T.set(1, 0, 0);
      const N = du.clone().cross(dv);
      if (N.lengthSq() < 1e-14) N.set(0, 0, 1);
      N.normalize().addScaledVector(T, -N.dot(T)).normalize();
      const cx = N.dot(pA.clone().add(pB).multiplyScalar(0.5).sub(P));
      const cu = dv.dot(T);
      const cv = -du.dot(T);
      const orth = du.clone().multiplyScalar(cu).addScaledVector(dv, cv);
      let cy = 0;
      const ol = orth.length();
      if (ol > 1e-9) {
        const k = h / 2 / ol;
        const q1 = S(fa + cu * k, fb + cv * k, m);
        const q2 = S(fa - cu * k, fb - cv * k, m);
        cy = N.dot(q1.add(q2).multiplyScalar(0.5).sub(P));
      }
      return { P, T, N, cx, cy, len: pA.distanceTo(pB) };
    }) as [PoseSample, PoseSample];

    const item: PlacedPhrase = {
      pose,
      h,
      ph,
      tc,
      ab: [fa, fb],
      comp: COMP.PETAL,
      color: new LinearColor('#ffffff'),
      hinge: P_ZERO,
      delay: 0,
    };
    decorate(item);
    ctx.out.push(item);

    g += dt + (gap * h) / sp;
  }
}

const P_ZERO = v3(0, 0, 0);

function buildFlowerGeometryData(entries: PackedAtlasEntry[], seed = 11, density = 1) {
  const rnd = makeRng(seed);
  const ctx: { picker: PhrasePicker; rnd: () => number; out: PlacedPhrase[] } = {
    picker: new PhrasePicker(entries, rnd),
    rnd,
    out: [],
  };
  const invRootD = (c: number) => c / Math.sqrt(density);
  const bez = new CubicBezierCurve3(STEM_BEZ.P0, STEM_BEZ.P1, STEM_BEZ.P2, STEM_BEZ.P3);
  const headBase = STEM_BEZ.P3.clone();
  const stemTopTan = STEM_BEZ.P3.clone().sub(STEM_BEZ.P2).normalize().lerp(v3(0, 1, 0), 0.55).normalize();
  const headMat = quatComposeMat4(headBase, v3(0, 1, 0), stemTopTan);
  const toHead = (p: V3) => p.applyMatrix4(headMat);
  const swayAt = (p: V3) => clamp(p.y / headBase.y, 0, 1.3);

  const M = 300;
  const normals: V3[] = [];
  const binormals: V3[] = [];
  {
    let n = v3(1, 0, 0);
    for (let i = 0; i <= M; i++) {
      const t = bez.getTangent(i / M);
      n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
      normals.push(n);
      binormals.push(t.clone().cross(n).normalize());
    }
  }
  const stemRadius = (u: number) =>
    0.075 + 0.045 * Math.pow(1 - u, 1.4) + 0.06 * Math.pow(1 - smoothstep(u, 0, 0.05), 2);
  const stemSurface = (rScale: number) => (u: number, ang: number) => {
    const t = clamp(u, 0, 1);
    const p = bez.getPoint(t);
    const idx = Math.round(t * M);
    const r = stemRadius(t) * rScale;
    return p.addScaledVector(normals[idx], Math.cos(ang) * r).addScaledVector(binormals[idx], Math.sin(ang) * r);
  };

  for (const cfg of [
    { n: 9, r: 1, tw: 1.7, c: 1 },
    { n: 7, r: 0.7, tw: -1.25, c: 0.6 },
  ]) {
    const surf = stemSurface(cfg.r);
    for (let i = 0; i < cfg.n; i++) {
      const a0 = (i / cfg.n) * Math.PI * 2 + rnd() * 0.25;
      fillStrip(ctx, {
        S: surf,
        line: (z) => [z, a0 + cfg.tw * Math.PI * 2 * z],
        next: (z) => [z, a0 + (Math.PI * 2) / cfg.n + cfg.tw * Math.PI * 2 * z],
        t0: 0.004,
        t1: 0.995,
        fill: 1.25,
        maxH: 0.14,
        decorate: (z) => {
          const col = sampleRamp(COLOR_STOPS.stem, z.tc + (rnd() - 0.5) * 0.18).multiplyScalar(
            cfg.c * (1 - 0.45 * smoothstep(z.tc, 0.85, 1)),
          );
          z.comp = COMP.STEM;
          z.color = col;
          z.delay = z.tc;
          z.hinge = z.pose[1].P.clone();
          z.sway = swayAt(z.pose[1].P);
        },
      });
    }
  }

  // Three serrated leaves rising off the stem
  [
    { t: 0.24, az: 205, L: 2.3, W: 0.66, elev: [80, 26], droop: [4, 46], fold: [1.2, 0.34], twist: 0.35 },
    { t: 0.43, az: 28, L: 2, W: 0.58, elev: [82, 30], droop: [4, 42], fold: [1.2, 0.3], twist: -0.4 },
    { t: 0.62, az: 118, L: 1.45, W: 0.44, elev: [84, 36], droop: [4, 36], fold: [1.2, 0.34], twist: 0.3 },
  ].forEach((cfg, idx) => {
    const base = bez.getPoint(cfg.t);
    const out = v3(Math.cos(cfg.az * DEG), 0, Math.sin(cfg.az * DEG));
    base.addScaledVector(out, stemRadius(cfg.t) * 0.8);
    const up = v3(0, 1, 0);
    const side = out.clone().cross(up).normalize();
    const SEG = 72;
    const curves = [0, 1].map((m) => {
      const pts: [number, number, number][] = [];
      let sx = 0;
      let sy = 0;
      for (let i = 0; i <= SEG; i++) {
        const a = (cfg.elev[m] - cfg.droop[m] * Math.pow(i / SEG, 1.4)) * DEG;
        pts.push([sx, sy, a]);
        sx += (Math.cos(a) * cfg.L) / SEG;
        sy += (Math.sin(a) * cfg.L) / SEG;
      }
      return pts;
    });
    const prof = (u: number) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.62))), 0.85);
    const leafS = (u: number, w: number, m: number) => {
      const f = clamp(u, 0, 1) * SEG;
      const k = Math.min(SEG - 1, Math.floor(f));
      const frac = f - k;
      const a0 = curves[m][k];
      const a1 = curves[m][k + 1];
      const px = a0[0] + (a1[0] - a0[0]) * frac;
      const py = a0[1] + (a1[1] - a0[1]) * frac;
      const pa = a0[2] + (a1[2] - a0[2]) * frac;
      const nrm = out.clone().multiplyScalar(-Math.sin(pa)).addScaledVector(up, Math.cos(pa));
      const tw = cfg.twist * u;
      const lat = side.clone().multiplyScalar(Math.cos(tw)).addScaledVector(nrm, Math.sin(tw));
      const fnrm = side.clone().multiplyScalar(-Math.sin(tw)).addScaledVector(nrm, Math.cos(tw));
      const width = cfg.W * prof(u) * (m === 0 ? 0.4 : 1);
      return base
        .clone()
        .addScaledVector(out, px)
        .addScaledVector(up, py)
        .addScaledVector(lat, w * width)
        .addScaledVector(fnrm, cfg.fold[m] * Math.abs(w) * width * 0.8 + 0.04 * cfg.W * Math.sin(u * 11 + w * 3) * w * w);
    };
    const hinge = leafS(0, 0, 1);
    const decorateLeaf = (kind: string) => (z: PlacedPhrase) => {
      const [aa, ab] = z.ab;
      const tone = kind === 'rib' ? 0.92 : kind === 'edge' ? 0.85 : 0.38 + 0.5 * Math.abs(ab);
      const col = sampleRamp(COLOR_STOPS.leaf, tone + (rnd() - 0.5) * 0.1);
      if (kind === 'rib') col.multiplyScalar(1.1);
      z.comp = COMP.LEAF;
      z.color = col;
      z.hinge = hinge;
      z.sway = swayAt(hinge);
      z.delay = clamp(idx * 0.14 + aa * 0.5 + Math.abs(ab) * 0.16 + rnd() * 0.08, 0, 1);
      z.open = idx * 0.2;
    };

    fillStrip(ctx, {
      S: leafS,
      line: (u) => [u, 0],
      t0: 0.02,
      t1: 0.97,
      hScale: (u) => 0.035 + 0.045 * Math.sin(Math.PI * Math.min(1, u * 1.2)),
      decorate: decorateLeaf('rib'),
    });
    const veinN = Math.round(30 * Math.sqrt(density));
    const slope = 0.38;
    const step = 0.98 / veinN;
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < veinN; i++) {
        const start = i * step + 0.02;
        fillStrip(ctx, {
          S: leafS,
          line: (u) => [start + slope * u, sgn * u],
          next: (u) => [start + step + slope * u, sgn * u],
          t0: 0.07,
          t1: Math.min(0.93, (0.995 - start) / slope),
          fill: 1.6,
          minH: 0.014,
          maxH: 0.12,
          decorate: decorateLeaf('vein'),
        });
      }
      fillStrip(ctx, {
        S: leafS,
        line: (u) => [u, sgn * 0.985],
        t0: 0.03,
        t1: 0.985,
        hScale: () => 0.045,
        gap: 0.12,
        decorate: decorateLeaf('edge'),
      });
    }
  });

  const shapePetal = (u: number) => {
    const t = 2 * Math.pow(clamp(u, 0, 1), 1.3) - 1;
    return Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)));
  };
  const shapeSepal = (u: number) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.55))), 1.1);

  function buildPetalSurface(cfg: {
    theta: number;
    r0: number;
    L: number;
    W: number;
    lift: number;
    seed: number;
    shape: (u: number) => number;
    phi: [number, number];
    bend: [number, number];
    wrap: [number, number];
    cup: [number, number];
    roll: [number, number];
  }) {
    const dir = v3(Math.cos(cfg.theta), 0, Math.sin(cfg.theta));
    const curves = [0, 1].map((m) => {
      const p0 = cfg.phi[m] * DEG;
      const b0 = cfg.bend[m] * DEG;
      const pts: [number, number, number][] = [];
      let sx = 0;
      let sy = 0;
      for (let i = 0; i <= 64; i++) {
        const a = p0 + b0 * Math.pow(i / 64, 1.5);
        pts.push([sx, sy, a]);
        sx += (Math.sin(a) * cfg.L) / 64;
        sy += (Math.cos(a) * cfg.L) / 64;
      }
      return pts;
    });
    const up = v3(0, 1, 0);
    return (u: number, w: number, m: number) => {
      const f = clamp(u, 0, 1) * 64;
      const k = Math.min(63, Math.floor(f));
      const frac = f - k;
      const a0 = curves[m][k];
      const a1 = curves[m][k + 1];
      const rho = cfg.r0 + a0[0] + (a1[0] - a0[0]) * frac;
      const py = a0[1] + (a1[1] - a0[1]) * frac;
      const pa = a0[2] + (a1[2] - a0[2]) * frac;
      const width = cfg.W * cfg.shape(u);
      const dev = w * width;
      const Rw = Math.max(rho, 0.1) / Math.max(cfg.wrap[m], 0.05);
      const al = clamp(dev / Rw, -2.6, 2.6);
      const baseV = dir.clone().multiplyScalar(rho - Rw);
      const rad = v3(Math.cos(cfg.theta + al), 0, Math.sin(cfg.theta + al));
      const fnrm = rad.clone().multiplyScalar(-Math.cos(pa)).addScaledVector(up, Math.sin(pa));
      const cup = cfg.cup[m] * width * w * w * (0.4 + 0.6 * u);
      const roll = cfg.roll[m] * width * (smoothstep(u, 0.45, 1) * Math.pow(Math.abs(w), 2.5) + 0.45 * smoothstep(u, 0.8, 1));
      const ripp = 0.05 * cfg.W * Math.sin(u * 11 + w * 4 + cfg.seed) * w * w * u;
      return toHead(
        baseV
          .addScaledVector(rad, Rw)
          .addScaledVector(up, py + cfg.lift)
          .addScaledVector(fnrm, cup - roll + ripp),
      );
    };
  }

  const TINTS = [
    new LinearColor('#9e0f3e'),
    new LinearColor('#c2187a'),
    new LinearColor('#f7c8d2'),
    new LinearColor('#f2d9bf'),
  ];

  function addOrgan(
    cfg: Parameters<typeof buildPetalSurface>[0],
    comp: number,
    stops: [number, string][],
    depthRatio: number,
    delayBase: number,
    openDelay: number,
  ) {
    const surf = buildPetalSurface(cfg);
    const tint = TINTS[Math.floor(rnd() * TINTS.length)];
    const mixAmt = comp === COMP.PETAL ? 0.12 + rnd() * 0.22 : 0;
    const hinge = surf(0, 0, 1);
    const lanes = Math.round(clamp((2 * cfg.W) / invRootD(0.078), 5, 34));
    const sides = depthRatio > 0.35 || comp === COMP.SEPAL ? [0, 1] : [0];
    for (const back of sides) {
      const off = -0.024 * cfg.W;
      const S = back
        ? (u: number, w: number, m: number) => {
            const p = surf(u, w, m);
            const n = surf(u + 0.001, w, m)
              .sub(surf(u - 0.001, w, m))
              .cross(surf(u, w + 0.001, m).sub(surf(u, w - 0.001, m)))
              .normalize();
            return p.addScaledVector(n, off);
          }
        : surf;
      for (let l = 0; l < lanes; l++) {
        const w = -1 + ((l + 0.5 + back * 0.5) * 2) / lanes;
        if (w >= 0.999) continue;
        fillStrip(ctx, {
          S,
          line: (u) => [u, w],
          next: (u) => [u, w + 2 / lanes],
          t0: 0.03,
          t1: 0.985,
          fill: 1.42,
          minH: 0.012,
          maxH: 0.13,
          decorate: (z) => {
            const tc = z.tc;
            const col = sampleRamp(stops, 0.06 + tc * 0.78 + Math.abs(w) * 0.08 + (rnd() - 0.5) * 0.12);
            col.lerp(tint, mixAmt).multiplyScalar((0.55 + 0.45 * smoothstep(tc, 0, 0.55)) * (back ? 0.55 : 1));
            z.comp = comp;
            z.color = col;
            z.hinge = hinge;
            z.delay = clamp(delayBase + tc * 0.06 + rnd() * 0.04, 0, 1);
            z.open = openDelay;
            z.sway = 1;
            z.aux = depthRatio;
          },
        });
      }
    }
    for (const sgn of [-1, 1]) {
      fillStrip(ctx, {
        S: surf,
        line: (u) => [u, sgn * 0.975],
        t0: 0.04,
        t1: 0.995,
        hScale: () => (comp === COMP.SEPAL ? 0.04 : 0.032 + 0.03 * depthRatio),
        gap: 0.1,
        decorate: (z) => {
          const col =
            comp === COMP.SEPAL
              ? sampleRamp(COLOR_STOPS.sepal, 0.9)
              : sampleRamp(COLOR_STOPS.edge, rnd() * 0.7 + 0.3 * z.tc)
                  .lerp(tint, mixAmt)
                  .multiplyScalar(0.62 + 0.18 * depthRatio);
          z.comp = comp;
          z.color = col;
          z.hinge = hinge;
          z.delay = clamp(delayBase + 0.03 + z.tc * 0.05, 0, 1);
          z.open = openDelay;
          z.sway = 1;
          z.aux = depthRatio;
        },
      });
    }
  }

  for (let i = 0; i < 5; i++) {
    addOrgan(
      {
        theta: (i / 5) * Math.PI * 2 + 0.3,
        r0: 0.34,
        L: 1.05 + rnd() * 0.2,
        W: 0.3,
        lift: -0.12,
        seed: rnd() * 6,
        shape: shapeSepal,
        phi: [12, 118 + rnd() * 10],
        bend: [-14, 26],
        wrap: [0.9, 0.2],
        cup: [0.6, 0.3],
        roll: [0, 0],
      },
      COMP.SEPAL,
      COLOR_STOPS.sepal,
      0.5,
      0.16 + rnd() * 0.06,
      rnd() * 0.04,
    );
  }

  const PETAL_COUNT = 72;
  for (let i = 0; i < PETAL_COUNT; i++) {
    const k = i / (PETAL_COUNT - 1);
    const j = () => rnd() - 0.5;
    addOrgan(
      {
        theta: i * GOLDEN_ANG + j() * 0.15,
        r0: 0.26 + 0.34 * k,
        L: (0.5 + 1.9 * Math.pow(k, 0.75)) * (0.92 + rnd() * 0.16),
        W: (0.34 + 0.98 * Math.pow(k, 0.62)) * (0.9 + rnd() * 0.2),
        lift: 0.16 * (1 - k) - 0.04,
        seed: rnd() * 6,
        shape: shapePetal,
        phi: [3 + 16 * k, 5 + 100 * Math.pow(k, 1.3) + j() * 10],
        bend: [-(8 + 58 * Math.pow(k, 1.2)), -14 + 52 * k + j() * 8],
        wrap: [1, Math.max(0.12, 0.95 - 0.8 * k)],
        cup: [1, 0.95 - 0.5 * k],
        roll: [0, 0.4 * k],
      },
      COMP.PETAL,
      k < 0.3 ? COLOR_STOPS.innerPetal : COLOR_STOPS.petal,
      k,
      (1 - k) * 0.66,
      clamp((1 - k) * 0.72 + rnd() * 0.05, 0, 1),
    );
  }

  [
    { R: 0.27, hgt: 0.16, lift: 0.08, arms: 5, turns: 3.6, dir: 1 },
    { R: 0.17, hgt: 0.12, lift: 0.17, arms: 4, turns: 2.6, dir: -1 },
  ].forEach((cfg, idx) => {
    const H = (r: number) => cfg.hgt * Math.pow(Math.max(0, 1 - (r / cfg.R) ** 2), 0.7);
    const S = (r: number, a: number) => toHead(v3(r * Math.cos(a), cfg.lift + H(r), r * Math.sin(a)));
    for (let arm = 0; arm < cfg.arms; arm++) {
      const a0 = (arm / cfg.arms) * Math.PI * 2 + idx;
      fillStrip(ctx, {
        S,
        line: (t) => [cfg.R * t, a0 + cfg.dir * cfg.turns * Math.PI * 2 * t],
        next: (t) => [cfg.R * t, a0 + cfg.dir * ((Math.PI * 2) / cfg.arms) + cfg.dir * cfg.turns * Math.PI * 2 * t],
        t0: 0.06,
        t1: 0.99,
        fill: 1.4,
        minH: 0.006,
        maxH: 0.05,
        hScale: (t) => 0.55 + 0.45 * t,
        decorate: (z) => {
          const rNorm = z.ab[0] / cfg.R;
          z.comp = COMP.CENTRE;
          z.color = sampleRamp(COLOR_STOPS.centre, rNorm * 0.9 + (rnd() - 0.5) * 0.12).multiplyScalar(0.8 + 0.2 * rNorm);
          z.hinge = z.pose[1].P.clone();
          z.delay = clamp(0.92 - rNorm * 0.14 - idx * 0.02 + rnd() * 0.02, 0, 1);
          z.sway = 1;
        },
      });
    }
  });

  const count = ctx.out.length;
  const iPos0 = new Float32Array(count * 3);
  const iPos1 = new Float32Array(count * 3);
  const iTan0 = new Float32Array(count * 3);
  const iTan1 = new Float32Array(count * 3);
  const iNrm0 = new Float32Array(count * 3);
  const iNrm1 = new Float32Array(count * 3);
  const iHinge = new Float32Array(count * 3);
  const iUV = new Float32Array(count * 4);
  const iShape = new Float32Array(count * 4);
  const iFrom = new Float32Array(count * 4);
  const iColor = new Float32Array(count * 4);
  const iMeta = new Float32Array(count * 4);

  ctx.out.forEach((z, idx) => {
    const [p0, p1] = z.pose;
    p0.P.toArray(iPos0, idx * 3);
    p1.P.toArray(iPos1, idx * 3);
    p0.T.toArray(iTan0, idx * 3);
    p1.T.toArray(iTan1, idx * 3);
    p0.N.toArray(iNrm0, idx * 3);
    p1.N.toArray(iNrm1, idx * 3);
    z.hinge.toArray(iHinge, idx * 3);
    iUV.set(z.ph.uv, idx * 4);
    iShape.set([p1.len, z.h, p1.cx, p1.cy], idx * 4);
    const phi = rnd() * Math.PI * 2;
    const elev = (rnd() - 0.35) * 1.1;
    const dist = 1.4 + rnd() * 2.8;
    iFrom.set(
      [Math.cos(phi) * Math.cos(elev) * dist, Math.sin(elev) * dist, Math.sin(phi) * Math.cos(elev) * dist, z.delay],
      idx * 4,
    );
    iColor.set([z.color.r, z.color.g, z.color.b, rnd()], idx * 4);
    iMeta.set([z.comp, z.open ?? 0, z.sway ?? 0, z.aux ?? 0], idx * 4);
  });

  return {
    count,
    headBase,
    attributes: {
      iPos0,
      iPos1,
      iTan0,
      iTan1,
      iNrm0,
      iNrm1,
      iHinge,
      iUV,
      iShape,
      iFrom,
      iColor,
      iMeta,
    },
  };
}

async function loadFlowerFonts(): Promise<Record<string, string>> {
  const byKey: Record<string, string[]> = {};
  await Promise.all(
    FONT_MANIFEST.map(async (f) => {
      if (!byKey[f.key]) byKey[f.key] = [];
      byKey[f.key].push(f.family);
      try {
        const ff = new FontFace(f.family, `url(/fonts/${f.file})`, { weight: '600', style: 'normal' });
        await ff.load();
        document.fonts.add(ff);
      } catch {
        // Falls back smoothly to system/Google font stack
      }
    }),
  );
  const stacks: Record<string, string> = {};
  for (const key of Object.keys(byKey)) {
    stacks[key] =
      byKey[key]
        .sort()
        .map((fam) => `"${fam}"`)
        .join(',') +
      ',' +
      FALLBACK_STACK;
  }
  return stacks;
}

function buildPhraseAtlas(fontStacks: Record<string, string>): { canvas: HTMLCanvasElement; entries: PackedAtlasEntry[] } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const items = FLOWER_PHRASES.map((entry) => {
    let px = FONT_SIZE_BASE * (FONT_SCALE[entry.font] || 1);
    let metrics: TextMetrics;
    const fontFamily = fontStacks[entry.font] || 'serif';
    for (let i = 0; i < 6; i++) {
      ctx.font = `600 ${px}px ${fontFamily}`;
      ctx.direction = entry.rtl ? 'rtl' : 'ltr';
      metrics = ctx.measureText(entry.text);
      const h = (metrics.actualBoundingBoxAscent || px * 0.72) + (metrics.actualBoundingBoxDescent || px * 0.22);
      if (h <= CELL_H - ATLAS_PAD * 1.5) break;
      px *= (CELL_H - ATLAS_PAD * 1.5) / Math.max(h, 1);
    }
    const w = Math.ceil((metrics!.actualBoundingBoxLeft || 0) + (metrics!.actualBoundingBoxRight || metrics!.width || px * 3));
    return { ...entry, px, w: Math.max(24, w) + ATLAS_PAD * 2 };
  });

  let x = 0;
  let y = 0;
  const placed = items.map((it) => {
    if (x + it.w > ATLAS_W) {
      x = 0;
      y += CELL_H;
    }
    const row = { ...it, x, y };
    x += it.w;
    return row;
  });

  const atlasH = ceilPowerOfTwo(y + CELL_H);
  canvas.width = ATLAS_W;
  canvas.height = atlasH;
  ctx.clearRect(0, 0, ATLAS_W, atlasH);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';

  const entries: PackedAtlasEntry[] = placed.map((it, idx) => {
    const fontFamily = fontStacks[it.font] || 'serif';
    ctx.font = `600 ${it.px}px ${fontFamily}`;
    ctx.direction = it.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'left';
    const m = ctx.measureText(it.text);
    const left = it.x + ATLAS_PAD + (m.actualBoundingBoxLeft || 0);
    const ascent = m.actualBoundingBoxAscent || it.px * 0.65;
    const descent = m.actualBoundingBoxDescent || it.px * 0.2;
    const baselineY = it.y + CELL_H / 2 + (ascent - descent) / 2;
    ctx.fillText(it.text, left, baselineY);
    return {
      id: idx,
      lang: it.lang,
      text: it.text,
      aspect: it.w / CELL_H,
      uv: [it.x / ATLAS_W, 1 - (it.y + CELL_H) / atlasH, (it.x + it.w) / ATLAS_W, 1 - it.y / atlasH],
    };
  });

  return { canvas, entries };
}

// Matrix math for perspective + lookAt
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
  let xx = 1 * zz - 0 * zy; // (0,1,0) x z
  let xy = 0 * zx - 0 * zz;
  let xz = 0 * zy - 1 * zx;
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

function mirrorYViewMat4(view: Float32Array): Float32Array {
  const out = new Float32Array(view);
  out[4] = -out[4];
  out[5] = -out[5];
  out[6] = -out[6];
  return out;
}

// Timeline easing helpers matching GSAP U6
const easeSineOut = (t: number) => Math.sin((t * Math.PI) / 2);
const easeSineInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easePower1InOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function evalSeg(t: number, start: number, dur: number, from: number, to: number, ease: (x: number) => number): number {
  if (t <= start) return from;
  if (t >= start + dur) return to;
  return from + (to - from) * ease((t - start) / dur);
}

interface CamKeyframe {
  radius: number;
  az: number;
  el: number;
  follow: number;
  ty: number;
}

function sampleTimeline(t: number) {
  const uDust = evalSeg(t, 0, 4, 0, 1, easeSineOut);
  const uAssemble = evalSeg(t, 0.4, 22, 0, 1, (x) => x);
  const uBudScale = evalSeg(t, 0.4, 10, 0.16, 1, easePower1InOut);
  const uGrow = evalSeg(t, 1, 13.5, 0.06, 1, easeSineInOut);
  const uLeaf = evalSeg(t, 4.5, 8.5, 0, 1, easeSineInOut);
  const uLeafOpen = evalSeg(t, 8.5, 7.5, 0, 1, easeSineInOut);
  const uBloom = evalSeg(t, 10, 13, 0, 1, easeSineInOut);
  const uSway = evalSeg(t, 22, 4, 0, 1, easeSineInOut);

  const cam: CamKeyframe = { radius: 4.2, az: 32, el: 13, follow: 1, ty: 1.2 };
  if (t < 10) {
    const k = easeSineInOut(clamp(t / 10, 0, 1));
    cam.radius = 4.2 + (7.2 - 4.2) * k;
    cam.az = 32 + (68 - 32) * k;
    cam.el = 13 + (14 - 13) * k;
  } else if (t < 16) {
    const k = easeSineInOut(clamp((t - 10) / 6, 0, 1));
    cam.radius = 7.2 + (9.2 - 7.2) * k;
    cam.az = 68 + (112 - 68) * k;
    cam.el = 14 + (19 - 14) * k;
  } else if (t < 23) {
    const k = easeSineInOut(clamp((t - 16) / 7, 0, 1));
    cam.radius = 9.2 + (10.5 - 9.2) * k;
    cam.az = 112 + (162 - 112) * k;
    cam.el = 19 + (30 - 19) * k;
    cam.follow = 1 + (0.6 - 1) * k;
    cam.ty = 1.2 + (5.6 - 1.2) * k;
  } else if (t < 27) {
    const k = easeSineInOut(clamp((t - 23) / 4, 0, 1));
    cam.radius = 10.5 + (23 - 10.5) * k;
    cam.az = 162 + (206 - 162) * k;
    cam.el = 30 + (6 - 30) * k;
    cam.follow = 0.6 * (1 - k);
    cam.ty = 5.6 + (1.4 - 5.6) * k;
  } else if (t < 30) {
    const k = easeSineInOut(clamp((t - 27) / 3, 0, 1));
    cam.radius = 23 + (21 - 23) * k;
    cam.az = 206 + (236 - 206) * k;
    cam.el = 6 + (5 - 6) * k;
    cam.follow = 0;
    cam.ty = 1.4 + (0.6 - 1.4) * k;
  } else {
    const over = t - 30;
    cam.radius = 21 + Math.sin(over * 0.14) * 0.6;
    cam.az = 236 + over * 4.2;
    cam.el = 5 + Math.sin(over * 0.18) * 2.5;
    cam.follow = 0;
    cam.ty = 0.6;
  }

  return { uDust, uAssemble, uBudScale, uGrow, uLeaf, uLeafOpen, uBloom, uSway, cam };
}

// WebGL2 GLSL ES 3.00 shaders ported cleanly from sorry-words-flower.html
const WORD_VS = `#version 300 es
precision highp float;

layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
layout(location=2) in vec3 iPos0;
layout(location=3) in vec3 iPos1;
layout(location=4) in vec3 iTan0;
layout(location=5) in vec3 iTan1;
layout(location=6) in vec3 iNrm0;
layout(location=7) in vec3 iNrm1;
layout(location=8) in vec3 iHinge;
layout(location=9) in vec4 iUV;
layout(location=10) in vec4 iShape;
layout(location=11) in vec4 iFrom;
layout(location=12) in vec4 iColor;
layout(location=13) in vec4 iMeta;

uniform mat4 uView;
uniform mat4 uProj;
uniform vec3 uCamPos;
uniform float uTime, uGrow, uAssemble, uBudScale, uBloom, uLeaf, uLeafOpen, uSway;
uniform vec3 uB0, uB1, uB2, uB3, uHeadBase;

out vec2 vUv;
out vec4 vRect;
out vec3 vColor;
out float vVis, vFly, vDepth;

vec3 bez(float t) {
  float s = 1.0 - t;
  return s*s*s*uB0 + 3.0*s*s*t*uB1 + 3.0*s*t*t*uB2 + t*t*t*uB3;
}
mat3 rotZX(float az, float ax) {
  float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
  return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
}

void main() {
  float comp = iMeta.x;
  float seed = iColor.w;
  vUv = uv;
  vRect = iUV;
  vec2 p = position.xy;
  float len = iShape.x, h = iShape.y;

  float local, uo;
  if (comp < 0.5) {
    local = clamp((uGrow * 1.07 - iFrom.w) / 0.07, 0.0, 1.0);
    uo = 1.0;
  } else if (comp < 1.5) {
    local = clamp((uLeaf - iFrom.w * 0.72) / 0.28, 0.0, 1.0);
    uo = smoothstep(0.0, 1.0, clamp((uLeafOpen - iMeta.y * 0.6) / 0.4, 0.0, 1.0));
  } else {
    local = clamp((uAssemble - iFrom.w * 0.94) / 0.06, 0.0, 1.0);
    uo = comp < 2.5 ? 1.0 : smoothstep(0.0, 1.0, clamp((uBloom - iMeta.y) / 0.26, 0.0, 1.0));
  }

  vec3 d0 = iPos0 - iHinge, d1 = iPos1 - iHinge;
  vec3 target = iHinge + normalize(mix(d0, d1, uo) + 1e-6) * mix(length(d0), length(d1), uo);
  vec3 T = normalize(mix(iTan0, iTan1, uo));
  vec3 N = normalize(mix(iNrm0, iNrm1, uo));
  N = normalize(N - dot(N, T) * T);

  float scale = 1.0;
  if (comp > 1.5) {
    target = bez(uGrow) + uBudScale * (target - uHeadBase);
    scale = uBudScale;
  }

  float sw = iMeta.z * uSway;
  mat3 R = rotZX(sw * 0.028 * sin(uTime * 0.5), sw * 0.02 * sin(uTime * 0.37 + 1.3));
  target = R * target; T = R * T; N = R * N;
  vec3 B = cross(N, T);

  len *= scale; h *= scale;
  vec3 surf = T * (p.x * len) + B * (p.y * h)
            + N * (iShape.z * scale * 4.0 * p.x * p.x + iShape.w * scale * 4.0 * p.y * p.y);

  float e = 1.0 - pow(1.0 - local, 3.0);
  vec3 O = target + iFrom.xyz;
  if (O.y < 0.2) O.y = 0.2 + fract(seed * 13.0);
  vec3 swirl = vec3(sin(seed * 81.0), 0.4 + cos(seed * 37.0) * 0.5, cos(seed * 53.0)) * 0.9;
  vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 1.1;
  vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;

  vec3 camRight = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 camUp    = vec3(uView[0][1], uView[1][1], uView[2][1]);
  float settle = smoothstep(0.55, 1.0, local);
  vec3 bill = (camRight * p.x * len + camUp * p.y * h) * mix(0.35, 1.0, e);
  vec3 wp = pos + mix(bill, surf, settle);

  vVis = smoothstep(0.02, 0.45, local);
  vFly = 1.0 - settle;

  vec3 V = normalize(uCamPos - wp);
  vec3 L = normalize(vec3(0.45, 0.85, 0.55));
  float diff = abs(dot(N, L));
  float rim = pow(1.0 - abs(dot(N, V)), 3.0);
  vec3 base = iColor.rgb;
  vColor = base * (0.28 + 0.8 * diff) * vec3(1.0, 0.95, 0.97)
         + vec3(1.0, 0.86, 0.62) * rim * 0.12 * (0.3 + dot(base, vec3(0.33)));
  if (wp.y < 0.0) vVis = 0.0;

  vec4 mv = uView * vec4(wp, 1.0);
  vDepth = -mv.z;
  gl_Position = uProj * mv;
}`;

const WORD_SOLID_FS = `#version 300 es
precision highp float;

uniform sampler2D uMap;
uniform vec2 uAtlasSize;

in vec2 vUv;
in vec4 vRect;
in vec3 vColor;
in float vVis, vFly, vDepth;
out vec4 fragColor;

vec2 atlasUv() {
  float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
  return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
}

void main() {
  if (vVis < 0.002) discard;
  vec2 uv = atlasUv();
  float a = texture(uMap, uv).a;
  vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
  float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  a *= 1.0 + lod * 0.28;
  float th = mix(1.0, 0.42, vVis);
  float cov = smoothstep(th - 0.14, th + 0.14, a);
  if (cov < 0.08) discard;
  vec3 col = vColor * (1.0 + 0.45 * vFly) + vec3(1.0, 0.9, 0.75) * 0.1 * vFly;
  float fog = exp(-0.0009 * vDepth * vDepth);
  col = mix(vec3(0.004, 0.001, 0.005), col, fog);
  fragColor = vec4(col, cov);
}`;

const WORD_HALO_FS = `#version 300 es
precision highp float;

uniform sampler2D uMap;
in vec2 vUv;
in vec4 vRect;
in vec3 vColor;
in float vVis, vFly, vDepth;
out vec4 fragColor;

vec2 atlasUv() {
  float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
  return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
}

void main() {
  if (vFly < 0.01 || vVis < 0.01) discard;
  float halo = textureLod(uMap, atlasUv(), 2.5).a;
  vec3 col = vColor * halo * vFly * vVis * 0.35;
  float fog = exp(-0.0009 * vDepth * vDepth);
  fragColor = vec4(col * fog, 1.0);
}`;

const DUST_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float seed;
uniform mat4 uView;
uniform mat4 uProj;
uniform float uTime, uDust, uPx;
out float vA, vS;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.05 + seed * 0.08), 13.0);
  p.x += sin(uTime * 0.21 + seed * 40.0) * 0.35;
  p.z += cos(uTime * 0.17 + seed * 23.0) * 0.35;
  vec4 mv = uView * vec4(p, 1.0);
  gl_PointSize = clamp((1.2 + seed * 2.4) * uPx * (9.0 / max(1.0, -mv.z)), 1.0, 20.0);
  vA = uDust * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.7 + seed) + seed * 60.0), 2.0)) * smoothstep(0.0, 1.0, p.y);
  vS = seed;
  gl_Position = uProj * mv;
}`;

const DUST_FS = `#version 300 es
precision highp float;
in float vA, vS;
out vec4 fragColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vA * 0.5;
  vec3 c = mix(vec3(1.0, 0.72, 0.82), vec3(1.0, 0.86, 0.62), vS);
  fragColor = vec4(c * a, 1.0);
}`;

const QUAD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 pos;
out vec2 vUv;
void main() {
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

const FLOOR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
uniform mat4 uView, uProj;
out vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = uProj * uView * vec4(position, 1.0);
}`;

const FLOOR_FS = `#version 300 es
precision highp float;
uniform sampler2D uRefl;
uniform vec2 uRes;
in vec3 vWorld;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  float dist = length(vWorld.xz);
  float fade = exp(-0.025 * dist * dist);
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 j = vec2(hash(vWorld.xz * 2.2) - 0.5, hash(vWorld.zx * 2.2 + 7.1) - 0.5) * 0.0045;
  vec3 r0 = texture(uRefl, suv + j).rgb;
  vec3 r1 = texture(uRefl, suv + j + vec2(0.003, 0.005)).rgb;
  vec3 r2 = texture(uRefl, suv + j - vec2(0.003, 0.005)).rgb;
  vec3 refl = (r0 + r1 + r2) * 0.333 * 0.52 * fade;
  float contact = 1.0 - 0.72 * exp(-dist * dist * 1.4);
  fragColor = vec4(refl * contact, fade * 0.65);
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
      float keep = smoothstep(uThresh - 0.12, uThresh + 0.12, lum);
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
uniform float uScrollFade;
in vec2 vUv;
out vec4 fragColor;

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec4 s = texture(uScene, vUv);
  vec3 b = texture(uBloom, vUv).rgb * 0.42;
  vec3 lin = s.rgb + b;
  // Soft ACES filmic roll-off matching postprocessing Bloom + Vignette
  vec3 tm = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
  float d = distance(vUv, vec2(0.5));
  float vig = smoothstep(0.92, 0.22, d);
  // Blend subtle plum/rose editorial gradients behind the 3D word-flower
  vec2 g1 = (vUv - vec2(0.82, 0.92)) * vec2(1.0, 1.35);
  vec2 g2 = (vUv - vec2(0.12, 0.38)) * vec2(1.15, 1.35);
  vec2 g3 = (vUv - vec2(0.78, 0.08)) * vec2(1.3, 1.45);
  vec3 ambient =
    vec3(0.014, 0.004, 0.009)
    + vec3(0.075, 0.022, 0.042) * exp(-dot(g1, g1) * 5.0)
    + vec3(0.035, 0.014, 0.028) * exp(-dot(g2, g2) * 5.2)
    + vec3(0.055, 0.018, 0.034) * exp(-dot(g3, g3) * 6.0);
  vec3 outLin = ambient + tm * (0.45 + 0.55 * vig);
  vec3 col = toSRGB(clamp(outLin, 0.0, 1.0)) * uScrollFade;
  fragColor = vec4(col, 1.0);
}`;

function compileProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[sorryFlowerWebgl] shader compile error:', gl.getShaderInfoLog(sh));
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
    console.warn('[sorryFlowerWebgl] program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export async function createSorryFlowerWebGL(canvas: HTMLCanvasElement): Promise<SorryFlowerHandle | null> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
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
  const density = isSoftware ? 0.38 : isSmall ? 0.6 : 0.92;

  const fontStacks = await loadFlowerFonts();
  if (disposed) return null;

  const atlas = buildPhraseAtlas(fontStacks);
  const flower = buildFlowerGeometryData(atlas.entries, 11, density);

  const pSolid = compileProgram(gl, WORD_VS, WORD_SOLID_FS);
  const pHalo = compileProgram(gl, WORD_VS, WORD_HALO_FS);
  const pDust = compileProgram(gl, DUST_VS, DUST_FS);
  const pFloor = compileProgram(gl, FLOOR_VS, FLOOR_FS);
  const pBlur = compileProgram(gl, QUAD_VS, BLUR_FS);
  const pComp = compileProgram(gl, QUAD_VS, COMPOSITE_FS);
  if (!pSolid || !pHalo || !pDust || !pFloor || !pBlur || !pComp) return null;

  const bufs: WebGLBuffer[] = [];
  const vaos: WebGLVertexArrayObject[] = [];
  const texs: WebGLTexture[] = [];
  const fbos: WebGLFramebuffer[] = [];
  const rbos: WebGLRenderbuffer[] = [];

  const mkBuf = (data: AllowSharedBufferSource, target: number = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    bufs.push(b);
    return b;
  };

  // Atlas texture with mipmaps + anisotropy
  const atlasTex = gl.createTexture()!;
  texs.push(atlasTex);
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) {
    const maxA = Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4);
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxA);
  }

  // PlaneGeometry(1, 1, 8, 1) VAO + instanced attributes
  const segX = 8;
  const planePos: number[] = [];
  const planeUv: number[] = [];
  const planeIdx: number[] = [];
  for (let iy = 0; iy <= 1; iy++) {
    const y = 0.5 - iy;
    const v = 1 - iy;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      planePos.push(u - 0.5, y, 0);
      planeUv.push(u, v);
    }
  }
  const stride = segX + 1;
  for (let ix = 0; ix < segX; ix++) {
    const a = ix;
    const b = ix + stride;
    const c = ix + 1 + stride;
    const d = ix + 1;
    planeIdx.push(a, b, d, b, c, d);
  }

  const wordVao = gl.createVertexArray()!;
  vaos.push(wordVao);
  gl.bindVertexArray(wordVao);
  mkBuf(new Uint16Array(planeIdx), gl.ELEMENT_ARRAY_BUFFER);

  const bindAttr = (loc: number, data: Float32Array, size: number, instanced: boolean) => {
    mkBuf(data, gl.ARRAY_BUFFER);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    if (instanced) gl.vertexAttribDivisor(loc, 1);
  };
  bindAttr(0, new Float32Array(planePos), 3, false);
  bindAttr(1, new Float32Array(planeUv), 2, false);
  const attrOrder: [keyof typeof flower.attributes, number][] = [
    ['iPos0', 3],
    ['iPos1', 3],
    ['iTan0', 3],
    ['iTan1', 3],
    ['iNrm0', 3],
    ['iNrm1', 3],
    ['iHinge', 3],
    ['iUV', 4],
    ['iShape', 4],
    ['iFrom', 4],
    ['iColor', 4],
    ['iMeta', 4],
  ];
  attrOrder.forEach(([name, size], idx) => {
    bindAttr(2 + idx, flower.attributes[name], size, true);
  });
  gl.bindVertexArray(null);

  // Dust points VAO
  const dustCount = isSoftware ? 320 : 700;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  const dRnd = makeRng(2025);
  for (let i = 0; i < dustCount; i++) {
    const th = dRnd() * Math.PI * 2;
    const rr = 2 + Math.pow(dRnd(), 0.7) * 16;
    dustPos.set([Math.cos(th) * rr, dRnd() * 13, Math.sin(th) * rr], i * 3);
    dustSeed[i] = dRnd();
  }
  const dustVao = gl.createVertexArray()!;
  vaos.push(dustVao);
  gl.bindVertexArray(dustVao);
  bindAttr(0, dustPos, 3, false);
  bindAttr(1, dustSeed, 1, false);
  gl.bindVertexArray(null);

  // Floor plane VAO (y = 0, radius 26)
  const floorVao = gl.createVertexArray()!;
  vaos.push(floorVao);
  gl.bindVertexArray(floorVao);
  bindAttr(
    0,
    new Float32Array([
      -26, 0, -26, 26, 0, -26, -26, 0, 26,
      26, 0, -26, 26, 0, 26, -26, 0, 26,
    ]),
    3,
    false,
  );
  gl.bindVertexArray(null);

  // Fullscreen quad VAO
  const quadVao = gl.createVertexArray()!;
  vaos.push(quadVao);
  gl.bindVertexArray(quadVao);
  bindAttr(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), 2, false);
  gl.bindVertexArray(null);

  // Render targets (scene MSAA FBO -> resolve, reflection FBO, half-res bloom A/B)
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
    w: number;
    h: number;
  }

  let msaa: MsaaFBO | null = null;
  let sceneTex: TexFBO | null = null;
  let reflTex: TexFBO | null = null;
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
      rbos.push(drb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, drb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, drb);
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
    return { fb, colorRb, depthRb, w, h };
  };

  const resize = () => {
    dprUsed = clamp(window.devicePixelRatio || 1, 1, isSoftware ? 1 : 1.75);
    vpW = canvas.width = Math.max(2, Math.round(window.innerWidth * dprUsed));
    vpH = canvas.height = Math.max(2, Math.round(window.innerHeight * dprUsed));
    dropMsaaFBO(msaa);
    dropTexFBO(sceneTex);
    dropTexFBO(reflTex);
    dropTexFBO(bloomA);
    dropTexFBO(bloomB);
    msaa = makeMsaaFBO(vpW, vpH);
    sceneTex = makeTexFBO(vpW, vpH, !msaa);
    reflTex = makeTexFBO(Math.max(2, vpW >> 1), Math.max(2, vpH >> 1), true);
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
  const wordUniformNames = [
    'uView',
    'uProj',
    'uCamPos',
    'uTime',
    'uGrow',
    'uAssemble',
    'uBudScale',
    'uBloom',
    'uLeaf',
    'uLeafOpen',
    'uSway',
    'uB0',
    'uB1',
    'uB2',
    'uB3',
    'uHeadBase',
    'uMap',
    'uAtlasSize',
  ];
  const uSolid = getUniforms(pSolid, wordUniformNames);
  const uHalo = getUniforms(pHalo, wordUniformNames);
  const uDustL = getUniforms(pDust, ['uView', 'uProj', 'uTime', 'uDust', 'uPx']);
  const uFloorL = getUniforms(pFloor, ['uView', 'uProj', 'uRefl', 'uRes']);
  const uBlurL = getUniforms(pBlur, ['uTex', 'uDir', 'uThresh']);
  const uCompL = getUniforms(pComp, ['uScene', 'uBloom', 'uScrollFade']);

  let animTime = prefersReduced ? 24 : 0;
  let lastTs = performance.now();
  let lastDrawTs = 0;
  let rafId = 0;
  let scrollProgress = 0;
  const followTarget = v3(0, 1, 0);

  const setWordUniforms = (
    loc: Record<string, WebGLUniformLocation | null>,
    view: Float32Array,
    proj: Float32Array,
    camPos: V3,
    tl: ReturnType<typeof sampleTimeline>,
  ) => {
    gl.uniformMatrix4fv(loc.uView, false, view);
    gl.uniformMatrix4fv(loc.uProj, false, proj);
    gl.uniform3f(loc.uCamPos, camPos.x, camPos.y, camPos.z);
    gl.uniform1f(loc.uTime, animTime);
    gl.uniform1f(loc.uGrow, tl.uGrow);
    gl.uniform1f(loc.uAssemble, tl.uAssemble);
    gl.uniform1f(loc.uBudScale, tl.uBudScale);
    gl.uniform1f(loc.uBloom, tl.uBloom);
    gl.uniform1f(loc.uLeaf, tl.uLeaf);
    gl.uniform1f(loc.uLeafOpen, tl.uLeafOpen);
    gl.uniform1f(loc.uSway, tl.uSway);
    gl.uniform3f(loc.uB0, STEM_BEZ.P0.x, STEM_BEZ.P0.y, STEM_BEZ.P0.z);
    gl.uniform3f(loc.uB1, STEM_BEZ.P1.x, STEM_BEZ.P1.y, STEM_BEZ.P1.z);
    gl.uniform3f(loc.uB2, STEM_BEZ.P2.x, STEM_BEZ.P2.y, STEM_BEZ.P2.z);
    gl.uniform3f(loc.uB3, STEM_BEZ.P3.x, STEM_BEZ.P3.y, STEM_BEZ.P3.z);
    gl.uniform3f(loc.uHeadBase, flower.headBase.x, flower.headBase.y, flower.headBase.z);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.uniform1i(loc.uMap, 0);
    gl.uniform2f(loc.uAtlasSize, atlas.canvas.width, atlas.canvas.height);
  };

  const drawFlowerAndDust = (view: Float32Array, proj: Float32Array, camPos: V3, tl: ReturnType<typeof sampleTimeline>) => {
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    if (msaa) {
      gl.disable(gl.BLEND);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    } else {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    gl.useProgram(pSolid);
    setWordUniforms(uSolid, view, proj, camPos, tl);
    gl.bindVertexArray(wordVao);
    gl.drawElementsInstanced(gl.TRIANGLES, planeIdx.length, gl.UNSIGNED_SHORT, 0, flower.count);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    // Additive flying-word halo
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
    gl.useProgram(pHalo);
    setWordUniforms(uHalo, view, proj, camPos, tl);
    gl.drawElementsInstanced(gl.TRIANGLES, planeIdx.length, gl.UNSIGNED_SHORT, 0, flower.count);

    // Stardust
    gl.useProgram(pDust);
    gl.uniformMatrix4fv(uDustL.uView, false, view);
    gl.uniformMatrix4fv(uDustL.uProj, false, proj);
    gl.uniform1f(uDustL.uTime, animTime);
    gl.uniform1f(uDustL.uDust, tl.uDust);
    gl.uniform1f(uDustL.uPx, dprUsed);
    gl.bindVertexArray(dustVao);
    gl.drawArrays(gl.POINTS, 0, dustCount);
    gl.bindVertexArray(null);
    gl.depthMask(true);
  };

  const bez = new CubicBezierCurve3(STEM_BEZ.P0, STEM_BEZ.P1, STEM_BEZ.P2, STEM_BEZ.P3);

  const render = () => {
    if (!sceneTex || !reflTex || !bloomA || !bloomB) return;

    const tl = sampleTimeline(animTime);
    const stemPt = bez.getPoint(tl.uGrow);
    stemPt.y += 0.3 + 0.5 * tl.uBudScale;
    const baseTgt = v3(0, tl.cam.ty, 0);
    followTarget.copy(baseTgt).lerp(stemPt, tl.cam.follow);

    const aspect = vpW / Math.max(1, vpH);
    const rad = tl.cam.radius / Math.min(1, aspect * 0.95);
    const az = tl.cam.az * DEG;
    const el = tl.cam.el * DEG;
    const camPos = v3(
      followTarget.x + rad * Math.cos(el) * Math.sin(az),
      Math.max(0.25, followTarget.y + rad * Math.sin(el)),
      followTarget.z + rad * Math.cos(el) * Math.cos(az),
    );

    const view = lookAtMat4(camPos, followTarget);
    const proj = perspectiveMat4(38, aspect, 0.05, 250);
    const mirrorView = mirrorYViewMat4(view);

    // 1. Planar mirror reflection pass into half-res FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflTex.fb);
    gl.viewport(0, 0, reflTex.w, reflTex.h);
    gl.clearColor(0.002, 0.0008, 0.002, 1.0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawFlowerAndDust(mirrorView, proj, camPos, tl);

    // 2. Main scene pass into MSAA FBO (or resolve FBO)
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa ? msaa.fb : sceneTex.fb);
    gl.viewport(0, 0, vpW, vpH);
    gl.clearColor(0.002, 0.0008, 0.002, 1.0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Ground reflection plane
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pFloor);
    gl.uniformMatrix4fv(uFloorL.uView, false, view);
    gl.uniformMatrix4fv(uFloorL.uProj, false, proj);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, reflTex.tex);
    gl.uniform1i(uFloorL.uRefl, 0);
    gl.uniform2f(uFloorL.uRes, vpW, vpH);
    gl.bindVertexArray(floorVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);

    drawFlowerAndDust(view, proj, camPos, tl);

    // Resolve MSAA -> sceneTex
    if (msaa) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneTex.fb);
      gl.blitFramebuffer(0, 0, vpW, vpH, 0, 0, vpW, vpH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }

    // 3. Half-res separable bloom threshold + blur
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(quadVao);
    gl.useProgram(pBlur);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
    gl.viewport(0, 0, bloomA.w, bloomA.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex.tex);
    gl.uniform1i(uBlurL.uTex, 0);
    gl.uniform2f(uBlurL.uDir, 1.5 / bloomA.w, 0);
    gl.uniform1f(uBlurL.uThresh, 0.72);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
    gl.viewport(0, 0, bloomB.w, bloomB.h);
    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform2f(uBlurL.uDir, 0, 1.5 / bloomB.h);
    gl.uniform1f(uBlurL.uThresh, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Second blur pass for lush glow radius
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
    gl.bindTexture(gl.TEXTURE_2D, bloomB.tex);
    gl.uniform2f(uBlurL.uDir, 2.5 / bloomA.w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform2f(uBlurL.uDir, 0, 2.5 / bloomB.h);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 4. Composite onto canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, vpW, vpH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex.tex);
    gl.uniform1i(uCompL.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomB.tex);
    gl.uniform1i(uCompL.uBloom, 1);
    gl.uniform1f(uCompL.uScrollFade, 0.96 - 0.14 * scrollProgress);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  };

  const loop = (now: number) => {
    if (disposed) return;
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    if (!prefersReduced) {
      animTime += dt;
    }
    const minFrameMs = isSoftware ? 50 : 16;
    if (now - lastDrawTs >= minFrameMs) {
      lastDrawTs = now;
      render();
    }
    rafId = requestAnimationFrame(loop);
  };

  render();
  rafId = requestAnimationFrame(loop);

  return {
    setScrollProgress: (v: number) => {
      scrollProgress = clamp(v, 0, 1);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      dropMsaaFBO(msaa);
      dropTexFBO(sceneTex);
      dropTexFBO(reflTex);
      dropTexFBO(bloomA);
      dropTexFBO(bloomB);
      bufs.forEach((b) => gl.deleteBuffer(b));
      vaos.forEach((v) => gl.deleteVertexArray(v));
      texs.forEach((t) => gl.deleteTexture(t));
      fbos.forEach((f) => gl.deleteFramebuffer(f));
      rbos.forEach((r) => gl.deleteRenderbuffer(r));
      [pSolid, pHalo, pDust, pFloor, pBlur, pComp].forEach((p) => gl.deleteProgram(p));
    },
  };
}
