// The web build in Safari's engine and in Chromium, at phone sizes, with the robot guitarist as the microphone.
import { chromium, webkit } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { ok, robot, root, shots } from './helper.mjs';

const server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const seed = JSON.stringify({ lessons: { hold: true }, settings: { unlockAll: true } });
const SIZES = [[320, 568], [375, 667], [390, 844], [844, 390], [667, 375], [768, 1024]];

async function check(name, engine, opts) {
  const browser = await engine.launch(opts), errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(robot);
    await page.addInitScript((s) => { if (!localStorage.getItem('progress')) localStorage.setItem('progress', s); }, seed);
    await page.goto(url);
    const shot = (n) => page.screenshot({ path: path.join(shots, `${name}-${n}.png`) });
    const fits = async (what) => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(80);
        const bad = await page.evaluate(() => {
          const out = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
          for (const s of ['.playbtn', '.rail button:last-of-type', '.lessonfoot .btn', '.nowchord h1', '.feedback', '.topbar .iconbtn']) for (const e of document.querySelectorAll(s)) {
            const r = e.getBoundingClientRect();
            if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) out.push(`${s} is off screen`);
          }
          const row = document.querySelector('.nowrow');
          if (row && row.scrollHeight > row.clientHeight + 2 && innerHeight > innerWidth) out.push(`player overflows by ${row.scrollHeight - row.clientHeight}`);
          for (const e of document.querySelectorAll('.chordbox svg')) { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 && !e.closest('.fingerpick')) out.push('a diagram is cut off'); }
          return out;
        });
        await shot(`${what}-${width}x${height}`);
        ok(!bad.length, `${name}: ${what} fits ${width}x${height} ${bad}`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
    };
    await page.waitForSelector('.neck'); await fits('learn');
    for (const t of ['Songs', 'Practice', 'Chords', 'Tuner', 'Settings']) { await page.tap(`.rail >> text=${t}`); await page.waitForTimeout(120); await fits(t.toLowerCase()); }
    await page.goBack(); await page.waitForSelector('.neck'); ok(true, `${name}: back leads to the first screen`);
    await page.tap('.unithead:has-text("Em: Your first chord")'); await page.tap('.lesson:has-text("Learn Em")'); await page.tap('.prose .btn'); await page.waitForSelector('.fingerpick'); await page.waitForTimeout(300); await fits('lesson');
    await page.goBack(); await page.tap('.unithead:has-text("D: Two chords")'); await page.tap('.lesson:has-text("Switch Em and D")'); await page.waitForSelector('.pair'); await page.waitForTimeout(300); await fits('change');
    await page.goBack(); await page.tap('.rail >> text=Songs');
    const shelf = JSON.stringify([...JSON.parse(fs.readFileSync(path.join(root, 'songs/index.json'), 'utf8')), { id: 'phone-song', text: 'title: Phone Song\n---\nEm D Em D' }, { id: 'empty', text: 'no music here' }, { id: 7 }, null]);
    let online = false;
    await page.route('https://raw.githubusercontent.com/**', (r) => (online ? r.fulfill({ body: shelf, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 503, body: '', headers: { 'access-control-allow-origin': '*' } })));
    await page.tap('text=Browse songs'); await page.waitForSelector('text=Could not reach the song store'); errors.length = 0; ok(true, `${name}: the store says when it cannot be reached`);
    online = true; await page.tap('text=Try again'); await page.waitForSelector('text=Greensleeves'); await fits('store');
    ok(await page.locator('.store li').count() === JSON.parse(shelf).length - 3, `${name}: the store leaves out broken songs`);
    await page.tap('[aria-label="Add Phone Song"]'); await page.waitForSelector('[aria-label="Play Phone Song"]');
    await page.goBack(); await page.waitForSelector('.songmain:has-text("Phone Song")'); ok(true, `${name}: a song from the store lands in my songs, and back leads there`);
    await page.reload(); await page.tap('.rail >> text=Songs');
    await page.tap('.songmain:has-text("Phone Song")'); await page.waitForSelector('.timeline'); ok(true, `${name}: an added song survives a reload`);
    await page.waitForTimeout(300); await fits('player');
    await page.waitForSelector('.controls .micbar'); await page.waitForTimeout(700);
    await page.evaluate(() => robot.chord('Em')); await page.waitForSelector('.ev.hit'); ok(true, `${name}: hears the first chord and starts`);
    await page.goBack(); await page.waitForSelector('.songlist'); ok(true, `${name}: back leaves the song`);
    ok(!errors.length, `${name}: no errors ${errors}`);
  } catch (e) { process.exitCode = 1; console.error(`${name}: ${e.stack}`); console.error(errors); await browser.contexts()[0]?.pages()[0]?.screenshot({ path: path.join(shots, `fail-${name}.png`) }).catch(() => {}); }
  finally { await browser.close(); }
}
await Promise.all([check('safari', webkit, {}), check('chromium', chromium, { args: ['--autoplay-policy=no-user-gesture-required'] })]);
await new Promise((r) => server.httpServer.close(r));
console.log(process.exitCode ? 'phone: failed' : 'phone: passed');
process.exit();
