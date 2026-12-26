import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { COURSE, type Unit } from './data/course';
import { SONGS } from './data/songs';
import { applyFingerings, chordKey, shapeId, type Shape } from './music/chords';
import { slug, songChords, songToText, textToSong, type Song } from './music/chart';

export interface Settings { unlockAll: boolean; sensitivity: number; deviceId: string; headphones: boolean; leftHanded: boolean; fingerings: Record<string, string> }
export interface Progress {
  lessons: Record<string, true>;
  songs: Record<string, { stars: number; best: number; plays: number }>;
  changes: Record<string, number>;
  days: Record<string, number>;
  settings: Settings;
}
interface FileSong { id: string; text: string }
interface Bridge {
  load(): Promise<{ progress: Progress | null; songs: FileSong[]; recording?: boolean }>;
  listSongs(): Promise<FileSong[]>;
  saveProgress(p: Progress): Promise<void>;
  saveSong(id: string, text: string): Promise<void>;
  deleteSong(id: string): Promise<void>;
  openFolder(): Promise<unknown>;
  youtube(q: string): Promise<void>;
  sponsor(): Promise<void>;
  askMic(): Promise<boolean>;
  record(item: Float32Array | string): void;
  micSettings(): Promise<void>;
  onSongsChanged(cb: () => void): void;
}
declare global { interface Window { libreguitar?: Bridge } }

/** Phones may clear a web page's storage when space runs low, so the phone apps use the system's own settings store. */
const native = Capacitor.isNativePlatform();
const readKey = async (k: string) => (native ? (await Preferences.get({ key: k })).value : localStorage.getItem(k));
const writeKey = async (k: string, v: unknown) => { const value = JSON.stringify(v); if (native) await Preferences.set({ key: k, value }); else localStorage.setItem(k, value); };
const local = async (k: string) => { try { return JSON.parse((await readKey(k)) ?? 'null'); } catch { return null; } };
const localSongs = async (): Promise<Record<string, string>> => (await local('songs')) ?? {};
/** The home screen widgets draw the streak and calendar from the days you played. */
const Streak = registerPlugin<{ update(o: { days: string[] }): Promise<void> }>('Streak');
const tellWidget = async (p: Progress | null) => { if (native) await Streak.update({ days: playedDays(p) }).catch(console.error); };
export const playedDays = (p: Progress | null) => Object.keys(p?.days ?? {}).filter((d) => p!.days[d] > 0).sort();
const songFiles = async () => Object.entries(await localSongs()).map(([id, text]) => ({ id, text }));
const MAX_SONG_BYTES = 200_000;
export const bridge: Bridge = window.libreguitar ?? {
  load: async () => { const progress = await local('progress'); void tellWidget(progress); return { progress, songs: await songFiles() }; },
  listSongs: songFiles,
  saveProgress: async (p) => { await writeKey('progress', p); await tellWidget(p); },
  saveSong: async (id, text) => writeKey('songs', { ...(await localSongs()), [id]: text }),
  deleteSong: async (id) => { const s = await localSongs(); delete s[id]; await writeKey('songs', s); },
  openFolder: async () => undefined, askMic: async () => true, record: () => undefined, micSettings: async () => undefined,
  youtube: async (q) => { window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank', 'noopener'); },
  sponsor: async () => { window.open('https://github.com/sponsors/shubhamshnd', '_blank', 'noopener'); },
  onSongsChanged: () => undefined,
};
export const isDesktop = Boolean(window.libreguitar);
/** The phone app stores want tips to go through their own billing, so the phone apps do not link to the sponsor page. */
export const canSponsor = !native;

const EMPTY: Progress = { lessons: {}, songs: {}, changes: {}, days: {}, settings: { unlockAll: false, sensitivity: 1, deviceId: '', headphones: false, leftHanded: false, fingerings: {} } };

let state: { ready: boolean; progress: Progress; custom: Song[]; error: string; recording: boolean } = { ready: false, progress: EMPTY, custom: [], error: '', recording: false };
const subs = new Set<() => void>();
const set = (p: Partial<typeof state>) => { state = { ...state, ...p }; applyFingerings(state.progress.settings.fingerings); subs.forEach((f) => f()); };
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export const getState = () => state;
const fail = (what: string) => (e: unknown) => { console.error(e); set({ error: `${what} ${e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : ''}`.trim() }); };
export const clearError = () => set({ error: '' });

const toCustom = (l: FileSong[]) => l.map((f) => textToSong(f.text, f.id));
export async function init() {
  try {
    const d = await bridge.load();
    set({ ready: true, recording: Boolean(d.recording), custom: toCustom(d.songs), progress: d.progress ? { ...EMPTY, ...d.progress, settings: { ...EMPTY.settings, ...d.progress.settings } } : EMPTY });
  } catch (e) { fail('Could not load your progress.')(e); set({ ready: true }); }
  bridge.onSongsChanged(async () => { try { set({ custom: toCustom(await bridge.listSongs()) }); } catch (e) { fail('Could not read the songs folder.')(e); } });
}

function update(f: (p: Progress) => Progress) {
  const progress = f(state.progress);
  set({ progress });
  bridge.saveProgress(progress).catch(fail('Could not save your progress.'));
}
export const finishLesson = (id: string) => update((p) => ({ ...p, lessons: { ...p.lessons, [id]: true } }));
export const finishSong = (id: string, stars: number, accuracy: number) => update((p) => {
  const o = p.songs[id] ?? { stars: 0, best: 0, plays: 0 };
  return { ...p, songs: { ...p.songs, [id]: { stars: Math.max(o.stars, stars), best: Math.max(o.best, accuracy), plays: o.plays + 1 } } };
});
export const pairKey = (a: string, b: string) => [a, b].sort().join('-');
export const finishChanges = (a: string, b: string, n: number) => update((p) => ({ ...p, changes: { ...p.changes, [pairKey(a, b)]: Math.max(n, p.changes[pairKey(a, b)] ?? 0) } }));
export const setSettings = (s: Partial<Settings>) => update((p) => ({ ...p, settings: { ...p.settings, ...s } }));
export const chooseFingering = (chord: string, shape: Shape) => setSettings({ fingerings: { ...state.progress.settings.fingerings, [chordKey(chord)]: shapeId(shape) } });
export const resetProgress = () => update((p) => ({ ...EMPTY, settings: p.settings }));

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addPractice = (seconds: number) => { if (seconds >= 5) update((p) => ({ ...p, days: { ...p.days, [dayKey()]: (p.days[dayKey()] ?? 0) + seconds / 60 } })); };
export function streak(p: Progress): number {
  const d = new Date();
  if (!p.days[dayKey(d)]) d.setDate(d.getDate() - 1); // today is not over yet
  let n = 0;
  while (p.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const today = (p: Progress) => Math.round(p.days[dayKey()] ?? 0);

/** Your version of a song replaces the built-in one with the same id. */
export function allSongs(s = state): Song[] {
  const mine = new Map(s.custom.map((c) => [c.id, c]));
  return [...s.custom.filter((c) => !SONGS.some((b) => b.id === c.id)), ...SONGS.map((b) => mine.get(b.id) ?? b)];
}
export const isBuiltIn = (id: string) => SONGS.some((b) => b.id === id);
export async function saveSong(song: Song): Promise<boolean> {
  try { await bridge.saveSong(song.id, songToText(song)); set({ custom: toCustom(await bridge.listSongs()) }); return true; } catch (e) { fail('Could not save the song.')(e); return false; }
}
export async function deleteSong(id: string) {
  try { await bridge.deleteSong(id); set({ custom: toCustom(await bridge.listSongs()) }); } catch (e) { fail('Could not delete the song.')(e); }
}
export function freshId(title: string): string {
  const base = slug(title), used = new Set(allSongs().map((s) => s.id));
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}
/** The song store is the songs folder on GitHub. Anyone can write there, so its list is checked before use. */
const STORE = 'https://raw.githubusercontent.com/shubhamshnd/libreguitar/main/songs/index.json';
let shelf: Song[] | null = null;
export async function storeSongs(): Promise<Song[]> {
  if (shelf) return shelf;
  const r = await fetch(STORE, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`The song store answered ${r.status}`);
  const list: unknown = await r.json();
  if (!Array.isArray(list)) throw new Error('The song store list is damaged');
  const songs = new Map<string, Song>();
  for (const f of list) {
    if (typeof f?.id !== 'string' || typeof f.text !== 'string' || f.text.length > MAX_SONG_BYTES) continue;
    const s = textToSong(f.text, slug(f.id));
    if (!isBuiltIn(s.id) && songChords(s).length) songs.set(s.id, s);
  }
  return (shelf = [...songs.values()].sort((a, b) => a.title.localeCompare(b.title)));
}

export const SONGS_TO_PASS = 2;
export const songsPassed = (u: Unit, p: Progress) => u.songs.filter((id) => (p.songs[id]?.stars ?? 0) > 0).length;
export const unitDone = (u: Unit, p: Progress) => u.lessons.every((l) => p.lessons[l.id]) && songsPassed(u, p) >= Math.min(SONGS_TO_PASS, u.songs.length);
export const unitOpen = (i: number, p: Progress) => p.settings.unlockAll || i === 0 || COURSE.slice(0, i).every((u) => unitDone(u, p));
/** Chords you have finished the lesson for. */
export const knownChords = (p: Progress) => COURSE.flatMap((u) => (u.chord && p.lessons[`learn-${u.chord}`] ? [u.chord] : []));
