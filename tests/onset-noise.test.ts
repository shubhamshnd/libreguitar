import { describe, expect, it } from 'vitest';
import { addClicks, addDrums, CHORDS, onsets, record, rnd } from './strums';

describe('strum detection over the app\'s own sounds', () => {
  it('is not fooled by a loud metronome while a chord rings', async () => {
    const extra: string[] = [];
    for (const c of CHORDS) for (const loud of [0.3, 1, 2]) for (const delay of [0.02, 0.08, 0.3]) { const { x, own } = addClicks(record(c, [{ at: 0.7, gain: 0.3 }], 5), loud, 1.07, delay), f = (await onsets(x, own)).filter((t) => t > 0.6); if (f.length !== 1) extra.push(`${c} ${loud} ${delay}: ${f.map((t) => t.toFixed(2))}`); }
    console.log('metronome wrong', extra.length, extra.slice(0, 6));
    expect(extra).toEqual([]);
  });
  it('still hears every strum over a loud metronome', async () => {
    let heard = 0, total = 0, spurious = 0;
    for (const c of CHORDS) for (const gap of [0.6, 1, 1.07, 2]) for (const loud of [0.3, 1]) {
      const strums = Array.from({ length: 4 }, (_, i) => ({ at: 0.4 + i * gap, gain: 0.3 + rnd() * 0.2 })), { x, own } = addClicks(record(c, strums, 0.6 + 4 * gap), loud), f = (await onsets(x, own)).filter((t) => t > 0.3);
      const ok = strums.filter((s) => f.some((t) => t >= s.at - 0.02 && t < s.at + 0.2)).length;
      heard += ok; total += 4; spurious += f.length - ok;
    }
    console.log(`over the click ${heard}/${total}, spurious ${spurious}`);
    expect(heard / total).toBeGreaterThan(0.97);
    expect(spurious / total).toBeLessThan(0.02);
  });
  it('hears at least one strum in every bar over the beat', async () => {
    let heard = 0, total = 0;
    for (const c of CHORDS) for (let k = 0; k < 3; k++) {
      const strums = Array.from({ length: 6 }, (_, i) => ({ at: 0.4 + i, gain: 0.6 + rnd() * 0.4 })), f = await onsets(addDrums(record(c, strums, 6.6), 0.25, 0.25), () => true);
      heard += strums.filter((s) => f.some((t) => t >= s.at - 0.02 && t < s.at + 0.2)).length; total += 6;
    }
    console.log(`over the beat ${heard}/${total}`);
    expect(heard / total).toBeGreaterThan(0.97);
  });
});
