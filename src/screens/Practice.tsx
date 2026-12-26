import { useEffect, useRef, useState } from 'react';
import type { Go } from '../App';
import { ChangeFingers, ChordDiagram, Icon, MicStatus, Page } from '../components/ui';
import { CHORD_ORDER } from '../data/course';
import { checkChord } from '../audio/detect';
import { useMic } from '../audio/engine';
import { finishChanges, knownChords, pairKey, useStore } from '../store';

const SECONDS = 60;

/** One-minute changes: the most effective beginner drill there is. */
export function Practice({ go, a: a0, b: b0 }: { go: Go; a?: string; b?: string }) {
  const { progress } = useStore();
  const known = knownChords(progress);
  const pool = known.length >= 2 ? known : ['Em', 'D'];
  const pairs = pool.flatMap((x, i) => pool.slice(i + 1).map((y) => [x, y] as const));
  const weakest = [...pairs].sort((p, q) => (progress.changes[pairKey(...p)] ?? 0) - (progress.changes[pairKey(...q)] ?? 0));
  const [a, setA] = useState(a0 ?? weakest[0][0]), [b, setB] = useState(b0 ?? weakest[0][1]);
  const [phase, setPhase] = useState<'idle' | 'ready' | 'go' | 'done'>('idle');
  const [left, setLeft] = useState(SECONDS), [count, setCount] = useState(0);
  const want = count % 2 ? b : a;
  const hits = useRef(0), score = useRef(0), prevBest = useRef(0);
  score.current = count;

  useEffect(() => {
    if (phase !== 'ready' && phase !== 'go') return;
    const end = performance.now() + (phase === 'ready' ? 3000 : SECONDS * 1000);
    setLeft(phase === 'ready' ? 3 : SECONDS);
    const t = setInterval(() => {
      const s = Math.ceil((end - performance.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s > 0) return;
      if (phase === 'ready') setPhase('go');
      else { finishChanges(a, b, Math.max(0, score.current - 1)); setPhase('done'); }
    }, 100);
    return () => clearInterval(t);
  }, [phase]);
  useMic((f) => {
    if (!f.loud || !checkChord(f.samples, f.sampleRate, want).match) { hits.current = 0; return; }
    if (++hits.current >= 2) { hits.current = 0; setCount((c) => c + 1); }
  }, phase === 'go');

  const begin = () => { prevBest.current = progress.changes[pairKey(a, b)] ?? 0; setCount(0); hits.current = 0; setPhase('ready'); };
  const changes = Math.max(0, count - 1), best = progress.changes[pairKey(a, b)] ?? 0;
  const busy = phase === 'ready' || phase === 'go';
  return (
    <Page title="One-minute changes" lead="Swap between two chords as many times as you can. 30 clean changes means you are ready for songs.">
      {!busy && <>
        <div className="pairpick">
          {([[a, setA, b], [b, setB, a]] as const).map(([v, set, other], k) => (
            <label key={k} className="field">{k ? 'To' : 'From'}
              <select value={v} onChange={(e) => { set(e.target.value); setPhase('idle'); }}>{CHORD_ORDER.filter((c) => c !== other).map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          ))}
          <button className="btn primary" onClick={begin}><Icon name="play" fill />{phase === 'done' ? 'Go again' : 'Start'}</button>
        </div>
        {phase === 'done' && <p className="result" role="status"><strong>{changes} changes.</strong> {changes > prevBest.current ? 'New best!' : `Your best is ${best}.`} {changes < 15 ? 'Slow and clean first, speed follows.' : changes < 30 ? 'Getting smoother.' : 'Song-ready.'}</p>}
      </>}
      {busy && <MicStatus />}
      <div className="drill">
        <div className={busy && want === a ? 'now' : ''}><h2>{a}</h2><ChordDiagram chord={a} size={210} /><ChangeFingers chord={a} hidden={busy} /></div>
        <div className="drillmid">{busy ? <><b>{phase === 'ready' ? left : changes}</b><span>{phase === 'ready' ? 'Get ready' : `changes, ${left}s left`}</span><button className="btn small" onClick={() => setPhase('idle')}>Stop</button></> : <><b>{best || '–'}</b><span>your best</span></>}</div>
        <div className={busy && want === b ? 'now' : ''}><h2>{b}</h2><ChordDiagram chord={b} size={210} /><ChangeFingers chord={b} hidden={busy} /></div>
      </div>
      {!busy && known.length >= 2 && <section><h2>Your slowest changes</h2><div className="chordpick wide">{weakest.slice(0, 8).map(([x, y]) => <button key={x + y} onClick={() => go({ name: 'drill', a: x, b: y })}>{x} – {y}<small>{progress.changes[pairKey(x, y)] ?? 'not tried'}</small></button>)}</div></section>}
    </Page>
  );
}
