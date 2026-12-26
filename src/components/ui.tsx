import { useRef, useState, type ReactNode } from 'react';
import { getShape, shapeId, shapesFor, type Shape } from '../music/chords';
import { mic, useMic, useMicState } from '../audio/engine';
import { bridge, chooseFingering, isDesktop, useStore } from '../store';

const PATHS: Record<string, string> = {
  path: 'M7 3v18M12 3v18M17 3v18M4 8h16M4 15h16',
  songs: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  practice: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  chords: 'M4 5h16v15H4zM4 10h16M4 15h16M9.3 5v15M14.7 5v15',
  tuner: 'M4 17a8 8 0 1 1 16 0M12 17l3-7',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
  play: 'M7 4.5v15l12-7.5z', pause: 'M8 5v14M16 5v14', back: 'M15 5l-7 7 7 7', check: 'M5 12.5l4.5 4.5L19 7.5', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  restart: 'M4 5v5h5M4.6 10A8 8 0 1 1 4 13.5', plus: 'M12 5v14M5 12h14', sound: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6', mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3ZM6 12a6 6 0 0 0 12 0M12 18v3', edit: 'M4 20l1-4L16 5l3 3L8 19z', out: 'M8 6h10v10M18 6L7 17',
};
export const Icon = ({ name, size = 22, fill = false }: { name: string; size?: number; fill?: boolean }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** A guitar pick with a line climbing through three finger dots. Same drawing as build/icon.svg. */
export const Logo = ({ size = 34 }: { size?: number }) => (
  <svg className="logo" width={size} height={size} viewBox="222 250 580 580" aria-hidden="true">
    <path className="logopick" d="M512 262C640 262 742 292 778 334C806 368 794 430 764 498C716 606 634 720 562 796C534 826 490 826 462 796C390 720 308 606 260 498C230 430 218 368 246 334C282 292 384 262 512 262Z" />
    <path className="logopath" d="M512 672L420 520L604 400" />
    {[[512, 672], [420, 520], [604, 400]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="60" />)}
  </svg>
);

export const Stars = ({ n, size = 16 }: { n: number; size?: number }) => (
  <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map((i) => <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i <= n ? 'on' : ''}><path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.7L12 17.5l-5.9 3.3 1.3-6.7L2.5 9.5l6.6-.8z" /></svg>)}
  </span>
);

export type StringState = 'ok' | 'now' | 'bad' | undefined;

/** A chord box. Dot colours always mean the same finger, everywhere in the app. */
export function ChordDiagram({ chord, shape: given, size = 160, onlyFingers, strings = [], label = false, capo = 0 }: { chord: string; shape?: Shape; size?: number; onlyFingers?: number[]; strings?: StringState[]; label?: boolean; capo?: number }) {
  const { leftHanded } = useStore().progress.settings;
  const shape = given ?? getShape(chord);
  if (!shape) return null;
  const used = shape.frets.filter((f) => f > 0);
  const base = Math.max(...used, 0) <= 4 ? 1 : Math.min(...used);
  const rows = 4, x0 = 24, dx = 20, y0 = 30, dy = 27;
  const x = (i: number) => x0 + (leftHanded ? 5 - i : i) * dx, y = (f: number) => y0 + (f - base + 0.5) * dy;
  const say = shape.frets.map((f) => (f < 0 ? 'muted' : f === 0 ? 'open' : `fret ${f}`)).join(', ');
  return (
    <figure className="chordbox" style={{ width: size }}>
      {label && <figcaption>{chord}</figcaption>}
      <svg viewBox="0 0 148 146" role="img" aria-label={`${chord} chord, thickest string to thinnest: ${say}`}>
        {Array.from({ length: rows + 1 }, (_, r) => <line key={r} x1={x0} x2={x0 + 5 * dx} y1={y0 + r * dy} y2={y0 + r * dy} className={r === 0 && base === 1 ? 'nut' : 'fret'} />)}
        {shape.frets.map((_, i) => <line key={i} x1={x(i)} x2={x(i)} y1={y0} y2={y0 + rows * dy} className={'string ' + (strings[i] ?? '')} strokeWidth={2.8 - i * 0.3} />)}
        {base > 1 && <text x={x0 - 13} y={y(base) + 4} className="fretno">{base}</text>}
        {capo > 0 && <text x={74} y={10} className="fretno">capo {capo}</text>}
        {shape.frets.map((f, i) => f <= 0 && (f === 0
          ? <circle key={i} cx={x(i)} cy={y0 - 11} r={4.6} className={'open ' + (strings[i] ?? '')} />
          : <path key={i} d={`M${x(i) - 4} ${y0 - 15}l8 8m0-8l-8 8`} className="mute" />))}
        {shape.barre && (!onlyFingers || onlyFingers.includes(1)) && <line x1={x(shape.barre.from)} x2={x(shape.barre.to)} y1={y(shape.barre.fret)} y2={y(shape.barre.fret)} className="barre" />}
        {shape.frets.map((f, i) => {
          const n = shape.fingers[i];
          if (f <= 0 || (onlyFingers && !onlyFingers.includes(n))) return null;
          return <g key={i} className={`dot f${n}`}><circle cx={x(i)} cy={y(f)} r={9.2} /><text x={x(i)} y={y(f) + 4.3}>{n}</text></g>;
        })}
      </svg>
    </figure>
  );
}

/** Pick how you like to hold a chord. The choice applies everywhere in the app. */
export function FingerPicker({ chord, onPick }: { chord: string; onPick?: () => void }) {
  useStore();
  const all = shapesFor(chord), now = getShape(chord);
  if (all.length < 2 || !now) return null;
  return (
    <div className="fingerpick">
      <p className="fplabel">Pick what feels comfortable</p>
      <div role="group" aria-label={`Ways to hold ${chord}`}>
        {all.map((s) => <button key={shapeId(s)} type="button" aria-pressed={s === now} onClick={() => { chooseFingering(chord, s); onPick?.(); }}><ChordDiagram chord={chord} shape={s} size={82} /><span>{s.name}</span></button>)}
      </div>
      <p className="hint" aria-live="polite">{now.why}</p>
    </div>
  );
}

/** One small button that steps through the same choices, for screens where the full picker would be in the way. */
export function ChangeFingers({ chord, hidden = false }: { chord: string; hidden?: boolean }) {
  useStore();
  const all = shapesFor(chord), at = all.indexOf(getShape(chord)!);
  if (all.length < 2) return null;
  return <button type="button" className="btn small ghost" style={hidden ? { visibility: 'hidden' } : undefined} onClick={() => chooseFingering(chord, all[(at + 1) % all.length])} aria-label={`Change fingers for ${chord}. Now ${all[at].name}, ${at + 1} of ${all.length}`} title={all[at].why}>Change fingers {at + 1}/{all.length}</button>;
}

export function StrumPattern({ pattern, active = -1, onToggle }: { pattern: string; active?: number; onToggle?: (i: number) => void }) {
  return (
    <div className="strum" role="group" aria-label={'Strum pattern: ' + [...pattern].map((c) => (c === 'D' ? 'down' : c === 'U' ? 'up' : 'rest')).join(', ')}>
      {[...pattern].map((c, i) => {
        const inner = <><b className={c === '-' ? 'rest' : ''}>{c === 'D' ? '↓' : c === 'U' ? '↑' : '·'}</b><small>{i % 2 ? '&' : i / 2 + 1}</small></>;
        const cls = `slot ${i === active ? 'active' : ''}`;
        return onToggle ? <button type="button" key={i} className={cls} onClick={() => onToggle(i)} aria-label={`Beat ${i % 2 ? `${(i + 1) / 2} and` : i / 2 + 1}: ${c === 'D' ? 'down' : c === 'U' ? 'up' : 'rest'}. Click to change.`}>{inner}</button> : <span key={i} className={cls}>{inner}</span>;
      })}
    </div>
  );
}

/** Live level plus a plain explanation when the mic is not working. */
export function MicStatus({ compact = false }: { compact?: boolean }) {
  const state = useMicState(), { recording } = useStore();
  const bar = useRef<HTMLElement>(null);
  const [loud, setLoud] = useState(false);
  useMic((f) => { if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.sqrt(f.level) * 2.4)})`; setLoud(f.loud); });
  if (state === 'denied' || state === 'missing') return (
    <div className="notice bad" role="alert">
      <strong>{state === 'missing' ? 'No microphone found.' : 'LibreGuitar can’t use the microphone.'}</strong>
      <span>{state === 'missing' ? 'Plug one in, then try again.' : isDesktop ? 'Allow it in your system privacy settings, then restart the app if it still does not listen.' : 'Allow the microphone for LibreGuitar in your browser or phone settings, then try again.'}</span>
      {state === 'denied' && isDesktop && <button className="btn small" onClick={() => void bridge.micSettings()}>Open settings</button>}
      <button className="btn small" onClick={() => mic.restart()}>Try again</button>
    </div>
  );
  return (
    <div className={`micbar ${loud ? 'loud' : ''}`}>
      {recording && <strong>Recording</strong>}
      <Icon name="mic" size={18} /><span className="meter"><i ref={bar} /></span>
      {!compact && <span>{state === 'on' ? (loud ? 'Hearing you' : 'Listening') : 'Starting mic…'}</span>}
    </div>
  );
}

export const Page = ({ title, lead, actions, children }: { title: string; lead?: string; actions?: ReactNode; children: ReactNode }) => (
  <div className="page"><header className="pagehead"><div><h1>{title}</h1>{lead && <p>{lead}</p>}</div>{actions && <div className="actions">{actions}</div>}</header>{children}</div>
);
