import { useEffect, useState } from 'react';
import type { Go } from '../App';
import { Page } from '../components/ui';
import { songChords, type Song } from '../music/chart';
import { knownChords, saveSong, storeSongs, useStore } from '../store';

export function SongStore({ go }: { go: Go }) {
  const s = useStore();
  const [songs, setSongs] = useState<Song[] | 'loading' | 'failed'>('loading');
  const [q, setQ] = useState('');
  const [ready, setReady] = useState(false);
  const [adding, setAdding] = useState('');
  const load = () => { setSongs('loading'); storeSongs().then(setSongs, (e) => { console.warn(e); setSongs('failed'); }); };
  useEffect(load, []);
  const known = knownChords(s.progress);
  const add = async (song: Song) => { setAdding(song.id); await saveSong(song); setAdding(''); };
  const list = Array.isArray(songs) ? songs.map((x) => ({ x, chords: songChords(x), mine: s.custom.find((c) => c.id === x.id) })) : [];
  const shown = list.filter(({ x, chords }) => `${x.title} ${x.artist}`.toLowerCase().includes(q.trim().toLowerCase()) && (!ready || chords.every((c) => known.includes(c))));
  return (
    <Page title="Song store" lead="Free songs from everyone who uses LibreGuitar. Add one and it is yours to play offline." actions={<button className="btn" onClick={() => go({ name: 'songs' })}>Back to my songs</button>}>
      {songs === 'loading' && <p className="empty" role="status">Loading songs…</p>}
      {songs === 'failed' && <div className="empty" role="alert"><p>Could not reach the song store. Check your internet connection. The songs you already have still work.</p><button className="btn" onClick={load}>Try again</button></div>}
      {Array.isArray(songs) && <>
        <div className="toolbar">
          <input type="search" aria-label="Search the store" placeholder="Search title or artist" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Filter">
            <button aria-pressed={!ready} onClick={() => setReady(false)}>All</button>
            <button aria-pressed={ready} onClick={() => setReady(true)}>I know the chords</button>
          </div>
        </div>
        {shown.length === 0 && <p className="empty">{ready && !q ? 'No songs here use only the chords you know yet. Learn another chord and look again.' : 'No songs match that.'}</p>}
        <ul className="songlist store">
          {shown.map(({ x, chords, mine }) => (
            <li key={x.id}>
              <span className="songname"><strong>{x.title}</strong><small>{x.artist}</small></span>
              <span className="chips">{chords.map((c) => <i key={c} className={known.includes(c) ? 'known' : ''}>{c}</i>)}</span>
              {mine
                ? <button className="btn small primary" aria-label={`Play ${x.title}`} onClick={() => go({ name: 'play', song: mine, from: 'songs' })}>Play</button>
                : <button className="btn small" aria-label={`Add ${x.title}`} disabled={adding !== ''} onClick={() => void add(x)}>{adding === x.id ? 'Adding…' : 'Add'}</button>}
            </li>
          ))}
        </ul>
        <p className="foot">These songs live in the songs folder at github.com/shubhamshnd/libreguitar. Anyone can suggest one there.</p>
      </>}
    </Page>
  );
}
