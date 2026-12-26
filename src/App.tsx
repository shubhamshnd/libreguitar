import { useEffect, useState } from 'react';
import { App as Phone } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Icon, Logo } from './components/ui';
import type { Lesson, Unit } from './data/course';
import type { Song } from './music/chart';
import { CoursePath } from './screens/CoursePath';
import { Songs } from './screens/Songs';
import { Practice } from './screens/Practice';
import { Chords } from './screens/Chords';
import { TunerScreen } from './screens/Tuner';
import { SettingsScreen } from './screens/Settings';
import { LessonRunner } from './screens/LessonRunner';
import { Player } from './screens/Player';
import { SongEditor } from './screens/SongEditor';
import { SongStore } from './screens/SongStore';
import { clearError, finishLesson, isDesktop, streak, today, useStore } from './store';

export type Tab = 'path' | 'songs' | 'practice' | 'chords' | 'tuner' | 'settings';
export type Route =
  | { name: Tab }
  | { name: 'lesson'; unit: Unit; lesson: Lesson }
  | { name: 'play'; song: Song; from: Tab; lesson?: string }
  | { name: 'edit'; song?: Song }
  | { name: 'store' }
  | { name: 'drill'; a: string; b: string };
export type Go = (r: Route) => void;

const TABS: [Tab, string][] = [['path', 'Learn'], ['songs', 'Songs'], ['practice', 'Practice'], ['chords', 'Chords'], ['tuner', 'Tuner'], ['settings', 'Settings']];

/** Where the phone's or browser's back button leads. */
const parent = (r: Route): Route => ({ name: r.name === 'play' ? r.from : r.name === 'edit' || r.name === 'store' ? 'songs' : r.name === 'drill' ? 'practice' : 'path' });
if (Capacitor.isNativePlatform()) void Phone.addListener('backButton', ({ canGoBack }) => { if (canGoBack && history.state === 'inside') history.back(); else void Phone.minimizeApp(); });

export function App() {
  const { ready, progress, error } = useStore();
  const [route, go] = useState<Route>({ name: 'path' });
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0); }, [route]);
  useEffect(() => {
    if (isDesktop) return;
    // One history entry stands for "not on the first screen", so back always climbs one level and then leaves.
    if (route.name !== 'path' && history.state !== 'inside') history.pushState('inside', '');
    const back = () => go(parent(route));
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [route]);
  if (!ready) return null;

  const toast = error && <div className="toast" role="alert"><span>{error}</span><button className="btn small" onClick={clearError}>Dismiss</button></div>;
  if (route.name === 'lesson') return <><LessonRunner key={route.lesson.id} unit={route.unit} lesson={route.lesson} go={go} />{toast}</>;
  if (route.name === 'play') return <><Player key={route.song.id} song={route.song} lesson={Boolean(route.lesson)} go={go}
    onPassed={route.lesson ? () => finishLesson(route.lesson!) : undefined} onExit={() => go({ name: route.from })} />{toast}</>;

  const tab: Tab = route.name === 'edit' || route.name === 'store' ? 'songs' : route.name === 'drill' ? 'practice' : route.name;
  const days = streak(progress);
  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <div className="brand"><Logo />LibreGuitar</div>
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go({ name: id })}><Icon name={id} />{label}</button>
        ))}
        <div className="railfoot">
          <strong>{today(progress)} min today</strong>
          <span>{days ? `${days} day streak` : 'Play today to start a streak'}</span>
        </div>
      </nav>
      <main>
        {route.name === 'path' && <CoursePath go={go} />}
        {route.name === 'songs' && <Songs go={go} />}
        {route.name === 'store' && <SongStore go={go} />}
        {route.name === 'edit' && <SongEditor key={route.song?.id ?? 'new'} song={route.song} go={go} />}
        {route.name === 'practice' && <Practice go={go} />}
        {route.name === 'drill' && <Practice key={route.a + route.b} go={go} a={route.a} b={route.b} />}
        {route.name === 'chords' && <Chords />}
        {route.name === 'tuner' && <TunerScreen />}
        {route.name === 'settings' && <SettingsScreen />}
      </main>
      {toast}
    </div>
  );
}
