/** Chord names, fingerings and the notes they contain. Pure functions, no audio. */

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLATS: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };

/** Open strings, thickest (low E) to thinnest (high E), as MIDI notes. */
export const TUNING = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];

const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], '5': [0, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
  '9': [0, 4, 7, 10, 2], add9: [0, 4, 7, 2], madd9: [0, 3, 7, 2], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], m7b5: [0, 3, 6, 10],
};
const QUALITY_ALIASES: Record<string, string> = {
  maj: '', M: '', min: 'm', '-': 'm', min7: 'm7', '-7': 'm7', M7: 'maj7', sus: 'sus4', '+': 'aug', '7sus': '7sus4', o: 'dim', '°': 'dim', dom7: '7', add2: 'add9',
};

export interface ChordName { root: number; quality: string; bass?: number }

const pcOf = (n: string) => NOTES.indexOf((FLATS[n] ?? n) as (typeof NOTES)[number]);

export function parseChord(raw: string): ChordName | null {
  const m = /^([A-G](?:#|b)?)([^/\s]*)(?:\/([A-G](?:#|b)?))?$/.exec(raw.trim().replace('♯', '#').replace('♭', 'b'));
  if (!m) return null;
  const quality = QUALITY_ALIASES[m[2]] ?? m[2];
  if (!(quality in QUALITIES)) return null;
  return { root: pcOf(m[1]), quality, bass: m[3] ? pcOf(m[3]) : undefined };
}

export const chordToString = (c: ChordName) =>
  NOTES[c.root] + c.quality + (c.bass !== undefined ? '/' + NOTES[c.bass] : '');

export function transposeChord(raw: string, semitones: number): string {
  const c = parseChord(raw);
  if (!c || semitones === 0) return raw;
  const mv = (n: number) => (((n + semitones) % 12) + 12) % 12;
  return chordToString({ root: mv(c.root), quality: c.quality, bass: c.bass === undefined ? undefined : mv(c.bass) });
}

export const pitchClasses = (c: ChordName) => QUALITIES[c.quality].map((i) => (c.root + i) % 12);

/** frets / fingers run low E -> high E. -1 = don't play, 0 = open. */
export interface Shape { frets: number[]; fingers: number[]; barre?: { fret: number; from: number; to: number }; tip?: string }

const s = (frets: string, fingers: string, tip?: string, barre?: Shape['barre']): Shape => ({
  frets: frets.split(' ').map((f) => (f === 'x' ? -1 : Number(f))),
  fingers: fingers.split('').map(Number), tip, barre,
});

/** Beginner-friendly open shapes. Anything missing is generated as a barre chord. */
const OPEN: Record<string, Shape> = {
  Em: s('0 2 2 0 0 0', '023000', 'Only two fingers. Strum all six strings.'),
  D: s('x x 0 2 3 2', '000132', 'Start the strum on the D string, skipping the two thickest.'),
  A: s('x 0 2 2 2 0', '001230', 'Three fingers squeeze into one fret. Angle them so they fit.'),
  E: s('0 2 2 1 0 0', '023100', 'It is an Em with your first finger added on the G string.'),
  G: s('3 2 0 0 0 3', '210003', 'Reach over the neck with curved fingers so the middle strings ring.'),
  C: s('x 3 2 0 1 0', '032010', 'Keep your first finger on its tip so the high E string rings.'),
  Am: s('x 0 2 2 1 0', '002310', 'The same shape as E, moved over one string.'),
  Dm: s('x x 0 2 3 1', '000231', 'Like D, but the high E string moves back to fret 1.'),
  F: s('x x 3 2 1 1', '003211', 'This is the small F. Lay your first finger flat over the two thinnest strings.', { fret: 1, from: 4, to: 5 }),
  Bm: s('x x 4 4 3 2', '003421', 'This is the small Bm: four strings, one finger each, no full barre.'),
  E7: s('0 2 0 1 0 0', '020100'), A7: s('x 0 2 0 2 0', '002030'), D7: s('x x 0 2 1 2', '000213'),
  G7: s('3 2 0 0 0 1', '320001'), C7: s('x 3 2 3 1 0', '032410'), B7: s('x 2 1 2 0 2', '021304'),
  Em7: s('0 2 0 0 0 0', '020000'), Am7: s('x 0 2 0 1 0', '002010'), Dm7: s('x x 0 2 1 1', '000211', undefined, { fret: 1, from: 4, to: 5 }),
  Cmaj7: s('x 3 2 0 0 0', '032000'), Fmaj7: s('x x 3 2 1 0', '003210'), Gmaj7: s('3 2 0 0 0 2', '310002'),
  Amaj7: s('x 0 2 1 2 0', '002130'), Dmaj7: s('x x 0 2 2 2', '000123'), Emaj7: s('0 2 1 1 0 0', '031200'),
  Dsus4: s('x x 0 2 3 3', '000134'), Dsus2: s('x x 0 2 3 0', '000130'), Asus4: s('x 0 2 2 3 0', '001240'),
  Asus2: s('x 0 2 2 0 0', '001200'), Esus4: s('0 2 2 2 0 0', '023400'), A7sus4: s('x 0 2 0 3 0', '002040'),
  Cadd9: s('x 3 2 0 3 0', '021030'), Gsus4: s('3 x 0 0 1 3', '200014'),
  E5: s('0 2 2 x x x', '012000'), A5: s('x 0 2 2 x x', '001200'), D5: s('x x 0 2 3 x', '000120'),
};

const E_SHAPES: Record<string, [number[], string]> = {
  '': [[0, 2, 2, 1, 0, 0], '134211'], m: [[0, 2, 2, 0, 0, 0], '134111'], '7': [[0, 2, 0, 1, 0, 0], '131211'], m7: [[0, 2, 0, 0, 0, 0], '131111'],
  sus4: [[0, 2, 2, 2, 0, 0], '123411'], '7sus4': [[0, 2, 0, 2, 0, 0], '131411'], '5': [[0, 2, 2, -9, -9, -9], '134000'],
};
const A_SHAPES: Record<string, [number[], string]> = {
  '': [[-9, 0, 2, 2, 2, 0], '012341'], m: [[-9, 0, 2, 2, 1, 0], '013421'], '7': [[-9, 0, 2, 0, 2, 0], '013141'], m7: [[-9, 0, 2, 0, 1, 0], '013121'],
  maj7: [[-9, 0, 2, 1, 2, 0], '013241'], sus2: [[-9, 0, 2, 2, 0, 0], '013411'], sus4: [[-9, 0, 2, 2, 3, 0], '012341'], '7sus4': [[-9, 0, 2, 0, 3, 0], '013141'], '5': [[-9, 0, 2, 2, -9, -9], '013400'],
};

/** Every combination of four fretted-or-open strings that spells the chord, easiest first. */
function searchShape(c: ChordName): Shape | null {
  const pcs = pitchClasses(c);
  let best: { cost: number; frets: number[] } | null = null;
  for (let base = 0; base <= 9; base++) {
    const choices = [2, 3, 4, 5].map((str) => {
      const out: number[] = [];
      for (const f of new Set([0, base, base + 1, base + 2, base + 3])) if (pcs.includes((TUNING[str] + f) % 12)) out.push(f);
      return out;
    });
    for (const a of choices[0]) for (const b of choices[1]) for (const d of choices[2]) for (const e of choices[3]) {
      const fr = [a, b, d, e];
      const have = new Set(fr.map((f, i) => (TUNING[i + 2] + f) % 12));
      // The fifth is the note guitarists drop when a chord has more notes than fingers.
      if (pcs.some((p, i) => i !== 2 && !have.has(p)) || (pcs.length <= 4 && have.size < Math.min(pcs.length, 4))) continue;
      const cost = fr.filter((f) => f > 0).length * 2 + Math.max(...fr) + ((TUNING[2] + a) % 12 === c.root ? 0 : 1);
      if (!best || cost < best.cost) best = { cost, frets: fr };
    }
  }
  if (!best) return null;
  let next = 1;
  const fingers = [0, 0, 0, 0, 0, 0];
  best.frets.map((f, i) => ({ f, i })).filter((x) => x.f > 0).sort((x, y) => x.f - y.f || x.i - y.i).forEach((x) => { fingers[x.i + 2] = next++; });
  return { frets: [-1, -1, ...best.frets], fingers };
}

const cache = new Map<string, Shape | null>();

export function getShape(raw: string): Shape | null {
  if (cache.has(raw)) return cache.get(raw)!;
  const c = parseChord(raw);
  let shape: Shape | null = null;
  if (c) {
    // Slash chords use the plain shape: the bass note is a detail beginners can skip.
    shape = OPEN[NOTES[c.root] + c.quality] ?? null;
    if (!shape) {
      const e = E_SHAPES[c.quality], a = A_SHAPES[c.quality];
      const ef = (c.root - 4 + 12) % 12 || 12, af = (c.root - 9 + 12) % 12 || 12;
      const pick = e && (!a || ef <= af) ? { t: e, f: ef, from: 0 } : a ? { t: a, f: af, from: 1 } : null;
      if (pick) {
        const frets = pick.t[0].map((n) => (n < 0 ? -1 : n + pick.f));
        shape = {
          frets, fingers: pick.t[1].split('').map(Number),
          barre: c.quality === '5' ? undefined : { fret: pick.f, from: pick.from, to: 5 },
          tip: c.quality === '5' ? 'Power chord: strum only these strings.' : 'Barre chord: lay your first finger flat across the fret.',
        };
      } else shape = searchShape(c);
    }
  }
  cache.set(raw, shape);
  return shape;
}

/** MIDI notes a shape produces, one per string, null where muted. */
export const shapeNotes = (shape: Shape, capo = 0) =>
  shape.frets.map((f, i) => (f < 0 ? null : TUNING[i] + f + capo));

export const midiToFreq = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const freqToMidi = (f: number) => 69 + 12 * Math.log2(f / 440);
export const noteName = (m: number) => NOTES[((Math.round(m) % 12) + 12) % 12];

const FINGER_NAMES = ['', 'Index', 'Middle', 'Ring', 'Pinky'];

/** "Middle finger: A string, fret 2" for each finger, in finger order. */
export function fingerSteps(shape: Shape): { finger: number; text: string; strings: number[] }[] {
  const out: { finger: number; text: string; strings: number[] }[] = [];
  for (let f = 1; f <= 4; f++) {
    const strings = shape.fingers.flatMap((x, i) => (x === f ? [i] : []));
    if (!strings.length) continue;
    const fret = shape.frets[strings[0]];
    out.push({
      finger: f, strings,
      text: strings.length > 1
        ? `${FINGER_NAMES[f]} finger: lay it flat across fret ${fret}, from the ${STRING_NAMES[strings[0]]} string to the ${STRING_NAMES[strings.at(-1)!]} string`
        : `${FINGER_NAMES[f]} finger: ${STRING_NAMES[strings[0]]} string, fret ${fret}`,
    });
  }
  return out;
}
