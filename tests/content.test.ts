import { describe, expect, it } from 'vitest';
import { COURSE, CHORD_ORDER } from '../src/data/course';
import { SONGS } from '../src/data/songs';
import { easiestCapo, parseChart, songChords, songToText, textToSong, toEvents, transposeChart } from '../src/music/chart';
import { applyFingerings, getShape, moveTip, parseChord, pitchClasses, shapeId, shapeNotes, shapesFor, transposeChord } from '../src/music/chords';

const OPEN_CHORDS = ['Em', 'D', 'A', 'E', 'G', 'C', 'Am', 'Dm', 'E7', 'A7', 'D7', 'G7', 'C7', 'B7', 'Em7', 'Am7', 'Cmaj7', 'Asus2', 'Dsus2', 'Cadd9'];

describe('chord shapes', () => {
  it('every shape contains exactly the notes of its chord', () => {
    const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const q = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '7sus4', '5', '6', 'm6', '9', 'add9', 'madd9', 'dim', 'dim7', 'aug', 'm7b5'];
    const bad: string[] = [];
    for (const r of roots) for (const k of q) if (!getShape(r + k)) bad.push(`${r + k}: none`);
    for (const r of roots) for (const k of q) for (const sh of shapesFor(r + k)) {
      const want = pitchClasses(parseChord(r + k)!), have = new Set(shapeNotes(sh).filter((n) => n !== null).map((n) => n! % 12));
      if ([...have].some((n) => !want.includes(n))) bad.push(`${r + k}: wrong note ${sh.frets}`);
      if (want.some((n, i) => i !== 2 && !have.has(n))) bad.push(`${r + k}: missing note ${sh.frets}`);
      const fretted = sh.frets.filter((f) => f > 0);
      if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) bad.push(`${r + k}: stretch ${sh.frets}`);
      sh.frets.forEach((f, i) => { if ((f > 0) !== (sh.fingers[i] > 0)) bad.push(`${r + k}: finger mismatch ${sh.frets} ${sh.fingers}`); });
      // A hand can hold it: each finger on one fret, only a barre covers several strings, and fingers are in fret order.
      const at = [1, 2, 3, 4].map((f) => sh.frets.filter((_, i) => sh.fingers[i] === f)), order = at.flat();
      if (at.some((x) => new Set(x).size > 1)) bad.push(`${r + k}: split finger ${sh.fingers}`);
      if (OPEN_CHORDS.includes(r + k)) {
        if (at.some((x, i) => x.length > 1 && !(i === 0 && sh.barre))) bad.push(`${r + k}: one finger, two strings ${sh.fingers}`);
        if (order.some((f, i) => i > 0 && f < order[i - 1])) bad.push(`${r + k}: crossed fingers ${sh.frets} ${sh.fingers}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('ways to hold a chord', () => {
  it('offers a choice for every chord in the course, each with a name and a reason', () => {
    for (const c of CHORD_ORDER) {
      const all = shapesFor(c);
      expect([c, all.length >= 2]).toEqual([c, true]);
      expect(all.every((s) => s.name && s.why)).toBe(true);
      expect(new Set(all.map(shapeId)).size).toBe(all.length);
    }
  });
  it('uses the chosen fingers everywhere, and falls back when a saved choice is unknown', () => {
    const [ring, index] = shapesFor('Em');
    expect(getShape('Em')).toBe(ring);
    applyFingerings({ Em: shapeId(index) });
    expect(getShape('Em')!.fingers).toEqual([0, 1, 2, 0, 0, 0]);
    applyFingerings({ Em: 'nonsense' });
    expect(getShape('Em')).toBe(ring);
    applyFingerings({});
  });
  it('works out what the fingers do in a change', () => {
    const [d] = shapesFor('D'), [row, middle] = shapesFor('A'), [e] = shapesFor('E'), [c] = shapesFor('C'), [am] = shapesFor('Am');
    expect(moveTip(c, am)).toBe('Leave your index and middle fingers down: they are already in place.');
    expect(moveTip(d, middle)).toBe('Leave your index finger down: it is already in place.');
    expect(moveTip(e, d)).toBe('Slide your index finger along the G string to fret 2.');
    expect(moveTip(d, row)).toMatch(/^Every finger moves|^Leave|^Slide/);
  });
});

describe('course', () => {
  it('gives at least 5 songs per chord, each using that chord and only chords already taught', () => {
    const known: string[] = [];
    for (const u of COURSE) {
      if (!u.chord) continue;
      known.push(u.chord);
      expect([u.chord, u.songs.length >= 5]).toEqual([u.chord, true]);
      for (const id of u.songs) {
        const chords = songChords(SONGS.find((s) => s.id === id)!);
        expect(chords).toContain(u.chord);
        expect(chords.filter((c) => !known.includes(c))).toEqual([]);
      }
    }
    expect(known).toEqual(CHORD_ORDER);
  });
  it('places every song once, with unique ids and clean charts', () => {
    const placed = COURSE.flatMap((u) => u.songs);
    expect([...placed].sort()).toEqual(SONGS.map((s) => s.id).sort());
    expect(new Set(placed).size).toBe(SONGS.length);
    for (const s of SONGS) {
      expect([s.title, parseChart(s.chart, s.beatsPerBar).problems]).toEqual([s.title, []]);
      expect(s.strum.length).toBe(s.beatsPerBar * 2);
    }
  });
  it('only drills chords that have been taught', () => {
    const known: string[] = [];
    for (const u of COURSE) { if (u.chord) known.push(u.chord); for (const l of u.lessons) for (const st of l.steps ?? []) if (st.kind === 'switch') { expect(known).toContain(st.a); expect(known).toContain(st.b); } }
  });
});

describe('song text', () => {
  const ev = (chart: string, b = 4) => toEvents({ chart, beatsPerBar: b }).map((e) => [e.chord, e.start, e.beats]);
  it('reads bars, split bars, repeats and rests', () => {
    expect(ev('| G D | Em | x2')).toEqual([['G', 0, 2], ['D', 2, 2], ['Em', 4, 4], ['G', 8, 2], ['D', 10, 2], ['Em', 12, 4]]);
    expect(ev('| A A E | % |', 3)).toEqual([['A', 0, 2], ['E', 2, 1], ['E', 3, 3]]);
    expect(ev('| NC | G |')).toEqual([[null, 0, 4], ['G', 4, 4]]);
  });
  it('reads chords-over-lyrics and ChordPro as pasted from the web', () => {
    const a = parseChart('[Verse 1]\nG        D/F#\nA line of words here\nEm   C\nI am another line\n\nChorus:\nAm  F', 4);
    expect(a.sections.map((x) => x.name)).toEqual(['Verse 1', 'Chorus']);
    expect(a.sections[0].lines[0].lyric).toBe('A line of words here');
    expect(songChords({ chart: '[G]Some words [Cadd9]go here [Em7]now', beatsPerBar: 4 })).toEqual(['G', 'Cadd9', 'Em7']);
    expect(a.problems).toEqual([]);
  });
  it('skips tab lines and reports chords it does not know', () => {
    const p = parseChart('e|--0--2--|\n| G | Hx | D |', 4);
    expect(p.problems).toHaveLength(1);
    expect(p.sections[0].lines[0].bars).toHaveLength(2);
  });
  it('survives a save and load for every built-in song', () => {
    for (const s of SONGS) { const b = textToSong(songToText(s), s.id); expect({ ...b, custom: undefined }).toEqual({ ...s, custom: undefined }); }
  });
  it('reads a file with no header, and one with nonsense settings', () => {
    expect(songChords(textToSong('G D Em C', 'x'))).toEqual(['G', 'D', 'Em', 'C']);
    const s = textToSong('title: T\nbpm: 9999\nbeats: 0\ncapo: abc\nstrum: ???\n---\nG', 'x');
    expect([s.bpm, s.beatsPerBar, s.capo, s.strum]).toEqual([240, 2, 0, 'D---']);
  });
  it('transposes chords but not words, and finds an easy capo', () => {
    expect(transposeChart('| F#m | A/C# |\nA day in the life', -2)).toBe('| Em | G/B |\nA day in the life');
    expect(transposeChord('Bb', 2)).toBe('C');
    const s = textToSong('F# B C# D#m', 'x');
    const e = easiestCapo(s, CHORD_ORDER);
    expect(e.unknown).toBe(0);
    expect(songChords({ chart: transposeChart(e.chart, e.capo), beatsPerBar: 4 })).toEqual(['F#', 'B', 'C#', 'D#m']);
  });
});
