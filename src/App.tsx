/**
 * Interactive 2-Stage Bouquet & 117-Language "Sorry" Experience
 *
 * Uploaded Session Asset Paths:
 * - Background Image: /assets/aistudio/WhatsApp_Image_2026-12-25_at_3.11.33_AM_79530b50.jpeg
 * - Page 1 Audio:     /assets/aistudio/Sapta_Sagaradaache_Ello_Song_Bgm_8f6cce68.mp3
 * - Page 2 Audio:     /assets/aistudio/Innunu_Bekagide_0c9437a6.mp3
 * - 3D Bouquet Code:  /assets/aistudio/flowers_e1d2fe5b.js  (loaded via index.html)
 * - Shader Core Ref:  /assets/aistudio/main_c916780d.js     (adapted in src/utils/bouquetWebgl.ts)
 *
 * Includes a warm apology letter and original poems inside the interactive paper card.
 */

import { useCallback, useEffect, useState } from 'react';
import { BouquetScene } from './components/BouquetScene.tsx';
import { SeedEntryScreen } from './components/SeedEntryScreen.tsx';
import { audioEngine } from './utils/audioEngine.ts';

type AppStage = 'seed' | 'bloom';

export default function App() {
  const [stage, setStage] = useState<AppStage>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'bloom';
    }
    return 'seed';
  });

  const [muted, setMuted] = useState<boolean>(false);

  useEffect(() => {
    document.body.dataset.state = stage;
    audioEngine.setStage(stage);
  }, [stage]);

  // Keep music ON by default: unlock audio on the very first activation gesture and on tab focus/restore
  useEffect(() => {
    const activationEvents = [
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'touchstart',
      'touchend',
      'click',
      'keydown',
      'keyup',
    ] as const;

    const unlockOnGesture = (event: Event) => {
      const target = event.target as Element | null;
      // Let the music button handle its own click when playback hasn't started yet
      // so tapping "MUSIC ON" starts sound instead of toggling to OFF.
      if (target?.closest?.('[data-music-toggle="true"]')) {
        return;
      }
      if (!audioEngine.isMuted() && !audioEngine.isActivePlaying()) {
        audioEngine.unlock();
      }
    };

    const resumeIfAllowed = () => {
      if (document.visibilityState !== 'hidden' && !audioEngine.isMuted() && !audioEngine.isActivePlaying()) {
        audioEngine.tryPlayActive();
      }
    };

    activationEvents.forEach((evt) => {
      window.addEventListener(evt, unlockOnGesture, { capture: true, passive: true });
    });
    window.addEventListener('pageshow', resumeIfAllowed);
    window.addEventListener('focus', resumeIfAllowed);
    document.addEventListener('visibilitychange', resumeIfAllowed);

    return () => {
      activationEvents.forEach((evt) => {
        window.removeEventListener(evt, unlockOnGesture, { capture: true });
      });
      window.removeEventListener('pageshow', resumeIfAllowed);
      window.removeEventListener('focus', resumeIfAllowed);
      document.removeEventListener('visibilitychange', resumeIfAllowed);
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    // If music defaults ON (!muted) but browser blocked autoplay until this click,
    // unlock and start playing while keeping Music ON.
    if (!muted && !audioEngine.isActivePlaying()) {
      audioEngine.unlock();
      return;
    }
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
    if (!next) {
      audioEngine.unlock();
    }
  }, [muted]);

  const handleBloomComplete = useCallback(() => {
    setStage('bloom');
  }, []);

  const handleBackToSeed = useCallback(() => {
    setStage('seed');
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#07030a]">
      {stage === 'seed' ? (
        <SeedEntryScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onComplete={handleBloomComplete}
        />
      ) : (
        <BouquetScene
          muted={muted}
          onToggleMute={handleToggleMute}
          onBack={handleBackToSeed}
        />
      )}
    </div>
  );
}
