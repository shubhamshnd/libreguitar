import { describe, expect, it } from 'vitest';
import { COURSE, CHORD_ORDER } from '../src/data/course';
import { SONGS } from '../src/data/songs';
import { easiestCapo, parseChart, songChords, songToText, textToSong, toEvents, transposeChart } from '../src/music/chart';
import { getShape, parseChord, pitchClasses, shapeNotes, transposeChord } from '../src/music/chords';

describe('chord shapes', () => {
  it('every shape contains exactly the notes of its chord', () => {
    const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const q = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '7sus4', '5', '6', 'm6', '9', 'add9', 'madd9', 'dim', 'dim7', 'aug', 'm7b5'];
    const bad: string[] = [];
    for (const r of roots) for (const k of q) {
      const sh = getShape(r + k);
      if (!sh) { bad.push(`${r + k}: none`); continue; }
      const want = pitchClasses(parseChord(r + k)!), have = new Set(shapeNotes(sh).filter((n) => n !== null).map((n) => n! % 12));
      if ([...have].some((n) => !want.includes(n))) bad.push(`${r + k}: wrong note ${sh.frets}`);
      if (want.some((n, i) => i !== 2 && !have.has(n))) bad.push(`${r + k}: missing note ${sh.frets}`);
      const fretted = sh.frets.filter((f) => f > 0);
      if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) bad.push(`${r + k}: stretch ${sh.frets}`);
      sh.frets.forEach((f, i) => { if ((f > 0) !== (sh.fingers[i] > 0)) bad.push(`${r + k}: finger mismatch ${sh.frets} ${sh.fingers}`); });
    }
    expect(bad).toEqual([]);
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
