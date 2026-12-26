import { useMemo, useRef, useState } from 'react';
import type { Go } from '../App';
import { ChordDiagram, Icon, Page, StrumPattern } from '../components/ui';
import { CHORD_ORDER } from '../data/course';
import { cleanStrum, easiestCapo, parseChart, songChords, transposeChart, type Song } from '../music/chart';
import { deleteSong, freshId, isBuiltIn, knownChords, saveSong, useStore, isDesktop } from '../store';

const EXAMPLE = `[Verse]
G        D
Words can go under the chords
Em       C

[Chorus]
| G D | Em C | x2`;
const PRESETS: Record<number, [string, string][]> = {
  4: [['Once a bar', 'D-------'], ['Every beat', 'D-D-D-D-'], ['Pop', 'D-D-DUD-'], ['Campfire', 'D-DU-UDU']],
  3: [['Once a bar', 'D-----'], ['Every beat', 'D-D-D-'], ['Waltz', 'D-DUDU']],
};

export function SongEditor({ song, go }: { song?: Song; go: Go }) {
  const { progress } = useStore();
  const [d, setD] = useState<Song>(song ?? { id: '', title: '', artist: '', bpm: 80, beatsPerBar: 4, capo: 0, strum: 'D-D-D-D-', chart: '', custom: true });
  const [sure, setSure] = useState<'delete' | 'leave' | null>(null);
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState('');
  const dirty = useRef(false);
  const taps = useRef<number[]>([]);
  const set = (p: Partial<Song>) => { dirty.current = true; setD((o) => ({ ...o, ...p })); };
  const parsed = useMemo(() => parseChart(d.chart, d.beatsPerBar), [d.chart, d.beatsPerBar]);
  const chords = songChords(d);
  const known = knownChords(progress);
  const ok = Boolean(d.title.trim()) && chords.length > 0;

  const save = async (play: boolean) => {
    setTried(true);
    if (!ok) return;
    const s: Song = { ...d, title: d.title.trim(), artist: d.artist.trim(), bpm: Math.min(240, Math.max(30, d.bpm || 80)), id: d.id || freshId(d.title), custom: true };
    if (await saveSong(s)) { dirty.current = false; go(play ? { name: 'play', song: s, from: 'songs' } : { name: 'songs' }); }
  };
  const tap = () => {
    const n = performance.now();
    taps.current = [...taps.current.filter((x) => n - x < 6000).slice(-7), n];
    if (taps.current.length > 1 && n - taps.current.at(-2)! > 2200) taps.current = [n];
    if (taps.current.length >= 3) set({ bpm: Math.min(240, Math.max(30, Math.round(60000 / ((n - taps.current[0]) / (taps.current.length - 1))))) });
  };
  const easier = () => {
    const e = easiestCapo(d, known.length ? known : CHORD_ORDER, CHORD_ORDER);
    if (e.chart === d.chart) { setNote('This is already the easiest version for the chords you know.'); return; }
    set({ chart: e.chart, capo: e.capo });
    setNote(`Done. ${e.capo ? `Put a capo on fret ${e.capo} to match the recording.` : 'No capo needed to match the recording.'}`);
  };

  return (
    <Page title={song ? 'Edit song' : 'Add a song'} lead={song ? undefined : 'Copy the chords from any chord site and paste them in. Words are optional.'} actions={<>
      <button className="btn" onClick={() => (dirty.current ? setSure('leave') : go({ name: 'songs' }))}>Cancel</button>
      <button className="btn" onClick={() => void save(false)}>Save</button>
      <button className="btn primary" onClick={() => void save(true)}><Icon name="play" fill />Save and play</button>
    </>}>
      {sure === 'leave' && <div className="notice" role="alert"><strong>Leave without saving?</strong><button className="btn small danger" onClick={() => go({ name: 'songs' })}>Discard changes</button><button className="btn small" onClick={() => setSure(null)}>Keep editing</button></div>}
      <div className="editor">
        <div className="editleft">
          <div className="two">
            <label className="field">Title<input value={d.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={tried && !d.title.trim()} />{tried && !d.title.trim() && <small className="err">Give the song a title.</small>}</label>
            <label className="field">Artist<input value={d.artist} onChange={(e) => set({ artist: e.target.value })} /></label>
          </div>
          <label className="field">Chords
            <textarea value={d.chart} onChange={(e) => { set({ chart: e.target.value }); setNote(''); }} placeholder={EXAMPLE} spellCheck={false} rows={16} aria-invalid={tried && !chords.length} />
            {tried && !chords.length && <small className="err">Add at least one chord, like G or Am.</small>}
          </label>
          <details><summary>How to write chords</summary>
            <ul><li><code>G D Em C</code> plays each chord for one bar.</li><li><code>| G D | Em |</code> puts G and D in the same bar.</li><li><code>x2</code> at the end repeats the line.</li><li><code>[Chorus]</code> on its own line starts a new part.</li><li><code>NC</code> is a bar of silence.</li><li>Words under a chord line show while you play.</li></ul>
          </details>
        </div>
        <div className="editright">
          <div className="two">
            <label className="field">Speed (beats per minute)<span className="joined"><input type="number" min={30} max={240} value={d.bpm || ''} onChange={(e) => set({ bpm: Number(e.target.value) })} /><button type="button" className="btn" onClick={tap}>Tap</button></span></label>
            <label className="field">Beats in a bar<select value={d.beatsPerBar} onChange={(e) => { const n = Number(e.target.value); set({ beatsPerBar: n, strum: cleanStrum(PRESETS[n]?.[1][1] ?? 'D-', n) }); }}>{[2, 3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
          <div className="field">Strumming<StrumPattern pattern={d.strum} onToggle={(i) => { const c = { D: 'U', U: '-', '-': 'D' }[d.strum[i]]!; set({ strum: cleanStrum(d.strum.slice(0, i) + c + d.strum.slice(i + 1), d.beatsPerBar) }); }} />
            {PRESETS[d.beatsPerBar] && <div className="seg">{PRESETS[d.beatsPerBar].map(([l, p]) => <button type="button" key={p} aria-pressed={d.strum === p} onClick={() => set({ strum: p })}>{l}</button>)}</div>}
          </div>
          <div className="field">Key
            <div className="row">
              <button type="button" className="btn" disabled={!chords.length} onClick={() => set({ chart: transposeChart(d.chart, -1) })}>Down</button>
              <button type="button" className="btn" disabled={!chords.length} onClick={() => set({ chart: transposeChart(d.chart, 1) })}>Up</button>
              <button type="button" className="btn" disabled={!chords.length} onClick={easier}>Make it easier</button>
              <label className="inline">Capo<select value={d.capo} onChange={(e) => set({ capo: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{i || 'None'}</option>)}</select></label>
            </div>
            {note && <small role="status">{note}</small>}
          </div>
          <section className="preview" aria-label="Preview">
            {parsed.problems.length > 0 && <p className="err" role="alert">{parsed.problems.join('. ')}. It will be skipped.</p>}
            {!chords.length ? <p className="hint">Your song appears here as you type.</p> : <>
              <div className="minichords">{chords.map((c) => <ChordDiagram key={c} chord={c} size={84} label />)}</div>
              {parsed.sections.map((s, i) => <div key={i}><h2>{s.name}</h2>{s.lines.map((l, j) => <div key={j} className="pline"><div className="bars">{l.bars.map((b, k) => <span key={k}>{b.map((x) => x.chord ?? '–').join(' ')}</span>)}</div>{l.lyric && <small>{l.lyric}</small>}</div>)}</div>)}
            </>}
          </section>
          {song?.custom && (sure === 'delete'
            ? <div className="row"><span>{isBuiltIn(song.id) ? 'Go back to the original version?' : isDesktop ? 'Move this song to the Trash?' : 'Delete this song for good?'}</span><button className="btn danger" onClick={() => void deleteSong(song.id).then(() => go({ name: 'songs' }))}>{isBuiltIn(song.id) ? 'Restore original' : 'Delete song'}</button><button className="btn" onClick={() => setSure(null)}>Keep it</button></div>
            : <button className="btn" onClick={() => setSure('delete')}>{isBuiltIn(song.id) ? 'Restore original' : 'Delete song'}</button>)}
        </div>
      </div>
    </Page>
  );
}
