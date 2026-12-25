import { type ScriptGroup, type SorryLanguage } from '../data/sorryLanguages.ts';

export type ThemeId = 'midnight-rose' | 'warm-parchment' | 'moonlit-plum' | 'golden-dusk';
export type ViewMode = 'combined' | 'portrait' | 'bouquet' | 'letter';
export type PortraitFocus = 'sinchana' | 'together' | 'full';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  isLight: boolean;
  bg: string;
  bgInner: string;
  bgOuter: string;
  accent: string;
  accentSoft: string;
  portraitTint: string;
  portraitHighlight: string;
  surface: string;
  surfaceBorder: string;
  textPrimary: string;
  textMuted: string;
  petalColors: string[];
  flowerRose: string[];
  flowerGold: string[];
  flowerLily: string[];
  flowerTulip: string[];
  flowerLavender: string[];
  leafColors: string[];
  ribbon: string;
}

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  'midnight-rose': {
    id: 'midnight-rose',
    name: 'Midnight Rose',
    isLight: false,
    bg: '#100a0e',
    bgInner: '#24141d',
    bgOuter: '#0a0609',
    accent: '#e88b7d',
    accentSoft: '#f6d2c3',
    portraitTint: '#d87a6a',
    portraitHighlight: '#fbe6d4',
    surface: 'rgba(20, 13, 18, 0.80)',
    surfaceBorder: 'rgba(244, 198, 178, 0.22)',
    textPrimary: '#fdf5ee',
    textMuted: '#c8b2ab',
    petalColors: ['#f3b5a4', '#e36e7e', '#f5d07a', '#f7e6df', '#c68bd4'],
    flowerRose: ['#9e2a3c', '#cf485d', '#f28b99', '#ffd4da'],
    flowerGold: ['#a56212', '#d99124', '#f2c155', '#fff0b8'],
    flowerLily: ['#9e3d70', '#d9699e', '#f7b2d2', '#fff0f7'],
    flowerTulip: ['#7b2e74', '#b44da2', '#e089cc', '#f9d7f2'],
    flowerLavender: ['#57448f', '#826bc7', '#b5a2ef', '#e3dbfc'],
    leafColors: ['#214528', '#33663a', '#4f8c54'],
    ribbon: '#d42c44',
  },
  'warm-parchment': {
    id: 'warm-parchment',
    name: 'Warm Parchment',
    isLight: true,
    bg: '#f4ecdc',
    bgInner: '#fbf5e9',
    bgOuter: '#dfd0b4',
    accent: '#b04832',
    accentSoft: '#7f3322',
    portraitTint: '#7a3c28',
    portraitHighlight: '#2f1c14',
    surface: 'rgba(250, 244, 232, 0.88)',
    surfaceBorder: 'rgba(110, 74, 46, 0.24)',
    textPrimary: '#2a1d15',
    textMuted: '#6b5344',
    petalColors: ['#d97b6c', '#c94c5b', '#d9a441', '#b67d9e', '#88679e'],
    flowerRose: ['#822130', '#b83c4d', '#de7884', '#f8cbd0'],
    flowerGold: ['#935a12', '#c88322', '#e8b34b', '#fbe4a8'],
    flowerLily: ['#8b3362', '#bf5b8f', '#e79cc1', '#fce6f1'],
    flowerTulip: ['#6e2b6b', '#9d4a94', '#cf84c3', '#f4d3ee'],
    flowerLavender: ['#4e3d80', '#735cb0', '#9f8bd6', '#ddd5f4'],
    leafColors: ['#254a2b', '#3a6f40', '#58945d'],
    ribbon: '#b5243b',
  },
  'moonlit-plum': {
    id: 'moonlit-plum',
    name: 'Moonlit Plum',
    isLight: false,
    bg: '#100c19',
    bgInner: '#211834',
    bgOuter: '#090710',
    accent: '#c9a0e8',
    accentSoft: '#eadcfb',
    portraitTint: '#a682cf',
    portraitHighlight: '#f4ebff',
    surface: 'rgba(19, 14, 30, 0.82)',
    surfaceBorder: 'rgba(208, 178, 244, 0.22)',
    textPrimary: '#f6f0ff',
    textMuted: '#bcb0d4',
    petalColors: ['#d4a6f2', '#f2a2bf', '#f5d48a', '#b6c7fa', '#e6e0ff'],
    flowerRose: ['#7e285a', '#b34680', '#e387b6', '#fbd4e8'],
    flowerGold: ['#9c6a1f', '#cf9638', '#f0c76a', '#fff1c9'],
    flowerLily: ['#6d388f', '#a162c9', '#d4a6f5', '#f2e4ff'],
    flowerTulip: ['#56328a', '#8658c2', '#b992eb', '#e9ddfc'],
    flowerLavender: ['#41478f', '#6d75c9', '#a5abf2', '#e0e3ff'],
    leafColors: ['#1e3f35', '#2e5f50', '#488875'],
    ribbon: '#c43b68',
  },
  'golden-dusk': {
    id: 'golden-dusk',
    name: 'Golden Dusk',
    isLight: false,
    bg: '#140e08',
    bgInner: '#2c1e12',
    bgOuter: '#0c0805',
    accent: '#f0b65e',
    accentSoft: '#fce5be',
    portraitTint: '#d88c42',
    portraitHighlight: '#fff1d4',
    surface: 'rgba(26, 18, 11, 0.82)',
    surfaceBorder: 'rgba(244, 198, 128, 0.24)',
    textPrimary: '#fdf6e7',
    textMuted: '#ccb79d',
    petalColors: ['#f2c272', '#e07a5f', '#f4a28c', '#ffe8be', '#d4a26a'],
    flowerRose: ['#963022', '#c8503c', '#ee8e74', '#fcd2c2'],
    flowerGold: ['#a66210', '#d99322', '#f7c95c', '#fff2be'],
    flowerLily: ['#9e4648', '#d1736b', '#f2aba0', '#fde2dc'],
    flowerTulip: ['#8f3a2c', '#c46246', '#ea9d7a', '#fbe0d0'],
    flowerLavender: ['#6b4c7a', '#9670a6', '#c4a4d4', '#ece0f2'],
    leafColors: ['#2a4522', '#416932', '#628f4d'],
    ribbon: '#c4312d',
  },
};

export function getThemePalette(themeId: ThemeId): ThemePalette {
  return THEME_PALETTES[themeId] ?? THEME_PALETTES['midnight-rose'];
}

export function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Advances press-and-hold bloom progress cleanly.
 * When holding is true, fills linearly across holdDurationMs.
 * When released early, gently decays at decayMultiplier speed.
 */
export function computeHoldProgress(
  current: number,
  holding: boolean,
  dtMs: number,
  holdDurationMs = 2600,
  decayMultiplier = 1.35,
): number {
  const safeDt = clamp(dtMs, 0, 100);
  if (holding) {
    return clamp(current + safeDt / holdDurationMs, 0, 1);
  }
  return clamp(current - (safeDt / holdDurationMs) * decayMultiplier, 0, 1);
}

export function filterLanguages(
  languages: SorryLanguage[],
  query: string,
  scriptGroup: ScriptGroup = 'All',
): SorryLanguage[] {
  const q = query.trim().toLowerCase();
  return languages.filter((item) => {
    if (scriptGroup !== 'All' && item.scriptGroup !== scriptGroup) return false;
    if (!q) return true;
    return (
      item.lang.toLowerCase().includes(q) ||
      item.text.toLowerCase().includes(q) ||
      item.pronunciation.toLowerCase().includes(q) ||
      String(item.id) === q
    );
  });
}

/**
 * Deterministic luminance -> character mapping for the Sinchana portrait text mosaic.
 * Alternates between "SINCHANA" and the active Sorry word across rows so both her name
 * and the heartfelt apology remain woven clearly into the portrait.
 */
export function mapLuminanceToMosaic(
  r: number,
  g: number,
  b: number,
  contrast: number,
  brightness: number,
  col: number,
  row: number,
  primaryName = 'SINCHANA',
  sorryWord = 'SORRY',
): { lum: number; char: string; isNameRow: boolean } {
  const rawLum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Contrast pivot around 0.5
  const contrasted = (rawLum - 0.5) * contrast + 0.5 + (brightness - 1) * 0.45;
  const lum = clamp(contrasted, 0, 1);

  const isNameRow = row % 3 !== 2;
  const sourceWord = (isNameRow ? primaryName : sorryWord).trim() || 'SORRY';
  const padded = sourceWord + '·';
  // Stagger starting index per row so text reads organically like woven fabric
  const offset = (row * 3 + col) % padded.length;
  const char = padded[offset] ?? 'S';

  return { lum, char, isNameRow };
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Calculates source image crop rectangle for Sinchana focus, Together, or Full Photo
 * so the target subject sits cleanly inside any canvas aspect ratio (cover behavior).
 */
export function computePortraitCrop(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  focus: PortraitFocus,
): CropRect {
  if (imgW <= 0 || imgH <= 0 || targetW <= 0 || targetH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, imgW), sh: Math.max(1, imgH) };
  }

  // Regions of interest in normalized image coordinates [0..1]
  const roi =
    focus === 'sinchana'
      ? { cx: 0.345, cy: 0.53, w: 0.5, h: 0.88 }
      : focus === 'together'
        ? { cx: 0.52, cy: 0.5, w: 0.88, h: 0.94 }
        : { cx: 0.5, cy: 0.5, w: 1, h: 1 };

  const targetAspect = targetW / targetH;
  const roiW = imgW * roi.w;
  const roiH = imgH * roi.h;
  const roiAspect = roiW / roiH;

  let sw = roiW;
  let sh = roiH;
  if (roiAspect > targetAspect) {
    sw = roiH * targetAspect;
  } else {
    sh = roiW / targetAspect;
  }

  // Clamp to image dimensions while keeping centered on ROI center
  sw = Math.min(sw, imgW);
  sh = Math.min(sh, imgH);
  const sx = clamp(imgW * roi.cx - sw / 2, 0, imgW - sw);
  const sy = clamp(imgH * roi.cy - sh / 2, 0, imgH - sh);

  return { sx, sy, sw, sh };
}

export interface BouquetFlowerSpec {
  id: string;
  kind: 'rose' | 'goldRose' | 'lily' | 'tulip' | 'daisy' | 'lavender' | 'berries' | 'leaf';
  nx: number; // normalized offset from bouquet center (-1..1)
  ny: number; // normalized offset from bouquet center (-1..1)
  scale: number;
  rotation: number;
  delay: number; // 0..0.7 bloom stagger
  z: number;
}

/**
 * Deterministic bouquet composition inspired by the warm rose, lily, tulip,
 * daisy, lavender, and red-berry arrangement in the attached video reference.
 */
export function generateBouquetPlan(): BouquetFlowerSpec[] {
  return [
    // Back greenery leaves
    { id: 'leaf-1', kind: 'leaf', nx: -0.72, ny: 0.24, scale: 1.0, rotation: -0.95, delay: 0.05, z: 1 },
    { id: 'leaf-2', kind: 'leaf', nx: 0.72, ny: 0.22, scale: 1.0, rotation: 0.9, delay: 0.07, z: 1 },
    { id: 'leaf-3', kind: 'leaf', nx: -0.58, ny: -0.18, scale: 0.92, rotation: -0.55, delay: 0.09, z: 1 },
    { id: 'leaf-4', kind: 'leaf', nx: 0.56, ny: -0.22, scale: 0.92, rotation: 0.52, delay: 0.1, z: 1 },
    { id: 'leaf-5', kind: 'leaf', nx: -0.28, ny: -0.55, scale: 0.85, rotation: -0.3, delay: 0.12, z: 1 },
    { id: 'leaf-6', kind: 'leaf', nx: 0.28, ny: -0.54, scale: 0.85, rotation: 0.28, delay: 0.14, z: 1 },

    // Back lavender spikes
    { id: 'lav-1', kind: 'lavender', nx: -0.52, ny: -0.56, scale: 0.95, rotation: -0.36, delay: 0.16, z: 2 },
    { id: 'lav-2', kind: 'lavender', nx: -0.16, ny: -0.72, scale: 1.0, rotation: -0.12, delay: 0.19, z: 2 },
    { id: 'lav-3', kind: 'lavender', nx: 0.18, ny: -0.72, scale: 1.02, rotation: 0.14, delay: 0.22, z: 2 },
    { id: 'lav-4', kind: 'lavender', nx: 0.52, ny: -0.56, scale: 0.95, rotation: 0.36, delay: 0.25, z: 2 },

    // Upper tulips
    { id: 'tulip-1', kind: 'tulip', nx: -0.34, ny: -0.49, scale: 0.98, rotation: -0.26, delay: 0.2, z: 3 },
    { id: 'tulip-2', kind: 'tulip', nx: 0.35, ny: -0.48, scale: 0.95, rotation: 0.28, delay: 0.24, z: 3 },

    // Pink lily crown
    { id: 'lily-1', kind: 'lily', nx: 0.0, ny: -0.42, scale: 1.15, rotation: 0.0, delay: 0.28, z: 4 },

    // Side & bottom roses
    { id: 'rose-left', kind: 'rose', nx: -0.46, ny: -0.02, scale: 0.94, rotation: -0.22, delay: 0.3, z: 5 },
    { id: 'rose-right', kind: 'rose', nx: 0.45, ny: -0.04, scale: 0.92, rotation: 0.2, delay: 0.32, z: 5 },
    { id: 'rose-low-left', kind: 'rose', nx: -0.38, ny: 0.3, scale: 0.66, rotation: -0.3, delay: 0.38, z: 6 },
    { id: 'rose-low-right', kind: 'rose', nx: 0.36, ny: 0.28, scale: 0.72, rotation: 0.22, delay: 0.4, z: 6 },

    // Central golden-amber hero rose (signature from video)
    { id: 'rose-hero', kind: 'goldRose', nx: 0.0, ny: 0.04, scale: 1.24, rotation: 0.0, delay: 0.34, z: 7 },

    // Crisp daisies
    { id: 'daisy-1', kind: 'daisy', nx: -0.58, ny: 0.19, scale: 0.72, rotation: -0.15, delay: 0.42, z: 8 },
    { id: 'daisy-2', kind: 'daisy', nx: 0.56, ny: 0.16, scale: 0.7, rotation: 0.2, delay: 0.44, z: 8 },
    { id: 'daisy-3', kind: 'daisy', nx: -0.24, ny: -0.2, scale: 0.58, rotation: 0.1, delay: 0.46, z: 8 },

    // Red berry clusters
    { id: 'berry-1', kind: 'berries', nx: -0.26, ny: 0.26, scale: 0.95, rotation: -0.2, delay: 0.48, z: 9 },
    { id: 'berry-2', kind: 'berries', nx: 0.28, ny: 0.24, scale: 0.95, rotation: 0.22, delay: 0.5, z: 9 },
    { id: 'berry-3', kind: 'berries', nx: 0.02, ny: 0.34, scale: 0.76, rotation: 0.05, delay: 0.52, z: 9 },
  ];
}
