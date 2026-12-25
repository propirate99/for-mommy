/**
 * Unified Audio & Web Audio SFX Engine
 *
 * Uploaded Audio Assets:
 * - Page 1 ("seed"):  /assets/aistudio/Sapta_Sagaradaache_Ello_Song_Bgm_8f6cce68.mp3
 * - Page 2 ("bloom"): /assets/aistudio/Innunu_Bekagide_0c9437a6.mp3
 *
 * Synthesized Web Audio SFX:
 * - Hold-charge rising hum + soft tactile noise ticks (while holding the seed)
 * - Bloom transition shimmer chime (when seed completes)
 * - Crisp click / pop sound (when tapping the bouquet, screen, or cycling languages)
 */

import { UPLOADED_AUDIO_BLOOM, UPLOADED_AUDIO_SEED } from './assets.ts';

export type AudioStage = 'seed' | 'bloom';

export const SEED_TRACK_URL = UPLOADED_AUDIO_SEED;
export const BLOOM_TRACK_URL = UPLOADED_AUDIO_BLOOM;

export const TRACK_LABELS: Record<AudioStage, string> = {
  seed: 'Sapta Sagaradaache Ello',
  bloom: 'Innunu Bekagide',
};

const TARGET_BGM_VOLUME = 0.58;
const FADE_DURATION_MS = 750;
const FADE_STEP_MS = 30;

class SceneAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private currentStage: AudioStage = 'seed';
  private tracks: Partial<Record<AudioStage, HTMLAudioElement>> = {};
  private primedStages = new Set<AudioStage>();
  private autoplayBlocked = false;
  private fadeTimer: number | null = null;
  private lastTickTime = 0;

  // Continuous rising hold-charge oscillator nodes
  private chargeOsc: OscillatorNode | null = null;
  private chargeSub: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOrCreateTrack(stage: AudioStage): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const existing = this.tracks[stage];
    if (existing) return existing;

    const url = stage === 'seed' ? SEED_TRACK_URL : BLOOM_TRACK_URL;
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.muted = this.muted;
    audio.setAttribute?.('playsinline', 'true');
    audio.addEventListener?.('canplay', () => {
      if (this.muted || this.currentStage !== stage || !audio.paused) return;
      const hasActivation =
        typeof navigator !== 'undefined' && Boolean(navigator.userActivation?.hasBeenActive);
      if (!this.autoplayBlocked || hasActivation) {
        this.tryPlayActive();
      }
    });
    this.tracks[stage] = audio;
    return audio;
  }

  private clearFade(): void {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private safePlay(audio: HTMLAudioElement, stage: AudioStage): void {
    try {
      const result = audio.play();
      if (result && typeof result.then === 'function') {
        void result.then(
          () => {
            this.autoplayBlocked = false;
            this.primedStages.add(stage);
          },
          (err: unknown) => {
            const name = (err as { name?: string } | null)?.name;
            if (name === 'NotAllowedError') {
              this.autoplayBlocked = true;
            }
          },
        );
      } else {
        this.autoplayBlocked = false;
        this.primedStages.add(stage);
      }
    } catch (err: unknown) {
      const name = (err as { name?: string } | null)?.name;
      if (name === 'NotAllowedError') {
        this.autoplayBlocked = true;
      }
    }
  }

  /**
   * Silently pre-unlocks the alternate stage's HTMLAudioElement inside the user's
   * first gesture so Safari/iOS WebKit permits automatic crossfade into Page 2.
   */
  private primeInactiveTrack(activeStage: AudioStage): void {
    if (this.muted || typeof window === 'undefined') return;
    const otherStage: AudioStage = activeStage === 'seed' ? 'bloom' : 'seed';
    if (this.primedStages.has(otherStage)) return;

    const other = this.getOrCreateTrack(otherStage);
    if (!other) return;

    this.primedStages.add(otherStage);
    other.muted = true;
    other.volume = 0;
    try {
      const result = other.play();
      if (result && typeof result.then === 'function') {
        void result.then(
          () => {
            if (this.currentStage !== otherStage) {
              other.pause();
              other.currentTime = 0;
              other.muted = this.muted;
            }
          },
          () => {
            this.primedStages.delete(otherStage);
          },
        );
      }
    } catch {
      this.primedStages.delete(otherStage);
    }
  }

  private startCrossfade(incomingStage: AudioStage): void {
    if (typeof window === 'undefined') return;
    this.clearFade();

    const incoming = this.getOrCreateTrack(incomingStage);
    const outgoingStage: AudioStage = incomingStage === 'seed' ? 'bloom' : 'seed';
    const outgoing = this.tracks[outgoingStage] ?? null;

    if (!incoming) return;

    if (this.muted) {
      incoming.muted = true;
      incoming.volume = 0;
      if (outgoing) {
        outgoing.muted = true;
        if (!outgoing.paused) outgoing.pause();
      }
      return;
    }

    incoming.muted = false;
    if (outgoing) outgoing.muted = false;
    this.safePlay(incoming, incomingStage);

    const startInVol = incoming.volume;
    const startOutVol = outgoing ? outgoing.volume : 0;
    const steps = Math.max(1, Math.round(FADE_DURATION_MS / FADE_STEP_MS));
    let step = 0;

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      incoming.volume = startInVol + (TARGET_BGM_VOLUME - startInVol) * ratio;

      if (outgoing && this.currentStage !== outgoingStage) {
        outgoing.volume = Math.max(0, startOutVol * (1 - ratio));
        if (ratio >= 1 && !outgoing.paused) {
          outgoing.pause();
        }
      }

      if (ratio >= 1) {
        this.clearFade();
      }
    }, FADE_STEP_MS);
  }

  public getCurrentStage(): AudioStage {
    return this.currentStage;
  }

  public isActivePlaying(): boolean {
    if (this.muted) return false;
    const active = this.tracks[this.currentStage];
    return Boolean(active && !active.muted && !active.paused && !active.ended);
  }

  public setStage(stage: AudioStage): void {
    const changed = stage !== this.currentStage;
    this.currentStage = stage;

    if (stage !== 'seed') {
      this.stopHoldCharge();
    }

    if (typeof window === 'undefined') return;
    this.getOrCreateTrack('seed');
    this.getOrCreateTrack('bloom');

    const incoming = this.tracks[stage];
    if (changed || !incoming || incoming.paused || incoming.volume < TARGET_BGM_VOLUME - 0.02) {
      this.startCrossfade(stage);
    }
  }

  public tryPlayActive(): void {
    if (this.muted || typeof window === 'undefined') return;
    const active = this.getOrCreateTrack(this.currentStage);
    if (!active) return;

    const otherStage: AudioStage = this.currentStage === 'seed' ? 'bloom' : 'seed';
    const other = this.tracks[otherStage];
    if (other && this.fadeTimer === null && !other.paused) {
      other.pause();
      other.volume = 0;
    }

    active.muted = false;
    if (active.paused) {
      if (this.fadeTimer === null) {
        active.volume = TARGET_BGM_VOLUME;
      }
      this.safePlay(active, this.currentStage);
    } else if (this.fadeTimer === null && active.volume < TARGET_BGM_VOLUME - 0.02) {
      active.volume = TARGET_BGM_VOLUME;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    (['seed', 'bloom'] as AudioStage[]).forEach((stage) => {
      const el = this.tracks[stage];
      if (!el) return;
      if (muted) {
        el.muted = true;
        if (stage !== this.currentStage && !el.paused) {
          el.pause();
          el.volume = 0;
        }
      } else if (stage === this.currentStage) {
        el.muted = false;
      }
    });
    if (muted) {
      this.clearFade();
      this.stopHoldCharge();
    } else {
      this.tryPlayActive();
    }
  }

  public unlock(): void {
    this.ensureContext();
    this.tryPlayActive();
    this.primeInactiveTrack(this.currentStage);
  }

  /**
   * Soft rising harmonic charge sound while pressing and holding the seed.
   */
  public updateHoldCharge(progress: number, holding: boolean): void {
    if (!holding || this.muted || progress <= 0.005) {
      this.stopHoldCharge();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.chargeOsc || !this.chargeGain || !this.chargeSub) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      sub.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      sub.start();

      this.chargeOsc = osc;
      this.chargeSub = sub;
      this.chargeGain = gain;
    }

    const t = ctx.currentTime;
    const baseFreq = 196 + progress * progress * 340;
    this.chargeOsc.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.chargeSub.frequency.setTargetAtTime(baseFreq * 1.5, t, 0.04);
    this.chargeGain.gain.setTargetAtTime(0.012 + progress * 0.032, t, 0.05);
  }

  public stopHoldCharge(): void {
    if (!this.chargeGain || !this.chargeOsc || !this.chargeSub) return;
    const gain = this.chargeGain;
    const osc = this.chargeOsc;
    const sub = this.chargeSub;
    this.chargeGain = null;
    this.chargeOsc = null;
    this.chargeSub = null;

    if (this.ctx) {
      const t = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0.0001, t, 0.04);
        osc.stop(t + 0.18);
        sub.stop(t + 0.18);
      } catch {
        // Already stopped
      }
    }
  }

  /**
   * Soft tactile bandpass-filtered tick pulses inspired by for-you-zeta-bay seedClick().
   */
  public playSeedTick(progress: number): void {
    const nowMs = performance.now();
    const minInterval = 340 - progress * 220;
    if (nowMs - this.lastTickTime < minInterval) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.lastTickTime = nowMs;

    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600 + Math.random() * 1400 + progress * 1400;
    bp.Q.value = 3;

    const g = ctx.createGain();
    g.gain.value = 0.045 + progress * 0.06;

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(t);
  }

  /**
   * Luminous bloom transition chime when the seed completes.
   */
  public playBloomChime(): void {
    this.stopHoldCharge();
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Warm Fmaj9 shimmer chord
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    const start = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = start + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.04 / (1 + i * 0.14), t + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.95);
    });
  }

  /**
   * Crisp synthesized click / pop sound on Page 2 tap or language cycle.
   */
  public playPop(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseFreq = scale[Math.abs(index) % scale.length];
    const t = ctx.currentTime;

    // Crisp tonal pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t + 0.075);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.055, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);

    // Subtle sparkle click transient
    const len = Math.floor(ctx.sampleRate * 0.012);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const ng = ctx.createGain();
    ng.gain.value = 0.03;
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(t);
  }

  /**
   * Magical Genie lamp swoosh + soft harmonic chime when opening/closing the paper card.
   */
  public playGenieWhoosh(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = opening ? 0.56 : 0.42;

    // Airy bandpass swoosh sweep
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(k * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(opening ? 380 : 1850, t);
    bp.frequency.exponentialRampToValueAtTime(opening ? 1950 : 340, t + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(0.055, t + dur * 0.35);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(t);

    // Soft rising (open) or descending (close) shimmer arpeggio
    const notes = opening ? [392.0, 523.25, 659.25, 783.99] : [783.99, 587.33, 440.0];
    notes.forEach((freq, i) => {
      const nt = t + i * (opening ? 0.075 : 0.055);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, nt);
      gain.gain.setValueAtTime(0.0001, nt);
      gain.gain.exponentialRampToValueAtTime(0.028 / (1 + i * 0.16), nt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, nt + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(nt);
      osc.stop(nt + 0.7);
    });
  }
}

export const audioEngine = new SceneAudioEngine();
