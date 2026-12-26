import { useEffect, useRef, useState } from 'react';
import type { Go } from '../App';
import { Art } from '../components/Art';
import { ChangeFingers, ChordDiagram, FingerPicker, Icon, MicStatus, StrumPattern, type StringState } from '../components/ui';
import { COURSE, type Lesson, type Step, type Unit } from '../data/course';
import { checkChord, detectPitch } from '../audio/detect';
import { hearChord, hearString, mutedHint, note, useMic, useMicState } from '../audio/engine';
import { fingerSteps, freqToMidi, getShape, moveTip, noteName, shapeNotes, STRING_NAMES, TUNING } from '../music/chords';
import { finishLesson, useStore } from '../store';
import { Tuner } from './Tuner';

type P = { done: () => void };

/** Waits for one string at a time. Wrong octaves are allowed: small speakers and mics confuse them. */
function useStringCheck(targets: (number | null)[], onHit: (i: number) => void, active: number) {
  const hits = useRef(0), blockedUntilOnset = useRef(0);
  const [heard, setHeard] = useState('');
  useMic((f) => {
    const want = targets[active];
    const before = targets[active - 1];
    // A different note proves a new pluck by itself. The same note twice needs a fresh attack.
    const repeat = before != null && want != null && (before - want) % 12 === 0;
    if (want == null || !f.loud || (repeat && f.lastOnset <= blockedUntilOnset.current)) { hits.current = 0; return; }
    const p = detectPitch(f.samples, f.sampleRate);
    if (!p) return;
    const m = freqToMidi(p.freq), off = Math.abs(((m - want + 6 + 120) % 12) - 6);
    if (off < 0.5) { if (++hits.current >= 2) { hits.current = 0; blockedUntilOnset.current = f.lastOnset; setHeard(''); onHit(active); } }
    else if (f.time - f.lastOnset > 0.2) { hits.current = 0; setHeard(noteName(m)); }
  });
  return heard;
}

function Pluck({ step, done }: P & { step: Extract<Step, { kind: 'pluck' }> }) {
  const [i, setI] = useState(0);
  const heard = useStringCheck(step.strings.map((s) => TUNING[s]), () => setI((x) => x + 1), i);
  useEffect(() => { if (i >= step.strings.length) { const t = setTimeout(done, 700); return () => clearTimeout(t); } }, [i]);
  const now = step.strings[i];
  return <>
    <h1>{step.title}</h1>
    <Art kind="strings" highlight={now} />
    <p className="big" aria-live="polite">{i >= step.strings.length ? 'All of them. Lovely.' : <>Pluck the <strong>{STRING_NAMES[now]}</strong> string.{heard && heard !== noteName(TUNING[now]) ? ` I heard ${heard}.` : ''}</>}</p>
    <div className="pips">{step.strings.map((s, k) => <i key={k} className={k < i ? 'on' : k === i ? 'now' : ''}>{noteName(TUNING[s])}</i>)}</div>
    {now !== undefined && <button className="btn" onClick={() => hearString(now)}><Icon name="sound" />Hear it</button>}
  </>;
}

function Fingers({ chord, done }: P & { chord: string }) {
  useStore();
  const steps = fingerSteps(getShape(chord)!);
  const [n, setN] = useState(1);
  return <>
    <h1>Build {chord}, finger by finger</h1>
    <div className="split">
      <div><ChordDiagram chord={chord} size={270} onlyFingers={steps.slice(0, n).map((s) => s.finger)} /></div>
      <div>
        <FingerPicker chord={chord} onPick={() => setN(1)} />
        <ol className="fingerlist">{steps.slice(0, n).map((s) => <li key={s.finger}><span className={`fdot f${s.finger}`}>{s.finger}</span>{s.text}</li>)}</ol>
        {n < steps.length ? <button className="btn primary" onClick={() => setN(n + 1)}>Next finger</button>
          : <><p>{getShape(chord)!.tip}</p><div className="row"><button className="btn" onClick={() => hearChord(chord, true)}><Icon name="sound" />Hear {chord}</button><button className="btn primary" onClick={done}>Fingers are in place</button></div></>}
      </div>
    </div>
  </>;
}

function Change({ step, done }: P & { step: Extract<Step, { kind: 'change' }> }) {
  useStore();
  const { a, b, tip } = step;
  return <>
    <h1>From {a} to {b}</h1>
    <div className="split">
      <div className="pair">{[a, b].map((c) => <div key={c} className="chordstage"><h2 className="chordname">{c}</h2><ChordDiagram chord={c} size={190} /><ChangeFingers chord={c} /></div>)}</div>
      <div className="prose"><p><strong>{moveTip(getShape(a)!, getShape(b)!)}</strong></p><p>{tip}</p><p>Try different fingers to see which change feels easiest. Go as slowly as you like.</p><button className="btn primary" onClick={done}>Next</button></div>
    </div>
  </>;
}

function PickThrough({ chord, done }: P & { chord: string }) {
  const shape = getShape(chord)!, notes = shapeNotes(shape), order = notes.flatMap((n, i) => (n === null ? [] : [i]));
  const [k, setK] = useState(0);
  const heard = useStringCheck(order.map((i) => notes[i]), () => setK((x) => x + 1), k);
  useEffect(() => { if (k >= order.length) { const t = setTimeout(done, 700); return () => clearTimeout(t); } }, [k]);
  const now = order[k];
  const states = notes.map<StringState>((_, i) => (order.indexOf(i) >= 0 && order.indexOf(i) < k ? 'ok' : i === now ? 'now' : undefined));
  return <>
    <h1>Does every string ring?</h1>
    <div className="split">
      <ChordDiagram chord={chord} size={270} strings={states} />
      <div>
        <p className="big" aria-live="polite">{now === undefined ? 'Every string rings. Great.' : <>Hold {chord} and pluck the <strong>{STRING_NAMES[now]}</strong> string.</>}</p>
        <p className="hint">{now === undefined ? '' : heard && heard !== noteName(notes[now]!) ? `I heard ${heard}, looking for ${noteName(notes[now]!)}. ${shape.frets[now] > 0 ? 'Press closer to the fret.' : 'A finger may be touching it.'}` : 'A dull thud means a finger is touching the string, or not pressing hard enough.'}</p>
        {now !== undefined && <button className="btn" onClick={() => hearString(now, shape.frets[now])}><Icon name="sound" />Hear this string</button>}
      </div>
    </div>
  </>;
}

/** Used for both "strum it five times" and "switch back and forth". */
function Strums({ sequence, title, done }: P & { sequence: string[]; title: string }) {
  const [n, setN] = useState(0), [msg, setMsg] = useState('');
  const hits = useRef(0), usedOnset = useRef(0);
  const want = sequence[n];
  useMic((f) => {
    if (!want || !f.loud || f.lastOnset <= usedOnset.current) { hits.current = 0; return; }
    const r = checkChord(f.samples, f.sampleRate, want), age = f.time - f.lastOnset;
    if (r.match) { if (++hits.current >= 2) { hits.current = 0; note('counted', { chord: want, onset: f.lastOnset }); usedOnset.current = f.lastOnset; setMsg(''); setN((x) => x + 1); } return; }
    hits.current = 0;
    if (age > 0.3 && age < 0.7) setMsg((r.score > 0.75 && mutedHint(want, r.missing)) || (r.heard === want ? 'Nearly. Press a little harder.' : `That sounded closer to ${r.heard}. Check your fingers.`));
  });
  useEffect(() => { if (n >= sequence.length) { const t = setTimeout(done, 800); return () => clearTimeout(t); } }, [n]);
  const show = want ?? sequence.at(-1)!, next = sequence[n + 1];
  return <>
    <h1>{title}</h1>
    <div className="split">
      <div className="chordstage"><h2 className="chordname">{show}</h2><ChordDiagram chord={show} size={250} /><ChangeFingers chord={show} /></div>
      <div>
        <p className="big" aria-live="polite">{want ? (msg || `Strum ${want} and let it ring.`) : 'You’ve got it.'}</p>
        <div className="pips">{sequence.map((c, i) => <i key={i} className={i < n ? 'on' : i === n ? 'now' : ''}>{c}</i>)}</div>
        {next && next !== want && <p className="hint">Next: {next}</p>}
        <button className="btn" onClick={() => hearChord(show)}><Icon name="sound" />Hear {show}</button>
      </div>
    </div>
  </>;
}

function Info({ step, done, last }: P & { step: Extract<Step, { kind: 'info' }>; last: string }) {
  return <>
    <h1>{step.title}</h1>
    <div className={step.art ? 'split' : 'single'}>
      {step.art === 'diagram' ? <ChordDiagram chord={step.chord!} size={270} /> : step.art === 'pattern' ? <StrumPattern pattern={step.pattern!} /> : step.art && <Art kind={step.art} />}
      <div className="prose">{step.body.map((b) => <p key={b}>{b}</p>)}<button className="btn primary" onClick={done}>{last}</button></div>
    </div>
  </>;
}

function MicStep({ done }: P) {
  const state = useMicState();
  const [heard, setHeard] = useState(false);
  useMic((f) => { if (f.loud && f.time - f.lastOnset < 0.2) setHeard(true); });
  return <>
    <h1>Let the app hear you</h1>
    <div className="single prose">
      <p>LibreGuitar checks your playing through the microphone. The sound stays on this device.</p>
      <p>Put your device in front of you, within an arm’s length or two, and turn off fans or music. Then strum anything.</p>
      <p className="big" aria-live="polite">{heard ? 'I can hear you.' : state === 'on' ? 'Strum the strings…' : ''}</p>
      <button className="btn primary" disabled={!heard} onClick={done}>Next</button>
    </div>
  </>;
}

export function LessonRunner({ unit, lesson, go }: { unit: Unit; lesson: Lesson; go: Go }) {
  const steps = lesson.steps ?? [];
  const [i, setI] = useState(0);
  const { progress } = useStore();
  const [tuned, setTuned] = useState(false);
  const step = steps[i];
  const listens = step && step.kind !== 'info' && step.kind !== 'change' && step.kind !== 'fingers';
  const exit = () => go({ name: 'path' });
  // Keep the mic open between steps, or the first note after a pause gets lost while it restarts.
  useMic(() => undefined, i < steps.length && steps.some((s) => s.kind !== 'info' && s.kind !== 'change' && s.kind !== 'fingers'));
  const next = () => {
    if (i + 1 < steps.length) { setI(i + 1); return; }
    if (lesson.rhythm) {
      const r = lesson.rhythm;
      go({ name: 'play', from: 'path', lesson: lesson.id, song: { id: lesson.id, title: lesson.title, artist: 'Rhythm lesson', bpm: r.bpm, beatsPerBar: r.strum.length / 2, capo: 0, strum: r.strum, chart: r.chart } });
      return;
    }
    finishLesson(lesson.id);
    setI(steps.length);
  };
  const flat = COURSE.flatMap((u) => u.lessons.map((l) => ({ u, l })));
  const after = flat[flat.findIndex((x) => x.l.id === lesson.id) + 1];
  const following = after?.u === unit || unit.id === 'start' ? after : undefined;

  return (
    <div className="lessonview">
      <header className="topbar">
        <button className="iconbtn" onClick={exit} aria-label="Leave lesson"><Icon name="back" /></button>
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={i} aria-label="Lesson progress"><i style={{ transform: `scaleX(${i / steps.length})` }} /></div>
        <span>{lesson.title}</span>
      </header>
      <div className="stage" key={i}>
        {!step && <div className="finish">
          <span className="badge"><Icon name="check" size={48} /></span>
          <h1>{lesson.id.startsWith('learn-') ? `You know ${unit.chord}` : 'Lesson done'}</h1>
          <p>{following ? `Up next: ${following.l.title}.` : `Time to use it. ${unit.songs.length} songs are waiting in this fret.`}</p>
          <div className="row">
            {following && <button className="btn primary big" autoFocus onClick={() => go({ name: 'lesson', unit: following.u, lesson: following.l })}>Next lesson</button>}
            <button className={`btn big ${following ? '' : 'primary'}`} onClick={exit}>{following ? 'Back to the course' : 'See the songs'}</button>
          </div>
        </div>}
        {step?.kind === 'info' && <Info step={step} done={next} last={i + 1 < steps.length ? 'Next' : lesson.rhythm ? 'Try it' : 'Done'} />}
        {step?.kind === 'change' && <Change step={step} done={next} />}
        {step?.kind === 'mic' && <MicStep done={next} />}
        {step?.kind === 'tune' && <><h1>Tune all six strings</h1><Tuner onAllTuned={() => setTuned(true)} />{tuned && <button className="btn primary big" onClick={next}>All in tune. Next</button>}</>}
        {step?.kind === 'pluck' && <Pluck step={step} done={next} />}
        {step?.kind === 'fingers' && <Fingers chord={step.chord} done={next} />}
        {step?.kind === 'pickthrough' && <PickThrough chord={step.chord} done={next} />}
        {step?.kind === 'strum' && <Strums title={`Strum ${step.chord} ${step.times} times`} sequence={Array(step.times).fill(step.chord)} done={next} />}
        {step?.kind === 'switch' && <Strums title={`Switch between ${step.a} and ${step.b}`} sequence={Array.from({ length: step.times }, (_, k) => (k % 2 ? step.b : step.a))} done={next} />}
      </div>
      {listens && <footer className="lessonfoot"><MicStatus /><button className="link" onClick={next}>{progress.lessons[lesson.id] ? 'Skip this step' : 'Mic not picking it up? Move on'}</button></footer>}
    </div>
  );
}
