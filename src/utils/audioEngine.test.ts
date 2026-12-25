import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

class FakeAudio {
  public src: string;
  public loop = false;
  public preload = '';
  public volume = 0;
  public muted = false;
  public paused = true;
  public ended = false;
  public currentTime = 0;
  public attrs: Record<string, string> = {};
  public listeners: Record<string, Array<() => void>> = {};
  public static instances: FakeAudio[] = [];
  public static nextPlayBehavior: 'allow' | 'block' = 'allow';

  public constructor(src = '') {
    this.src = src;
    FakeAudio.instances.push(this);
  }

  public setAttribute(key: string, value: string): void {
    this.attrs[key] = value;
  }

  public addEventListener(event: string, cb: () => void): void {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(cb);
  }

  public play(): Promise<void> {
    if (FakeAudio.nextPlayBehavior === 'block' && !this.muted) {
      const err = new Error('Autoplay blocked');
      err.name = 'NotAllowedError';
      this.paused = true;
      return Promise.reject(err);
    }
    this.paused = false;
    return Promise.resolve();
  }

  public pause(): void {
    this.paused = true;
  }
}

describe('SceneAudioEngine default-on behavior', () => {
  const originalWindow = globalThis.window;
  const originalAudio = globalThis.Audio;

  beforeEach(() => {
    FakeAudio.instances = [];
    FakeAudio.nextPlayBehavior = 'allow';

    const fakeWin = {
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
    };
    (globalThis as unknown as { window: typeof fakeWin }).window = fakeWin;
    (globalThis as unknown as { Audio: typeof FakeAudio }).Audio = FakeAudio;
  });

  afterEach(() => {
    (globalThis as unknown as { window: typeof originalWindow }).window = originalWindow;
    (globalThis as unknown as { Audio: typeof originalAudio }).Audio = originalAudio;
  });

  it('defaults to unmuted, reports blocked autoplay accurately, and keeps music ON after unlock', async () => {
    const { audioEngine, SEED_TRACK_URL, BLOOM_TRACK_URL } = await import(
      `./audioEngine.ts?test=${Date.now()}`
    );

    assert.equal(audioEngine.isMuted(), false);

    // Simulate browser blocking unmuted autoplay on initial load
    FakeAudio.nextPlayBehavior = 'block';
    audioEngine.setStage('seed');
    await Promise.resolve();

    const seedTrack = FakeAudio.instances.find((a) => a.src === SEED_TRACK_URL);
    const bloomTrack = FakeAudio.instances.find((a) => a.src === BLOOM_TRACK_URL);
    assert.ok(seedTrack, 'seed track created');
    assert.ok(bloomTrack, 'bloom track created');
    assert.equal(seedTrack.muted, false);
    assert.equal(seedTrack.paused, true);
    assert.equal(audioEngine.isActivePlaying(), false);

    // First user gesture arrives: allow playback & unlock
    FakeAudio.nextPlayBehavior = 'allow';
    audioEngine.unlock();
    await Promise.resolve();
    await Promise.resolve();

    assert.equal(audioEngine.isMuted(), false);
    assert.equal(audioEngine.isActivePlaying(), true);
    assert.equal(seedTrack.paused, false);
    assert.equal(bloomTrack.paused, true, 'inactive bloom track should remain paused after priming');

    // Muting mid-fade or on active playback stops active audio cleanly, unmuting resumes
    audioEngine.setMuted(true);
    assert.equal(audioEngine.isMuted(), true);
    assert.equal(audioEngine.isActivePlaying(), false);
    assert.equal(seedTrack.muted, true);

    audioEngine.setMuted(false);
    await Promise.resolve();
    assert.equal(audioEngine.isMuted(), false);
    assert.equal(audioEngine.isActivePlaying(), true);
    assert.equal(seedTrack.muted, false);
  });
});
