import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Go } from '../App';
import { ChangeFingers, ChordDiagram, Icon, MicStatus, Stars, StrumPattern } from '../components/ui';
import { changedTo, checkChord } from '../audio/detect';
import { audio, hat, mutedHint, note, playChord, snare, tick, useMic } from '../audio/engine';
import { parseChart, toEvents, type Song } from '../music/chart';
import { transposeChord } from '../music/chords';
import { bridge, finishSong, useStore, isDesktop } from '../store';

type Mode = 'wait' | 'play' | 'listen';
type Mark = 'hit' | 'miss' | undefined;
const PX = 62;
const MODES: [Mode, string, string][] = [
  ['wait', 'Wait for me', 'The song pauses until you play the right chord.'],
  ['play', 'Play along', 'Keep up with the beat. Each chord is scored.'],
  ['listen', 'Listen', 'Hear how it goes before you try.'],
];
const starsFor = (acc: number) => (acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.5 ? 1 : 0);

export function Player({ song, lesson, go, onExit, onPassed }: { song: Song; lesson: boolean; go: Go; onExit: () => void; onPassed?: () => void }) {
  const { progress } = useStore();
  const { headphones } = progress.settings;
  const allEvents = useMemo(() => toEvents(song), [song]);
  const sections = useMemo(() => parseChart(song.chart, song.beatsPerBar).sections.map((s) => s.name), [song]);
  const [mode, setMode] = useState<Mode>(lesson ? 'play' : 'wait');
  const [speed, setSpeed] = useState(lesson ? 100 : 80);
  const [useCapo, setUseCapo] = useState(false);
  const [simple, setSimple] = useState(false);
  const [beat, setBeat] = useState(true);
  const [part, setPart] = useState(-1);
  const [running, setRunning] = useState(false);
  const [armed, setArmed] = useState(false); // stopped, but the first right chord will start the song
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [hint, setHint] = useState('');
  const [result, setResult] = useState<{ acc: number; stars: number; trouble: [string, string] | null; mode: Mode } | null>(null);
  const [count, setCount] = useState(0);
  const [slot, setSlot] = useState(-1);

  // Section names can repeat (verse, chorus, verse), so find each one's span by its lines.
  const spans = useMemo(() => {
    const chart = parseChart(song.chart, song.beatsPerBar).sections;
    let bar = 0;
    return chart.map((s) => { const from = bar; bar += s.lines.reduce((n, l) => n + l.bars.length, 0); return [from * song.beatsPerBar, bar * song.beatsPerBar]; });
  }, [song]);
  const end = allEvents.length ? allEvents.at(-1)!.start + allEvents.at(-1)!.beats : 0;
  const [from, to] = part < 0 ? [0, end] : spans[part];

  const capo = useCapo ? song.capo : 0;
  const strum = simple ? 'D'.padEnd(song.beatsPerBar * 2, '-') : song.strum;
  const bps = (song.bpm * speed) / 100 / 60;

  const track = useRef<HTMLDivElement>(null);
  const bus = useRef<GainNode | null>(null);
  // Everything the audio clock touches lives here, so React never sits between a beat and its sound.
  const t = useRef({ anchorTime: 0, anchorBeat: 0, songStart: 0, nextSlot: 0, marks: [] as Mark[], index: 0, streak: 0, usedOnset: 0, last: null as { stop(at: number): void } | null });

  const now = () => t.current.anchorBeat + (audio().currentTime - t.current.anchorTime) * bps;
  const place = (b: number, smooth = false) => { if (track.current) { track.current.style.transition = smooth ? 'transform 260ms var(--ease-out)' : 'none'; track.current.style.transform = `translateX(${-b * PX}px)`; } };
  const hush = () => { bus.current?.disconnect(); bus.current = null; };

  const seek = useCallback((b: number, clearFrom = b) => {
    const i = Math.max(0, allEvents.findIndex((e) => e.start + e.beats > b + 1e-6));
    t.current.index = i;
    t.current.marks = t.current.marks.map((m, k) => (allEvents[k].start >= clearFrom - 1e-6 && allEvents[k].start < to ? undefined : m));
    if (!t.current.marks.length) t.current.marks = Array(allEvents.length).fill(undefined);
    t.current.streak = 0;
    setIndex(i); setMarks([...t.current.marks]); setHint('');
  }, [allEvents, to]);

  const pause = useCallback(() => { hush(); setRunning(false); setArmed(false); setCount(0); setSlot(-1); }, []);
  const arm = useCallback(() => { if (mode === 'listen') return; t.current.usedOnset = audio().currentTime; t.current.streak = 0; setArmed(true); }, [mode]);
  /** Start the beat at b, after a bar of count-in, or straight away if the player's own strum at \`struck\` was beat b. */
  const roll = useCallback((b: number, struck?: number) => {
    const ac = audio();
    hush();
    bus.current = ac.createGain();
    bus.current.connect(ac.destination);
    t.current.anchorTime = struck ?? ac.currentTime + 0.12;
    t.current.anchorBeat = struck === undefined ? b - song.beatsPerBar : b;
    t.current.songStart = b;
    t.current.nextSlot = Math.ceil((struck === undefined ? t.current.anchorBeat : now()) * 2 - 1e-6);
  }, [song.beatsPerBar, bps]);
  const start = useCallback(() => {
    const e = allEvents[t.current.index];
    if (!e) return;
    setResult(null); setArmed(false);
    if (mode === 'wait') { t.current.usedOnset = audio().currentTime; t.current.streak = 0; place(e.start); roll(e.start, audio().currentTime + 0.12); } else roll(e.start);
    setRunning(true);
  }, [allEvents, mode, roll]);
  const toggle = useCallback(() => (running ? pause() : start()), [running, pause, start]);

  useEffect(() => { pause(); seek(from); place(from); setResult(null); arm(); note('open', { song: song.id, mode, bpm: song.bpm, chords: allEvents.map((e) => e.chord) }); }, [mode, part, song]);
  useEffect(() => () => hush(), []);
  // Leaving the app pauses the song, and the screen stays on while your hands are busy.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null, gone = false;
    const hold = async () => { try { const l = await navigator.wakeLock.request('screen'); if (gone) void l.release(); else lock = l; } catch { /* not offered here */ } };
    const look = () => { if (document.hidden) { if (!isDesktop) pause(); } else void hold(); };
    void hold();
    document.addEventListener('visibilitychange', look);
    return () => { gone = true; document.removeEventListener('visibilitychange', look); void lock?.release().catch(() => undefined); };
  }, [pause]);
  // Changing speed mid-song keeps your place.
  const lastBps = useRef(bps);
  useEffect(() => {
    if (running) {
      const tm = audio().currentTime, b = t.current.anchorBeat + (tm - t.current.anchorTime) * lastBps.current;
      t.current.anchorTime = tm; t.current.anchorBeat = b;
    }
    lastBps.current = bps;
  }, [bps]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea')) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.code === 'Escape') onExit();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [toggle, onExit]);

  const finish = useCallback(() => {
    pause();
    const judged = allEvents.map((e, i) => ({ e, i, m: t.current.marks[i] })).filter((x) => x.e.chord && x.m);
    const acc = judged.length ? judged.filter((x) => x.m === 'hit').length / judged.length : 0;
    const misses = new Map<string, number>();
    for (const x of judged) if (x.m === 'miss') { const p = allEvents[x.i - 1]?.chord; if (p && p !== x.e.chord) { const k = [p, x.e.chord!].sort().join('|'); misses.set(k, (misses.get(k) ?? 0) + 1); } }
    const worst = [...misses].sort((a, b) => b[1] - a[1])[0];
    // Wait mode proves you can play every chord, but not in time, so it is worth one star.
    const stars = mode === 'wait' ? 1 : starsFor(acc);
    if (!lesson) finishSong(song.id, stars, mode === 'wait' ? 0 : acc);
    if (stars > 0) onPassed?.();
    setResult({ acc, stars, trouble: worst ? (worst[0].split('|') as [string, string]) : null, mode });
  }, [allEvents, mode, song.id]);

  // The beat and the guide guitar. This runs on a timer, not on screen frames, so a slow frame cannot drop a click.
  useEffect(() => {
    if (!running) return;
    const withGuitar = mode === 'listen' || (mode === 'play' && headphones), slots = song.beatsPerBar * 2;
    const schedule = () => {
      const ac = audio(), s = t.current;
      for (;;) {
        const at = s.nextSlot / 2, when = (at - s.anchorBeat) / bps + s.anchorTime;
        if (when >= ac.currentTime + 0.25 || !bus.current) break;
        s.nextSlot++;
        if (when < ac.currentTime - 0.06) continue; // too late to be in time
        if (mode === 'wait') { // the song waits for you, so the click just keeps going from your first strum
          const k = Math.round((at - s.songStart) * 2);
          if (beat && k % 2 === 0) tick(when, k % slots === 0, bus.current);
          continue;
        }
        if (at >= to) continue;
        const inBar = ((s.nextSlot - 1) % slots + slots) % slots, lead = at < s.songStart - 1e-6;
        if (inBar % 2 === 0 && (lead || beat)) tick(when, inBar === 0, bus.current);
        if (beat && !lead) { hat(when, bus.current); if (inBar === 2 || inBar === 6) snare(when, bus.current); }
        const ev = allEvents.find((e) => at >= e.start - 1e-6 && at < e.start + e.beats - 1e-6);
        const c = strum[inBar], fresh = ev && Math.abs(at - ev.start) < 1e-6;
        if (withGuitar && !lead && ev?.chord && (c !== '-' || fresh)) {
          s.last?.stop(when);
          s.last = playChord(ev.chord, { when, up: c === 'U', capo, gain: mode === 'listen' ? 0.8 : 0.35, bus: bus.current });
        }
      }
    };
    schedule();
    const id = setInterval(schedule, 25);
    return () => clearInterval(id);
  }, [running, mode, bps, beat, strum, capo, headphones, to, song, allEvents]);

  // Moves the song along and scores it in the two timed modes.
  useEffect(() => {
    if (!running || mode === 'wait') return;
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!bus.current) return; // paused or switched mode: a leftover frame must not move the song
      const b = now(), s = t.current;
      place(b);
      setCount(b < s.songStart ? Math.max(1, Math.floor(b - s.songStart + song.beatsPerBar) + 1) : 0);
      const pos = ((b % song.beatsPerBar) + song.beatsPerBar) % song.beatsPerBar;
      setSlot(Math.floor(pos * 2));

      let changed = false;
      const late = 0.3 * bps;
      if (mode === 'play') allEvents.forEach((e, i) => { if (!s.marks[i] && e.chord && e.start >= from && e.start < to && e.start + e.beats + late < b) { s.marks[i] = 'miss'; changed = true; } });
      if (changed) setMarks([...s.marks]);
      const cur = allEvents.findIndex((e) => b < e.start + e.beats);
      const idx = cur < 0 ? allEvents.length - 1 : cur;
      if (idx !== s.index && b >= allEvents[idx].start - 1e-6) { s.index = idx; setIndex(idx); setHint(''); }

      if (b >= to + late + 0.05) {
        if (part >= 0) { seek(from, from); roll(from); }
        else if (mode === 'play') finish();
        else { pause(); seek(from); place(from); }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, mode, bps, from, to, part, finish, seek, roll, pause]);

  const advance = useCallback(() => {
    const s = t.current;
    note('advance', { i: s.index, chord: allEvents[s.index]?.chord, usedOnset: s.usedOnset });
    s.marks[s.index] = 'hit';
    let n = s.index + 1;
    while (allEvents[n] && !allEvents[n].chord) n++;
    s.streak = 0;
    setHint('');
    if (!allEvents[n] || allEvents[n].start >= to - 1e-6) {
      setMarks([...s.marks]);
      if (part < 0) { finish(); return; }
      seek(from, from); place(from, true);
      return;
    }
    s.index = n;
    setMarks([...s.marks]); setIndex(n); place(allEvents[n].start, true);
  }, [allEvents, to, from, part, finish, seek]);

  // The player's first right chord starts the song.
  const opener = armed ? allEvents.findIndex((x, i) => i >= index && x.chord && x.start < to) : -1;
  const begin = (i: number, f: { time: number; lastOnset: number }) => {
    const s = t.current;
    setArmed(false); setRunning(true); setHint('');
    note('begin', { i, mode, onset: f.lastOnset });
    s.index = i; s.streak = 0;
    roll(allEvents[i].start, Math.max(f.lastOnset, f.time - 0.4));
    if (mode === 'wait') { advance(); return; }
    s.marks[i] = 'hit'; setMarks([...s.marks]); setIndex(i);
  };

  // A song that opens on silence should not wait for a chord that never comes.
  useEffect(() => { if (running && mode === 'wait' && allEvents[index] && !allEvents[index].chord) advance(); }, [running, mode, index, advance]);

  useMic((f) => {
    if (!(running || armed) || !f.loud) { t.current.streak = 0; return; }
    const s = t.current;
    const describe = (want: string, r: ReturnType<typeof checkChord>) => (r.score > 0.75 && mutedHint(want, r.missing, capo)) || (r.heard && r.heard !== want ? `Sounds like ${r.heard}` : '');
    if (mode === 'wait' || armed) {
      const i = armed ? opener : s.index, e = allEvents[i];
      if (!e?.chord) return;
      if (f.lastOnset <= s.usedOnset) { // the last strum is still ringing, unless the chord has clearly changed
        const old = armed ? null : allEvents[i - 1]?.chord;
        s.streak = old && old !== e.chord && changedTo(f.samples, f.sampleRate, old, e.chord, capo) ? s.streak + 1 : 0;
        if (s.streak >= 6) { note('changed', { old, to: e.chord }); s.usedOnset = f.time; advance(); }
        return;
      }
      const r = checkChord(f.samples, f.sampleRate, e.chord, capo);
      if (r.match) { if (++s.streak < 2) return; s.usedOnset = f.lastOnset; if (armed) begin(i, f); else advance(); }
      else { s.streak = 0; const age = f.time - f.lastOnset; if (age > 0.3 && age < 0.8) setHint(describe(e.chord, r)); }
      return;
    }
    if (mode !== 'play') return;
    const b = now();
    for (let i = Math.max(0, s.index - 1); i <= Math.min(allEvents.length - 1, s.index + 1); i++) {
      const e = allEvents[i];
      if (!e.chord || s.marks[i] || e.start < from || e.start >= to || b < e.start - 0.2 * bps || b > e.start + e.beats + 0.3 * bps) continue;
      const startTime = s.anchorTime + (e.start - s.anchorBeat) / bps;
      if (f.lastOnset < startTime - 0.25) continue; // still ringing from an earlier strum
      const r = checkChord(f.samples, f.sampleRate, e.chord, capo);
      if (r.match) { note('hit', { i, chord: e.chord, onset: f.lastOnset, startTime }); s.marks[i] = 'hit'; setMarks([...s.marks]); setHint(''); break; }
      if (i === s.index && b > e.start + 0.4 * bps) setHint(describe(e.chord, r));
    }
  }, mode !== 'listen');

  const e = allEvents[index], next = allEvents.slice(index + 1).find((x) => x.chord && x.chord !== e?.chord && x.start < to);
  const hits = marks.filter((m) => m === 'hit').length, seen = marks.filter(Boolean).length;
  const restart = () => { pause(); t.current.marks = []; seek(from); place(from); setResult(null); arm(); };

  if (!allEvents.some((x) => x.chord)) return (
    <div className="player"><header className="topbar"><button className="iconbtn" onClick={onExit} aria-label="Back"><Icon name="back" /></button><span>{song.title}</span></header>
      <div className="finish"><h1>No chords here yet</h1><p>Add some chords to this song and it will be ready to play.</p><button className="btn primary" onClick={() => go({ name: 'edit', song })}>Edit song</button></div></div>
  );
  return (
    <div className="player">
      <header className="topbar">
        <button className="iconbtn" onClick={onExit} aria-label="Back"><Icon name="back" /></button>
        <div className="songtitle"><strong>{song.title}</strong><small>{song.artist}</small></div>
        {!lesson && <button className="btn small ghost original" aria-label="Find the original" onClick={() => void bridge.youtube(`${song.title} ${song.artist}`)}><Icon name="out" size={16} /><span>Find the original</span></button>}
        <div className="seg dark" role="group" aria-label="Mode">{MODES.map(([m, l, h]) => <button key={m} aria-pressed={mode === m} title={h} onClick={() => setMode(m)}>{l}</button>)}</div>
      </header>

      {result ? (
        <div className="finish">
          <Stars n={result.stars} size={56} />
          <h1>{result.mode === 'wait' ? 'You played every chord' : result.stars === 3 ? 'Nailed it' : result.stars ? 'Good going' : 'Not quite yet'}</h1>
          <p>{result.mode === 'wait' ? 'Now try Play along to earn more stars.' : `${Math.round(result.acc * 100)}% of chords landed at ${speed}% speed.${result.stars ? '' : ' Slow it down, or use Wait for me first.'}`}</p>
          {song.note && <p className="hint">{song.note}</p>}
          <div className="row">
            <button className="btn primary big" onClick={() => { restart(); if (result.mode === 'wait') setMode('play'); }}>{result.mode === 'wait' ? 'Play along' : 'Play again'}</button>
            {result.trouble && <button className="btn big" onClick={() => go({ name: 'drill', a: result.trouble![0], b: result.trouble![1] })}>Practise {result.trouble[0]} to {result.trouble[1]}</button>}
            <button className="btn big" onClick={onExit}>Done</button>
          </div>
        </div>
      ) : <>
        <div className="nowrow">
          <div className={`nowchord ${marks[index] ?? ''}`}>
            <h1>{e?.chord ?? 'Rest'}</h1>
            {e?.chord && <ChordDiagram chord={e.chord} size={230} capo={capo} />}
            {e?.chord && <ChangeFingers chord={e.chord} hidden={running && mode !== 'wait'} />}
          </div>
          <div className="middle">
            <p className="sectionname">{e?.section}</p>
            <p className="lyric">{e?.lyric || '\u00a0'}</p>
            <p className="feedback" aria-live="polite">{count > 0 ? `Starting in ${song.beatsPerBar - count + 1}` : armed && opener >= 0 ? hint || `Strum ${allEvents[opener].chord} to start` : !running ? (mode === 'listen' ? 'Press play to hear it.' : 'Paused. Press play to carry on.') : mode === 'wait' ? (hint || `Strum ${e?.chord}`) : marks[index] === 'hit' ? 'Yes!' : hint || '\u00a0'}</p>
            <StrumPattern pattern={strum} active={running && mode !== 'wait' ? slot : -1} />
          </div>
          <div className="nextchord">{next?.chord && <><p>Next</p><h2>{next.chord}</h2><ChordDiagram chord={next.chord} size={140} /></>}</div>
        </div>

        <div className="timeline" aria-hidden="true">
          <div className="playhead" />
          <div className="track" ref={track}>
            {allEvents.map((x, i) => (
              <button tabIndex={-1} key={i} className={`ev ${marks[i] ?? ''} ${i === index ? 'cur' : ''} ${x.start < from || x.start >= to ? 'out' : ''} ${x.chord ? '' : 'rest'}`} style={{ left: x.start * PX, width: x.beats * PX - 6 }}
                onClick={() => { if (x.start >= from && x.start < to) { pause(); seek(x.start, x.start); place(x.start); arm(); } }}>
                {x.chord ?? '–'}
              </button>
            ))}
          </div>
        </div>

        <footer className="controls">
          <button className="iconbtn" onClick={restart} aria-label="Start over"><Icon name="restart" /></button>
          <button className="playbtn" onClick={toggle} aria-label={running ? 'Pause' : 'Play'}><Icon name={running ? 'pause' : 'play'} size={30} fill={!running} /></button>
          <label className="speed"><span>Speed {speed}%</span><input type="range" min={40} max={120} step={5} value={speed} onChange={(ev) => setSpeed(Number(ev.target.value))} /></label>
          <label className="pick">Repeat<select value={part} onChange={(ev) => setPart(Number(ev.target.value))}><option value={-1}>Off, whole song</option>{sections.map((s, i) => <option key={i} value={i}>{s}{sections.filter((x) => x === s).length > 1 ? ` (${sections.slice(0, i + 1).filter((x) => x === s).length})` : ''}</option>)}</select></label>
          <label className="chk"><input type="checkbox" checked={simple} onChange={(ev) => setSimple(ev.target.checked)} />One strum a bar</label>
          <label className="chk"><input type="checkbox" checked={beat} onChange={(ev) => setBeat(ev.target.checked)} />Metronome</label>
          {song.capo > 0 && <label className="chk" title={`Sounds in ${transposeChord(allEvents.find((x) => x.chord)!.chord!, song.capo)} like the recording`}><input type="checkbox" checked={useCapo} onChange={(ev) => setUseCapo(ev.target.checked)} />Capo on fret {song.capo}</label>}
          <span className="spacer" />
          {mode === 'play' && seen > 0 && <span className="tally">{hits} of {seen}</span>}
          {mode !== 'listen' && <MicStatus compact />}
        </footer>
      </>}
    </div>
  );
}
