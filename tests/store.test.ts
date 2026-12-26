import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SONGS } from '../src/data/songs';
import { parseChart, slug, songChords, textToSong } from '../src/music/chart';

const files = fs.readdirSync('songs').filter((f) => f.endsWith('.txt'));
describe('song store', () => {
  it('has songs', () => expect(files.length).toBeGreaterThan(0));
  it.each(files)('%s can be played', (f) => {
    const id = f.slice(0, -4), text = fs.readFileSync(`songs/${f}`, 'utf8'), s = textToSong(text, id);
    expect(id, 'name the file in small letters, with - between words').toBe(slug(id));
    expect(SONGS.map((b) => b.id), 'this song is already built in').not.toContain(id);
    expect(text, 'the file needs a title: line').toMatch(/^title: *\S/m);
    expect(songChords(s).length, 'no chords found').toBeGreaterThan(0);
    expect(parseChart(s.chart, s.beatsPerBar).problems).toEqual([]);
  });
});
