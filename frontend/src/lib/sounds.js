/** The table's sounds. They are made here, so there are no audio files to load. */

const LIVE = ['STARTING', 'PRE_FLOP_BETTING', 'FLOP_BETTING', 'TURN_BETTING', 'RIVER_BETTING', 'SHOWDOWN'];

/** What there is to hear between two states of useGame, as [name, how many]. */
export function soundsBetween(before, after, username) {
  if (!before?.game || !after?.game) return [];
  if (after.showdown && !before.showdown) return [[after.showdown.winners.some((w) => w.username === username) ? 'win' : 'pot']];
  const [old, now] = [before.game, after.game];
  if (!LIVE.includes(now.status)) return [];
  if (!LIVE.includes(old.status)) return [['cards', 2 * (now.players ?? []).filter((p) => !p.isSittingOut).length]];

  const sounds = [];
  const did = (action) => Object.entries(now.lastActions ?? {}).some(([who, what]) => what === action && old.lastActions?.[who] !== action);
  if (did('FOLD')) sounds.push(['fold']);
  if (now.pot > old.pot) sounds.push([did('ALL_IN') ? 'allIn' : 'chips']);
  else if (did('CHECK')) sounds.push(['check']);
  const cards = (now.communityCards?.length ?? 0) - (old.communityCards?.length ?? 0);
  if (cards > 0) sounds.push(['cards', cards]);
  return sounds;
}

/* ── Instruments: every `at` is in seconds on the context's clock ── */

function envelope(ctx, out, at, length, volume) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}

function tone(ctx, out, at, length, volume, from, to = from) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(ctx, out, at, length, volume));
  osc.start(at);
  osc.stop(at + length);
}

let noise = null; // made once: a fresh one for every chip is slow on a phone
function rustle(ctx, out, at, length, volume, from, to = from) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(ctx, out, at, length, volume));
  source.start(at, Math.random() * 0.25, length);
}

const card = (ctx, out, at) => {
  rustle(ctx, out, at, 0.07, 1.3, 1800, 3600);
  tone(ctx, out, at + 0.045, 0.05, 0.12, 190, 110);
};
// clay on clay: a dull knock with a short ring, never twice the same pitch
const chip = (ctx, out, at, volume = 0.16) => {
  const pitch = 2300 + Math.random() * 700;
  tone(ctx, out, at, 0.06, volume, pitch);
  tone(ctx, out, at, 0.035, volume * 0.6, pitch * 1.52);
  rustle(ctx, out, at, 0.025, volume * 1.5, 3200);
};
const stack = (ctx, out, at, n, gap) => { for (let i = 0; i < n; i++) chip(ctx, out, at + i * gap * (0.8 + Math.random() * 0.4), 0.16 - i * 0.006); };
const bell = (ctx, out, at, pitch, volume = 0.2, length = 0.55) => {
  tone(ctx, out, at, length, volume, pitch);
  tone(ctx, out, at, length * 0.5, volume * 0.25, pitch * 2.01);
};
const knock = (ctx, out, at) => {
  tone(ctx, out, at, 0.09, 0.4, 210, 90);
  rustle(ctx, out, at, 0.03, 0.3, 700);
};

const SOUNDS = {
  cards: (ctx, out, at, n = 1) => { for (let i = 0; i < Math.min(n, 12); i++) card(ctx, out, at + i * 0.09); },
  check: (ctx, out, at) => { knock(ctx, out, at); knock(ctx, out, at + 0.13); },
  chips: (ctx, out, at) => stack(ctx, out, at, 4, 0.045),
  allIn: (ctx, out, at) => { stack(ctx, out, at, 14, 0.035); tone(ctx, out, at, 0.5, 0.35, 120, 60); },
  fold: (ctx, out, at) => rustle(ctx, out, at, 0.2, 1, 2400, 700),
  pot: (ctx, out, at) => stack(ctx, out, at, 9, 0.05),
  win: (ctx, out, at) => { [392, 494, 587, 784].forEach((pitch, i) => bell(ctx, out, at + i * 0.11, pitch, 0.17, 0.8)); stack(ctx, out, at + 0.35, 9, 0.05); },
  turn: (ctx, out, at) => { bell(ctx, out, at, 587); bell(ctx, out, at + 0.13, 880); },
  hurry: (ctx, out, at) => { for (let i = 0; i < 3; i++) bell(ctx, out, at + i * 0.22, 660, 0.15, 0.14); },
};

/* ── Playing ── */

const KEY = 'sound';
let context = null;
let output = null;

export const soundOn = () => localStorage.getItem(KEY) !== 'off';
export const setSound = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');

/** Browsers stay silent until the first tap or key, and phones fall silent again after a call or a locked screen. */
function wake() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    output = context.createDynamicsCompressor(); // many chips at once must not crackle
    output.connect(context.destination);
  }
  if (context.state !== 'running') context.resume();
}
['click', 'keydown'].forEach((type) => window.addEventListener(type, () => { if (soundOn()) wake(); }, true));

export function play(name, n) {
  if (!soundOn() || (document.hidden && name !== 'turn')) return;
  wake();
  if (context?.state === 'running') SOUNDS[name](context, output, context.currentTime + 0.02, n);
}

/** One sound by itself, as samples: for listening to it or measuring it outside the game. */
export function renderSound(name, n, seconds = 1.6, rate = 44100) {
  const offline = new OfflineAudioContext(1, seconds * rate, rate);
  const out = offline.createDynamicsCompressor();
  out.connect(offline.destination);
  SOUNDS[name](offline, out, 0.02, n);
  return offline.startRendering();
}
