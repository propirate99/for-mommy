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
 * Strictly zero letters, envelopes, poems, or extra UI clutter.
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

  // Retry audio playback on the first user interaction to satisfy autoplay policies
  useEffect(() => {
    const unlockOnGesture = () => {
      if (!audioEngine.isMuted() && !audioEngine.isActivePlaying()) {
        audioEngine.unlock();
      }
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      if (!next) {
        audioEngine.unlock();
      }
      return next;
    });
  }, []);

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
