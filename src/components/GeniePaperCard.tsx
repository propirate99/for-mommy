/**
 * Genie-Effect Parchment Paper Card
 *
 * Opens from the exact bottom "Sorry" button using a true multi-strip S-curve
 * macOS Genie funnel warp (Canvas 2D offscreen slice distortion) with swirling
 * golden sparkles, then snaps seamlessly to a razor-sharp HTML parchment card.
 *
 * Closing reverses the Genie funnel right back down into the button.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { audioEngine } from '../utils/audioEngine.ts';

export interface OriginRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface GeniePaperCardProps {
  open: boolean;
  originRect: OriginRect | null;
  onCloseComplete: () => void;
}

const APOLOGY_LINES = [
  'I am truly sorry for hurting you.',
  'I was wrong, and I take responsibility',
  'for the words and actions that caused pain.',
  'I never wanted to make you feel unheard',
  'or disappointed. Your feelings matter deeply.',
  'Please forgive me and give me the chance',
  'to listen better, choose kinder words,',
  'and show through my actions that I have learned.',
];

const POEM_LINES = [
  'If my words were a storm,',
  'let my love be the quiet dawn.',
  'I will mend what I have broken',
  'with patience, care, and no excuses.',
];

const POEM_TWO_LINES = [
  'A mother’s heart holds oceans;',
  'mine has finally learned to listen.',
  'Please let my apology bloom',
  'into the love I have always meant.',
];

const OPEN_DURATION_MS = 680;
const CLOSE_DURATION_MS = 520;
const SLICE_COUNT = 32;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

interface GenieSpark {
  u: number; // progress along funnel (0 = bottom button, 1 = top edge)
  side: number;
  speed: number;
  size: number;
  phase: number;
  color: string;
}

export function GeniePaperCard({ open, originRect, onCloseComplete }: GeniePaperCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [closing, setClosing] = useState(false);
  const [settled, setSettled] = useState(false);
  const [backdropAlpha, setBackdropAlpha] = useState(0);

  const triggerClose = useCallback(() => {
    setClosing((prev) => {
      if (prev) return prev;
      audioEngine.playGenieWhoosh(false);
      setSettled(false);
      return true;
    });
  }, []);

  // Reset state cleanly when opened
  useEffect(() => {
    if (open) {
      setClosing(false);
      setSettled(false);
    }
  }, [open]);

  // Escape key closes with reverse Genie animation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') triggerClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, triggerClose]);

  // Drive the real multi-slice S-curve Genie funnel warp
  useLayoutEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    const cardEl = cardRef.current;
    if (!canvas || !cardEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Measure final centered card geometry
    const cr = cardEl.getBoundingClientRect();
    const target = {
      left: cr.left,
      top: cr.top,
      width: cr.width,
      height: cr.height,
    };

    const origin = originRect
      ? {
          cx: originRect.x + originRect.width / 2,
          cy: originRect.y + originRect.height / 2,
          width: Math.max(48, originRect.width * 0.42),
          height: 16,
        }
      : {
          cx: vw / 2,
          cy: vh - 44,
          width: 96,
          height: 16,
        };

    if (prefersReduced) {
      if (!closing) {
        setSettled(true);
        setBackdropAlpha(1);
      } else {
        setBackdropAlpha(0);
        onCloseComplete();
      }
      return;
    }

    // Build crisp offscreen snapshot of the warm parchment card for smooth Genie slicing
    const snap = document.createElement('canvas');
    snap.width = Math.max(2, Math.round(target.width * dpr));
    snap.height = Math.max(2, Math.round(target.height * dpr));
    const sg = snap.getContext('2d');
    if (sg) {
      sg.scale(dpr, dpr);
      const sw = target.width;
      const sh = target.height;

      // Parchment gradient background
      const grad = sg.createLinearGradient(0, 0, sw, sh);
      grad.addColorStop(0, '#f6eed9');
      grad.addColorStop(0.55, '#eadcb9');
      grad.addColorStop(1, '#dfd0aa');
      sg.fillStyle = grad;
      sg.beginPath();
      sg.roundRect(0, 0, sw, sh, 12);
      sg.fill();

      // Subtle warm highlight & border
      const hl = sg.createRadialGradient(sw * 0.25, sh * 0.16, 10, sw * 0.25, sh * 0.16, sw * 0.72);
      hl.addColorStop(0, 'rgba(255,252,240,0.92)');
      hl.addColorStop(1, 'rgba(255,252,240,0)');
      sg.fillStyle = hl;
      sg.fillRect(0, 0, sw, sh);

      sg.strokeStyle = 'rgba(120, 86, 44, 0.28)';
      sg.lineWidth = 1.5;
      sg.beginPath();
      sg.roundRect(1, 1, sw - 2, sh - 2, 12);
      sg.stroke();

      // Handwritten letter content
      const padX = Math.max(26, sw * 0.1);
      const padY = Math.max(36, sh * 0.12);
      sg.fillStyle = '#261b12';
      sg.textBaseline = 'alphabetic';
      const titleSize = Math.min(38, sw * 0.088);
      sg.font = `700 ${titleSize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      sg.fillText('Mommy,', padX, padY + titleSize * 0.65);

      const bodySize = Math.min(17, Math.max(12.5, sw * 0.038));
      sg.font = `400 ${bodySize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      let y = padY + titleSize + 18;
      APOLOGY_LINES.forEach((line) => {
        if (line) sg.fillText(line, padX, y, sw - padX * 1.9);
        y += bodySize * 1.28;
      });
      y += bodySize * 0.5;
      sg.font = `600 ${bodySize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      sg.fillText('A Small Poem', padX, y, sw - padX * 1.9);
      y += bodySize * 1.42;
      sg.font = `400 ${bodySize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      POEM_LINES.forEach((line) => {
        if (line) sg.fillText(line, padX, y, sw - padX * 1.9);
        y += bodySize * 1.25;
      });
      y += bodySize * 0.35;
      sg.font = `600 ${bodySize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      sg.fillText('For My Heart', padX, y, sw - padX * 1.9);
      y += bodySize * 1.42;
      sg.font = `400 ${bodySize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      POEM_TWO_LINES.forEach((line) => {
        if (line) sg.fillText(line, padX, y, sw - padX * 1.9);
        y += bodySize * 1.25;
      });

      const sigSize = Math.min(30, sw * 0.072);
      sg.font = `600 ${sigSize}px "La Belle Aurore", "Cormorant Garamond", cursive`;
      sg.textAlign = 'right';
      sg.fillText('Punith', sw - padX, sh - Math.max(26, sh * 0.095));
    }

    const sparks: GenieSpark[] = Array.from({ length: 24 }, (_, i) => ({
      u: i / 24,
      side: i % 2 === 0 ? -1 : 1,
      speed: 0.7 + (i % 5) * 0.12,
      size: 2.5 + (i % 3) * 1.4,
      phase: i * 1.3,
      color: i % 3 === 0 ? '#ffe7aa' : i % 3 === 1 ? '#ffc4d6' : '#fff7e8',
    }));

    const startTs = performance.now();
    const dur = closing ? CLOSE_DURATION_MS : OPEN_DURATION_MS;
    let rafId = 0;

    const frame = (now: number) => {
      const raw = Math.min(1, (now - startTs) / dur);
      // p = 0 means tucked inside the bottom button; p = 1 means fully opened centered card
      const p = closing ? 1 - easeInOutCubic(raw) : easeOutQuint(raw);
      setBackdropAlpha(p);

      ctx.clearRect(0, 0, vw, vh);

      // Compute smooth S-curve Genie edges for each horizontal slice of the card
      const sliceSrcH = snap.height / SLICE_COUNT;
      const sliceDstH = target.height / SLICE_COUNT;

      // Subtle glowing magic column from the bottom button up into the funnel
      const neckGlowAlpha = Math.sin(p * Math.PI) * 0.55;
      if (neckGlowAlpha > 0.02) {
        const gGrad = ctx.createRadialGradient(
          origin.cx,
          origin.cy - p * 40,
          4,
          origin.cx,
          origin.cy - p * 80,
          140 + p * 120,
        );
        gGrad.addColorStop(0, `rgba(255, 224, 154, ${neckGlowAlpha.toFixed(3)})`);
        gGrad.addColorStop(0.5, `rgba(240, 138, 166, ${(neckGlowAlpha * 0.35).toFixed(3)})`);
        gGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Draw each warped horizontal slice
      const funnelWave = 1 - p; // strongest curvature mid-transition
      for (let i = 0; i < SLICE_COUNT; i++) {
        // v = 0 (top of card) -> 1 (bottom of card)
        const v0 = i / SLICE_COUNT;
        const v1 = (i + 1) / SLICE_COUNT;

        // macOS Genie timing: bottom slides into button first, top follows gracefully with S-curve
        const localProgress = (v: number) => {
          const delay = (1 - v) * 0.34;
          const k = Math.max(0, Math.min(1, (p - delay * (1 - p)) / (1 - delay * (1 - p) + 0.0001)));
          return easeInOutCubic(k);
        };

        const k0 = localProgress(v0);
        const k1 = localProgress(v1);

        // S-curve lateral pinch toward bottom button center
        const sCurve0 = Math.pow(1 - v0, 1.55);
        const sCurve1 = Math.pow(1 - v1, 1.55);
        const wFactor0 = Math.min(1, k0 + (1 - k0) * sCurve0 * 0.35);
        const wFactor1 = Math.min(1, k1 + (1 - k1) * sCurve1 * 0.35);

        const sliceW =
          origin.width + (target.width - origin.width) * Math.max(0.06, ((wFactor0 + wFactor1) / 2) * p + funnelWave * 0.02);
        const targetY0 = target.top + v0 * target.height;
        const targetY1 = target.top + v1 * target.height;

        const y0 = origin.cy + (targetY0 - origin.cy) * k0;
        const y1 = origin.cy + (targetY1 - origin.cy) * k1;
        const drawH = Math.max(0.9, y1 - y0 + 0.9);

        const cardCx = target.left + target.width / 2;
        const sway = Math.sin(v0 * Math.PI * 1.4 + p * 3.0) * 18 * funnelWave * (1 - v0);
        const cx = origin.cx + (cardCx - origin.cx) * ((k0 + k1) / 2) + sway;

        const dx = cx - sliceW / 2;
        const sy = Math.floor(i * sliceSrcH);

        ctx.globalAlpha = Math.min(1, p * 2.2);
        ctx.drawImage(snap, 0, sy, snap.width, Math.ceil(sliceSrcH + 0.5), dx, y0, sliceW, drawH + (sliceDstH > 0 ? 0.3 : 0));
      }

      // Swirling golden sparkles along the Genie funnel
      if (neckGlowAlpha > 0.02) {
        for (const sp of sparks) {
          const u = (sp.u + raw * sp.speed) % 1;
          const sy = origin.cy + (target.top + target.height * (1 - u) - origin.cy) * p;
          const spread = (16 + u * target.width * 0.52) * p;
          const sx = origin.cx + Math.sin(raw * 7 + sp.phase) * spread * sp.side;
          ctx.globalAlpha = neckGlowAlpha * (1 - Math.abs(u - 0.5) * 1.6);
          ctx.fillStyle = sp.color;
          ctx.fillRect(Math.round(sx), Math.round(sy), sp.size, sp.size);
        }
      }
      ctx.globalAlpha = 1;

      if (raw < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, vw, vh);
        if (!closing) {
          setSettled(true);
        } else {
          onCloseComplete();
        }
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, vw, vh);
    };
  }, [open, closing, originRect, onCloseComplete]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Paper card for Mommy"
      onClick={(e) => {
        if (e.target === e.currentTarget) triggerClose();
      }}
      style={{
        backgroundColor: `rgba(8, 3, 10, ${(0.56 * backdropAlpha).toFixed(3)})`,
        backdropFilter: backdropAlpha > 0.08 ? 'blur(4px)' : 'none',
      }}
    >
      {/* Genie warp animation layer */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      />

      {/* Crisp settled warm parchment card matching the attached artwork */}
      <div
        ref={cardRef}
        className={`parchment-card relative z-50 max-h-[86svh] w-full max-w-[495px] overflow-y-auto rounded-xl px-7 py-9 sm:px-10 sm:py-11 ${
          settled ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={triggerClose}
          aria-label="Close paper card"
          title="Close"
          className="absolute top-3 right-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#4a3524]/70 transition-colors hover:bg-[#4a3524]/10 hover:text-[#261b12] focus-visible:outline-2 focus-visible:outline-[#7a4b2a]"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-script text-[2.15rem] font-bold leading-tight text-[#261b12] sm:text-[2.45rem]">
          Mommy,
        </p>

        <div className="font-script mt-3.5 space-y-1.5 text-[1.14rem] leading-relaxed text-[#2d1f14] sm:text-[1.28rem]">
          {APOLOGY_LINES.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <div className="mt-7 border-t border-[#786b51]/25 pt-5">
          <p className="font-script text-[1.35rem] font-semibold text-[#4a3524] sm:text-[1.5rem]">
            A small poem
          </p>
          <div className="font-script mt-2 space-y-1.5 text-[1.08rem] leading-relaxed italic text-[#2d1f14] sm:text-[1.2rem]">
            {POEM_LINES.map((line, index) =>
              line ? (
                <p key={`${line}-${index}`}>{line}</p>
              ) : null,
            )}
          </div>
          <p className="font-script mt-5 text-[1.28rem] font-semibold text-[#4a3524] sm:text-[1.42rem]">
            For my heart
          </p>
          <div className="font-script mt-2 space-y-1.5 text-[1.08rem] leading-relaxed italic text-[#2d1f14] sm:text-[1.2rem]">
            {POEM_TWO_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>

        <p className="font-script mt-7 text-right text-[1.9rem] font-semibold text-[#261b12] sm:text-[2.15rem]">
          Punith
        </p>
      </div>
    </div>
  );
}
