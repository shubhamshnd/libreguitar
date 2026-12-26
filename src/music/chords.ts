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
export interface Shape { frets: number[]; fingers: number[]; barre?: { fret: number; from: number; to: number }; tip?: string; name?: string; why?: string }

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

const alt = (name: string, why: string, frets: string, fingers: string, barre?: Shape['barre'], tip?: string): Shape => ({ ...s(frets, fingers, tip, barre), name, why });

/** Other ways to hold the same chord. `first` names the standard shape above, which stays the default. */
const OTHER_WAYS: Record<string, { first: [string, string]; more: Shape[] }> = {
  Em: { first: ['Middle and ring', 'Keeps your index finger free, so E major is one finger away.'], more: [
    alt('Index and middle', 'Handy for changing to D, where the same two fingers lead the way.', '0 2 2 0 0 0', '012000', undefined, 'Only two fingers. Strum all six strings.')] },
  D: { first: ['Index, ring, middle', 'The usual triangle.'], more: [
    alt('Flat index', 'Lay your index finger over three strings and add the ring finger. Good for big hands.', 'x x 0 2 3 2', '000131', { fret: 2, from: 3, to: 5 }, 'Start the strum on the D string, skipping the two thickest.'),
    alt('Middle, pinky, ring', 'Leaves your index finger free. Handy next to barre chords.', 'x x 0 2 3 2', '000243', undefined, 'Start the strum on the D string, skipping the two thickest.')] },
  A: { first: ['In a row', 'Index, middle, ring, side by side.'], more: [
    alt('Index in the middle', 'More room for your fingertips, and your index stays on the G string for D and E.', 'x 0 2 2 2 0', '002130', undefined, 'Tuck your index finger in just behind the other two.'),
    alt('One flat finger', 'Fastest to land. It is fine if the high E string goes quiet.', 'x 0 2 2 2 0', '001110', { fret: 2, from: 2, to: 4 }, 'Lay your index finger flat over three strings.')] },
  E: { first: ['Index, middle, ring', 'The usual shape, and the same as Am one string over.'], more: [
    alt('Middle, ring, pinky', 'Leaves your index finger free. This is the start of barre chords.', '0 2 2 1 0 0', '034200', undefined, 'Strum all six strings.')] },
  G: { first: ['Three fingers', 'Middle, index and ring.'], more: [
    alt('With your pinky', 'For C, your middle and ring fingers just move over one string together.', '3 2 0 0 0 3', '320004', undefined, 'Arch your fingers so the middle strings ring.'),
    alt('Four fingers', 'A fuller sound, and your ring finger can stay down when you change to D.', '3 2 0 0 3 3', '210034', undefined, 'Ring and pinky sit side by side on fret 3.'),
    alt('One finger', 'The easy version: one finger, four strings.', 'x x 0 0 0 3', '000003', undefined, 'Strum only the four thinnest strings.')] },
  C: { first: ['Three fingers', 'The usual staircase.'], more: [
    alt('Two fingers', 'The easy version: only the four thinnest strings.', 'x x 2 0 1 0', '002010', undefined, 'Start the strum on the D string.'),
    alt('Four fingers', 'Adds a deep G, so you can strum all six strings.', '3 3 2 0 1 0', '342010', undefined, 'Strum all six strings.')] },
  Am: { first: ['Middle, ring, index', 'The usual shape, one finger away from C.'], more: [
    alt('Ring, pinky, middle', 'Leaves your index finger free. This is the start of barre chords.', 'x 0 2 2 1 0', '003420', undefined, 'Start the strum on the A string.')] },
  Dm: { first: ['Middle, ring, index', 'The usual shape.'], more: [
    alt('Middle, pinky, index', 'Easier if your ring finger does not like the stretch.', 'x x 0 2 3 1', '000241', undefined, 'Strum only the four thinnest strings.')] },
  F: { first: ['Small F', 'Four strings. Start here.'], more: [
    alt('Five strings', 'Adds the A string for more body.', 'x 3 3 2 1 1', '034211', { fret: 1, from: 4, to: 5 }, 'Lay your index finger flat over the two thinnest strings.'),
    alt('Full barre', 'The big one: index finger across all six strings.', '1 3 3 2 1 1', '134211', { fret: 1, from: 0, to: 5 }, 'Roll your index finger slightly onto its side.')] },
  Bm: { first: ['Small Bm', 'Four strings, one finger each.'], more: [
    alt('Barre', 'Fuller sound: index finger across five strings.', 'x 2 4 4 3 2', '013421', { fret: 2, from: 1, to: 5 }, 'Start the strum on the A string.')] },
  E7: { first: ['Two fingers', 'E with one finger lifted.'], more: [alt('Four fingers', 'E with your pinky added. A brighter sound.', '0 2 2 1 3 0', '023140')] },
  A7: { first: ['Middle and ring', 'A with one finger lifted.'], more: [alt('Index and middle', 'Two neighbouring fingers. Often easier to land.', 'x 0 2 0 2 0', '001020')] },
  Em7: { first: ['Middle finger', 'Em with one finger lifted.'], more: [alt('Index finger', 'Good if you hold Em with index and middle.', '0 2 0 0 0 0', '010000'), alt('Three fingers', 'Em with one finger added on the B string.', '0 2 2 0 3 0', '012030')] },
  Asus2: { first: ['Index and middle', 'Two fingers side by side.'], more: [alt('Middle and ring', 'Am with your index finger lifted.', 'x 0 2 2 0 0', '002300')] },
  Dsus2: { first: ['Index and ring', 'D with one finger lifted.'], more: [alt('Index and middle', 'Good if you like neighbouring fingers.', 'x x 0 2 3 0', '000120')] },
  Cadd9: { first: ['Three fingers', 'A simple open shape.'], more: [alt('Four fingers', 'Pairs with the four-finger G: ring and pinky stay put.', 'x 3 2 0 3 3', '021034')] },
  Cmaj7: { first: ['Ring and middle', 'C with your index finger lifted.'], more: [alt('Middle and index', 'Two stronger fingers.', 'x 3 2 0 0 0', '021000')] },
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

const cache = new Map<string, Shape[]>();

/** Every way we know to hold a chord, the standard one first. Empty for names we can't read. */
export function shapesFor(raw: string): Shape[] {
  const c = parseChord(raw);
  if (!c) return [];
  // Slash chords use the plain shape: the bass note is a detail beginners can skip.
  const key = NOTES[c.root] + c.quality, hit = cache.get(key);
  if (hit) return hit;
  let out: Shape[] = [];
  if (OPEN[key]) {
    const o = OTHER_WAYS[key];
    out = o ? [{ ...OPEN[key], name: o.first[0], why: o.first[1] }, ...o.more] : [OPEN[key]];
  } else {
    const barres = [{ t: E_SHAPES[c.quality], f: (c.root - 4 + 12) % 12 || 12, from: 0, like: 'E' }, { t: A_SHAPES[c.quality], f: (c.root - 9 + 12) % 12 || 12, from: 1, like: 'A' }].filter((x) => x.t).sort((x, y) => x.f - y.f);
    out = barres.filter((x, i) => i === 0 || x.f <= 9).map((x) => ({
      frets: x.t[0].map((n) => (n < 0 ? -1 : n + x.f)), fingers: x.t[1].split('').map(Number),
      barre: c.quality === '5' ? undefined : { fret: x.f, from: x.from, to: 5 },
      tip: c.quality === '5' ? 'Power chord: strum only these strings.' : 'Barre chord: lay your first finger flat across the fret.',
      name: `Fret ${x.f}`, why: `The ${x.like} shape moved up to fret ${x.f}.`,
    }));
    const found = out.length ? null : searchShape(c);
    if (found) out = [found];
  }
  cache.set(key, out);
  return out;
}

/** Identifies a way of holding a chord in saved settings. */
export const shapeId = (s: Shape) => s.frets.map((f) => (f < 0 ? 'x' : f)).join(' ') + ':' + s.fingers.join('');
export const chordKey = (raw: string) => { const c = parseChord(raw); return c ? NOTES[c.root] + c.quality : raw; };

let chosen: Record<string, string> = {};
/** The player's own picks. Everything that shows, plays or checks a chord follows them. */
export const applyFingerings = (picks: Record<string, string>) => { chosen = picks; };

export function getShape(raw: string): Shape | null {
  const all = shapesFor(raw), id = chosen[chordKey(raw)];
  return (id && all.find((s) => shapeId(s) === id)) || all[0] || null;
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

/** What to do with your fingers between two shapes, worked out from how the player holds them. */
export function moveTip(a: Shape, b: Shape): string {
  const at = (s: Shape, f: number) => s.fingers.flatMap((x, i) => (x === f ? [{ i, fret: s.frets[i] }] : []));
  const stay: string[] = [], slide: string[] = [];
  for (let f = 1; f <= 4; f++) {
    const p = at(a, f), q = at(b, f);
    if (p.length !== 1 || q.length !== 1 || p[0].i !== q[0].i) continue;
    if (p[0].fret === q[0].fret) stay.push(FINGER_NAMES[f].toLowerCase());
    else slide.push(`Slide your ${FINGER_NAMES[f].toLowerCase()} finger along the ${STRING_NAMES[p[0].i]} string to fret ${q[0].fret}.`);
  }
  if (stay.length) return `Leave your ${stay.join(' and ')} finger${stay.length > 1 ? 's' : ''} down: ${stay.length > 1 ? 'they are' : 'it is'} already in place.`;
  return slide[0] ?? 'Every finger moves, so lift them together and picture the next shape before you land.';
}
