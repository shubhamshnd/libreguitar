import { useState } from 'react';
import { ChordDiagram, FingerPicker, Icon, MicStatus, Page } from '../components/ui';
import { CHORD_ORDER } from '../data/course';
import { checkChord } from '../audio/detect';
import { hearChord, mutedHint, useMic } from '../audio/engine';
import { fingerSteps, getShape } from '../music/chords';

const MORE = ['E7', 'A7', 'D7', 'G7', 'C7', 'B7', 'Em7', 'Am7', 'Dm7', 'Cmaj7', 'Fmaj7', 'Dsus4', 'Dsus2', 'Asus4', 'Asus2', 'Cadd9', 'F#m', 'C#m', 'Gm', 'Cm', 'B', 'Bb'];

export function Chords() {
  const [pick, setPick] = useState('Em');
  const [text, setText] = useState('');
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const typed = text.trim() && getShape(text.trim()) ? text.trim() : null;
  const chord = typed ?? pick, shape = getShape(chord)!;
  useMic((f) => {
    if (!f.loud) return;
    const r = checkChord(f.samples, f.sampleRate, chord);
    if (r.match) setResult({ ok: true, msg: `That’s ${chord}.` });
    else if (f.time - f.lastOnset < 0.5 && f.time - f.lastOnset > 0.25) setResult({ ok: false, msg: r.score > 0.75 && mutedHint(chord, r.missing) || `Not ${chord} yet. Closest match: ${r.heard}.` });
  });
  const choose = (c: string) => { setPick(c); setText(''); setResult(null); };
  return (
    <Page title="Chords" lead="Look up a shape, hear it, then play it and see if the app agrees.">
      <div className="chordpage">
        <div className="chordlist">
          <label className="field">Find any chord<input value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} placeholder="F#m7" aria-invalid={Boolean(text.trim() && !typed)} /></label>
          {text.trim() && !typed && <p className="err">I don’t know that name. Try something like Am, G7 or Dsus4.</p>}
          <h2>In the course</h2>
          <div className="chordpick">{CHORD_ORDER.map((c) => <button key={c} aria-pressed={chord === c} onClick={() => choose(c)}>{c}</button>)}</div>
          <h2>More shapes</h2>
          <div className="chordpick">{MORE.map((c) => <button key={c} aria-pressed={chord === c} onClick={() => choose(c)}>{c}</button>)}</div>
        </div>
        <div className="chordview">
          <h2 className="chordname">{chord}</h2>
          <ChordDiagram chord={chord} size={280} />
          <FingerPicker chord={chord} onPick={() => setResult(null)} />
          <ol className="fingerlist">{fingerSteps(shape).map((f) => <li key={f.finger}><span className={`fdot f${f.finger}`}>{f.finger}</span>{f.text}</li>)}</ol>
          {shape.tip && <p>{shape.tip}</p>}
          <button className="btn" onClick={() => hearChord(chord, true)}><Icon name="sound" />Hear it</button>
          <MicStatus />
          <p className={`verdict ${result ? (result.ok ? 'ok' : 'no') : ''}`} aria-live="polite">{result?.msg ?? 'Strum it when you are ready.'}</p>
        </div>
      </div>
    </Page>
  );
}
