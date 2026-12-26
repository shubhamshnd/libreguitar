import { midiToFreq } from '../music/chords';

/** Karplus-Strong plucked string. Pure, so tests and the app share the same guitar. */
export function pluck(midi: number, sampleRate: number, seconds: number, opts: { brightness?: number; seed?: number; cents?: number } = {}): Float32Array {
  const freq = midiToFreq(midi + (opts.cents ?? 0) / 100);
  const bright = opts.brightness ?? 0.5;
  let seed = opts.seed ?? 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const period = sampleRate / freq - 0.5; // the averaging filter adds half a sample
  const n = Math.floor(period), frac = period - n;
  const size = n + 2;
  const buf = new Float32Array(size);
  let lp = 0;
  for (let i = 0; i < size; i++) { lp += (rnd() - lp) * (0.25 + 0.7 * bright); buf[i] = lp; }
  const pick = Math.max(1, Math.floor(n * 0.18)); // pick position comb
  const exc = buf.slice();
  for (let i = 0; i < size; i++) buf[i] = exc[i] - 0.8 * exc[(i + pick) % size];
  const out = new Float32Array(Math.floor(seconds * sampleRate));
  const decay = Math.pow(0.001, 1 / (freq * (midi < 50 ? 5 : 3.2)));
  let w = 0, prev = 0;
  for (let i = 0; i < out.length; i++) {
    const a = buf[(w - n + size * 2) % size], b = buf[(w - n - 1 + size * 2) % size];
    const x = a * (1 - frac) + b * frac;
    const y = decay * 0.5 * (x + prev);
    prev = x;
    buf[w] = y;
    w = (w + 1) % size;
    out[i] = y;
  }
  return out;
}

/** Strum a set of MIDI notes. Null entries are muted strings. */
export function strum(notes: (number | null)[], sampleRate: number, seconds: number, opts: { up?: boolean; spread?: number; brightness?: number; seed?: number; cents?: number[]; gains?: number[] } = {}): Float32Array {
  const out = new Float32Array(Math.floor(seconds * sampleRate));
  const order = notes.map((n, i) => ({ n, i })).filter((x) => x.n !== null);
  if (opts.up) order.reverse();
  order.forEach(({ n, i }, k) => {
    const start = Math.floor(k * (opts.spread ?? 0.012) * sampleRate);
    const v = pluck(n!, sampleRate, seconds - start / sampleRate, { brightness: opts.brightness, seed: (opts.seed ?? 7) + i * 131, cents: opts.cents?.[i] });
    const g = 0.35 * (opts.gains?.[i] ?? 1);
    for (let j = 0; j < v.length && j + start < out.length; j++) out[j + start] += v[j] * g;
  });
  return out;
}

/** Percussion lives well above 2 kHz, where the app does not listen for chords or strums, so it is safe on speakers. */
export function burst(sampleRate: number, seconds: number, tone: number, noise: number): Float32Array {
  const d = new Float32Array(Math.floor(sampleRate * seconds));
  const prev = [0, 0, 0, 0], hp = [0, 0, 0, 0];
  for (let i = 0; i < d.length; i++) {
    let n = Math.random() * 2 - 1;
    for (let k = 0; k < 4; k++) { hp[k] = 0.6 * (hp[k] + n - prev[k]); prev[k] = n; n = hp[k]; }
    // The soft start matters: an abrupt one splashes down into the guitar's range.
    const fadeIn = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, i / (sampleRate * (tone ? 0.008 : 0.004))));
    d[i] = fadeIn * Math.exp((-6 * i) / d.length) * (noise * n * 1.8 + (tone ? Math.sin((2 * Math.PI * tone * i) / sampleRate) * (1 - noise) : 0));
  }
  return d;
}
