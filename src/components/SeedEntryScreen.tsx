/**
 * Page 1 — Interactive "Hold the Seed" Entry Screen
 *
 * Background: 3D WebGL2 multilingual "Sorry" word-flower animation (`sorryFlowerWebgl.ts`)
 *   with drifting petals completely removed.
 * Seed: 3D WebGL2 crimson particle rose seed/bud animation (`particleRoseWebgl.ts` in
 *   `'seed'` mode) that gathers swirling particles and unfolds as you press and hold.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine, TRACK_LABELS } from '../utils/audioEngine.ts';
import { computeHoldProgress } from '../utils/apologyLogic.ts';
import { createParticleRoseWebGL, type ParticleRoseHandle } from '../utils/particleRoseWebgl.ts';
import { createSorryFlowerWebGL, type SorryFlowerHandle } from '../utils/sorryFlowerWebgl.ts';

interface SeedEntryScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const HOLD_DURATION_MS = 2500;
const RING_RADIUS = 72;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SPARK_COLORS = ['#ff8ca8', '#e63b5a', '#ffd7a0', '#ffbccf', '#f49ab6'];

export function SeedEntryScreen({ muted, onToggleMute, onComplete }: SeedEntryScreenProps) {
  const flowerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const seedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const seedSectionRef = useRef<HTMLElement | null>(null);
  const seedBtnRef = useRef<HTMLButtonElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const glowRef = useRef<HTMLSpanElement | null>(null);

  const flowerEngineRef = useRef<SorryFlowerHandle | null>(null);
  const seedEngineRef = useRef<ParticleRoseHandle | null>(null);
  const progressRef = useRef(0);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);
  const bloomTRef = useRef(0);
  const releasedEarlyRef = useRef(false);
  const sparksRef = useRef<Spark[]>([]);

  const [status, setStatus] = useState<'idle' | 'holding' | 'early' | 'blooming'>('idle');

  const startHold = useCallback(() => {
    if (completedRef.current || holdingRef.current) return;
    audioEngine.unlock();
    holdingRef.current = true;
    releasedEarlyRef.current = false;
    setStatus('holding');
  }, []);

  const endHold = useCallback(() => {
    if (completedRef.current || !holdingRef.current) return;
    holdingRef.current = false;
    audioEngine.stopHoldCharge();
    if (progressRef.current > 0.06 && progressRef.current < 1) {
      releasedEarlyRef.current = true;
      setStatus('early');
    } else {
      setStatus('idle');
    }
  }, []);

  const scrollToSeed = useCallback(() => {
    seedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  // Keyboard support: hold Space or Enter when focus isn't on a button
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        if (!e.repeat) startHold();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        endHold();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      audioEngine.stopHoldCharge();
    };
  }, [startHold, endHold]);

  // Mount WebGL2 "Sorry" word-flower background animation & particle-rose seed
  useEffect(() => {
    const bgCanvas = flowerCanvasRef.current;
    const seedCanvas = seedCanvasRef.current;
    let cancelled = false;

    if (bgCanvas) {
      void createSorryFlowerWebGL(bgCanvas).then((handle) => {
        if (cancelled) {
          handle?.dispose();
          return;
        }
        flowerEngineRef.current = handle;
      });
    }

    if (seedCanvas) {
      seedEngineRef.current = createParticleRoseWebGL(seedCanvas, { mode: 'seed' });
    }

    return () => {
      cancelled = true;
      flowerEngineRef.current?.dispose();
      flowerEngineRef.current = null;
      seedEngineRef.current?.dispose();
      seedEngineRef.current = null;
    };
  }, []);

  // Hold charge sparks and bloom transition burst (no drifting petals animation)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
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

    const getSeedCenter = () => {
      const btn = seedBtnRef.current;
      if (!btn) return { cx: w / 2, cy: h / 2 };
      const r = btn.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    };

    const tick = (now: number) => {
      const dt = Math.min(now - lastTs, 64);
      lastTs = now;
      elapsed += dt / 1000;

      const { cx, cy } = getSeedCenter();

      if (!completedRef.current) {
        const next = computeHoldProgress(progressRef.current, holdingRef.current, dt, HOLD_DURATION_MS, 2.0);
        progressRef.current = next;

        const eased = next * next * (3 - 2 * next);
        if (ringRef.current) {
          ringRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - eased));
        }
        if (glowRef.current) {
          glowRef.current.style.transform = `scale(${(0.92 + eased * 0.65 + (holdingRef.current ? Math.sin(elapsed * 8) * 0.04 : Math.sin(elapsed * 1.8) * 0.03)).toFixed(3)})`;
          glowRef.current.style.opacity = String((0.46 + eased * 0.54).toFixed(3));
        }

        seedEngineRef.current?.setHoldState({
          progress: next,
          holding: holdingRef.current,
          bloomT: 0,
        });

        if (holdingRef.current && next > 0 && next < 1) {
          audioEngine.updateHoldCharge(next, true);
          audioEngine.playSeedTick(next);
          if (Math.random() < 0.4 + next * 0.55) {
            const ang = Math.random() * Math.PI * 2;
            const r = 34 + Math.random() * 26;
            sparksRef.current.push({
              x: cx + Math.cos(ang) * r,
              y: cy + Math.sin(ang) * r,
              vx: Math.cos(ang) * (14 + Math.random() * 34),
              vy: -34 - Math.random() * 62,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.55,
              size: Math.random() < 0.45 ? 3 : 4,
              color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
            });
          }
        } else {
          audioEngine.updateHoldCharge(0, false);
          if (releasedEarlyRef.current && next <= 0.01) {
            releasedEarlyRef.current = false;
            setStatus('idle');
          }
        }

        if (next >= 1) {
          completedRef.current = true;
          holdingRef.current = false;
          bloomTRef.current = 0;
          setStatus('blooming');
          audioEngine.playBloomChime();
          try {
            if (navigator.vibrate) navigator.vibrate([35, 50, 75]);
          } catch {
            // Optional haptics
          }
          for (let i = 0; i < 84; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 80 + Math.random() * 320;
            sparksRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0,
              maxLife: 0.8 + Math.random() * 0.7,
              size: 3 + Math.floor(Math.random() * 5),
              color: SPARK_COLORS[i % SPARK_COLORS.length],
            });
          }
        }
      } else {
        bloomTRef.current += dt / 950;
        if (glowRef.current) {
          glowRef.current.style.transform = `scale(${(1.57 + bloomTRef.current * 6.5).toFixed(3)})`;
          glowRef.current.style.opacity = String(Math.max(0, 1 - bloomTRef.current * 0.45).toFixed(3));
        }
        seedEngineRef.current?.setHoldState({
          progress: 1,
          holding: false,
          bloomT: bloomTRef.current,
        });
        if (bloomTRef.current >= 1) {
          onComplete();
          return;
        }
      }

      ctx.clearRect(0, 0, w, h);

      const dtSec = dt / 1000;
      const alive: Spark[] = [];
      for (const s of sparksRef.current) {
        s.life += dtSec;
        if (s.life >= s.maxLife) continue;
        s.x += s.vx * dtSec;
        s.y += s.vy * dtSec;
        if (!completedRef.current) {
          s.vy += 28 * dtSec;
        } else {
          s.vx *= 0.985;
          s.vy *= 0.985;
        }
        ctx.globalAlpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
        alive.push(s);
      }
      sparksRef.current = alive;
      ctx.globalAlpha = 1;

      // Soft warm expansion flash leading into Page 2
      if (completedRef.current && bloomTRef.current > 0.28) {
        const k = Math.min(1, (bloomTRef.current - 0.28) / 0.72);
        const rad = Math.max(w, h) * (0.1 + k * 1.15);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(255, 224, 214, ${(k * 0.92).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(240, 138, 166, ${(k * 0.55).toFixed(3)})`);
        g.addColorStop(1, `rgba(7, 3, 10, ${(k * 0.95).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [onComplete]);

  const hintText =
    status === 'blooming'
      ? 'Blooming…'
      : status === 'holding'
        ? 'Keep holding…'
        : status === 'early'
          ? 'Hold a little longer'
          : 'Hold again, if you like.';

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => {
        const el = e.currentTarget;
        const max = el.scrollHeight - el.clientHeight;
        flowerEngineRef.current?.setScrollProgress(max > 0 ? el.scrollTop / max : 0);
      }}
      className="fixed inset-0 z-20 overflow-x-hidden overflow-y-auto scroll-smooth bg-[#070309] select-none"
      style={{
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'pan-y',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Background: 3D "Sorry" Word-Flower animation (no drifting petals) */}
      <canvas ref={flowerCanvasRef} className="pointer-events-none fixed inset-0 z-0 h-full w-full" aria-hidden="true" />
      {/* Refined matte-black filter over the animated word-flower so editorial copy & seed pop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundColor: 'rgba(4, 2, 7, 0.34)',
          backdropFilter: 'brightness(0.76) contrast(1.08) saturate(0.9)',
          WebkitBackdropFilter: 'brightness(0.76) contrast(1.08) saturate(0.9)',
          backgroundImage:
            'radial-gradient(64rem 46rem at 50% 48%, rgba(4, 2, 7, 0) 18%, rgba(4, 2, 7, 0.52) 100%),' +
            'linear-gradient(90deg, rgba(4, 2, 7, 0.38) 0%, rgba(4, 2, 7, 0.12) 48%, rgba(4, 2, 7, 0.24) 100%)',
        }}
      />
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-25 h-full w-full" aria-hidden="true" />

      {/* Top-right Music Pill matching the reference */}
      <button
        type="button"
        onClick={() => {
          audioEngine.unlock();
          onToggleMute();
        }}
        title={muted ? `Unmute ${TRACK_LABELS.seed}` : `Mute ${TRACK_LABELS.seed}`}
        aria-label={muted ? `Unmute ${TRACK_LABELS.seed}` : `Mute ${TRACK_LABELS.seed}`}
        className="fixed top-5 right-5 z-30 inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#f6e8ee]/25 bg-[#0b060d]/60 px-4 py-2 text-[11px] font-medium tracking-[0.2em] text-[#f5eef1]/90 uppercase backdrop-blur-sm transition-colors hover:border-[#e4849e]/70 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e4849e]"
      >
        <span aria-hidden="true" className="text-[12px] leading-none">
          ♪
        </span>
        <span>{muted ? 'MUSIC OFF' : 'MUSIC ON'}</span>
      </button>

      {/* Main vertical editorial scroll flow matching the two reference screenshots */}
      <div className="relative z-20 mx-auto flex w-full max-w-[1060px] flex-col">
        {/* Section 1: Hero Opening Copy */}
        <section
          aria-label="Introduction"
          className="flex min-h-[100svh] flex-col justify-center px-8 pt-24 pb-12 sm:px-20 md:px-32"
        >
          <p className="text-[11px] font-medium tracking-[0.28em] text-[#e4849e] uppercase sm:text-xs">
            FOR YOU
          </p>

          <h1
            className="font-display mt-5 font-light tracking-[-0.02em] text-[#f8f2f5]"
            style={{
              fontSize: 'clamp(3.1rem, 8.2vw, 6.2rem)',
              lineHeight: 0.98,
            }}
          >
            <span className="block">I made you</span>
            <span className="block">
              a <em className="font-light text-[#e4849e] italic">small</em> thing.
            </span>
          </h1>

          <p className="mt-7 max-w-[30rem] text-[15px] leading-[1.68] font-normal text-[#ebe2e6]/88 sm:text-[16.5px]">
            For a long time I wondered how to tell you. In the end, instead of saying it, I built it.
          </p>

          <button
            type="button"
            onClick={scrollToSeed}
            className="group mt-16 flex w-fit cursor-pointer flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e4849e] sm:mt-20"
            aria-label="Scroll down to hold the seed"
          >
            <span className="text-[11px] font-medium tracking-[0.28em] text-[#cfc2c8]/75 uppercase transition-colors group-hover:text-[#f8f2f5]">
              SCROLL DOWN
            </span>
            <span className="mt-1.5 text-[10px] font-normal tracking-[0.28em] text-[#b8a9b0]/55 uppercase">
              IT IS WAITING FOR YOU
            </span>
            <span
              aria-hidden="true"
              className="mt-4 h-14 w-px bg-gradient-to-b from-[#e4849e]/75 via-[#e4849e]/30 to-transparent"
            />
          </button>
        </section>

        {/* Delicate horizontal rose divider */}
        <div
          aria-hidden="true"
          className="mx-auto h-px w-[82%] max-w-[780px] bg-gradient-to-r from-transparent via-[#e4849e]/38 to-transparent"
        />

        {/* Section 2: Hold this seed. */}
        <section
          ref={seedSectionRef}
          aria-label="Hold this seed"
          className="flex min-h-[100svh] flex-col items-center justify-between px-6 pt-28 pb-12 sm:pt-36 sm:pb-14"
        >
          <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
            <h2
              className="font-display font-light tracking-[-0.015em] text-[#f8f2f5]"
              style={{ fontSize: 'clamp(2.35rem, 5vw, 3.45rem)', lineHeight: 1.08 }}
            >
              Hold this seed.
            </h2>

            <button
              ref={seedBtnRef}
              type="button"
              aria-label="Press and hold the seed"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                  // Optional capture
                }
                startHold();
              }}
              onPointerUp={endHold}
              onPointerCancel={endHold}
              onLostPointerCapture={endHold}
              onTouchStart={(e) => {
                e.preventDefault();
                startHold();
              }}
              onTouchEnd={endHold}
              onTouchCancel={endHold}
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                startHold();
              }}
              onMouseUp={endHold}
              onMouseLeave={endHold}
              onContextMenu={(e) => e.preventDefault()}
              className="relative flex h-44 w-44 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e4849e]"
              style={{
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {/* Ambient radial pink glow */}
              <span
                ref={glowRef}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(244,148,180,0.44) 0%, rgba(228,132,158,0.18) 40%, rgba(0,0,0,0) 72%)',
                  transform: 'scale(0.92)',
                  opacity: 0.46,
                }}
              />

              {/* Circular thin ring + hold progress arc */}
              <svg
                viewBox="0 0 176 176"
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 overflow-visible"
                aria-hidden="true"
              >
                <circle cx={88} cy={88} r={RING_RADIUS} fill="none" stroke="rgba(246,232,238,0.22)" strokeWidth={1.35} />
                <circle
                  ref={ringRef}
                  cx={88}
                  cy={88}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#f49ab6"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={RING_CIRCUMFERENCE}
                />
              </svg>

              {/* 3D Particle Rose Seed / Bud inside the progress ring */}
              <canvas
                ref={seedCanvasRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-[184px] w-[184px] -translate-x-1/2 -translate-y-1/2"
              />
            </button>

            <p
              className="text-[14px] tracking-[0.01em] transition-colors duration-300 sm:text-[15px]"
              style={{ color: status === 'holding' ? '#f8bdd0' : 'rgba(235, 226, 230, 0.72)' }}
            >
              {hintText}
            </p>

            <p className="font-display mt-5 text-[1.45rem] font-light text-[#f3e9ee]/80 italic sm:text-[1.6rem]">
              Yours, always
            </p>
          </div>

          <footer className="mt-16 flex items-center justify-center gap-1.5 text-[13.5px] text-[#cbbdc4]/68">
            <span aria-hidden="true" className="text-[11px] text-[#b85f6e]">
              ♥
            </span>
            <span className="font-display text-[15px] font-light tracking-[0.02em] italic">By Punith</span>
          </footer>
        </section>
      </div>
    </div>
  );
}
