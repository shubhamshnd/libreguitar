# LibreGuitar

Learn guitar from zero on your own computer. Ten chords in order, at least five songs for each, and a microphone that checks what you play. No account, no subscription, works offline.

## Run it

    npm install
    npm start

To build an installable app for the computer you are on, run `npm run dist` and look in `release/`.
The build is not signed by Apple or Microsoft, so another computer will warn before opening it.

## Add songs without coding

Songs → Add a song, then paste chords from any chord site. Or drop `.txt` files into the songs folder (Songs → Open the songs folder); they show up straight away.

    title: My song
    artist: Someone
    bpm: 90
    beats: 4
    capo: 0
    strum: D-DU-UDU
    ---
    [Verse]
    G        D
    Words can go under the chords
    Em       C

    [Chorus]
    | G D | Em C | x2

Only the chords are required. A bare chord lasts one bar, `| G D |` shares a bar, `x2` repeats, `NC` is silence. In `strum`, each character is half a beat: `D` down, `U` up, `-` nothing.

## How the listening works

The app knows which chord it is waiting for, so it checks "is this an Am?" instead of guessing. It compares the notes it hears with the notes that fingering should produce, and rejects it if another chord fits better or a note is missing. It checks chords and roughly when you played them. It does not grade the up and down strokes of a strumming pattern.

Built-in songs are simplified beginner arrangements. Words are included only for traditional songs.

## For developers

- `src/audio/detect.ts` chord and pitch detection, `src/audio/engine.ts` microphone and playback
- `src/data/course.ts` lessons, `src/data/songs.ts` built-in songs, `src/music/chart.ts` the song format
- `npm test` unit tests, `npm run e2e` drives the real app with a synthesized guitar
