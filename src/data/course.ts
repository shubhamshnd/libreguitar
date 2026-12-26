import { songChords } from '../music/chart';
import { SONGS } from './songs';

export type Step =
  | { kind: 'info'; title: string; body: string[]; art?: 'hold' | 'strings' | 'diagram' | 'pick' | 'pattern'; chord?: string; pattern?: string }
  | { kind: 'mic' }
  | { kind: 'tune' }
  | { kind: 'pluck'; title: string; strings: number[] }
  | { kind: 'fingers'; chord: string }
  | { kind: 'pickthrough'; chord: string }
  | { kind: 'strum'; chord: string; times: number }
  | { kind: 'switch'; a: string; b: string; times: number };

export interface Lesson { id: string; title: string; minutes: number; steps?: Step[]; rhythm?: { chart: string; strum: string; bpm: number } }
export interface Unit { id: string; chord?: string; title: string; blurb: string; lessons: Lesson[]; songs: string[] }

const chordLesson = (chord: string, title: string, ...tips: string[]): Lesson => ({
  id: `learn-${chord}`, title: `Learn ${chord}`, minutes: 5,
  steps: [
    { kind: 'info', title, body: tips, art: 'diagram', chord },
    { kind: 'fingers', chord },
    { kind: 'pickthrough', chord },
    { kind: 'strum', chord, times: 5 },
  ],
});
const switchLesson = (a: string, b: string, tip: string): Lesson => ({
  id: `switch-${a}-${b}`, title: `Switch ${a} and ${b}`, minutes: 4,
  steps: [{ kind: 'info', title: `From ${a} to ${b}`, body: [tip, 'Go as slowly as you like. A clean change matters more than a fast one.'] }, { kind: 'switch', a, b, times: 8 }],
});
const rhythm = (id: string, title: string, strum: string, chart: string, bpm: number, body: string[]): Lesson => ({
  id, title, minutes: 4, rhythm: { chart, strum, bpm }, steps: [{ kind: 'info', title, body, art: 'pattern', pattern: strum }],
});

/** Songs land in the unit of the last chord they need, so everything in a unit is always playable. */
const ORDER = ['Em', 'D', 'A', 'E', 'G', 'C', 'Am', 'Dm', 'F', 'Bm'];
const songsFor = (chord: string) =>
  SONGS.filter((s) => { const last = Math.max(...songChords(s).map((c) => ORDER.indexOf(c))); return ORDER[last] === chord; }).map((s) => s.id);

const unit = (chord: string, title: string, blurb: string, lessons: Lesson[]): Unit => ({ id: chord, chord, title, blurb, lessons, songs: songsFor(chord) });

export const COURSE: Unit[] = [
  {
    id: 'start', title: 'Start here', blurb: 'Hold it, tune it, make your first sounds.', songs: [],
    lessons: [
      {
        id: 'hold', title: 'Meet your guitar', minutes: 4,
        steps: [
          { kind: 'info', title: 'Sit comfortably', art: 'hold', body: ['Rest the curve of the body on your right thigh and keep the neck tilted slightly up.', 'Hold the neck with your left hand, thumb behind it, fingers curved over the strings.', 'Left-handed and holding it the other way round? Just swap left and right.'] },
          { kind: 'info', title: 'Six strings, thick to thin', art: 'strings', body: ['The thickest string is nearest your chin. That is low E.', 'Going down towards the floor: E, A, D, G, B, E.', 'The metal bars across the neck are frets. Fret 1 is the one furthest from the body.'] },
          { kind: 'info', title: 'Holding a pick', art: 'pick', body: ['Pinch it between your thumb and the side of your index finger, with only the tip showing.', 'Keep your wrist loose. No pick? Use the side of your thumb.'] },
        ],
      },
      { id: 'tune', title: 'Get in tune', minutes: 4, steps: [{ kind: 'mic' }, { kind: 'tune' }] },
      {
        id: 'pluck', title: 'Your first notes', minutes: 3,
        steps: [
          { kind: 'pluck', title: 'Pluck each string, thick to thin', strings: [0, 1, 2, 3, 4, 5] },
          { kind: 'pluck', title: 'Now jump around', strings: [5, 2, 4, 0, 3, 1] },
        ],
      },
      {
        id: 'read', title: 'Read a chord diagram', minutes: 2,
        steps: [
          { kind: 'info', title: 'A picture of the neck', art: 'diagram', chord: 'Em', body: ['Stand the guitar up facing you: that is the diagram. Lines going down are strings, with the thickest on the left.', 'A coloured dot is a finger. 1 is index, 2 middle, 3 ring, 4 pinky.', '○ above a string means play it open. × means leave it out.'] },
          { kind: 'info', title: 'Press right behind the fret', art: 'diagram', chord: 'Em', body: ['Put your fingertip close to the metal fret, on the side away from the body. It takes much less force and stops buzzing.', 'Sore fingertips are normal in the first two weeks. Short daily sessions beat one long one.'] },
        ],
      },
    ],
  },
  unit('Em', 'Your first chord', 'Two fingers, all six strings, instant music.', [
    chordLesson('Em', 'E minor', 'Only two fingers, side by side on fret 2.', 'Every string gets played, so strum with confidence.'),
    rhythm('rhythm-whole', 'Strum in time', 'D-------', '[Strum on 1]\n| Em | Em | Em | Em | x2', 70, ['Count 1, 2, 3, 4 out loud. Strum down on 1 and let it ring.', 'Keep your hand moving gently even when you are not strumming.']),
  ]),
  unit('D', 'Two chords', 'Your first change. This is where songs begin.', [
    chordLesson('D', 'D major', 'A small triangle on the three thinnest strings.', 'Skip the two thickest strings when you strum.'),
    switchLesson('Em', 'D', 'Lift both fingers together and picture the D triangle before you land.'),
    rhythm('rhythm-half', 'Two strums a bar', 'D---D---', '[Strum on 1 and 3]\n| Em | Em | D | D | x3', 72, ['Strum down on 1 and 3.', 'Use the gap after 3 to get ready for the next chord.']),
  ]),
  unit('A', 'Three in a row', 'Add A and unlock folk and country classics.', [
    chordLesson('A', 'A major', 'All three fingers sit in fret 2.', 'Start the strum on the A string.'),
    switchLesson('D', 'A', 'Your fingers stay near fret 2 for both chords, so move as little as possible.'),
    rhythm('rhythm-quarter', 'Strum every beat', 'D-D-D-D-', '[Every beat]\n| D | D | A | A | x3', 74, ['Four even down strums per bar.', 'It is fine to let go of the chord on beat 4 to reach the next one in time.']),
    rhythm('rhythm-waltz', 'Count in three', 'D-D-D-', '[Waltz]\n| D | D | A | A | x3', 80, ['Some songs count 1, 2, 3 instead of 4.', 'Make the first strum a little stronger than the other two.']),
  ]),
  unit('E', 'The three-chord trick', 'A, D and E together: thousands of songs.', [
    chordLesson('E', 'E major', 'Em plus your index finger on the G string, fret 1.', 'Strum all six strings.'),
    switchLesson('A', 'E', 'Keep your fingers grouped and move them over one string.'),
    switchLesson('E', 'D', 'Your index finger moves from fret 1 to fret 2 on the same string. Slide it there.'),
  ]),
  unit('G', 'The big stretch', 'G reaches across the whole neck.', [
    chordLesson('G', 'G major', 'Middle and index go to the thick strings, ring finger to the thinnest.', 'Arch your fingers so the open strings in the middle ring.'),
    switchLesson('G', 'D', 'Land your ring finger first, then build the rest around it.'),
    rhythm('rhythm-eighth', 'Add an up strum', 'D-D-DUD-', '[Down, down, down-up, down]\n| G | G | D | D | x3', 72, ['Say it: down, down, down-up, down.', 'The up strum only needs to catch the thinnest few strings.']),
  ]),
  unit('C', 'Campfire ready', 'G, C, D and Em carry a huge share of pop songs.', [
    chordLesson('C', 'C major', 'A diagonal staircase over three frets.', 'If the high E sounds dead, stand your index finger up on its tip.'),
    switchLesson('G', 'C', 'Move your middle and ring fingers as a pair.'),
    switchLesson('C', 'D', 'Lift off early. The last strum of a bar can be on open strings.'),
    rhythm('rhythm-camp', 'The campfire strum', 'D-DU-UDU', '[Down, down-up, up-down-up]\n| G | G | C | C | x4', 66, ['Down, down-up, up-down-up. It fits hundreds of songs.', 'Your hand never stops. On beat 3 it passes the strings without touching them.']),
  ]),
  unit('Am', 'A minor mood', 'One finger away from C.', [
    chordLesson('Am', 'A minor', 'The E shape moved over one string.', 'From C, only your ring finger has to move.'),
    switchLesson('C', 'Am', 'Leave your index and middle fingers down. Only the ring finger moves.'),
    switchLesson('Am', 'G', 'Look at where your middle finger needs to go, then move.'),
  ]),
  unit('Dm', 'Dark and moody', 'Minor-key folk, soul and swing.', [
    chordLesson('Dm', 'D minor', 'Like D, but sadder: the high E string moves to fret 1.', 'Only the four thinnest strings.'),
    switchLesson('Am', 'Dm', 'Your index finger stays on fret 1 and moves over one string.'),
    switchLesson('Dm', 'E', 'A bigger jump. Aim your index finger first.'),
  ]),
  unit('F', 'The famous F', 'We start with the friendly four-string version.', [
    chordLesson('F', 'Small F', 'Flatten your index finger across the two thinnest strings.', 'Roll it slightly onto its side. This chord takes everyone a few days.'),
    switchLesson('Am', 'F', 'Leave your index finger near fret 1 and flatten it as you land.'),
    switchLesson('C', 'F', 'Middle and ring fingers each move one string over.'),
  ]),
  unit('Bm', 'Last piece', 'With Bm you can play in D like the records do.', [
    chordLesson('Bm', 'Small B minor', 'Four strings, four fingers, no full barre.', 'It is the Am shape moved up two frets, without the open strings.'),
    switchLesson('D', 'Bm', 'Your hand slides up slightly. Set the index finger on the high E first.'),
    switchLesson('Bm', 'G', 'Practise it slowly in both directions.'),
  ]),
];

export const CHORD_ORDER = ORDER;
