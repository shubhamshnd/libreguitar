import { useRef, useState } from 'react';
import { Icon, MicStatus, Page } from '../components/ui';
import { detectPitch, nearestString } from '../audio/detect';
import { hearString, useMic } from '../audio/engine';
import { noteName, STRING_NAMES, TUNING } from '../music/chords';

export function Tuner({ onAllTuned }: { onAllTuned?: () => void }) {
  const [read, setRead] = useState<{ index: number; cents: number } | null>(null);
  const [done, setDone] = useState<boolean[]>(Array(6).fill(false));
  const [target, setTarget] = useState<number | null>(null);
  const recent = useRef<{ index: number; cents: number }[]>([]);
  const lastHeard = useRef(0);
  const finished = useRef(false);
  useMic((f) => {
    const p = f.loud ? detectPitch(f.samples, f.sampleRate) : null;
    if (!p) { if (f.time - lastHeard.current > 1.5) { recent.current = []; setRead(null); } return; }
    let r = nearestString(p.freq, TUNING);
    if (target !== null) r = { index: target, cents: (12 * Math.log2(p.freq / (440 * 2 ** ((TUNING[target] - 69) / 12)))) * 100 };
    if (Math.abs(r.cents) > 600) return;
    lastHeard.current = f.time;
    if (recent.current.at(-1)?.index !== r.index) recent.current = [];
    recent.current = [...recent.current.slice(-5), r];
    const mid = recent.current.map((x) => x.cents).sort((a, b) => a - b)[recent.current.length >> 1];
    setRead({ index: r.index, cents: mid });
    if (recent.current.length >= 5 && recent.current.every((x) => Math.abs(x.cents) < 6) && !done[r.index]) {
      const d = done.map((v, i) => v || i === r.index);
      setDone(d);
      if (d.every(Boolean) && !finished.current) { finished.current = true; onAllTuned?.(); }
    }
  });
  const cents = read ? Math.max(-50, Math.min(50, read.cents)) : 0, good = read && Math.abs(read.cents) < 6;
  return (
    <div className="tuner">
      <div className={`dial ${good ? 'good' : ''}`}>
        <svg viewBox="0 0 320 170" aria-hidden="true">
          {Array.from({ length: 21 }, (_, i) => { const a = ((i - 10) * 6 * Math.PI) / 180, l = i % 5 === 0 ? 18 : 9; return <line key={i} x1={160 + Math.sin(a) * 140} y1={160 - Math.cos(a) * 140} x2={160 + Math.sin(a) * (140 - l)} y2={160 - Math.cos(a) * (140 - l)} className={i === 10 ? 'mid' : ''} />; })}
          <g className="needle" style={{ transform: `rotate(${(cents / 50) * 60}deg)`, opacity: read ? 1 : 0.25 }}><line x1="160" y1="160" x2="160" y2="36" /><circle cx="160" cy="160" r="8" /></g>
        </svg>
        <div className="note">{read ? noteName(TUNING[read.index]) : '–'}</div>
        <p aria-live="polite">{!read ? 'Pluck one string and let it ring.' : good ? 'In tune.' : `${STRING_NAMES[read.index]} string is too ${read.cents < 0 ? 'low. Tighten' : 'high. Loosen'} it ${Math.abs(read.cents) > 25 ? 'a bit' : 'a tiny bit'}.`}</p>
      </div>
      <div className="tunestrings">
        {TUNING.map((n, i) => (
          <div key={i} className={`tstring ${done[i] ? 'done' : ''} ${read?.index === i ? 'now' : ''}`}>
            <button aria-pressed={target === i} onClick={() => setTarget(target === i ? null : i)}><b>{noteName(n)}</b><small>{STRING_NAMES[i]}</small></button>
            <button className="iconbtn" aria-label={`Hear the ${STRING_NAMES[i]} string`} onClick={() => hearString(i)}><Icon name="sound" size={16} /></button>
          </div>
        ))}
      </div>
      <p className="hint">Strings way out? Click a string to lock the tuner to it, and compare with the speaker button.</p>
    </div>
  );
}
export const TunerScreen = () => <Page title="Tuner" lead="Tune before every session. Nothing sounds right otherwise."><MicStatus /><Tuner /></Page>;
