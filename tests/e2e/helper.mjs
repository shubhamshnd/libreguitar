import { _electron } from 'playwright-core';
import { buildSync } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '../..');
export const shots = process.env.SHOTS ?? path.join(os.tmpdir(), 'libreguitar-shots');
fs.mkdirSync(shots, { recursive: true });

/** A robot guitarist: replaces the microphone with a stream we can strum into. */
const robot = buildSync({
  bundle: true, write: false, format: 'iife', stdin: {
    resolveDir: root, loader: 'ts', contents: `
      import { strum } from './src/audio/synth';
      import { getShape, shapeNotes, TUNING } from './src/music/chords';
      let ac, dest, last;
      const ready = () => { if (!ac) { ac = new AudioContext(); dest = ac.createMediaStreamDestination(); const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) * 0.001; const s = ac.createBufferSource(); s.buffer = n; s.loop = true; s.connect(dest); s.start(); } };
      navigator.mediaDevices.getUserMedia = async () => { ready(); await ac.resume(); return dest.stream.clone(); /* the app stops its tracks when idle, like a real mic */ };
      const sound = (notes) => { ready(); const d = strum(notes, ac.sampleRate, 2.5, { seed: 1 + Math.floor(Math.random() * 1e6) }); const b = ac.createBuffer(1, d.length, ac.sampleRate); b.getChannelData(0).set(d); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 0.4; s.buffer = b; s.connect(g).connect(dest); if (last) last.gain.setTargetAtTime(0, ac.currentTime, 0.03); last = g; s.start(); };
      window.robot = { chord: (c, capo = 0, mute = []) => sound(shapeNotes(getShape(c), capo).map((n, i) => (mute.includes(i) ? null : n))), string: (i, fret = 0) => sound([TUNING[i] + fret]), shape: getShape };`,
  },
}).outputFiles[0].text;

export async function launch(name, { args = [], useRobot = true, seed } = {}) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), `libreguitar-${name}-`));
  if (seed) fs.writeFileSync(path.join(data, 'progress.json'), JSON.stringify(seed));
  const env = { ...process.env, LIBREGUITAR_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const start = async () => {
    const app = await _electron.launch({ args: [root, '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...args], env });
    const page = await app.firstWindow();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.setDefaultTimeout(8000);
    if (useRobot) { await page.addInitScript(robot); await page.reload(); }
    await page.waitForSelector('.brand');
    return { app, page, errors, data, shot: (n) => page.screenshot({ path: path.join(shots, `${n}.png`) }) };
  };
  return { ...(await start()), restart: start };
}
export const ok = (cond, msg) => { if (!cond) throw new Error('FAILED: ' + msg); console.log('ok  ', msg); };
export const lessonsUpTo = (...ids) => Object.fromEntries(ids.map((i) => [i, true]));
export async function run(name, fn) {
  const t = Date.now();
  let ctx;
  try { await fn((c) => (ctx = c)); console.log(`${name}: passed in ${((Date.now() - t) / 1000).toFixed(1)}s`); }
  catch (e) { console.error(`${name}: ${e.stack ?? e}`); await ctx?.shot?.(`fail-${name}`).catch(() => {}); if (ctx?.errors.length) console.error(ctx.errors); process.exitCode = 1; }
  finally { await ctx?.app.close().catch(() => {}); }
}
