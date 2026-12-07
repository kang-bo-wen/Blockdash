const music = document.querySelector('#lobbyMusic');
let context;
let effectsBus;
let noiseBuffer;
let musicFilter;
let inRun = false;
let unlocked = false;
let saved;
try { saved = JSON.parse(localStorage.getItem('blockdash-settings')); } catch {}
export const settings = { music: 55, effects: 75, motion: true, ...saved };

export function setRunMusic(value) {
  inRun = value;
  if (!musicFilter) return;
  const now = context.currentTime;
  const cutoff = musicFilter.frequency;
  cutoff.cancelScheduledValues(now);
  cutoff.setTargetAtTime(inRun ? 850 : 20000, now, .18);
}

export function saveSettings() {
  try { localStorage.setItem('blockdash-settings', JSON.stringify(settings)); } catch {}
  music.volume = settings.music / 100;
  if (unlocked && settings.music && music.paused) startMusic().catch(() => {});
}

export async function startMusic() {
  if (!settings.music) {
    unlocked = true;
    return;
  }
  if (!music.paused) return;
  music.volume = settings.music / 100;
  await music.play();
  unlocked = true;
}

export function lobbyPulse(time) {
  // United runs at 125 BPM, with the first beat about .14 seconds into the file.
  const clock = music.paused ? time : music.currentTime - .14;
  const beat = .48;
  return Math.exp(-((clock % beat + beat) % beat) * 13);
}

const sounds = {
  tick: [[0, 330, .075, 'square', .035]],
  go: [[0, 440, .09, 'square', .045], [.08, 880, .17, 'triangle', .065]],
  windup: [[0, 145, .09, 'square', .07, 70]],
  dash: [[0, 112, .21, 'sawtooth', .13, 520], [0, 86, .24, 'sine', .24, 39], [.036, 850, .13, 'square', .07, 210]],
  dashBreak: [[0, 155, .16, 'sawtooth', .13, 36], [.015, 76, .28, 'triangle', .21, 33]],
  pass: [[0, 370, .055, 'triangle', .024]],
  charge: [[0, 440, .10, 'square', .035], [.055, 660, .10, 'triangle', .045], [.11, 880, .16, 'triangle', .044]],
  coin: [[0, 784, .065, 'square', .075], [.043, 1175, .15, 'triangle', .13], [.074, 1568, .14, 'sine', .065]],
  heal: [[0, 349, .18, 'triangle', .12], [.052, 523, .20, 'triangle', .13], [.10, 784, .23, 'triangle', .095], [.145, 1047, .22, 'sine', .06]],
  superCharge: [[0, 440, .13, 'square', .045], [.09, 660, .14, 'square', .05], [.18, 880, .23, 'triangle', .086], [.24, 1320, .18, 'triangle', .05]],
  enemyShot: [[0, 410, .12, 'square', .045, 180]],
  missile: [[0, 90, .22, 'sawtooth', .08, 300]],
  explosion: [[0, 140, .27, 'sawtooth', .16, 37], [.02, 77, .37, 'triangle', .24, 28]],
  hurt: [[0, 180, .16, 'sawtooth', .13, 42], [.012, 87, .21, 'triangle', .19, 35]],
  over: [[0, 392, .12, 'square', .037], [.10, 311, .14, 'square', .035], [.20, 196, .26, 'triangle', .065, 78]]
};
const impacts = {
  dash: [.21, 1400, .17],
  dashBreak: [.20, 2350, .24],
  hurt: [.095, 1950, .22],
  explosion: [.29, 1250, .26]
};

export function unlockEffects() {
  try {
    context ||= new AudioContext();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {}
}

export function unlockMusicFilter() {
  unlockEffects();
  if (!context || musicFilter) return;
  try {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = .65;
    filter.frequency.value = inRun ? 850 : 20000;
    context.createMediaElementSource(music).connect(filter).connect(context.destination);
    musicFilter = filter;
  } catch {}
}

export function playSound(name) {
  if (!settings.effects) return;
  if (!context) unlockEffects();
  if (!context) return;
  if (!effectsBus) {
    effectsBus = context.createDynamicsCompressor();
    effectsBus.threshold.value = -17;
    effectsBus.ratio.value = 5;
    effectsBus.attack.value = .003;
    effectsBus.connect(context.destination);
  }
  const now = context.currentTime;
  const level = settings.effects / 100;
  if (impacts[name]) {
    const [duration, frequency, volume] = impacts[name];
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .3), context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    noise.buffer = noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + duration);
    envelope.gain.setValueAtTime(volume * level, now);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    noise.connect(filter).connect(envelope).connect(effectsBus);
    noise.start(now);
    noise.stop(now + duration);
  }
  for (const [offset, pitch, duration, wave, volume, endPitch] of sounds[name]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + offset;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(pitch, start);
    if (endPitch) oscillator.frequency.exponentialRampToValueAtTime(endPitch, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume * level, start + .007);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(effectsBus);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}
