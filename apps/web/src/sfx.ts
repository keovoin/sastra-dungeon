// @ts-nocheck
/* Sastra Dungeon — SFX engine v2. Pure WebAudio oscillators/noise, no audio assets.
   Shared AudioContext created lazily on first user gesture; respects a persisted toggle.
   v2: feedback-delay "space" send bus for depth, layered recipes (sub thumps, click
   transients, shimmer), and new cues: wave, portal, freeze, shield, summon, achieve,
   elite, bossHit, bossdown, defeat. Every cue degrades silently if WebAudio is dead. */
let AC = null, master = null, nbuf = null, dead = false;  /* dead = WebAudio unusable here; never break gameplay */
let spaceIn = null;  /* input of the feedback-delay send bus */
let off = false;
try { off = localStorage.getItem('sd_sfx_off') === '1' } catch (e) {}

const _last: Record<string, number> = {};
function gate(k: string, ms: number) {
  const n = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (_last[k] && n - _last[k] < ms) return false;
  _last[k] = n; return true;
}

function init() {
  if (AC) return !!AC;
  try {
    AC = new (window.AudioContext || (window as any).webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = 0.55;
    master.connect(AC.destination);
    nbuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    /* space bus: lowpassed feedback delay -> master. Subtle room/depth on sends. */
    spaceIn = AC.createGain();
    const dl = AC.createDelay(0.6); dl.delayTime.value = 0.17;
    const fb = AC.createGain(); fb.gain.value = 0.30;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    const wet = AC.createGain(); wet.gain.value = 0.22;
    spaceIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  } catch (e) { AC = null }
  return !!AC;
}
function ready() {
  if (off || dead) return false;
  if (!init()) return false;
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return true;
}
function tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType, delay = 0, send = 0) {
  try {
    const t = AC.currentTime + delay;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    if (send > 0 && spaceIn) { const s = AC.createGain(); s.gain.value = send; g.connect(s); s.connect(spaceIn); }
    o.start(t); o.stop(t + dur + 0.03);
  } catch (e) { dead = true }
}
function noise(dur: number, vol: number, freq: number, type: BiquadFilterType, delay = 0, send = 0, q = 1) {
  try {
    const t = AC.currentTime + delay;
    const s = AC.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
    const g = AC.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master);
    if (send > 0 && spaceIn) { const s2 = AC.createGain(); s2.gain.value = send; g.connect(s2); s2.connect(spaceIn); }
    s.start(t); s.stop(t + dur + 0.03);
  } catch (e) { dead = true }
}
function arp(freqs: number[], step: number, dur: number, vol: number, type: OscillatorType, send = 0) {
  freqs.forEach((f, i) => tone(f, f, dur, vol, type, i * step, send));
}
function thump(f0: number, dur: number, vol: number, delay = 0) {
  /* sub-bass weight: sine pitching down */
  tone(f0, f0 * 0.4, dur, vol, 'sine', delay, 0.3);
}
function clickLayer(vol = 0.05, delay = 0) {
  /* transient bite on top of a body tone */
  noise(0.03, vol, 2600, 'highpass', delay, 0.2);
}

export const sfx = {
  hit() {
    if (!ready() || !gate('hit', 45)) return;
    const f = 190 + Math.random() * 90;
    tone(f, 85, 0.075, 0.10, 'square', 0, 0.25);
    clickLayer(0.05);
    thump(120, 0.09, 0.09);
  },
  crit() {
    if (!ready() || !gate('crit', 60)) return;
    tone(560, 130, 0.13, 0.15, 'square', 0, 0.4);
    noise(0.09, 0.07, 3200, 'highpass', 0, 0.3);
    arp([1568, 2093, 2637], 0.035, 0.09, 0.05, 'sine', 0.5);
    thump(95, 0.12, 0.11);
  },
  hurt() { if (!ready() || !gate('hurt', 150)) return; tone(160, 55, 0.22, 0.20, 'sawtooth', 0, 0.4); noise(0.12, 0.08, 500, 'lowpass', 0, 0.3); thump(80, 0.18, 0.10) },
  dash() { if (!ready() || !gate('dash', 200)) return; noise(0.16, 0.10, 1200, 'bandpass', 0, 0.35, 2) },
  coin() { if (!ready() || !gate('coin', 70)) return; tone(980, 1320, 0.07, 0.07, 'square', 0, 0.4); tone(1470, 1470, 0.06, 0.055, 'square', 0.05, 0.4) },
  xp() { if (!ready() || !gate('xp', 120)) return; tone(620, 800, 0.05, 0.045, 'triangle', 0, 0.3) },
  loot() {
    if (!ready() || !gate('loot', 120)) return;
    tone(520, 780, 0.09, 0.10, 'triangle', 0, 0.4);
    tone(1040, 1560, 0.08, 0.07, 'triangle', 0.07, 0.4);
    arp([2093, 2637], 0.05, 0.08, 0.035, 'sine', 0.5);
  },
  levelup() {
    if (!ready()) return;
    arp([392, 523, 659, 784, 1046], 0.065, 0.13, 0.11, 'square', 0.3);
    arp([196, 261, 329, 392], 0.065, 0.18, 0.05, 'triangle', 0.3);
    noise(0.3, 0.03, 5200, 'highpass', 0.12, 0.5);
  },
  potion() { if (!ready()) return; tone(330, 660, 0.16, 0.10, 'sine', 0, 0.35); tone(660, 880, 0.14, 0.08, 'sine', 0.12, 0.35) },
  ui() { if (!ready() || !gate('ui', 60)) return; tone(700, 900, 0.04, 0.05, 'triangle', 0, 0.2) },
  click() { if (!ready() || !gate('click', 40)) return; tone(440, 330, 0.05, 0.06, 'square') },
  death() {
    if (!ready()) return;
    tone(240, 36, 0.75, 0.20, 'sawtooth', 0, 0.5);
    noise(0.55, 0.12, 340, 'lowpass', 0.04, 0.5);
    thump(70, 0.5, 0.16);
  },
  boss() {
    /* layered roar: detuned saws sliding down + sub + growl noise + rasp */
    if (!ready()) return;
    tone(95, 42, 0.65, 0.20, 'sawtooth', 0, 0.55);
    tone(97, 40, 0.65, 0.14, 'sawtooth', 0.02, 0.55);
    tone(48, 36, 0.85, 0.16, 'square', 0.14, 0.4);
    noise(0.7, 0.09, 220, 'lowpass', 0.08, 0.5);
    noise(0.25, 0.05, 900, 'bandpass', 0.05, 0.4, 3);
  },
  bossHit() {
    if (!ready() || !gate('bhit', 90)) return;
    thump(110, 0.1, 0.10);
    noise(0.05, 0.04, 500, 'lowpass', 0, 0.3);
  },
  bossdown() {
    /* boss death: long collapse then rising triumph motif */
    if (!ready()) return;
    tone(300, 40, 0.9, 0.20, 'sawtooth', 0, 0.6);
    noise(0.8, 0.13, 300, 'lowpass', 0.05, 0.6);
    thump(60, 0.8, 0.18);
    arp([329, 392, 523, 659], 0.11, 0.3, 0.09, 'triangle', 0.4);
  },
  elite() {
    if (!ready() || !gate('elite', 120)) return;
    tone(150, 70, 0.25, 0.14, 'sawtooth', 0, 0.4);
    noise(0.2, 0.06, 400, 'lowpass', 0.02, 0.4);
    thump(85, 0.2, 0.10);
  },
  wave() {
    /* horn swell into a new wave: two saws a fifth apart rising */
    if (!ready()) return;
    tone(98, 147, 0.5, 0.12, 'sawtooth', 0, 0.5);
    tone(147, 220, 0.5, 0.09, 'sawtooth', 0.06, 0.5);
    noise(0.4, 0.03, 700, 'bandpass', 0.1, 0.5, 2);
  },
  portal() {
    /* realm change whoosh: staggered bandpass bursts climbing + sub */
    if (!ready()) return;
    noise(0.2, 0.08, 300, 'bandpass', 0, 0.5, 2);
    noise(0.2, 0.08, 800, 'bandpass', 0.12, 0.5, 2);
    noise(0.25, 0.08, 1600, 'bandpass', 0.24, 0.5, 2);
    thump(60, 0.5, 0.12);
  },
  freeze() {
    /* crystalline lock + shatter */
    if (!ready() || !gate('freeze', 100)) return;
    tone(1318, 1318, 0.12, 0.06, 'sine', 0, 0.5);
    tone(1760, 1760, 0.10, 0.05, 'sine', 0.04, 0.5);
    noise(0.18, 0.07, 5000, 'highpass', 0.06, 0.5);
    noise(0.12, 0.05, 3000, 'bandpass', 0.12, 0.4, 3);
  },
  shield() {
    /* metallic ping on block/parry */
    if (!ready() || !gate('shield', 100)) return;
    tone(880, 660, 0.14, 0.09, 'triangle', 0, 0.5);
    noise(0.06, 0.05, 4200, 'bandpass', 0, 0.4, 4);
    tone(1320, 1320, 0.10, 0.04, 'sine', 0.03, 0.5);
  },
  summon() {
    if (!ready() || !gate('summon', 100)) return;
    noise(0.25, 0.09, 600, 'lowpass', 0, 0.4);
    tone(140, 220, 0.2, 0.08, 'triangle', 0.02, 0.4);
  },
  achieve() {
    /* bright bell arpeggio */
    if (!ready()) return;
    arp([659, 830, 988, 1318], 0.07, 0.22, 0.09, 'sine', 0.5);
    noise(0.25, 0.02, 6000, 'highpass', 0.1, 0.5);
  },
  defeat() {
    /* run-over sting: minor fall */
    if (!ready()) return;
    arp([440, 349, 293, 220], 0.16, 0.4, 0.10, 'triangle', 0.4);
    noise(0.5, 0.05, 250, 'lowpass', 0.1, 0.5);
  },
  win() {
    if (!ready()) return;
    arp([523, 659, 784, 1046, 1318], 0.11, 0.28, 0.14, 'triangle', 0.4);
    arp([261, 329, 392, 523], 0.11, 0.4, 0.07, 'square', 0.3);
    noise(0.5, 0.03, 5600, 'highpass', 0.2, 0.5);
  },
  /* per-archetype skill cast voice: every class casts audibly now */
  skill(role: string = 'Warrior') {
    if (!ready() || !gate('skill', 70)) return;
    switch (role) {
      case 'Warrior':
        noise(0.18, 0.12, 700, 'lowpass', 0, 0.35); tone(180, 70, 0.2, 0.16, 'sawtooth', 0, 0.35); break;
      case 'Ranger':
        noise(0.09, 0.10, 2600, 'bandpass', 0, 0.3, 2); tone(1200, 500, 0.07, 0.07, 'triangle', 0, 0.3); break;
      case 'Mage':
        arp([660, 880, 1320], 0.05, 0.22, 0.09, 'sine', 0.45); noise(0.22, 0.05, 4200, 'highpass', 0, 0.4); break;
      case 'Rogue':
        noise(0.1, 0.11, 3400, 'highpass', 0, 0.3); tone(900, 1400, 0.08, 0.06, 'square', 0, 0.3); break;
      case 'Necromancer':
        tone(220, 110, 0.3, 0.14, 'sine', 0, 0.45); tone(165, 82, 0.34, 0.1, 'triangle', 0.04, 0.45); noise(0.2, 0.05, 500, 'lowpass', 0, 0.4); break;
      case 'Healer':
        arp([784, 988, 1319], 0.06, 0.3, 0.08, 'sine', 0.5); noise(0.3, 0.04, 5200, 'highpass', 0, 0.5); break;
      case 'Summoner':
        tone(140, 70, 0.36, 0.15, 'sawtooth', 0, 0.4); tone(280, 210, 0.28, 0.09, 'square', 0.05, 0.4); break;
      case 'Druid':
        noise(0.26, 0.09, 1100, 'bandpass', 0, 0.4, 2); tone(330, 495, 0.22, 0.09, 'triangle', 0, 0.35); break;
      case 'Demon':
        tone(110, 55, 0.3, 0.16, 'sawtooth', 0, 0.45); noise(0.22, 0.08, 320, 'lowpass', 0, 0.4); break;
      default:
        tone(520, 720, 0.14, 0.09, 'triangle', 0, 0.35);
    }
  },
  ult() {
    if (!ready()) return;
    tone(90, 45, 0.5, 0.2, 'sawtooth', 0, 0.5);
    arp([392, 523, 659, 784], 0.06, 0.26, 0.12, 'square', 0.4);
    noise(0.4, 0.1, 300, 'lowpass', 0.04, 0.5);
    thump(65, 0.4, 0.14);
  },
  /* --- pixelfx-matched cues (same synth vocabulary as above) --- */
  shatter() {
    if (!ready() || !gate('shatter', 120)) return;
    noise(0.2, 0.13, 4200, 'highpass', 0, 0.2, 1.4);
    tone(2600, 700, 0.14, 0.07, 'triangle', 0.01, 0.25);
    tone(1800, 500, 0.1, 0.05, 'square', 0.05, 0.2);
  },
  quake() {
    if (!ready() || !gate('quake', 300)) return;
    thump(44, 0.6, 0.24);
    noise(0.55, 0.1, 160, 'lowpass', 0.02, 0.35);
    thump(58, 0.32, 0.12, 0.16);
  },
  thunder() {
    if (!ready() || !gate('thunder', 350)) return;
    noise(0.09, 0.26, 2400, 'bandpass', 0, 0.3, 1.6);
    tone(120, 42, 0.6, 0.14, 'sine', 0.04, 0.4);
    noise(0.9, 0.07, 260, 'lowpass', 0.12, 0.45);
  },
  poof() {
    if (!ready() || !gate('poof', 90)) return;
    noise(0.16, 0.08, 850, 'lowpass', 0, 0.15);
    tone(480, 170, 0.13, 0.045, 'sine', 0.01, 0.2);
  },
};
export function sfxIsOff() { return off }
export function sfxSetVolume(v: number) {
  /* 0..1 multiplier on the master bus; 0.55 was the original fixed level */
  const want = Math.max(0, Math.min(1, v)) * 0.55;
  try { if (master) master.gain.value = off ? 0 : want; } catch (e) {}
}
export function sfxToggle(): boolean {
  off = !off;
  try { localStorage.setItem('sd_sfx_off', off ? '1' : '0') } catch (e) {}
  if (!off) { init(); if (AC && AC.state === 'suspended') AC.resume().catch(() => {}) }
  return off;
}
/* keep the context alive across gestures (music button already does its own; this is the sfx side) */
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => {
  if (AC && AC.state === 'suspended' && !off) AC.resume().catch(() => {});
}, true));