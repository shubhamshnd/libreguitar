import { useState } from 'react';
import type { Go } from '../App';
import { Icon, Stars } from '../components/ui';
import { COURSE, type Lesson, type Unit } from '../data/course';
import { allSongs, songsPassed, SONGS_TO_PASS, unitDone, unitOpen, useStore } from '../store';

export function CoursePath({ go }: { go: Go }) {
  const s = useStore(), p = s.progress;
  const found = COURSE.findIndex((u, i) => unitOpen(i, p) && !unitDone(u, p));
  const current = found < 0 ? COURSE.length - 1 : found;
  const [open, setOpen] = useState(current);
  const songs = new Map(allSongs(s).map((x) => [x.id, x]));

  const start = (u: Unit, l: Lesson) => go({ name: 'lesson', unit: u, lesson: l });
  const u = COURSE[current];
  const nextLesson = u.lessons.find((l) => !p.lessons[l.id]);
  const nextSong = u.songs.map((id) => songs.get(id)).find((x) => x && !p.songs[x.id]?.stars) ?? songs.get(u.songs[0]);
  const fresh = !Object.keys(p.lessons).length;

  return (
    <div className="page course">
      <section className="next">
        <div>
          <h1>{fresh ? 'Pick up your guitar' : nextLesson ? nextLesson.title : nextSong ? `Play ${nextSong.title}` : 'Keep playing'}</h1>
          <p>{fresh ? 'Ten chords, one at a time, with songs from the very first one. The app listens while you play.'
            : nextLesson ? `${u.title}. About ${nextLesson.minutes} minutes.`
            : `Finish ${SONGS_TO_PASS} songs to open the next fret. ${songsPassed(u, p)} done so far.`}</p>
        </div>
        <button className="btn primary big" onClick={() => (nextLesson ? start(u, nextLesson) : nextSong && go({ name: 'play', song: nextSong, from: 'path' }))}>
          <Icon name="play" fill />{fresh ? 'Start lesson one' : 'Continue'}
        </button>
      </section>

      <ol className="neck">
        {COURSE.map((unit, i) => {
          const unlocked = unitOpen(i, p), done = unitDone(unit, p), isOpen = open === i;
          return (
            <li key={unit.id} className={`fretrow ${unlocked ? '' : 'locked'} ${done ? 'done' : ''} ${i === current ? 'current' : ''}`}>
              <div className="wood" aria-hidden="true"><span className="inlay">{done ? <Icon name="check" size={30} /> : unit.chord ?? '1'}</span></div>
              <div className="unit">
                <button className="unithead" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                  <span><strong>{unit.chord ? `${unit.chord}: ` : ''}{unit.title}</strong><small>{unit.blurb}</small></span>
                  <span className="count">{unlocked
                    ? `${unit.lessons.filter((l) => p.lessons[l.id]).length}/${unit.lessons.length} lessons${unit.songs.length ? `, ${unit.songs.length} songs` : ''}`
                    : <><Icon name="lock" size={16} />Finish the fret above</>}</span>
                </button>
                {isOpen && (
                  <div className="unitbody">
                    <div className="lessons">
                      {unit.lessons.map((l) => (
                        <button key={l.id} className={`lesson ${p.lessons[l.id] ? 'done' : ''}`} disabled={!unlocked} onClick={() => start(unit, l)}>
                          <Icon name={p.lessons[l.id] ? 'check' : 'play'} size={16} fill={!p.lessons[l.id]} />{l.title}<small>{l.minutes} min</small>
                        </button>
                      ))}
                    </div>
                    {unit.songs.length > 0 && (
                      <ul className="unitsongs">
                        {unit.songs.map((id) => songs.get(id)).map((x) => x && (
                          <li key={x.id}><button disabled={!unlocked} onClick={() => go({ name: 'play', song: x, from: 'path' })}>
                            <span><strong>{x.title}</strong><small>{x.artist}</small></span><Stars n={p.songs[x.id]?.stars ?? 0} />
                          </button></li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
