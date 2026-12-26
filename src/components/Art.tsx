import { noteName, STRING_NAMES, TUNING } from '../music/chords';

export function Art({ kind, highlight }: { kind: 'hold' | 'strings' | 'pick' | 'diagram' | 'pattern'; highlight?: number }) {
  if (kind === 'strings') return (
    <svg className="art strings" viewBox="0 0 520 210" role="img" aria-label="Guitar neck seen from the player, low E at the top and high E at the bottom">
      <rect x="70" y="16" width="440" height="178" rx="6" className="woodfill" />
      <rect x="70" y="16" width="9" height="178" className="nutfill" />
      {[165, 250, 330, 405, 475].map((x) => <line key={x} x1={x} x2={x} y1="16" y2="194" className="fretline" />)}
      {[290, 440].map((x) => <circle key={x} cx={x} cy="105" r="9" className="inlaydot" />)}
      {TUNING.map((n, i) => { const y = 32 + i * 29; return <g key={i} className={highlight === i ? 'hl' : highlight !== undefined ? 'dim' : ''}><line x1="70" x2="510" y1={y} y2={y} strokeWidth={5.4 - i * 0.75} className="stringline" /><text x="36" y={y + 7}>{noteName(n)}</text><title>{STRING_NAMES[i]}</title></g>; })}
    </svg>
  );
  if (kind === 'pick') return (
    <svg className="art" viewBox="0 0 320 240" role="img" aria-label="A guitar pick pointing down with only its tip past the fingers">
      <path d="M92 58c40-26 96-26 136 0 12 9 8 30-2 50-16 34-40 66-58 86-5 6-11 6-16 0-18-20-42-52-58-86-10-20-14-41-2-50Z" className="pickfill" />
      <path d="M40 138c40-14 150-22 236-4" className="dash" /><text x="292" y="122" className="lbl" textAnchor="end">grip above the line</text>
      <path d="M176 198l38 14" className="ptr" /><text x="220" y="220" className="lbl">only this tip shows</text>
    </svg>
  );
  return (
    <svg className="art" viewBox="0 0 440 270" role="img" aria-label="Guitar held with the waist on the right thigh, thumb behind the neck and the neck tilted up">
      <g transform="rotate(-11 160 150)">
        <rect x="196" y="135" width="186" height="20" rx="3" className="woodfill" />
        {[222, 246, 270, 294, 318, 342].map((x) => <line key={x} x1={x} x2={x} y1="135" y2="155" className="fretline" />)}
        <path d="M380 130h38l6 6v18l-6 6h-38z" className="headfill" />
        <path d="M44 146c-4-46 28-72 64-68 22 2 30 16 50 16 18 0 26-12 44-10 26 2 38 26 38 62s-12 60-38 62c-18 2-26-10-44-10-20 0-28 14-50 16-36 4-60-22-64-68Z" className="bodyfill" />
        <circle cx="166" cy="146" r="25" className="hole" /><rect x="84" y="130" width="10" height="32" rx="3" className="woodfill" />
        <path d="M89 141h292M89 146h292M89 151h292" className="wires" />
      </g>
      <path d="M158 208v34" className="ptr" /><text x="158" y="260" className="lbl" textAnchor="middle">waist on your thigh</text>
      <path d="M322 134v52" className="ptr" /><text x="322" y="204" className="lbl" textAnchor="middle">thumb behind here</text>
      <path d="M396 82V50" className="ptr" /><text x="430" y="38" className="lbl" textAnchor="end">neck tilts up</text>
    </svg>
  );
}
