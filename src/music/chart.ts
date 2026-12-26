import { getShape, parseChord, transposeChord } from './chords';

/** A song is a few settings plus a plain-text chart. The same text is what gets saved to disk. */
export interface Song {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  beatsPerBar: number;
  /** Fret for a capo that matches the original recording. 0 = none. */
  capo: number;
  /** Eighth-note slots: D down, U up, - rest. */
  strum: string;
  note?: string;
  chart: string;
  custom?: boolean;
}

export interface ChordSpan { chord: string | null; beats: number }
export interface Line { bars: ChordSpan[][]; lyric: string }
export interface Section { name: string; lines: Line[] }
export interface Chart { sections: Section[]; problems: string[] }

export interface ChordEvent { chord: string | null; start: number; beats: number; section: string; lyric: string; bar: number; line: number }

const isRest = (t: string) => /^(n\.?c\.?|r)$/i.test(t);
const isRepeat = (t: string) => t === '%' || t === '.';
const looksLikeChord = (t: string) => parseChord(t) !== null || isRest(t) || isRepeat(t);
const REPEAT = /\s*\(?\s*(?:x\s*(\d+)|(\d+)\s*x)\s*\)?\s*$/i;

type Kind = 'blank' | 'section' | 'chords' | 'inline' | 'lyric' | 'skip';

function classify(line: string): Kind {
  const t = line.trim();
  if (!t) return 'blank';
  if (/^\{.*\}$/.test(t) || /^[eBGDAE]?\|?-{2,}/.test(t) || /^[eBGDAE]\|/.test(t) && /-{2,}/.test(t)) return 'skip';
  const whole = /^\[([^\]]+)\]:?$/.exec(t);
  if (whole) return parseChord(whole[1]) ? 'inline' : 'section';
  if (/^(intro|verse|pre-?chorus|chorus|bridge|outro|solo|interlude|instrumental)\s*\d*\s*:?$/i.test(t)) return 'section';
  const tokens = t.replace(REPEAT, '').split(/[\s|]+/).filter(Boolean);
  if (t.includes('|')) return 'chords';
  if (tokens.length && tokens.every(looksLikeChord)) return 'chords';
  if ([...t.matchAll(/\[([^\]]+)\]/g)].some((m) => parseChord(m[1]))) return 'inline';
  return 'lyric';
}

function toBar(tokens: string[], beatsPerBar: number, prev: string | null, problems: Set<string>): ChordSpan[] {
  const spans: ChordSpan[] = [];
  let last = prev;
  for (const t of tokens) {
    let chord: string | null;
    if (isRepeat(t)) chord = last;
    else if (isRest(t)) chord = null;
    else if (parseChord(t) && getShape(t)) chord = t;
    else { problems.add(`"${t}" is not a chord I know`); continue; }
    last = chord;
    const beats = beatsPerBar / tokens.length;
    const tail = spans.at(-1);
    if (tail && tail.chord === chord) tail.beats += beats; else spans.push({ chord, beats });
  }
  return spans;
}

export function parseChart(text: string, beatsPerBar: number): Chart {
  const sections: Section[] = [];
  const problems = new Set<string>();
  let current: Section | null = null;
  let last: string | null = null;
  const section = () => current ?? (sections.push((current = { name: 'Song', lines: [] })), current);

  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const kind = classify(raw), t = raw.trim();
    if (kind === 'blank' || kind === 'skip') continue;
    if (kind === 'section') {
      sections.push((current = { name: t.replace(/^\[|\]:?$|:$/g, '').trim(), lines: [] }));
      continue;
    }
    if (kind === 'lyric') {
      const line = section().lines.at(-1);
      if (line && !line.lyric) line.lyric = t;
      continue;
    }
    let bars: string[][];
    let lyric = '', times = 1;
    if (kind === 'inline') {
      bars = [...t.matchAll(/\[([^\]]+)\]/g)].map((m) => [m[1].trim()]).filter((b) => looksLikeChord(b[0]));
      lyric = t.replace(/\[[^\]]+\]/g, '').replace(/\s+/g, ' ').trim();
    } else {
      const rep = REPEAT.exec(t);
      if (rep) times = Math.min(16, Math.max(1, Number(rep[1] ?? rep[2])));
      const body = rep ? t.slice(0, rep.index) : t;
      bars = body.includes('|')
        ? body.split('|').map((b) => b.trim().split(/\s+/).filter(Boolean)).filter((b) => b.length)
        : body.split(/\s+/).filter(Boolean).map((c) => [c]);
    }
    const parsed: ChordSpan[][] = [];
    for (const b of bars) {
      const spans = toBar(b, beatsPerBar, last, problems);
      if (spans.length) { parsed.push(spans); last = spans.at(-1)!.chord; }
    }
    for (let i = 0; i < times && parsed.length; i++) section().lines.push({ bars: parsed, lyric: i === 0 ? lyric : '' });
  }
  return { sections: sections.filter((s) => s.lines.length), problems: [...problems] };
}

export function toEvents(song: Pick<Song, 'chart' | 'beatsPerBar'>): ChordEvent[] {
  const out: ChordEvent[] = [];
  let beat = 0, bar = 0, line = 0;
  for (const sec of parseChart(song.chart, song.beatsPerBar).sections) for (const l of sec.lines) {
    for (const b of l.bars) {
      let at = beat;
      for (const sp of b) { out.push({ chord: sp.chord, start: at, beats: sp.beats, section: sec.name, lyric: l.lyric, bar, line }); at += sp.beats; }
      beat += song.beatsPerBar;
      bar++;
    }
    line++;
  }
  return out;
}

export const songChords = (song: Pick<Song, 'chart' | 'beatsPerBar'>): string[] =>
  [...new Set(toEvents(song).flatMap((e) => (e.chord ? [e.chord] : [])))];

export function transposeChart(text: string, semitones: number): string {
  return text.split('\n').map((line) => {
    const k = classify(line);
    if (k === 'chords') return line.replace(/[^\s|]+/g, (t) => transposeChord(t, semitones));
    if (k === 'inline') return line.replace(/\[([^\]]+)\]/g, (_, t) => `[${transposeChord(t, semitones)}]`);
    return line;
  }).join('\n');
}

/** Find the capo position with the easiest shapes. A chord the course will teach is half as bad as one it never does. */
export function easiestCapo(song: Song, known: string[], learnable: string[] = known): { capo: number; chart: string; unknown: number } {
  const cost = (chart: string) => songChords({ chart, beatsPerBar: song.beatsPerBar }).reduce((n, c) => n + (known.includes(c) ? 0 : learnable.includes(c) ? 1 : 2), 0);
  let best = { capo: song.capo, chart: song.chart, unknown: cost(song.chart) };
  for (let c = 0; c <= 7; c++) {
    const chart = transposeChart(song.chart, song.capo - c), unknown = cost(chart);
    if (unknown < best.unknown) best = { capo: c, chart, unknown };
  }
  return best;
}

const clampNum = (v: string, lo: number, hi: number, d: number) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export const cleanStrum = (v: string, beats: number) => {
  const p = v.toUpperCase().replace(/[^DU-]/g, '').slice(0, beats * 2).padEnd(beats * 2, '-');
  return p.includes('D') || p.includes('U') ? p : 'D'.padEnd(beats * 2, '-');
};
export const slug = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'song';

export function songToText(s: Song): string {
  const head = [`title: ${s.title}`, `artist: ${s.artist}`, `bpm: ${s.bpm}`, `beats: ${s.beatsPerBar}`, `capo: ${s.capo}`, `strum: ${s.strum}`];
  if (s.note) head.push(`note: ${s.note.replace(/\n/g, ' ')}`);
  return head.join('\n') + '\n---\n' + s.chart.trim() + '\n';
}

/** Reads our own files, and is forgiving about anything copied from a chord site or a ChordPro file. */
export function textToSong(text: string, id: string): Song {
  const meta: Record<string, string> = {};
  const lines = text.replace(/\r/g, '').split('\n');
  let i = 0;
  for (; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === '---') { i++; break; }
    if (!t) continue;
    const m = /^\{?\s*(title|t|artist|subtitle|st|bpm|tempo|beats|time|capo|strum|note)\s*:\s*(.*?)\s*\}?$/i.exec(t);
    if (!m) break;
    meta[m[1].toLowerCase()] = m[2];
  }
  const beatsPerBar = clampNum(meta.beats ?? meta.time ?? '4', 2, 7, 4);
  return {
    id, custom: true,
    title: meta.title || meta.t || id.replace(/-/g, ' '),
    artist: meta.artist || meta.subtitle || meta.st || '',
    bpm: clampNum(meta.bpm ?? meta.tempo ?? '', 30, 240, 80),
    beatsPerBar,
    capo: clampNum(meta.capo ?? '', 0, 11, 0),
    strum: cleanStrum(meta.strum ?? 'D-D-D-D-', beatsPerBar),
    note: meta.note || undefined,
    chart: lines.slice(i).join('\n').trim(),
  };
}
