// Ironclad Arena: World Fighter — procedural audio. No sound files: every
// sound is synthesized with the Web Audio API. Each stage has its own BGM
// (a step sequencer: bass line, lead arpeggio and hats in a stage scale and
// tempo), and every hit, block, parry, KO and UI action has its own synth
// effect. Audio only starts after a user gesture; screenshots and headless
// runs never need it, so every call is guarded.

const STAGE_MUSIC = {
  temple: { bpm: 96, root: 55, scale: [0, 3, 5, 7, 10], wave: 'sawtooth', lead: 'triangle' },
  dojo: { bpm: 88, root: 49, scale: [0, 2, 4, 7, 9], wave: 'triangle', lead: 'sine' },
  rooftop: { bpm: 112, root: 41.2, scale: [0, 3, 5, 6, 10], wave: 'square', lead: 'sawtooth' },
  bridge: { bpm: 104, root: 46.2, scale: [0, 2, 5, 7, 10], wave: 'sawtooth', lead: 'triangle' },
  beach: { bpm: 120, root: 58.3, scale: [0, 2, 4, 7, 9], wave: 'triangle', lead: 'square' },
  colosseum: { bpm: 128, root: 43.7, scale: [0, 2, 3, 7, 8], wave: 'square', lead: 'sawtooth' },
  sanctum: { bpm: 80, root: 36.7, scale: [0, 1, 3, 6, 8], wave: 'sawtooth', lead: 'sawtooth' },
};

function noteFreq(root, semitones) {
  return root * Math.pow(2, semitones / 12);
}

export function createAudio(settings) {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let step = 0;
  let currentStage = 'temple';
  let enabled = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = settings.muted ? 0 : 0.9;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = settings.bgmVolume * 0.5;
      musicGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = settings.sfxVolume;
      sfxGain.connect(master);
      enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when, dest, slideTo) {
    if (!ctx || !enabled) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, when);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), when + dur);
      gain.gain.setValueAtTime(vol, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    } catch {
      // A failed tone never breaks the game.
    }
  }

  function noise(dur, vol, when, dest, lowpass) {
    if (!ctx || !enabled) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (i * 2654435761 % 4294967296) / 2147483648 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
      let node = src;
      if (lowpass) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass;
        src.connect(filter);
        node = filter;
      }
      node.connect(gain);
      gain.connect(dest);
      src.start(when);
    } catch {
      // A failed noise burst never breaks the game.
    }
  }

  function musicStep() {
    if (!ctx || !enabled || settings.muted) return;
    const cfg = STAGE_MUSIC[currentStage] || STAGE_MUSIC.temple;
    const beat = 60 / cfg.bpm / 2;
    const when = ctx.currentTime + 0.05;
    const bar = Math.floor(step / 16);
    const root = cfg.root * (bar % 4 === 3 ? 1.5 : 1);
    if (step % 4 === 0) tone(noteFreq(root, cfg.scale[0]), beat * 1.8, cfg.wave, 0.32, when, musicGain);
    if (step % 8 === 6) tone(noteFreq(root, cfg.scale[2]), beat * 1.2, cfg.wave, 0.22, when, musicGain);
    if (step % 2 === 0) {
      const idx = (step / 2) % cfg.scale.length;
      tone(noteFreq(root * 4, cfg.scale[idx]), beat * 0.9, cfg.lead, 0.1, when, musicGain);
    }
    if (step % 4 === 2) noise(0.05, 0.08, when, musicGain, 8000);
    step = (step + 1) % 64;
  }

  function startMusic(stageId) {
    if (!ensure()) return;
    currentStage = stageId;
    step = 0;
    stopMusic();
    const cfg = STAGE_MUSIC[stageId] || STAGE_MUSIC.temple;
    const interval = (60 / cfg.bpm / 2) * 1000;
    musicTimer = window.setInterval(musicStep, interval);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function sfx(name, power) {
    if (!ensure() || settings.muted) return;
    const now = ctx.currentTime;
    const p = power === undefined ? 1 : power;
    if (name === 'hit') {
      tone(180, 0.08, 'square', 0.25 * p, now, sfxGain, 60);
      noise(0.06, 0.2 * p, now, sfxGain, 2500);
    } else if (name === 'heavy') {
      tone(120, 0.14, 'square', 0.32 * p, now, sfxGain, 40);
      noise(0.12, 0.28 * p, now, sfxGain, 1200);
    } else if (name === 'block') {
      tone(420, 0.05, 'square', 0.12, now, sfxGain);
    } else if (name === 'parry') {
      tone(880, 0.1, 'sine', 0.22, now, sfxGain);
      tone(1320, 0.16, 'sine', 0.18, now + 0.06, sfxGain);
    } else if (name === 'ko') {
      tone(90, 0.5, 'sawtooth', 0.35, now, sfxGain, 30);
      noise(0.4, 0.3, now, sfxGain, 900);
    } else if (name === 'jump') {
      tone(300, 0.08, 'sine', 0.1, now, sfxGain, 520);
    } else if (name === 'ui') {
      tone(660, 0.05, 'sine', 0.14, now, sfxGain);
    } else if (name === 'select') {
      tone(520, 0.06, 'sine', 0.16, now, sfxGain);
      tone(780, 0.08, 'sine', 0.16, now + 0.05, sfxGain);
    } else if (name === 'rage') {
      tone(55, 0.6, 'sawtooth', 0.3, now, sfxGain, 220);
      noise(0.5, 0.15, now, sfxGain, 600);
    } else if (name === 'round') {
      tone(440, 0.12, 'square', 0.16, now, sfxGain);
      tone(660, 0.2, 'square', 0.16, now + 0.12, sfxGain);
    }
  }

  function setMuted(muted) {
    settings.muted = muted;
    if (master && ctx) master.gain.value = muted ? 0 : 0.9;
    if (muted) stopMusic();
  }

  function setVolumes() {
    if (!ctx) return;
    if (musicGain) musicGain.gain.value = settings.bgmVolume * 0.5;
    if (sfxGain) sfxGain.gain.value = settings.sfxVolume;
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') {
      try {
        ctx.resume();
      } catch {
        // Resume failures are silent.
      }
    }
  }

  return { ensure, unlock, startMusic, stopMusic, sfx, setMuted, setVolumes };
}
