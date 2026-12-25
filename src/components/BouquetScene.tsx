/**
 * Page 2 — Interactive 3D Bouquet & 117-Language "Sorry" Pixel Scene
 *
 * Uploaded Assets Used:
 * - Background Image: /assets/aistudio/WhatsApp_Image_2026-12-25_at_3.11.33_AM_79530b50.jpeg
 * - Audio Track:      /assets/aistudio/Innunu_Bekagide_0c9437a6.mp3
 * - 3D Bouquet Model: /assets/aistudio/flowers_e1d2fe5b.js
 *
 * Interactions:
 * - Single tap anywhere or on the bottom button: crisp pop SFX, pixel ripple, burst & next language
 * - Double tap the bottom "Sorry" button: opens the warm parchment paper card with a Genie warp animation
 * - Drag to orbit / wheel or pinch to zoom the 3D WebGL 2 bouquet
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { SORRY_LANGUAGES, type SorryLanguage } from '../data/sorryLanguages.ts';
import { UPLOADED_BG_IMAGE } from '../utils/assets.ts';
import { audioEngine, TRACK_LABELS } from '../utils/audioEngine.ts';
import { createBouquetWebGL, type BouquetEngineHandle } from '../utils/bouquetWebgl.ts';
import { GeniePaperCard, type OriginRect } from './GeniePaperCard.tsx';

interface BouquetSceneProps {
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface BurstWord {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  sprite: HTMLCanvasElement;
  scale: number;
}

interface PixelRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface FloatingWord {
  x: number;
  y: number;
  vx: number;
  vy: number;
  langIndex: number;
  alpha: number;
  scale: number;
  phase: number;
  depth: number;
  sprite: HTMLCanvasElement;
}

interface SorryStream {
  x: number;
  y: number;
  speed: number;
  langIndex: number;
  stepTimer: number;
  alpha: number;
  scale: number;
  sprite: HTMLCanvasElement;
}

interface EchoWord {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  sprite: HTMLCanvasElement;
  scale: number;
}

const BURST_COLORS = ['#ffd7a0', '#ff9fbf', '#ffe9c9', '#f08aa6', '#fff4f7', '#ff7fa8'];
const DOUBLE_TAP_WINDOW_MS = 380;

export function BouquetScene({ muted, onToggleMute, onBack }: BouquetSceneProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sorryBtnRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<BouquetEngineHandle | null>(null);

  const particlesRef = useRef<BurstParticle[]>([]);
  const burstWordsRef = useRef<BurstWord[]>([]);
  const ripplesRef = useRef<PixelRipple[]>([]);
  const spriteCacheRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const parallaxRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const pointerDownRef = useRef<Map<number, { x: number; y: number; startX: number; startY: number }>>(new Map());
  const pinchDistRef = useRef(0);
  const lastBtnTapRef = useRef<number>(0);

  const [langIndex, setLangIndex] = useState(0);
  const [webglActive, setWebglActive] = useState(true);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardOrigin, setCardOrigin] = useState<OriginRect | null>(null);

  const activeLang: SorryLanguage = SORRY_LANGUAGES[langIndex];

  // Auto-cycle smoothly through all 117 languages (paused briefly while reading the card)
  useEffect(() => {
    if (cardOpen) return;
    const id = window.setInterval(() => {
      setLangIndex((prev) => (prev + 1) % SORRY_LANGUAGES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [cardOpen]);

  // Push active language word into WebGL glyph atlas
  useEffect(() => {
    engineRef.current?.setHighlightedWord(activeLang.text.split('/')[0].trim());
  }, [activeLang]);

  // Mount WebGL 2 3D bouquet engine
  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let retryTimer: number | null = null;
    let attempts = 0;

    const init = () => {
      if (cancelled) return;
      if (typeof window.buildBouquet !== 'function') {
        if (attempts < 40) {
          attempts += 1;
          retryTimer = window.setTimeout(init, 60);
        } else {
          setWebglActive(false);
        }
        return;
      }
      const handle = createBouquetWebGL(canvas);
      if (!handle) {
        setWebglActive(false);
        return;
      }
      engineRef.current = handle;
      setWebglActive(true);
    };

    init();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Multi-layer 117-language "Sorry" animations + click bursts/ripples (Canvas 2D)
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let echoTimer = 0;
    let echoCursor = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const spriteCache = spriteCacheRef.current;
    const getWordSprite = (idx: number): HTMLCanvasElement => {
      const norm = ((idx % SORRY_LANGUAGES.length) + SORRY_LANGUAGES.length) % SORRY_LANGUAGES.length;
      const cached = spriteCache.get(norm);
      if (cached) return cached;
      const item = SORRY_LANGUAGES[norm];
      const text = item.text.split('/')[0].trim();
      const sc = document.createElement('canvas');
      sc.width = 240;
      sc.height = 46;
      const sg = sc.getContext('2d');
      if (sg) {
        sg.font =
          '500 18px "JetBrains Mono", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", monospace';
        sg.textAlign = 'center';
        sg.textBaseline = 'middle';
        sg.shadowColor = norm % 2 === 0 ? 'rgba(255, 200, 150, 0.65)' : 'rgba(255, 148, 182, 0.62)';
        sg.shadowBlur = 11;
        sg.fillStyle = norm % 3 === 0 ? '#ffd7a0' : norm % 3 === 1 ? '#ffc9dc' : '#f8ecec';
        sg.fillText(text, 120, 23, 224);
      }
      spriteCache.set(norm, sc);
      return sc;
    };

    // Layer A: Richer floating upward "Sorry" words around the bouquet & background
    const wordCount = w < 640 ? 20 : 34;
    const words: FloatingWord[] = Array.from({ length: wordCount }, (_, i) => {
      const langIdx = Math.floor((i * SORRY_LANGUAGES.length) / wordCount);
      const depth = 0.35 + (i % 4) * 0.22;
      const band = i % 3;
      const xFrac =
        band === 0
          ? 0.03 + Math.random() * 0.28
          : band === 1
            ? 0.69 + Math.random() * 0.28
            : 0.14 + Math.random() * 0.72;
      return {
        x: xFrac * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 16,
        vy: -(14 + depth * 28),
        langIndex: langIdx,
        alpha: band === 2 ? 0.14 + Math.random() * 0.14 : 0.24 + Math.random() * 0.30,
        scale: (band === 2 ? 0.6 : 0.72) + depth * 0.38,
        phase: Math.random() * Math.PI * 2,
        depth,
        sprite: getWordSprite(langIdx),
      };
    });

    // Layer B: Soft vertical/diagonal falling "Sorry" poetry streams on the outer margins
    const streamCount = w < 640 ? 6 : 12;
    const streams: SorryStream[] = Array.from({ length: streamCount }, (_, i) => {
      const isLeft = i % 2 === 0;
      const lane = Math.floor(i / 2);
      const maxLanes = Math.ceil(streamCount / 2);
      const xFrac = isLeft
        ? 0.04 + (lane / Math.max(1, maxLanes)) * 0.22
        : 0.96 - (lane / Math.max(1, maxLanes)) * 0.22;
      const lIdx = (i * 11) % SORRY_LANGUAGES.length;
      return {
        x: xFrac * w,
        y: Math.random() * h,
        speed: 24 + (i % 4) * 11,
        langIndex: lIdx,
        stepTimer: Math.random() * 1.4,
        alpha: 0.13 + (i % 3) * 0.055,
        scale: 0.56 + (i % 3) * 0.11,
        sprite: getWordSprite(lIdx),
      };
    });

    // Layer C: Slowly blooming & dissolving perimeter echo "Sorry" words
    const echoes: EchoWord[] = [];
    const spawnEcho = () => {
      const isLeft = echoCursor % 2 === 0;
      const x = isLeft ? (0.08 + Math.random() * 0.24) * w : (0.68 + Math.random() * 0.24) * w;
      const y = (0.14 + Math.random() * 0.66) * h;
      const idx = (echoCursor * 7) % SORRY_LANGUAGES.length;
      echoCursor += 1;
      echoes.push({
        x,
        y,
        life: 0,
        maxLife: 2.8 + Math.random() * 1.1,
        sprite: getWordSprite(idx),
        scale: 0.88 + Math.random() * 0.42,
      });
    };
    spawnEcho();

    // Gentle 2D pixel bouquet fallback if WebGL 2 is unavailable
    const drawFallbackBouquet = (cx: number, cy: number, t: number) => {
      const px = 6;
      const sway = Math.sin(t * 1.1) * 4;
      const blossoms = [
        { ox: 0, oy: -40, c: '#ff9457', r: 4 },
        { ox: -42, oy: -28, c: '#ff6f8c', r: 3.5 },
        { ox: 42, oy: -26, c: '#ffd9b3', r: 3.5 },
        { ox: -24, oy: -72, c: '#e8558c', r: 3 },
        { ox: 26, oy: -70, c: '#a566d2', r: 3 },
        { ox: 0, oy: -92, c: '#f0a214', r: 3 },
      ];
      ctx.save();
      ctx.translate(cx + sway, cy);
      ctx.fillStyle = '#3b6a44';
      for (let i = -3; i <= 3; i++) ctx.fillRect(i * 4, -10, 4, 118);
      ctx.fillStyle = '#b4876a';
      ctx.beginPath();
      ctx.moveTo(-66, -16);
      ctx.lineTo(66, -16);
      ctx.lineTo(14, 72);
      ctx.lineTo(-14, 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b81f45';
      ctx.fillRect(-16, 46, 32, 12);
      for (const b of blossoms) {
        for (let dy = -b.r; dy <= b.r; dy++) {
          for (let dx = -b.r; dx <= b.r; dx++) {
            if (dx * dx + dy * dy <= b.r * b.r) {
              ctx.fillStyle = dx * dx + dy * dy < 1.8 ? '#fff3b8' : b.c;
              ctx.fillRect(b.ox + dx * px, b.oy + dy * px, px - 0.5, px - 0.5);
            }
          }
        }
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      elapsed += dt;

      // Smooth pointer parallax
      const pr = parallaxRef.current;
      pr.x += (pr.tx - pr.x) * Math.min(1, dt * 4);
      pr.y += (pr.ty - pr.y) * Math.min(1, dt * 4);

      ctx.clearRect(0, 0, w, h);

      // Layer B: Soft falling "Sorry" poetry streams along margins
      for (const st of streams) {
        st.y += st.speed * dt;
        st.stepTimer += dt;
        if (st.stepTimer > 1.8) {
          st.stepTimer = 0;
          st.langIndex = (st.langIndex + 3) % SORRY_LANGUAGES.length;
          st.sprite = getWordSprite(st.langIndex);
        }
        if (st.y > h + 40) st.y = -40;
        const fade = Math.min(1, Math.max(0, Math.min(st.y + 30, h - st.y + 30) / 130));
        const sw = 240 * st.scale;
        const sh = 46 * st.scale;
        ctx.globalAlpha = st.alpha * fade;
        ctx.drawImage(st.sprite, st.x + pr.x * 0.4 - sw / 2, st.y + pr.y * 0.4 - sh / 2, sw, sh);
        // Trailing echo echo-glyph slightly above
        const trailSprite = getWordSprite(st.langIndex + 1);
        ctx.globalAlpha = st.alpha * fade * 0.52;
        ctx.drawImage(trailSprite, st.x + pr.x * 0.4 - sw / 2, st.y - 34 + pr.y * 0.4 - sh / 2, sw * 0.9, sh * 0.9);
      }

      // Layer A: Drifting upward multilingual "Sorry" words
      for (const wd of words) {
        wd.y += wd.vy * dt;
        wd.x += (wd.vx + Math.sin(elapsed * 0.72 + wd.phase) * 9) * dt;
        if (wd.y < -40) {
          wd.y = h + 36;
          wd.langIndex = (wd.langIndex + wordCount) % SORRY_LANGUAGES.length;
          wd.sprite = getWordSprite(wd.langIndex);
        }
        const edgeFade = Math.min(1, Math.max(0, Math.min(wd.y + 20, h - wd.y + 20) / 120));
        ctx.globalAlpha = wd.alpha * edgeFade;
        const sw = 240 * wd.scale;
        const sh = 46 * wd.scale;
        ctx.drawImage(
          wd.sprite,
          wd.x + pr.x * wd.depth - sw / 2,
          wd.y + pr.y * wd.depth - sh / 2,
          sw,
          sh,
        );
      }

      // Layer C: Blooming & dissolving perimeter echo "Sorry" words with soft rings
      echoTimer += dt;
      if (echoTimer >= 1.45 && echoes.length < 4) {
        echoTimer = 0;
        spawnEcho();
      }
      for (let i = echoes.length - 1; i >= 0; i--) {
        const ec = echoes[i];
        ec.life += dt;
        if (ec.life >= ec.maxLife) {
          echoes.splice(i, 1);
          continue;
        }
        const k = ec.life / ec.maxLife;
        const envelope = Math.sin(k * Math.PI);
        const s = ec.scale * (0.8 + k * 0.36);
        // Subtle pulsing echo halo ring
        ctx.globalAlpha = envelope * 0.24;
        ctx.strokeStyle = '#ffd7a0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(ec.x + pr.x * 0.7, ec.y + pr.y * 0.7, 42 + k * 52, 16 + k * 20, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Blooming word
        ctx.globalAlpha = envelope * 0.44;
        const sw = 240 * s;
        const sh = 46 * s;
        ctx.drawImage(ec.sprite, ec.x + pr.x * 0.7 - sw / 2, ec.y + pr.y * 0.7 - sh / 2, sw, sh);
      }

      ctx.globalAlpha = 1;

      if (!webglActive) {
        drawFallbackBouquet(w / 2, h / 2 + 24, elapsed);
      }

      // Expanding pixel ripples on tap/click
      const aliveRipples: PixelRipple[] = [];
      for (const rp of ripplesRef.current) {
        rp.life += dt;
        if (rp.life >= rp.maxLife) continue;
        const k = rp.life / rp.maxLife;
        const rad = rp.maxRadius * (1 - Math.pow(1 - k, 3));
        const dots = 22;
        ctx.fillStyle = '#ffd7a0';
        ctx.globalAlpha = (1 - k) * 0.88;
        for (let i = 0; i < dots; i++) {
          const ang = (i / dots) * Math.PI * 2 + k * 0.9;
          ctx.fillRect(Math.round(rp.x + Math.cos(ang) * rad - 2), Math.round(rp.y + Math.sin(ang) * rad - 2), 4, 4);
        }
        aliveRipples.push(rp);
      }
      ripplesRef.current = aliveRipples;

      // Tap burst miniature "Sorry" word sparks
      const aliveBurstWords: BurstWord[] = [];
      for (const bw of burstWordsRef.current) {
        bw.life += dt;
        if (bw.life >= bw.maxLife) continue;
        bw.x += bw.vx * dt;
        bw.y += bw.vy * dt;
        bw.vy += 32 * dt;
        bw.vx *= 0.97;
        const alpha = Math.max(0, 1 - bw.life / bw.maxLife);
        const sw = 240 * bw.scale;
        const sh = 46 * bw.scale;
        ctx.globalAlpha = alpha * 0.9;
        ctx.drawImage(bw.sprite, bw.x - sw / 2, bw.y - sh / 2, sw, sh);
        aliveBurstWords.push(bw);
      }
      burstWordsRef.current = aliveBurstWords;

      // Pixel burst sparks
      const aliveParticles: BurstParticle[] = [];
      for (const pt of particlesRef.current) {
        pt.life += dt;
        if (pt.life >= pt.maxLife) continue;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 120 * dt;
        pt.vx *= 0.98;
        ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        aliveParticles.push(pt);
      }
      particlesRef.current = aliveParticles;
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [webglActive]);

  const triggerBurst = useCallback((x: number, y: number, advanceLanguage = true, wordBurstCount = 2) => {
    audioEngine.unlock();
    audioEngine.playPop(Math.floor(x + y));
    engineRef.current?.pulse();

    ripplesRef.current.push({
      x,
      y,
      life: 0,
      maxLife: 0.68,
      maxRadius: 76 + Math.random() * 28,
    });

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 72 + Math.random() * 200;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.48,
        size: 3 + Math.floor(Math.random() * 4),
        color: BURST_COLORS[i % BURST_COLORS.length],
      });
    }

    // Scatter miniature glowing "Sorry" word sparks from the cache
    for (let i = 0; i < wordBurstCount; i++) {
      const idx = Math.floor(Math.random() * SORRY_LANGUAGES.length);
      const sp = spriteCacheRef.current.get(idx);
      if (sp) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const spd = 65 + Math.random() * 90;
        burstWordsRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0,
          maxLife: 1.1 + Math.random() * 0.45,
          sprite: sp,
          scale: 0.62 + Math.random() * 0.22,
        });
      }
    }

    if (advanceLanguage) {
      setLangIndex((prev) => (prev + 1) % SORRY_LANGUAGES.length);
    }
  }, []);

  const openGenieCard = useCallback(() => {
    const btn = sorryBtnRef.current;
    if (btn) {
      const r = btn.getBoundingClientRect();
      setCardOrigin({ x: r.left, y: r.top, width: r.width, height: r.height });
      triggerBurst(r.left + r.width / 2, r.top + r.height / 2, false, 3);
    } else {
      setCardOrigin(null);
    }
    audioEngine.unlock();
    audioEngine.playGenieWhoosh(true);
    setCardOpen(true);
  }, [triggerBurst]);

  const handleSorryButtonClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const now = performance.now();
      const sinceLast = now - lastBtnTapRef.current;
      lastBtnTapRef.current = now;

      if (sinceLast > 0 && sinceLast <= DOUBLE_TAP_WINDOW_MS) {
        // Double-tap detected — open the paper card with Genie warp!
        lastBtnTapRef.current = 0;
        openGenieCard();
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      triggerBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, true, 2);
    },
    [openGenieCard, triggerBurst],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cardOpen || (e.target as HTMLElement).closest('button')) return;
    pointerDownRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
    });
    pinchDistRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Gentle parallax tracking for background Sorry layers
    parallaxRef.current.tx = ((e.clientX / Math.max(1, window.innerWidth)) - 0.5) * -28;
    parallaxRef.current.ty = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * -18;

    if (cardOpen) return;
    const map = pointerDownRef.current;
    const prev = map.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (map.size === 1) {
      engineRef.current?.orbit(dx, dy);
    } else if (map.size === 2) {
      const [a, b] = [...map.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistRef.current > 0) {
        engineRef.current?.zoomBy(d / pinchDistRef.current);
      }
      pinchDistRef.current = d;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cardOpen) return;
    const prev = pointerDownRef.current.get(e.pointerId);
    pointerDownRef.current.delete(e.pointerId);
    pinchDistRef.current = 0;
    if (!prev) return;
    const moved = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
    if (moved < 10) {
      triggerBurst(e.clientX, e.clientY, true, 2);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (cardOpen) return;
    const delta = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1)));
    engineRef.current?.zoomBy(Math.exp(-delta * 0.002));
  };

  return (
    <div
      className="fixed inset-0 z-10 overflow-hidden bg-[#0b060a] select-none"
      style={{
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        cursor: 'pointer',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={(e) => pointerDownRef.current.delete(e.pointerId)}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Layer 1: Uploaded Full-Screen Background Image */}
      <img
        src={UPLOADED_BG_IMAGE}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
        style={{ filter: 'brightness(0.48) saturate(0.96) contrast(1.06)' }}
      />

      {/* Atmospheric vignette so both photo and pixel bouquet/text pop cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(20, 8, 16, 0.12) 0%, rgba(10, 4, 10, 0.68) 78%, rgba(6, 2, 8, 0.88) 100%)',
        }}
      />

      {/* Layer 2: Multi-layer 117-language "Sorry" animations + tap ripples & bursts */}
      <canvas ref={fxCanvasRef} className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true" />

      {/* Layer 3: Uploaded WebGL 2 3D Flower Bouquet (composed of "Sorry" glyphs) */}
      <canvas
        ref={glCanvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full"
        role="img"
        aria-label="Interactive 3D flower bouquet rendered with Sorry in 117 languages"
      />

      {/* Minimal Top-Left Back Button */}
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to seed"
        title="Back to seed"
        className="fixed top-4 left-4 z-30 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#f6e8ee]/20 bg-[#07030a]/60 text-[#f6e8ee] backdrop-blur-sm transition-colors hover:border-[#ffd7a0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd7a0]"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      {/* Minimal Top-Right Mute Button */}
      <button
        type="button"
        data-music-toggle="true"
        onClick={onToggleMute}
        aria-pressed={!muted}
        title={muted ? `Unmute ${TRACK_LABELS.bloom}` : `Mute ${TRACK_LABELS.bloom}`}
        aria-label={muted ? `Unmute ${TRACK_LABELS.bloom}` : `Mute ${TRACK_LABELS.bloom}`}
        className="fixed top-4 right-4 z-30 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#f6e8ee]/20 bg-[#07030a]/60 text-[#f6e8ee] backdrop-blur-sm transition-colors hover:border-[#ffd7a0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd7a0]"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      {/* Bottom-Center Active "Sorry" Language Button (tap to cycle, double-tap for Genie paper card) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex flex-col items-center gap-1.5 px-4">
        <button
          ref={sorryBtnRef}
          type="button"
          onClick={handleSorryButtonClick}
          onDoubleClick={(e) => {
            e.preventDefault();
            if (!cardOpen) openGenieCard();
          }}
          aria-label={`Sorry in ${activeLang.lang}. Tap for next language, or double-tap to open paper card.`}
          className="pointer-events-auto flex min-h-11 min-w-[216px] cursor-pointer flex-col items-center gap-0.5 rounded-xl border border-[#f6e8ee]/18 bg-[#09040c]/64 px-6 py-2 text-center backdrop-blur-sm transition-colors hover:border-[#ffd7a0]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd7a0]"
        >
          <span
            className="text-xl font-medium tracking-wide text-[#ffe8cc] sm:text-2xl"
            dir={activeLang.rtl ? 'rtl' : 'ltr'}
          >
            {activeLang.text.split('/')[0].trim()}
          </span>
          <span className="font-mono-num text-[11px] tracking-widest text-[#f6e8ee]/68 uppercase">
            {activeLang.lang} · {String(activeLang.id).padStart(3, '0')} / 117
          </span>
        </button>
        <span className="text-[10px] tracking-[0.2em] text-[#f6e8ee]/48 uppercase">
          Double-tap to open
        </span>
      </div>

      {/* Genie-Effect Warm Parchment Paper Card */}
      <GeniePaperCard
        open={cardOpen}
        originRect={cardOrigin}
        onCloseComplete={() => setCardOpen(false)}
      />
    </div>
  );
}
