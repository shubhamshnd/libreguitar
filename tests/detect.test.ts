import { describe, expect, it } from 'vitest';
import { checkChord, detectPitch, nearestString, WINDOW } from '../src/audio/detect';
import { strum, pluck } from '../src/audio/synth';
import { getShape, shapeNotes, TUNING, midiToFreq, applyFingerings, shapeId, shapesFor } from '../src/music/chords';

const SR = 48000;
const COURSE = ['Em', 'D', 'A', 'E', 'G', 'C', 'Am', 'Dm', 'F', 'Bm'];
let seed = 42;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** A slightly out-of-tune, noisy, unevenly strummed take of a chord. */
function take(chord: string, { capo = 0, mute = [] as number[], at = 0.25, noise = 0.004 } = {}) {
  const notes = shapeNotes(getShape(chord)!, capo).map((n, i) => (mute.includes(i) ? null : n));
  const a = strum(notes, SR, 1, {
    brightness: 0.25 + rnd() * 0.6, seed: 1 + Math.floor(rnd() * 1e6), up: rnd() > 0.7,
    cents: notes.map(() => (rnd() - 0.5) * 16), gains: notes.map(() => 0.6 + rnd() * 0.8),
  });
  const end = Math.floor(at * SR) + WINDOW;
  return a.slice(end - WINDOW, end).map((v) => v + (rnd() - 0.5) * noise);
}

describe('chord checking', () => {
  it('accepts the right chord and rejects wrong ones', () => {
    const N = 25;
    let accepted = 0, total = 0, wrong = 0, wrongTotal = 0;
    const misses: Record<string, number> = {}, falses: Record<string, number> = {};
    for (const played of COURSE) for (let i = 0; i < N; i++) {
      const x = take(played, { at: 0.05 + rnd() * 0.5 });
      for (const want of COURSE) {
        const ok = checkChord(x, SR, want).match;
        if (want === played) { total++; if (ok) accepted++; else misses[played] = (misses[played] ?? 0) + 1; }
        else { wrongTotal++; if (ok) { wrong++; const k = `${played} taken for ${want}`; falses[k] = (falses[k] ?? 0) + 1; } }
      }
    }
    console.log('accept', accepted / total, 'false accept', wrong / wrongTotal, misses, falses);
    expect(accepted / total).toBeGreaterThan(0.93);
    expect(wrong / wrongTotal).toBeLessThan(0.01);
  });

  it('recognises every way of holding the course chords, and still rejects the others', () => {
    let ok = 0, total = 0, wrong = 0, wrongTotal = 0;
    const bad: Record<string, number> = {};
    for (const played of COURSE) for (const s of shapesFor(played)) {
      applyFingerings({ [played]: shapeId(s) });
      for (let i = 0; i < 8; i++) {
        const x = strum(shapeNotes(s), SR, 0.6, { seed: 1 + Math.floor(rnd() * 1e6), brightness: 0.3 + rnd() * 0.5, cents: TUNING.map(() => (rnd() - 0.5) * 16), gains: TUNING.map(() => 0.6 + rnd() * 0.8) }).slice(9000, 9000 + WINDOW);
        for (const want of COURSE) {
          const m = checkChord(x, SR, want).match;
          if (want === played) { total++; if (m) ok++; else bad[`${played} ${s.name}`] = (bad[`${played} ${s.name}`] ?? 0) + 1; }
          else { wrongTotal++; if (m) { wrong++; bad[`${played} ${s.name}>${want}`] = (bad[`${played} ${s.name}>${want}`] ?? 0) + 1; } }
        }
      }
    }
    applyFingerings({});
    console.log('other fingerings accept', ok / total, 'false', wrong / wrongTotal, bad);
    expect(ok / total).toBeGreaterThan(0.95);
    expect(wrong / wrongTotal).toBeLessThan(0.01);
  });

  it('copes with a laptop mic: weak bass, room echo, last chord still ringing', () => {
    let ok = 0, total = 0, wrong = 0, wrongTotal = 0;
    const bad: Record<string, number> = {};
    for (const played of COURSE) for (let i = 0; i < 12; i++) {
      const x = strum(shapeNotes(getShape(played)!), SR, 0.7, { seed: 1 + Math.floor(rnd() * 1e6), brightness: 0.3 + rnd() * 0.5, cents: TUNING.map(() => (rnd() - 0.5) * 20), gains: TUNING.map(() => 0.5 + rnd()) });
      const before = COURSE[Math.floor(rnd() * COURSE.length)];
      const old = strum(shapeNotes(getShape(before)!), SR, 1.7);
      const y = x.map((v, j) => v + 0.12 * old[j + SR]);
      for (const [d, g] of [[1200, 0.3], [2900, 0.2], [5300, 0.12]]) for (let j = d; j < y.length; j++) y[j] += y[j - d] * g * 0.6;
      let lp = 0;
      const mic = y.map((v) => { lp += (v - lp) * ((2 * Math.PI * 220) / SR); return (v - lp) * 0.1 + (rnd() - 0.5) * 0.002; });
      const w = mic.slice(12000, 12000 + WINDOW);
      for (const want of COURSE) {
        const m = checkChord(w, SR, want).match;
        if (want === played) { total++; if (m) ok++; else bad[played] = (bad[played] ?? 0) + 1; }
        else { wrongTotal++; if (m) { wrong++; bad[`${played}>${want}`] = (bad[`${played}>${want}`] ?? 0) + 1; } }
      }
    }
    console.log('laptop mic accept', ok / total, 'false', wrong / wrongTotal, bad);
    expect(ok / total).toBeGreaterThan(0.88);
    expect(wrong / wrongTotal).toBeLessThan(0.015);
  });

  it('follows a capo', () => {
    for (const c of ['G', 'Em', 'C', 'D']) {
      expect(checkChord(take(c, { capo: 2 }), SR, c, 2).match).toBe(true);
      expect(checkChord(take(c, { capo: 2 }), SR, c, 0).match).toBe(false);
    }
  });

  it('rejects silence, noise and a single string', () => {
    expect(checkChord(new Float32Array(WINDOW), SR, 'Em').match).toBe(false);
    for (let i = 0; i < 40; i++) {
      const noise = new Float32Array(WINDOW).map(() => (rnd() - 0.5) * 0.4);
      for (const c of COURSE) expect(checkChord(noise, SR, c).match).toBe(false);
    }
    for (const n of TUNING) for (const c of COURSE) expect(checkChord(pluck(n, SR, 0.5).slice(4000, 4000 + WINDOW), SR, c).match).toBe(false);
  });

  it('rejects all six open strings strummed with no chord held', () => {
    const open = strum(TUNING, SR, 1).slice(9000, 9000 + WINDOW);
    for (const c of COURSE) expect([c, checkChord(open, SR, c).match]).toEqual([c, false]);
  });

  it('works at 44.1 kHz too', () => {
    for (const c of COURSE) {
      const x = strum(shapeNotes(getShape(c)!), 44100, 1).slice(9000, 9000 + WINDOW);
      expect([c, checkChord(x, 44100, c).match]).toEqual([c, true]);
    }
  });
});

describe('tuner', () => {
  it('reads every open string within 3 cents', () => {
    for (const off of [-30, -8, 0, 12, 35]) TUNING.forEach((n, i) => {
      const x = pluck(n, SR, 0.6, { cents: off }).slice(6000, 6000 + WINDOW);
      const p = detectPitch(x, SR)!;
      const r = nearestString(p.freq, TUNING);
      expect(r.index).toBe(i);
      expect(Math.abs(r.cents - off)).toBeLessThan(3);
    });
    expect(midiToFreq(69)).toBe(440);
  });

  it('hears any single pluck, on every string, whatever the attack', () => {
    const missed: string[] = [];
    TUNING.forEach((n, s) => { for (let k = 0; k < 40; k++) {
      const x = new Float32Array(SR * 1.2);
      x.set(pluck(n, SR, 1, { seed: 1 + Math.floor(rnd() * 1e6), brightness: 0.2 + rnd() * 0.7 }).map((v) => v * 0.14), SR * 0.2);
      let run = 0, best = 0;
      for (let end = WINDOW; end < x.length && best < 2; end += 2160) { // the app looks every 45 ms and wants two in a row
        const p = detectPitch(x.subarray(end - WINDOW, end), SR);
        const ok = p && Math.abs(((69 + 12 * Math.log2(p.freq / 440) - n + 126) % 12) - 6) < 0.5;
        run = ok ? run + 1 : 0; best = Math.max(best, run);
      }
      if (best < 2) missed.push(`string ${s} take ${k}`);
    } });
    expect(missed).toEqual([]);
  });
});
