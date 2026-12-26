import { useEffect, useRef, useState } from 'react';
import { getShape, shapeNotes, TUNING, STRING_NAMES } from '../music/chords';
import { addPractice, bridge, getState } from '../store';
import { brightness, rms, WINDOW } from './detect';
import { strum } from './synth';

export interface Frame { samples: Float32Array; sampleRate: number; level: number; loud: boolean; time: number; lastOnset: number }
export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'missing';

let ctx: AudioContext | null = null;
export function audio(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

class Mic {
  state: MicState = 'off';
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private timer = 0;
  private users = 0;
  private samples = new Float32Array(WINDOW);
  private history: number[] = [];
  private lastOnset = -1;
  private mutedUntil = 0;
  private lastLoud = -99;
  private practised = 0;
  private frames = new Set<(f: Frame) => void>();
  private watchers = new Set<() => void>();

  watch(f: () => void) { this.watchers.add(f); return () => { this.watchers.delete(f); }; }
  private setState(s: MicState) { this.state = s; this.watchers.forEach((f) => f()); }

  /** Listening only happens while a screen needs it. The mic light goes off afterwards. */
  subscribe(cb: (f: Frame) => void) {
    this.frames.add(cb);
    this.users++;
    if (this.state !== 'on' && this.state !== 'starting') void this.start();
    return () => { this.frames.delete(cb); this.users--; setTimeout(() => { if (!this.users) this.stop(); }, 1500); };
  }

  async start() {
    this.setState('starting');
    try {
      if (!(await bridge.askMic())) { this.setState('denied'); return; }
      const id = getState().progress.settings.deviceId;
      // Call-style processing treats a ringing guitar as background noise, so it all goes off.
      const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      let stream: MediaStream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: id ? { ...base, deviceId: { exact: id } } : base }); }
      catch (e) {
        if (!id || (e as DOMException).name === 'NotAllowedError') throw e;
        stream = await navigator.mediaDevices.getUserMedia({ audio: base }); // chosen mic was unplugged
      }
      if (!this.users) { stream.getTracks().forEach((t) => t.stop()); this.setState('off'); return; }
      const ac = audio();
      this.stream = stream;
      this.source = ac.createMediaStreamSource(stream);
      this.analyser = ac.createAnalyser();
      this.analyser.fftSize = WINDOW;
      this.source.connect(this.analyser);
      stream.getAudioTracks()[0].onended = () => { this.stop(); if (this.users) void this.start(); };
      this.timer = window.setInterval(() => this.tick(), 45);
      this.setState('on');
    } catch (e) {
      this.setState((e as DOMException).name === 'NotFoundError' ? 'missing' : 'denied');
    }
  }

  stop() {
    clearInterval(this.timer);
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    this.stream = this.source = this.analyser = null;
    this.history = [];
    addPractice(this.practised);
    this.practised = 0;
    this.setState('off');
  }
  restart() { this.stop(); if (this.users) void this.start(); }

  /** Ignore what the app itself is playing through the speakers. */
  muteFor(seconds: number) { this.mutedUntil = Math.max(this.mutedUntil, audio().currentTime + seconds); }

  private tick() {
    if (!this.analyser || !ctx) return;
    this.analyser.getFloatTimeDomainData(this.samples);
    const time = ctx.currentTime, level = rms(this.samples, WINDOW - 2048);
    const gate = 0.004 / getState().progress.settings.sensitivity;
    if (time < this.mutedUntil) { this.history = []; return; }
    // A pick attack is bright and its brightness fades fast, so a jump in the highs marks a new
    // strum even while the old one is still ringing. It must still be rising, or one strum counts twice.
    const bright = brightness(this.samples, WINDOW - 2048);
    const quietest = Math.min(...this.history.slice(-4), Infinity), previous = this.history.at(-1) ?? Infinity;
    if (level > gate && bright > quietest * 1.45 && bright > previous * 1.15 && time - this.lastOnset > 0.2) this.lastOnset = time;
    this.history.push(bright);
    if (this.history.length > 8) this.history.shift();
    // Only time spent making sound counts as practice, not time with the window open.
    if (level > gate) this.lastLoud = time;
    if (time - this.lastLoud < 5) this.practised += 0.045;
    if (this.practised > 6) { addPractice(this.practised); this.practised = 0; }
    const f: Frame = { samples: this.samples, sampleRate: ctx.sampleRate, level, loud: level > gate, time, lastOnset: this.lastOnset };
    this.frames.forEach((cb) => cb(f));
  }
}
export const mic = new Mic();

export function useMicState() {
  const [s, set] = useState(mic.state);
  useEffect(() => { set(mic.state); return mic.watch(() => set(mic.state)); }, []);
  return s;
}
export function useMic(cb: (f: Frame) => void, enabled = true) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => (enabled ? mic.subscribe((f) => ref.current(f)) : undefined), [enabled]);
}

const buffers = new Map<string, AudioBuffer>();
function play(key: string, make: (sr: number) => Float32Array, when: number, gain: number, bus?: AudioNode) {
  const ac = audio();
  let b = buffers.get(key);
  if (!b) {
    const d = make(ac.sampleRate);
    b = ac.createBuffer(1, d.length, ac.sampleRate);
    b.getChannelData(0).set(d);
    buffers.set(key, b);
  }
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = b;
  g.gain.value = gain;
  src.connect(g).connect(bus ?? ac.destination);
  src.start(Math.max(when, ac.currentTime));
  return { stop: (at: number) => { g.gain.setTargetAtTime(0, at, 0.04); src.stop(at + 0.3); } };
}
export function playChord(chord: string, o: { when?: number; up?: boolean; capo?: number; gain?: number; bus?: AudioNode; slow?: boolean } = {}) {
  const shape = getShape(chord);
  if (!shape) return null;
  const notes = shapeNotes(shape, o.capo ?? 0).map((n, i) => (o.up && i < 2 ? null : n));
  return play(`${chord}/${o.capo ?? 0}/${o.up ? 'u' : 'd'}/${o.slow ? 's' : ''}`, (sr) => strum(notes, sr, 2.6, { up: o.up, brightness: 0.45, spread: o.slow ? 0.09 : 0.012 }), o.when ?? audio().currentTime, o.gain ?? 0.9, o.bus);
}
export function hearChord(chord: string, slow = false) { mic.muteFor(2.8); playChord(chord, { slow }); }
export function hearString(index: number, fret = 0) {
  mic.muteFor(1.6);
  play(`s${index}/${fret}`, (sr) => strum([TUNING[index] + fret], sr, 2), audio().currentTime, 1.4);
}

/** Percussion lives above 2 kHz, where the chord checker does not listen, so it is safe on speakers. */
const burst = (sr: number, len: number, tone: number, noise: number) => {
  const d = new Float32Array(Math.floor(sr * len));
  let prev = 0, hp = 0;
  for (let i = 0; i < d.length; i++) {
    const n = Math.random() * 2 - 1, env = Math.exp((-6 * i) / d.length);
    hp = 0.6 * (hp + n - prev); prev = n;
    d[i] = env * (noise * hp + (tone ? Math.sin((2 * Math.PI * tone * i) / sr) * (1 - noise) : 0));
  }
  return d;
};
export function tick(when: number, accent: boolean, bus?: AudioNode) { play(accent ? 'tickA' : 'tick', (sr) => burst(sr, 0.05, accent ? 3200 : 2400, 0.1), when, accent ? 0.5 : 0.3, bus); }
export function hat(when: number, bus?: AudioNode) { play('hat', (sr) => burst(sr, 0.05, 0, 1), when, 0.14, bus); }
export function snare(when: number, bus?: AudioNode) { play('snare', (sr) => burst(sr, 0.16, 0, 1), when, 0.4, bus); }

/** Turn missing notes into something a beginner can act on. */
export function mutedHint(chord: string, missing: number[], capo = 0): string {
  const shape = getShape(chord);
  if (!shape || !missing.length) return '';
  const strings = shapeNotes(shape, capo).flatMap((n, i) => (n !== null && missing.includes(n % 12) ? [STRING_NAMES[i]] : []));
  return strings.length ? `Check the ${strings.slice(0, 2).join(' and ')} string${strings.length > 1 ? 's' : ''}. ${strings.length > 1 ? 'They sound' : 'It sounds'} muted.` : '';
}
