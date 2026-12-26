// The real getUserMedia path: Chromium plays a WAV file as if it were the microphone.
import { buildSync } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, ok, root, run } from './helper.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'libreguitar-wav-')), mod = path.join(dir, 'm.mjs');
buildSync({ bundle: true, format: 'esm', outfile: mod, stdin: { resolveDir: root, loader: 'ts', contents: `export { strum } from './src/audio/synth'; export { getShape, shapeNotes } from './src/music/chords';` } });
const { strum, getShape, shapeNotes } = await import(pathToFileURL(mod));
const d = strum(shapeNotes(getShape('Em')), 48000, 2), wav = Buffer.alloc(44 + d.length * 2);
wav.write('RIFF'); wav.writeUInt32LE(36 + d.length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(d.length * 2, 40);
d.forEach((v, i) => wav.writeInt16LE(Math.max(-32767, Math.min(32767, v * 12000)) | 0, 44 + i * 2));
fs.writeFileSync(path.join(dir, 'em.wav'), wav);
await run('device', async (use) => {
  const c = await launch('device', { useRobot: false, args: ['--no-sandbox', `--use-file-for-fake-audio-capture=${path.join(dir, 'em.wav')}`] }); use(c);
  await c.page.click('.rail >> text=Chords');
  await c.page.waitForSelector('text=That’s Em.', { timeout: 12000 }); ok(true, 'hears Em through the real microphone path'); await c.shot('40-heard');
  await c.page.click('.chordpick >> text="G"'); await c.page.waitForSelector('text=Not G yet'); ok(true, 'and says it is not G');
  ok(c.errors.length === 0, 'no console errors ' + c.errors);
});
