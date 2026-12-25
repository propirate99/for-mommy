import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SORRY_LANGUAGES } from '../data/sorryLanguages.ts';
import {
  UPLOADED_AUDIO_BLOOM,
  UPLOADED_AUDIO_SEED,
  UPLOADED_BG_IMAGE,
  UPLOADED_FLOWERS_SCRIPT,
} from './assets.ts';
import {
  computeHoldProgress,
  easeInOutCubic,
  filterLanguages,
  mapLuminanceToMosaic,
} from './apologyLogic.ts';

describe('117 Sorry languages completeness', () => {
  it('contains exactly 117 unique sequential languages with non-empty native text', () => {
    assert.equal(SORRY_LANGUAGES.length, 117);
    const ids = new Set(SORRY_LANGUAGES.map((l) => l.id));
    assert.equal(ids.size, 117);
    for (let i = 0; i < 117; i++) {
      assert.equal(SORRY_LANGUAGES[i].id, i + 1);
      assert.ok(SORRY_LANGUAGES[i].text.trim().length > 0, `Empty text at #${i + 1}`);
    }
    assert.equal(SORRY_LANGUAGES[0].lang, 'English');
    assert.equal(SORRY_LANGUAGES[1].lang, 'Kannada');
    assert.equal(SORRY_LANGUAGES[116].lang, 'Quechua');
  });

  it('filters South Indian languages cleanly', () => {
    const south = filterLanguages(SORRY_LANGUAGES, '', 'South Indian');
    assert.equal(south.length, 5);
    assert.deepEqual(
      south.map((x) => x.lang),
      ['Kannada', 'Tamil', 'Telugu', 'Malayalam', 'Tulu'],
    );
  });
});

describe('Uploaded asset wiring', () => {
  it('references exact local uploaded asset paths', () => {
    assert.equal(UPLOADED_BG_IMAGE, '/assets/aistudio/WhatsApp_Image_2026-12-25_at_3.11.33_AM_79530b50.jpeg');
    assert.equal(UPLOADED_AUDIO_SEED, '/assets/aistudio/Sapta_Sagaradaache_Ello_Song_Bgm_8f6cce68.mp3');
    assert.equal(UPLOADED_AUDIO_BLOOM, '/assets/aistudio/Innunu_Bekagide_0c9437a6.mp3');
    assert.equal(UPLOADED_FLOWERS_SCRIPT, '/assets/aistudio/flowers_e1d2fe5b.js');
  });
});

describe('computeHoldProgress & easing', () => {
  it('fills monotonically when holding, clamps dt spikes, and clamps progress at 1', () => {
    let p = 0;
    for (let i = 0; i < 25; i++) {
      p = computeHoldProgress(p, true, 50, 2500);
    }
    assert.ok(Math.abs(p - 0.5) < 0.001);
    const afterSpike = computeHoldProgress(0, true, 1300, 2500);
    assert.ok(Math.abs(afterSpike - 100 / 2500) < 0.0001);
    assert.equal(computeHoldProgress(0.99, true, 100, 2500), 1);
  });

  it('resets smoothly when released early and clamps at 0', () => {
    const decayed = computeHoldProgress(0.5, false, 100, 2500, 2.0);
    assert.ok(decayed < 0.5 && decayed > 0);
    assert.equal(computeHoldProgress(0.01, false, 100, 2500, 2.0), 0);
  });

  it('eases smoothly at boundaries', () => {
    assert.equal(easeInOutCubic(0), 0);
    assert.equal(easeInOutCubic(0.5), 0.5);
    assert.equal(easeInOutCubic(1), 1);
  });
});

describe('mapLuminanceToMosaic', () => {
  it('uses a generic dedication instead of a personal name by default', () => {
    const { char, isNameRow } = mapLuminanceToMosaic(255, 255, 255, 1, 1, 0, 0);
    assert.equal(isNameRow, true);
    assert.equal(char, 'M');
  });
});
