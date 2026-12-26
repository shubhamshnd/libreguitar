import { freqToMidi, getShape, midiToFreq, parseChord, pitchClasses, shapeNotes, transposeChord } from '../music/chords';

/**
 * Chord checking. The app always knows which chord it is waiting for, so this
 * verifies ("is this an Am?") rather than guessing blindly, which is far more
 * reliable on a laptop microphone.
 */

const FFT_SIZE = 16384;
export const WINDOW = 8192;
const LOW = 75, HIGH = 1000;

const cosT = new Float64Array(FFT_SIZE / 2), sinT = new Float64Array(FFT_SIZE / 2), rev = new Uint32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE / 2; i++) { cosT[i] = Math.cos((2 * Math.PI * i) / FFT_SIZE); sinT[i] = Math.sin((2 * Math.PI * i) / FFT_SIZE); }
for (let i = 0, bits = Math.log2(FFT_SIZE); i < FFT_SIZE; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
const hann = new Float64Array(WINDOW).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)));
const re = new Float64Array(FFT_SIZE), im = new Float64Array(FFT_SIZE);

/** In place. The input must already be in bit-reversed order, and any power of two up to FFT_SIZE works. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = FFT_SIZE / size;
    for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
      const a = i + j, b = a + half;
      const tr = re[b] * cosT[k] + im[b] * sinT[k], ti = im[b] * cosT[k] - re[b] * sinT[k];
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}

function spectrum(x: Float32Array): Float64Array {
  re.fill(0); im.fill(0);
  const off = Math.max(0, x.length - WINDOW), len = Math.min(WINDOW, x.length);
  for (let i = 0; i < len; i++) re[rev[i]] = x[off + i] * hann[i];
  fft(re, im);
  const mag = new Float64Array(FFT_SIZE / 2);
  for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}

const norm = (v: Float64Array) => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return v.map((x) => x / s); };
const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < 12; i++) s += a[i] * b[i]; return s; };

/** 12-bin pitch-class profile of the sound, plus how tonal (peaky) it is. */
export function chroma(x: Float32Array, sampleRate: number): { profile: Float64Array; tonal: number; single: boolean } {
  const mag = spectrum(x), hz = sampleRate / FFT_SIZE;
  const lo = Math.floor(LOW / hz), hi = Math.ceil(HIGH / hz);
  let max = 0, total = 0;
  for (let i = lo; i <= hi; i++) { max = Math.max(max, mag[i]); total += mag[i]; }
  const out = new Float64Array(12);
  let peakSum = 0;
  const peaks: { f: number; m: number }[] = [];
  for (let i = lo; i <= hi; i++) {
    const m = mag[i];
    if (m < max * 0.03 || m < mag[i - 1] || m <= mag[i + 1]) continue;
    const a = mag[i - 1], b = mag[i + 1], d = (0.5 * (a - b)) / (a - 2 * m + b || 1);
    const midi = freqToMidi((i + d) * hz), near = Math.round(midi), cents = Math.abs(midi - near);
    // Peaks between two semitones are ambiguous, so they count for less.
    out[((near % 12) + 12) % 12] += Math.sqrt(m) * Math.exp(-((cents / 0.28) ** 2) / 2);
    peakSum += m;
    peaks.push({ f: (i + d) * hz, m });
  }
  // One string's overtones spell a major chord. If every peak is a whole multiple of
  // the lowest one, only one string is sounding.
  const f0 = peaks.find((p) => p.m > max * 0.08)?.f ?? 1;
  const harmonic = peaks.reduce((s, p) => { const r = p.f / f0; return Math.abs(r - Math.round(r)) < 0.03 * Math.max(1, r / 3) ? s + p.m : s; }, 0);
  return { profile: norm(out), tonal: total ? (peakSum * 6) / total : 0, single: harmonic > peakSum * 0.93 };
}

const templates = new Map<string, Float64Array>();

/** The profile we would expect from this fingering, harmonics included. */
function template(chord: string, capo: number): Float64Array | null {
  const shape = getShape(chord);
  if (!shape) return null;
  const key = shape.frets.join() + '@' + capo;
  const hit = templates.get(key);
  if (hit) return hit;
  const v = new Float64Array(12);
  for (const n of shapeNotes(shape, capo)) {
    if (n === null) continue;
    for (let h = 1; h <= 6; h++) {
      const f = midiToFreq(n) * h;
      if (f > HIGH) break;
      v[((Math.round(freqToMidi(f)) % 12) + 12) % 12] += Math.sqrt(0.62 ** (h - 1));
    }
  }
  const t = norm(v);
  templates.set(key, t);
  return t;
}

const RIVALS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].flatMap((r) => [r, r + 'm']);

export interface ChordCheck {
  match: boolean;
  /** 0-1 similarity to the wanted chord. */
  score: number;
  /** What it sounded most like. */
  heard: string;
  /** Pitch classes of the chord that were too quiet to hear, i.e. probably muted. */
  missing: number[];
}

export function checkChord(x: Float32Array, sampleRate: number, want: string, capo = 0): ChordCheck {
  const { profile, tonal, single } = chroma(x, sampleRate);
  const t = template(want, capo);
  const parsed = parseChord(want);
  if (!t || !parsed) return { match: false, score: 0, heard: '', missing: [] };
  const score = dot(profile, t);
  let heard = '', best = 0;
  const wantTriad = pitchClasses(parsed).slice(0, 3).join();
  let rival = 0;
  for (const r of RIVALS) {
    const s = dot(profile, template(r, capo)!);
    if (s > best) { best = s; heard = r; }
    if (pitchClasses(parseChord(r)!).join() !== wantTriad) rival = Math.max(rival, s);
  }
  if (score >= best) heard = want;
  const top = Math.max(...profile);
  const missing = pitchClasses(parsed).slice(0, 4).map((p) => (p + capo) % 12).filter((p) => profile[p] < top * 0.2);
  // Extended chords share most notes with a plain triad, so lean on "are all notes there" instead of beating rivals.
  const margin = parsed.quality === '' || parsed.quality === 'm' ? 0.005 : -0.08;
  const match = !single && tonal > 0.35 && score > 0.8 && score - rival > margin && missing.length === 0;
  return { match, score, heard, missing };
}

export const rms = (x: Float32Array, from = 0) => { let s = 0; for (let i = from; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length - from)); };

/** Loudness of the highs only: the level of the sample-to-sample difference. */
export const brightness = (x: Float32Array, from = 1) => { let s = 0; for (let i = from; i < x.length; i++) s += (x[i] - x[i - 1]) ** 2; return Math.sqrt(s / Math.max(1, x.length - from)); };

/** McLeod pitch method for single strings. Returns null when nothing clear is ringing. */
export function detectPitch(x: Float32Array, sampleRate: number): { freq: number; clarity: number } | null {
  const n = Math.min(4096, x.length), off = x.length - n;
  if (rms(x, off) < 0.002) return null;
  const maxLag = Math.min(n - 1, Math.floor(sampleRate / 60)), minLag = Math.floor(sampleRate / 700);
  const nsdf = new Float64Array(maxLag + 1);
  for (let lag = minLag - 1; lag <= maxLag; lag++) {
    let ac = 0, e = 0;
    for (let i = 0; i < n - lag; i++) { const a = x[off + i], b = x[off + i + lag]; ac += a * b; e += a * a + b * b; }
    nsdf[lag] = e ? (2 * ac) / e : 0;
  }
  let max = 0;
  const peaks: number[] = [];
  for (let l = minLag; l < maxLag; l++) if (nsdf[l] > nsdf[l - 1] && nsdf[l] >= nsdf[l + 1] && nsdf[l] > 0) { peaks.push(l); max = Math.max(max, nsdf[l]); }
  if (max < 0.8) return null;
  const p = peaks.find((l) => nsdf[l] >= max * 0.93)!;
  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1], d = (0.5 * (a - c)) / (a - 2 * b + c || 1);
  return { freq: sampleRate / (p + d), clarity: b };
}

/** Nearest open string and how many cents off it is. */
export function nearestString(freq: number, tuning: number[]): { index: number; cents: number } {
  const m = freqToMidi(freq);
  let index = 0;
  tuning.forEach((t, i) => { if (Math.abs(t - m) < Math.abs(tuning[index] - m)) index = i; });
  return { index, cents: (m - tuning[index]) * 100 };
}

export const soundingName = (chord: string, capo: number) => transposeChord(chord, capo);

/** The sound has moved on from one chord to another, so there must have been a strum even if its attack was missed. */
export const changedTo = (x: Float32Array, sampleRate: number, from: string, to: string, capo = 0) =>
  checkChord(x, sampleRate, to, capo).match && !checkChord(x, sampleRate, from, capo).match;

/**
 * Decides when a new strum happened, as opposed to an old one still ringing.
 * A pick attack makes many pitch bands jump above their own last 100 ms at the same instant. Ringing
 * strings swell and beat too, but slowly and not all together. The treble shows an attack best, but
 * the app's own sounds must not be mistaken for strums. Laptop speakers sit next to the microphone: a
 * recorded click was ten times louder than the guitar, with distortion up to 12 kHz but nothing below
 * 1900 Hz. So for a while after each of its own sounds, the app listens only below 1750 Hz.
 */
/** How long after a click it can still be heard, on top of the speaker's own delay (which is long on wireless ones). */
export const OWN_SOUND_LASTS = 0.25;
export class OnsetDetector {
  /** When the latest strum began, in seconds. */
  last = -1;
  private lastAttack = -1;
  private seenUntil = 0;
  private peak = 0;
  private peakAt = 0;
  constructor(private o = { jump: 0.18, share: 0.2, fade: 1.2, join: 0.18 }) {}

  /** Skip everything up to now, for example the app's own guitar. */
  reset(time: number) { this.seenUntil = time; }

  update(x: Float32Array, sampleRate: number, time: number, gate: number, ownSound: (at: number) => boolean = () => false): number {
    const size = 1024, hop = Math.round(sampleRate * 0.008), back = 10, gap = 2;
    const lo = Math.round((350 * size) / sampleRate), mid = Math.round((1750 * size) / sampleRate) - lo + 1, hi = Math.round((6000 * size) / sampleRate), bins = hi - lo + 1;
    const n = Math.floor((x.length - size) / hop) + 1, spec: Float32Array[] = [];
    for (let k = 0; k < n; k++) {
      const end = x.length - (n - 1 - k) * hop, re = new Float64Array(size), im = new Float64Array(size), m = new Float32Array(bins + 2);
      for (let i = 0; i < size; i++) re[rev[i] / (FFT_SIZE / size)] = x[end - size + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
      fft(re, im);
      for (let b = 0; b < bins; b++) m[b + 1] = (Math.hypot(re[b + lo], im[b + lo]) * 4) / size;
      spec.push(m);
    }
    for (let k = back + gap; k < n; k++) {
      const at = time - ((n - 1 - k) * hop + size / 2) / sampleRate;
      if (at <= this.seenUntil) continue;
      this.seenUntil = at;
      let up = 0, sum = 0;
      const top = ownSound(at) ? mid : bins;
      for (let b = 1; b <= top; b++) {
        let before = 0;
        for (let j = k - gap - back; j <= k - gap; j++) before = Math.max(before, spec[j][b - 1], spec[j][b], spec[j][b + 1]);
        up += Math.max(0, spec[k][b] - before); sum += spec[k][b];
      }
      const strongest = this.peak * Math.exp(-(at - this.peakAt) / this.o.fade);
      const strength = sum > gate * 3 ? Math.min(up / (sum * this.o.jump), up / (strongest * this.o.share || 1e-9)) : 0;
      // Strings hit one after another in a slow strum belong to the same strum, even the fainter ones.
      const sameStrum = at - this.lastAttack <= this.o.join && at - this.last < 0.33;
      if (strength > 1 && !sameStrum) this.last = this.lastAttack = at;
      else if (strength > 0.5 && sameStrum) this.lastAttack = at;
      if (up > strongest) { this.peak = up; this.peakAt = at; }
    }
    return this.last;
  }
}
