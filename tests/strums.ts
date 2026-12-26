import { OnsetDetector, OWN_SOUND_LASTS, WINDOW } from '../src/audio/detect';
import { burst, strum } from '../src/audio/synth';
import { getShape, shapeNotes } from '../src/music/chords';

export const SR = 48000;
let seed = 7;
export const breathe = () => new Promise<void>((done) => setImmediate(done));
export const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** A take with strums at the given times. Strings hum, wobble and beat like a real instrument in a room. */
export function record(chord: string, strums: { at: number; gain?: number; spread?: number }[], seconds: number, wobble = 0.5) {
  const out = new Float32Array(SR * seconds), notes = shapeNotes(getShape(chord)!);
  strums.forEach(({ at, gain = 1, spread = 0.012 }, k) => {
    const start = Math.floor(at * SR), stop = Math.floor((strums[k + 1]?.at ?? seconds) * SR), len = (stop - start) / SR + 0.02;
    const mk = (cents: number) => strum(notes, SR, len, { spread, seed: 1 + Math.floor(rnd() * 1e6), brightness: 0.3 + rnd() * 0.5, cents: notes.map(() => cents + rnd() * 6) });
    const a = mk(0), b = mk(9), rate = 2 + rnd() * 5, phase = rnd() * 6;
    for (let i = 0; i < a.length && start + i < out.length; i++) {
      const s = i / SR, body = 1 + wobble * Math.sin(2 * Math.PI * rate * s + phase) * Math.min(1, s * 3);
      out[start + i] += gain * 0.25 * (a[i] + 0.8 * b[i]) * body;
    }
  });
  for (let i = 0; i < out.length; i++) out[i] += (rnd() - 0.5) * 0.002;
  return out;
}
/** Clicks from a laptop's speakers, matched to a real recording: 80 ms late, far louder than the guitar, distorted. */
export function addClicks(x: Float32Array, loud: number, every = 1.07, delay = 0.08) {
  const times: number[] = [];
  for (let at = 0.15, k = 0; at + delay < x.length / SR - 0.1; at += every, k++) {
    times.push(at);
    burst(SR, 0.05, k % 4 ? 2400 : 3200, 0).forEach((v, i) => { const d = Math.tanh(2.5 * v) / 2.5; x[Math.floor((at + delay) * SR) + i] += loud * d; });
  }
  return { x, own: (at: number) => times.some((s) => at > s - 0.03 && at < s + Math.max(0, delay - 0.08) + OWN_SOUND_LASTS) };
}
/** The app's own hats and snare, leaking from the speakers into the microphone. */
export function addDrums(x: Float32Array, every: number, gain: number) {
  for (let at = 0.2, k = 0; at < x.length / SR - 0.2; at += every, k++) {
    const isSnare = k % 4 === 2, s = Math.floor(at * SR);
    burst(SR, isSnare ? 0.16 : 0.05, 0, 1).forEach((v, i) => { x[s + i] += gain * (isSnare ? 0.4 : 0.14) * v; });
    if (k % 2 === 0) burst(SR, 0.05, k % 8 ? 2400 : 3200, 0).forEach((v, i) => { x[s + i] += gain * 0.7 * v; });
  }
  return x;
}
/** Pauses first: work that never lets go of the thread makes the test runner think the worker has died. */
export async function onsets(x: Float32Array, own?: (at: number) => boolean) {
  await breathe();
  const d = new OnsetDetector(), found: number[] = [];
  for (let end = WINDOW; end <= x.length; end += Math.floor(SR * (0.04 + rnd() * 0.02))) {
    const before = d.last;
    if (d.update(x.subarray(end - WINDOW, end), SR, end / SR, 0.004, own) !== before) found.push(d.last);
  }
  return found;
}
export const CHORDS = ['Em', 'D', 'A', 'G', 'C'];

