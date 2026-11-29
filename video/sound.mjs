// Synthesises the soundtrack to a 48 kHz stereo WAV, sample by sample, on the scene's own timeline.
//
//   node video/sound.mjs <out.wav> [duration seconds]
//
// The clock ticks every second and twice a second in the last three; a low pulse climbs under it; every entry that
// lands blips; a riser leads into the last entry; the lock is a boom, a metal clank and a burst of noise; the end card
// gets a soft whoosh and one key click per typed character of the referral code. Seeded noise: the same file every run.
import { writeFileSync } from 'node:fs';

const out = process.argv[2] ?? 'sound.wav';
const DUR = Number(process.argv[3] ?? 19);
const SR = 48000;
const N = Math.round(DUR * SR);
const L = new Float32Array(N), R = new Float32Array(N);

// the scene's timeline (video/scene.html)
const LOCK = 10.0, CARD = 14.8, TYPE_AT = CARD + 1.433 + 0.07, TYPE_STEP = 0.075, CODE_LEN = 8;
const ARRIVALS = [1.2, 3.4, 6.1];
const LAST = 9.6;

let seed = 1234567;
const noise = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed / 4294967296) * 2 - 1; };

function add(t0, len, fn, gain = 1, pan = 0) {
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round((t0 + len) * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = s0; i < s1; i++) {
    const t = (i - Math.round(t0 * SR)) / SR;
    const v = fn(t);
    L[i] += v * gl; R[i] += v * gr;
  }
}
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);

// clock ticks: a short bright click, its pitch creeping up as the deadline nears
function tick(at, strong) {
  const f = 1700 + at * 60;
  add(at, 0.06, t => (sine(f, t) * 0.7 + sine(f * 2.01, t) * 0.3) * Math.exp(-t * 90), strong ? 0.42 : 0.24);
}
for (let s = 0; s < LOCK; s++) tick(s, true);
for (let s = 7.5; s < LOCK; s += 1) tick(s, false);

// a heartbeat that speeds up from 4 s to the lock: lub-dub on a 55 Hz body
for (let t = 4.0, gap = 0.9; t < LOCK - 0.1; t += gap, gap = Math.max(0.42, gap * 0.9)) {
  for (const [off, g] of [[0, 0.55], [0.14, 0.35]]) {
    add(t + off, 0.25, x => sine(52 + 30 * Math.exp(-x * 30), x) * Math.exp(-x * 16) * Math.min(1, x * 400), g);
  }
}

// a drone that thickens towards the lock, then cuts dead at it
add(0, LOCK, t => {
  const swell = 0.25 + 0.75 * Math.pow(t / LOCK, 2);
  return swell * (sine(55, t) * 0.5 + sine(82.4, t) * 0.3 + sine(110 * (1 + 0.002 * t), t) * 0.2) * Math.min(1, t * 4);
}, 0.16);

// entry blips: two rising notes
function blip(at, big) {
  const g = big ? 0.42 : 0.3;
  add(at, 0.09, t => sine(880, t) * Math.exp(-t * 30), g, -0.3);
  add(at + 0.07, 0.16, t => sine(1320, t) * Math.exp(-t * 22), g, 0.3);
  if (big) add(at + 0.14, 0.3, t => sine(1760, t) * Math.exp(-t * 12), g * 0.8);
}
ARRIVALS.forEach(a => blip(a, false));
blip(LAST, true);

// the riser into the last entry: filtered noise that climbs in level and brightness
{
  let lp = 0;
  add(8.2, LAST - 8.2 + 0.05, t => {
    const k = t / (LAST - 8.2);
    const a = 0.05 + 0.5 * k;
    lp += a * (noise() - lp);
    return lp * k * k;
  }, 0.5);
}

// the lock: boom + clank + noise burst
add(LOCK, 1.6, t => sine(46 + 60 * Math.exp(-t * 18), t) * Math.exp(-t * 2.6) * Math.min(1, t * 800), 0.95);
add(LOCK, 0.5, t => (sine(1210, t) * 0.5 + sine(1734, t) * 0.35 + sine(2655, t) * 0.25) * Math.exp(-t * 11), 0.32);
{
  let lp = 0;
  add(LOCK, 0.35, t => { lp += 0.35 * (noise() - lp); return lp * Math.exp(-t * 14); }, 0.7);
}
// a low hum hanging after the lock, fading out before the card
add(LOCK + 0.2, CARD - LOCK + 0.6, t => sine(55, t) * 0.5 * Math.exp(-t * 0.5) * Math.min(1, t * 3), 0.12);

// end card: whoosh as the wash comes in
{
  let lp = 0;
  add(CARD, 1.0, t => {
    const env = Math.sin(Math.PI * Math.min(1, t / 0.9));
    lp += (0.04 + 0.25 * env) * (noise() - lp);
    return lp * env;
  }, 0.55);
}
// a soft chord under the card
add(CARD + 0.2, DUR - CARD - 0.2, t => {
  const env = Math.min(1, t / 0.6) * Math.min(1, (DUR - CARD - 0.2 - t) / 0.8);
  return env * (sine(261.6, t) * 0.4 + sine(329.6, t) * 0.3 + sine(392, t) * 0.3);
}, 0.09);
// key clicks while the code is typed
for (let i = 0; i < CODE_LEN; i++) {
  add(TYPE_AT + i * TYPE_STEP, 0.03, t => noise() * Math.exp(-t * 200), 0.3, i % 2 ? 0.2 : -0.2);
}

// normalise to -1 dBFS and write a 16-bit PCM WAV
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const scale = peak > 0 ? 0.891 / peak : 1;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * scale)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * scale)) * 32767), 46 + i * 4);
}
writeFileSync(out, buf);
console.log(`wrote ${out}: ${DUR}s, peak scaled by ${scale.toFixed(3)}`);
