import { describe, expect, it } from 'vitest';
import { changedTo, WINDOW } from '../src/audio/detect';
import { SONGS } from '../src/data/songs';
import { toEvents } from '../src/music/chart';
import { addDrums, breathe, CHORDS, onsets, record, rnd, SR } from './strums';

describe('strum detection', () => {
  it('counts one strum once, however long it hums', async () => {
    const extra: string[] = [];
    let n = 0;
    for (const c of CHORDS) for (let k = 0; k < 8; k++) { n++; const f = await onsets(record(c, [{ at: 0.4 }], 5)); if (f.length !== 1) extra.push(`${c}: ${f.map((t) => t.toFixed(2))}`); }
    console.log(`hum: ${extra.length} of ${n} wrong`, extra.slice(0, 5));
    expect(extra).toEqual([]);
  });
  it('counts a slow, dragged beginner strum once', async () => {
    const extra: string[] = [];
    for (const c of CHORDS) for (const spread of [0.03, 0.045, 0.06]) { const f = await onsets(record(c, [{ at: 0.4, spread }], 3)); if (f.length !== 1) extra.push(`${c} ${spread}: ${f.map((t) => t.toFixed(2))}`); }
    console.log('dragged wrong', extra);
    expect(extra).toEqual([]);
  });
  it('is not fooled by the drum beat coming out of the speakers', async () => {
    const extra: string[] = [];
    for (const c of CHORDS) for (const gain of [0.1, 0.25, 0.5]) { const f = await onsets(addDrums(record(c, [{ at: 0.45 }], 5), 0.3, gain), () => true); if (f.length !== 1) extra.push(`${c} ${gain}: ${f.map((t) => t.toFixed(2))}`); }
    console.log('drums wrong', extra.length, extra.slice(0, 6));
    expect(extra).toEqual([]);
  });
  it('never takes a humming chord for the next one in a song', async () => {
    const pairs = new Set<string>();
    for (const s of SONGS) toEvents(s).forEach((e, i, all) => { const a = all[i - 1]?.chord; if (a && e.chord && a !== e.chord) pairs.add(`${a}>${e.chord}`); });
    const takes = new Map<string, Float32Array>(), wrong: string[] = [];
    for (const p of pairs) {
      await breathe();
      const [a, b] = p.split('>');
      if (!takes.has(a)) takes.set(a, record(a, [{ at: 0.2 }], 5));
      const x = takes.get(a)!;
      for (let end = SR * 0.5, streak = 0; end <= x.length; end += Math.floor(SR * 0.09)) { streak = changedTo(x.subarray(end - WINDOW, end), SR, a, b) ? streak + 1 : 0; if (streak === 3) { wrong.push(`${p} at ${(end / SR).toFixed(1)}`); break; } }
    }
    console.log(`changes: ${wrong.length} of ${pairs.size} wrong`, wrong);
    expect(pairs.size).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  });
  it('still hears every repeat of the same chord over the ringing one', async () => {
    let heard = 0, total = 0, spurious = 0;
    for (const c of CHORDS) for (const gap of [0.4, 0.6, 1, 2]) for (let k = 0; k < 3; k++) {
      const strums = Array.from({ length: 4 }, (_, i) => ({ at: 0.4 + i * gap, gain: 0.6 + rnd() * 0.4 }));
      const f = await onsets(record(c, strums, 0.4 + 4 * gap));
      const ok = strums.filter((s) => f.some((t) => t >= s.at - 0.02 && t < s.at + 0.2)).length;
      heard += ok; total += 4; spurious += f.length - ok;
    }
    console.log(`repeats heard ${heard}/${total}, spurious ${spurious}`);
    expect(heard / total).toBeGreaterThan(0.97);
    expect(spurious / total).toBeLessThan(0.02);
  });
});
