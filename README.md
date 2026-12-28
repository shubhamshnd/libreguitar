# LibreGuitar

Learn guitar from zero on your own computer or phone. Ten chords in order, at least five songs for each, and a microphone that checks what you play. No account, no subscription. Works offline, apart from browsing the song store.

## Get it

Download the Mac, Windows or Android app from [Releases](https://github.com/shubhamshnd/libreguitar/releases). It does not come from an app store, so the first time you have to tell your computer or phone to open it anyway; the release page says how.

It also runs in a browser and on iPhone. [BUILDING.md](BUILDING.md) explains how to build each one. The phone apps have a home screen widget with your practice streak and a calendar of the days you played.

To run it from the code:

    npm install
    npm start

## Hold chords your way

Most chords come with several fingerings. Pick the one that feels comfortable in a lesson or under Chords, and lessons, songs and practice all follow it.

## Add songs without coding

Songs → Add a song, then paste chords from any chord site. Or choose Browse songs to add one from the [song store](songs/), a folder in this repository that anyone can add to. In the Mac and Windows apps you can also drop them into the songs folder (Songs → Open the songs folder); they show up straight away.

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

## Support

LibreGuitar is free, with no ads. If it helps you, you can [sponsor it on GitHub](https://github.com/sponsors/shubhamshnd).

## Licence

LibreGuitar is open source under the [MIT licence](LICENSE).
