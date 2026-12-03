(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

/**
 * Pure Web Audio API procedural sound engine for Mahjong Solitaire.
 * Generates East-Asian pentatonic ambient music and tactile ivory/bamboo SFX
 * with zero external audio files and safe Android visibility lifecycle handling.
 */

const MUSIC_TRACKS = [
  { id: 'lotus', namePt: 'Jardim de Lótus' },
  { id: 'bamboo', namePt: 'Brisa de Bambu' },
  { id: 'moon', namePt: 'Lua Serena' },
];

const TRACK_CONFIGS = {
  lotus: {
    // D major pentatonic: D4, E4, F#4, A4, B4, D5, E5, F#5, A5
    scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0],
    bass: [146.83, 220.0, 196.0], // D3, A3, G3
    padFreqs: [146.83, 220.0],
    stepMs: 760,
    instrument: 'guzheng',
    phrases: [
      [0, 2, 3, 5, 4, 3, 2, null],
      [3, 5, 6, 7, 5, 4, 3, null],
      [2, 3, 5, 3, 1, 2, 0, null],
      [5, 4, 3, 2, 0, 2, 3, null],
    ],
  },
  bamboo: {
    // G major pentatonic: G4, A4, B4, D5, E5, G5, A5
    scale: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0],
    bass: [196.0, 293.66, 246.94], // G3, D4, B3
    padFreqs: [196.0, 293.66],
    stepMs: 680,
    instrument: 'flute-pluck',
    phrases: [
      [0, 1, 2, 4, 3, 2, 1, null],
      [2, 3, 5, 4, 3, 1, 0, null],
      [4, 5, 6, 4, 3, 2, 3, null],
      [1, 2, 4, 2, 1, 0, null, null],
    ],
  },
  moon: {
    // A minor pentatonic: A3, C4, D4, E4, G4, A4, C5, D5, E5
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [110.0, 164.81, 130.81], // A2, E3, C3
    padFreqs: [110.0, 164.81],
    stepMs: 920,
    instrument: 'nocturne',
    phrases: [
      [0, 2, 3, 5, 4, 3, 2, null],
      [5, 6, 7, 5, 3, 2, 0, null],
      [3, 4, 5, 8, 7, 5, 3, null],
      [2, 3, 0, 2, 4, 3, null, null],
    ],
  },
};

const MATCH_CHIME_NOTES = [
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
  1174.66, // D6
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getAudioContextCtor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

/**
 * Create a self-contained procedural Web Audio engine.
 * @param {Partial<{musicEnabled:boolean,sfxEnabled:boolean,musicVolume:number,sfxVolume:number,musicTrack:string}>} [initialSettings]
 */
function createAudioEngine(initialSettings = {}) {
  const settings = {
    musicEnabled: initialSettings.musicEnabled ?? true,
    sfxEnabled: initialSettings.sfxEnabled ?? true,
    musicVolume: clamp(initialSettings.musicVolume ?? 0.42, 0, 1),
    sfxVolume: clamp(initialSettings.sfxVolume ?? 0.72, 0, 1),
    musicTrack: TRACK_CONFIGS[initialSettings.musicTrack]
      ? initialSettings.musicTrack
      : 'lotus',
  };

  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let musicFadeGain = null;
  let musicDryGain = null;
  let musicAmbienceInput = null;
  let sfxGain = null;
  let noiseBuffer = null;

  let unlocked = false;
  let destroyed = false;
  let musicPlaying = false;
  let suspendedByVisibility = false;
  let schedulerTimer = null;
  let padStopTimer = null;
  let padNodes = [];

  let phraseIndex = 0;
  let stepIndex = 0;
  let stepCount = 0;

  function buildNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.25);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function ensureGraph() {
    if (destroyed) return null;
    if (ctx) return ctx;

    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    const now = ctx.currentTime;

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.9, now);
    masterGain.connect(ctx.destination);

    // Music bus: musicFadeGain -> musicGain -> dry + stereo damped feedback delay
    musicFadeGain = ctx.createGain();
    musicFadeGain.gain.setValueAtTime(0, now);

    musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(
      settings.musicEnabled ? settings.musicVolume * 0.65 : 0,
      now
    );

    musicDryGain = ctx.createGain();
    musicDryGain.gain.setValueAtTime(0.82, now);

    musicAmbienceInput = ctx.createGain();
    musicAmbienceInput.gain.setValueAtTime(0.36, now);

    // Stereo damped delay (~0.27s L / ~0.41s R) for warm temple/courtyard space
    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.setValueAtTime(0.27, now);
    delayR.delayTime.setValueAtTime(0.41, now);

    const dampL = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampL.frequency.setValueAtTime(1750, now);

    const dampR = ctx.createBiquadFilter();
    dampR.type = 'lowpass';
    dampR.frequency.setValueAtTime(1550, now);

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.setValueAtTime(0.24, now);
    fbR.gain.setValueAtTime(0.24, now);

    const merger = ctx.createChannelMerger(2);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.55, now);

    musicAmbienceInput.connect(delayL);
    musicAmbienceInput.connect(delayR);

    delayL.connect(dampL);
    dampL.connect(fbL);
    fbL.connect(delayR);
    dampL.connect(merger, 0, 0);

    delayR.connect(dampR);
    dampR.connect(fbR);
    fbR.connect(delayL);
    dampR.connect(merger, 0, 1);

    merger.connect(wetGain);
    wetGain.connect(masterGain);

    musicFadeGain.connect(musicGain);
    musicGain.connect(musicDryGain);
    musicGain.connect(musicAmbienceInput);
    musicDryGain.connect(masterGain);

    // SFX bus
    sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(settings.sfxEnabled ? settings.sfxVolume : 0, now);
    sfxGain.connect(masterGain);

    noiseBuffer = buildNoiseBuffer(ctx);
    return ctx;
  }

  function rampGain(gainNode, targetValue, durationSec) {
    if (!ctx || !gainNode) return;
    const now = ctx.currentTime;
    const param = gainNode.gain;
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(targetValue, now + durationSec);
  }

  function stopSilkPadImmediate() {
    if (padStopTimer) {
      clearTimeout(padStopTimer);
      padStopTimer = null;
    }
    for (const node of padNodes) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped oscillators
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    padNodes = [];
  }

  function startSilkPad(track) {
    if (!ctx || !musicFadeGain) return;
    stopSilkPadImmediate();

    const now = ctx.currentTime;
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.028, now);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(520, now);

    padGain.connect(padFilter);
    padFilter.connect(musicFadeGain);

    // Slow breathing LFO modulating the silk pad filter gently
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.09, now);
    lfoGain.gain.setValueAtTime(140, now);
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start(now);

    const created = [lfo];
    track.padFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(idx === 0 ? -3 : 4, now);
      osc.connect(padGain);
      osc.start(now);
      created.push(osc);
    });

    padNodes = created;
  }

  function playGuzhengPluck(freq, time, velocity = 0.14) {
    if (!ctx || !musicFadeGain) return;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.linearRampToValueAtTime(velocity, time + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, time + 2.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.4, time);
    filter.frequency.setValueAtTime(Math.min(3400, freq * 5.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.35), time + 1.15);

    const fundamental = ctx.createOscillator();
    fundamental.type = 'triangle';
    fundamental.frequency.setValueAtTime(freq, time);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, time);
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.26, time);
    harmonicGain.gain.exponentialRampToValueAtTime(0.02, time + 0.6);

    fundamental.connect(filter);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(musicFadeGain);

    fundamental.start(time);
    harmonic.start(time);
    fundamental.stop(time + 2.5);
    harmonic.stop(time + 2.5);
  }

  function playBambooFlute(freq, time, durationSec = 1.35, velocity = 0.085) {
    if (!ctx || !musicFadeGain) return;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.linearRampToValueAtTime(velocity, time + 0.18);
    noteGain.gain.setValueAtTime(velocity * 0.88, time + durationSec * 0.65);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, time + durationSec);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2600, freq * 3.2), time);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.988, time);
    osc.frequency.linearRampToValueAtTime(freq, time + 0.09);

    // Subtle soft vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(4.8, time);
    vibGain.gain.setValueAtTime(2.8, time);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    // Gentle airy breathiness
    let breath = null;
    if (noiseBuffer) {
      breath = ctx.createBufferSource();
      breath.buffer = noiseBuffer;
      breath.loop = true;
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.setValueAtTime(freq * 2, time);
      breathFilter.Q.setValueAtTime(4, time);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.015, time);
      breath.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(noteGain);
      breath.start(time);
      breath.stop(time + durationSec + 0.05);
    }

    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(musicFadeGain);

    osc.start(time);
    vib.start(time);
    osc.stop(time + durationSec + 0.05);
    vib.stop(time + durationSec + 0.05);
  }

  function scheduleNextMusicStep() {
    if (!musicPlaying || destroyed || !ctx || ctx.state !== 'running') return;

    const track = TRACK_CONFIGS[settings.musicTrack] || TRACK_CONFIGS.lotus;
    const phrase = track.phrases[phraseIndex % track.phrases.length];
    const scaleIdx = phrase[stepIndex % phrase.length];
    const now = ctx.currentTime + 0.04;

    if (scaleIdx !== null && scaleIdx !== undefined) {
      const freq = track.scale[scaleIdx % track.scale.length];

      if (track.instrument === 'flute-pluck') {
        if (stepIndex % 2 === 0) {
          playBambooFlute(freq, now, 1.3, 0.075);
        } else {
          playGuzhengPluck(freq, now, 0.1);
        }
      } else if (track.instrument === 'nocturne') {
        playGuzhengPluck(freq, now, 0.11);
        if (stepIndex === 0 && Math.random() < 0.65) {
          const chimeFreq = track.scale[(scaleIdx + 4) % track.scale.length] * 2;
          playGuzhengPluck(chimeFreq, now + 0.28, 0.035);
        }
      } else {
        // lotus: warm guzheng with occasional gentle grace-note roll
        if (stepIndex === 0 || (stepIndex === 3 && Math.random() < 0.5)) {
          const graceFreq = track.scale[Math.max(0, scaleIdx - 1)];
          playGuzhengPluck(graceFreq, now, 0.065);
          playGuzhengPluck(freq, now + 0.09, 0.13);
        } else {
          playGuzhengPluck(freq, now, 0.125);
        }
      }
    }

    // Gentle bass anchor every 4 steps
    if (stepCount % 4 === 0) {
      const bassFreq = track.bass[Math.floor(stepCount / 4) % track.bass.length];
      playGuzhengPluck(bassFreq, now, 0.085);
    }

    stepIndex += 1;
    stepCount += 1;
    if (stepIndex >= phrase.length) {
      stepIndex = 0;
      phraseIndex = (phraseIndex + 1 + (Math.random() < 0.25 ? 1 : 0)) % track.phrases.length;
    }

    const jitter = (Math.random() - 0.5) * 90;
    schedulerTimer = setTimeout(scheduleNextMusicStep, Math.max(420, track.stepMs + jitter));
  }

  function clearScheduler() {
    if (schedulerTimer) {
      clearTimeout(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function startMusic() {
    if (destroyed || !settings.musicEnabled) return;
    const audioCtx = ensureGraph();
    if (!audioCtx) return;

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    if (padStopTimer) {
      clearTimeout(padStopTimer);
      padStopTimer = null;
    }

    const track = TRACK_CONFIGS[settings.musicTrack] || TRACK_CONFIGS.lotus;
    if (!musicPlaying || padNodes.length === 0) {
      startSilkPad(track);
    }

    musicPlaying = true;
    rampGain(musicGain, settings.musicVolume * 0.65, 0.15);
    rampGain(musicFadeGain, 1.0, 1.5);

    clearScheduler();
    schedulerTimer = setTimeout(scheduleNextMusicStep, 120);
  }

  function stopMusic() {
    musicPlaying = false;
    clearScheduler();
    if (!ctx || !musicFadeGain) return;

    rampGain(musicFadeGain, 0, 0.35);
    if (padStopTimer) clearTimeout(padStopTimer);
    padStopTimer = setTimeout(() => {
      if (!musicPlaying) {
        stopSilkPadImmediate();
      }
    }, 390);
  }

  function handleVisibilityChange() {
    if (destroyed || !ctx || typeof document === 'undefined') return;
    if (document.hidden) {
      if (musicPlaying) {
        suspendedByVisibility = true;
        clearScheduler();
      }
      if (ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    } else {
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (destroyed) return;
          if (suspendedByVisibility && settings.musicEnabled && musicPlaying) {
            clearScheduler();
            schedulerTimer = setTimeout(scheduleNextMusicStep, 180);
          }
          suspendedByVisibility = false;
        }).catch(() => {});
      } else if (suspendedByVisibility && settings.musicEnabled && musicPlaying) {
        suspendedByVisibility = false;
        clearScheduler();
        schedulerTimer = setTimeout(scheduleNextMusicStep, 180);
      }
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  async function unlock() {
    if (destroyed) return false;
    const audioCtx = ensureGraph();
    if (!audioCtx) return false;

    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        return false;
      }
    }

    unlocked = audioCtx.state === 'running';
    if (unlocked && settings.musicEnabled && !musicPlaying) {
      startMusic();
    }
    return unlocked;
  }

  function isUnlocked() {
    return unlocked && Boolean(ctx && ctx.state === 'running');
  }

  function updateSettings(next = {}) {
    if (destroyed) return;

    const prevTrack = settings.musicTrack;
    const prevMusicEnabled = settings.musicEnabled;

    if (typeof next.musicEnabled === 'boolean') {
      settings.musicEnabled = next.musicEnabled;
    }
    if (typeof next.sfxEnabled === 'boolean') {
      settings.sfxEnabled = next.sfxEnabled;
    }
    if (typeof next.musicVolume === 'number' && Number.isFinite(next.musicVolume)) {
      settings.musicVolume = clamp(next.musicVolume, 0, 1);
    }
    if (typeof next.sfxVolume === 'number' && Number.isFinite(next.sfxVolume)) {
      settings.sfxVolume = clamp(next.sfxVolume, 0, 1);
    }
    if (typeof next.musicTrack === 'string' && TRACK_CONFIGS[next.musicTrack]) {
      settings.musicTrack = next.musicTrack;
    }

    if (ctx && sfxGain) {
      rampGain(sfxGain, settings.sfxEnabled ? settings.sfxVolume : 0, 0.06);
    }
    if (ctx && musicGain) {
      rampGain(musicGain, settings.musicEnabled ? settings.musicVolume * 0.65 : 0, 0.2);
    }

    if (!settings.musicEnabled && prevMusicEnabled) {
      stopMusic();
      return;
    }

    if (settings.musicEnabled && (!prevMusicEnabled || !musicPlaying) && unlocked) {
      startMusic();
      return;
    }

    if (settings.musicTrack !== prevTrack && musicPlaying) {
      phraseIndex = 0;
      stepIndex = 0;
      stepCount = 0;
      const track = TRACK_CONFIGS[settings.musicTrack];
      rampGain(musicFadeGain, 0, 0.35);
      clearScheduler();
      setTimeout(() => {
        if (destroyed || !settings.musicEnabled) return;
        startSilkPad(track);
        rampGain(musicFadeGain, 1.0, 1.2);
        musicPlaying = true;
        schedulerTimer = setTimeout(scheduleNextMusicStep, 160);
      }, 370);
    }
  }

  function canPlaySfx() {
    if (destroyed || !settings.sfxEnabled) return false;
    const audioCtx = ensureGraph();
    if (!audioCtx) return false;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return true;
  }

  function triggerIvoryClick(time, pitch = 1050, level = 0.22) {
    if (!ctx || !sfxGain) return;

    // Crisp transient tap
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(pitch * 1.9, time);
      bp.Q.setValueAtTime(2.6, time);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(level * 0.9, time + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0005, time + 0.032);

      src.connect(bp);
      bp.connect(env);
      env.connect(sfxGain);
      src.start(time);
      src.stop(time + 0.04);
    }

    // Resonant bone/ivory body clack
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, time);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.56, time + 0.045);

    const oscEnv = ctx.createGain();
    oscEnv.gain.setValueAtTime(0.001, time);
    oscEnv.gain.linearRampToValueAtTime(level, time + 0.002);
    oscEnv.gain.exponentialRampToValueAtTime(0.0005, time + 0.055);

    osc.connect(oscEnv);
    oscEnv.connect(sfxGain);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  function triggerChime(freq, time, duration = 0.65, level = 0.16) {
    if (!ctx || !sfxGain) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.18, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, time);
    env.gain.linearRampToValueAtTime(level, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0005, time + duration);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(sfxGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.04);
    osc2.stop(time + duration + 0.04);
  }

  function playSelect() {
    if (!canPlaySfx()) return;
    triggerIvoryClick(ctx.currentTime, 1120, 0.2);
  }

  function playMatch(combo = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const clampedCombo = clamp(Math.round(combo), 1, 6);
    const chimeFreq = MATCH_CHIME_NOTES[clampedCombo - 1];

    // Double ivory clack
    triggerIvoryClick(now, 1220, 0.22);
    triggerIvoryClick(now + 0.042, 1380, 0.24);

    // Rising pentatonic chime
    triggerChime(chimeFreq, now + 0.06, 0.72, 0.18);
  }

  function playBlocked() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;

    // Soft low hollow bamboo knock
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);

    osc.connect(env);
    env.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playHint() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    triggerChime(659.25, now, 0.45, 0.14);
    triggerChime(987.77, now + 0.09, 0.65, 0.15);
  }

  function playUndo() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    triggerIvoryClick(now, 880, 0.14);
    triggerChime(392.0, now + 0.03, 0.3, 0.1);
  }

  function playShuffle() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const pitches = [920, 1080, 990, 1210, 1120, 1300, 1040];
    pitches.forEach((pitch, i) => {
      triggerIvoryClick(now + i * 0.045, pitch, 0.14);
    });
  }

  function playVictory() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    // Serene ascending 6-note D major pentatonic arpeggio
    MATCH_CHIME_NOTES.forEach((freq, i) => {
      triggerChime(freq, now + i * 0.11, i === 5 ? 1.5 : 0.85, 0.17);
    });
  }

  function playFlip(count = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const n = clamp(Math.round(count), 1, 3);
    for (let i = 0; i < n; i += 1) {
      const t = now + i * 0.048;
      // Soft satin tile turn: gentle warm pitch glide + light ivory tap
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640 + i * 70, t);
      osc.frequency.exponentialRampToValueAtTime(920 + i * 80, t + 0.055);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0008, t);
      env.gain.linearRampToValueAtTime(0.085, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);

      osc.connect(env);
      env.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.09);

      triggerIvoryClick(t + 0.015, 760 + i * 60, 0.08);
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    musicPlaying = false;
    clearScheduler();
    stopSilkPadImmediate();

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }

    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    masterGain = null;
    musicGain = null;
    musicFadeGain = null;
    musicDryGain = null;
    musicAmbienceInput = null;
    sfxGain = null;
    noiseBuffer = null;
    unlocked = false;
  }

  return {
    unlock,
    isUnlocked,
    updateSettings,
    startMusic,
    stopMusic,
    playSelect,
    playMatch,
    playBlocked,
    playHint,
    playUndo,
    playShuffle,
    playFlip,
    playVictory,
    destroy,
  };
}

  const api = { MUSIC_TRACKS, createAudioEngine };
  Mahjong.audio = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
