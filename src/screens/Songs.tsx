import { useMemo, useState } from 'react';
import type { Go } from '../App';
import { Icon, Page, Stars } from '../components/ui';
import { songChords } from '../music/chart';
import { allSongs, bridge, importSongs, isDesktop, knownChords, useStore } from '../store';

export function Songs({ go }: { go: Go }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'ready' | 'mine'>('all');
  const known = knownChords(s.progress);
  const list = useMemo(() => allSongs(s).map((x) => ({ x, chords: songChords(x) })), [s.custom]);
  const shown = list.filter(({ x, chords }) =>
    (x.title + ' ' + x.artist).toLowerCase().includes(q.trim().toLowerCase())
    && (filter === 'all' || (filter === 'mine' ? x.custom : chords.every((c) => known.includes(c)))));
  return (
    <Page title="Songs" lead="Play any of these, or add your own by pasting its chords." actions={<>
      {isDesktop && <button className="btn" onClick={() => void importSongs()}>Import files</button>}
      <button className="btn primary" onClick={() => go({ name: 'edit' })}><Icon name="plus" />Add a song</button>
    </>}>
      <div className="toolbar">
        <input type="search" aria-label="Search songs" placeholder="Search title or artist" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg" role="group" aria-label="Filter">
          {([['all', 'All'], ['ready', 'I know the chords'], ['mine', 'Added by me']] as const).map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
      </div>
      {shown.length === 0 && <p className="empty">{filter === 'mine' && !q ? 'You have not added a song yet. Paste chords from any chord site and it becomes playable.' : filter === 'ready' && !q ? 'Learn your first chord and songs will show up here.' : 'No songs match that.'}</p>}
      <ul className="songlist">
        {shown.map(({ x, chords }) => (
          <li key={x.id}>
            <button className="songmain" onClick={() => go({ name: 'play', song: x, from: 'songs' })}>
              <span className="songname"><strong>{x.title}</strong><small>{x.artist}</small></span>
              <span className="chips">{chords.map((c) => <i key={c} className={known.includes(c) ? 'known' : ''}>{c}</i>)}</span>
              <Stars n={s.progress.songs[x.id]?.stars ?? 0} />
            </button>
            <button className="iconbtn" aria-label={`Edit ${x.title}`} title="Edit" onClick={() => go({ name: 'edit', song: x })}><Icon name="edit" size={18} /></button>
          </li>
        ))}
      </ul>
      {isDesktop && <p className="foot">Your songs are plain text files. <button className="link" onClick={() => void bridge.openFolder()}>Open the songs folder</button> to back them up or drop new ones in.</p>}
    </Page>
  );
}
