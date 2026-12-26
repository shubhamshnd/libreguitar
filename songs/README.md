# Song store

Every `.txt` file here shows up in the app under **Songs → Browse songs**, a few minutes after it is added. No app update needed.

## Add a song

1. On GitHub, open this folder and choose **Add file → Create new file**.
2. Name it after the song, in small letters with `-` between words: `my-song.txt`.
3. Paste the song in this form and save. If this is not your repository, GitHub offers to send it as a suggestion.

```
title: My Song
artist: Traditional
bpm: 90
beats: 4
capo: 0
strum: D-DU-UDU
---
[Verse]
| G | D | Em | C |
Words go under the chords
```

The easiest way to get this right is to make the song in the app first. The Mac and Windows apps keep it as a file in this same form (Songs → Open the songs folder).

GitHub checks each song. If the check fails, it says what to fix, and the store keeps its old list until then. `index.json` is made for you, so leave it alone.

**Words:** this folder is public. Include words only for traditional songs that are out of copyright. For anything else, add just the chords.
