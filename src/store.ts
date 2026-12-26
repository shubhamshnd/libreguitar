import { useSyncExternalStore } from 'react';
import { COURSE, type Unit } from './data/course';
import { SONGS } from './data/songs';
import { slug, songChords, songToText, textToSong, type Song } from './music/chart';

export interface Settings { unlockAll: boolean; sensitivity: number; deviceId: string; headphones: boolean; leftHanded: boolean }
export interface Progress {
  lessons: Record<string, true>;
  songs: Record<string, { stars: number; best: number; plays: number }>;
  changes: Record<string, number>;
  days: Record<string, number>;
  settings: Settings;
}
interface FileSong { id: string; text: string }
interface Bridge {
  load(): Promise<{ progress: Progress | null; songs: FileSong[] }>;
  listSongs(): Promise<FileSong[]>;
  saveProgress(p: Progress): Promise<void>;
  saveSong(id: string, text: string): Promise<void>;
  deleteSong(id: string): Promise<void>;
  openFolder(): Promise<unknown>;
  importSongs(): Promise<FileSong[]>;
  youtube(q: string): Promise<void>;
  askMic(): Promise<boolean>;
  micSettings(): Promise<void>;
  onSongsChanged(cb: () => void): void;
}
declare global { interface Window { libreguitar?: Bridge } }

/** In a plain browser (npm run dev) fall back to localStorage so the UI still works. */
const local = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const localSongs = (): Record<string, string> => local('songs') ?? {};
export const bridge: Bridge = window.libreguitar ?? {
  load: async () => ({ progress: local('progress'), songs: Object.entries(localSongs()).map(([id, text]) => ({ id, text })) }),
  listSongs: async () => Object.entries(localSongs()).map(([id, text]) => ({ id, text })),
  saveProgress: async (p) => localStorage.setItem('progress', JSON.stringify(p)),
  saveSong: async (id, text) => localStorage.setItem('songs', JSON.stringify({ ...localSongs(), [id]: text })),
  deleteSong: async (id) => { const s = localSongs(); delete s[id]; localStorage.setItem('songs', JSON.stringify(s)); },
  openFolder: async () => undefined, importSongs: async () => [], askMic: async () => true, micSettings: async () => undefined,
  youtube: async (q) => { window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank', 'noopener'); },
  onSongsChanged: () => undefined,
};
export const isDesktop = Boolean(window.libreguitar);

const EMPTY: Progress = { lessons: {}, songs: {}, changes: {}, days: {}, settings: { unlockAll: false, sensitivity: 1, deviceId: '', headphones: false, leftHanded: false } };

let state: { ready: boolean; progress: Progress; custom: Song[]; error: string } = { ready: false, progress: EMPTY, custom: [], error: '' };
const subs = new Set<() => void>();
const set = (p: Partial<typeof state>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export const getState = () => state;
const fail = (what: string) => (e: unknown) => { console.error(e); set({ error: `${what} ${e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : ''}`.trim() }); };
export const clearError = () => set({ error: '' });

const toCustom = (l: FileSong[]) => l.map((f) => textToSong(f.text, f.id));
export async function init() {
  try {
    const d = await bridge.load();
    set({ ready: true, custom: toCustom(d.songs), progress: d.progress ? { ...EMPTY, ...d.progress, settings: { ...EMPTY.settings, ...d.progress.settings } } : EMPTY });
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
export async function importSongs(): Promise<number> {
  let n = 0;
  try {
    for (const f of await bridge.importSongs()) {
      const s = textToSong(f.text, slug(f.id));
      if (songChords(s).length && await saveSong({ ...s, id: freshId(s.title) })) n++;
      else if (!songChords(s).length) set({ error: `No chords found in "${f.id}".` });
    }
  } catch (e) { fail('Could not import.')(e); }
  return n;
}

export const SONGS_TO_PASS = 2;
export const songsPassed = (u: Unit, p: Progress) => u.songs.filter((id) => (p.songs[id]?.stars ?? 0) > 0).length;
export const unitDone = (u: Unit, p: Progress) => u.lessons.every((l) => p.lessons[l.id]) && songsPassed(u, p) >= Math.min(SONGS_TO_PASS, u.songs.length);
export const unitOpen = (i: number, p: Progress) => p.settings.unlockAll || i === 0 || COURSE.slice(0, i).every((u) => unitDone(u, p));
/** Chords you have finished the lesson for. */
export const knownChords = (p: Progress) => COURSE.flatMap((u) => (u.chord && p.lessons[`learn-${u.chord}`] ? [u.chord] : []));
