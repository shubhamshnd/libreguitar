import { launch, lessonsUpTo, ok, run } from './helper.mjs';
const seed = { lessons: lessonsUpTo('learn-Em', 'learn-D'), settings: { unlockAll: true } };
await run('player', async (use) => {
  const c = await launch('player', { seed }); use(c);
  const { page, shot } = c;
  const openSong = async (t) => { await page.click('.rail >> text=Songs'); await page.fill('input[type=search]', t); await page.click('.songmain'); await page.waitForSelector('.timeline'); };
  const chord = (n, capo = 0) => page.evaluate(([x, k]) => robot.chord(x, k), [n, capo]);
  await openSong('Shady Grove');
  await shot('20-wait');
  await page.click('.playbtn'); await page.waitForTimeout(500);
  await chord('G'); await page.waitForTimeout(900);
  ok(await page.locator('.ev.hit').count() === 0, 'wait mode ignores a wrong chord'); await shot('21-wrong');
  const want = await page.$$eval('.ev', (e) => e.map((x) => x.textContent.trim()));
  for (let i = 0; i < want.length; i++) {
    await chord(want[i]);
    await page.waitForFunction((n) => document.querySelectorAll('.ev.hit').length >= n || document.querySelector('.finish'), i + 1);
    await page.waitForTimeout(250);
    if (i < want.length - 1) { const n = await page.locator('.ev.hit').count(); if (n !== i + 1) throw new Error(`strum ${i + 1} advanced to ${n}`); }
    if (i === 5) await shot('22-wait-progress');
  }
  await page.waitForSelector('.finish');
  ok(true, `wait mode: ${want.length} strums moved exactly ${want.length} chords`);
  await page.click('.finish button:has-text("Play along")');
  await page.waitForSelector('.timeline');
  // The robot now watches the screen and plays in time, fluffing every D.
  await page.evaluate(() => { let last = ''; window.bot = setInterval(() => { const cur = document.querySelector('.ev.cur'), going = document.querySelector('[aria-label=Pause]'), counting = document.querySelector('.feedback')?.textContent.startsWith('Starting'); if (!cur || !going || counting) return; const k = cur.style.left; if (k !== last) { last = k; robot.chord(cur.textContent.trim() === 'D' ? 'A' : cur.textContent.trim()); } }, 15); });
  await page.click('.playbtn'); await page.waitForTimeout(1200); await shot('23-countin');
  await page.waitForTimeout(6000); await shot('24-playing');
  await page.locator('.speed input').fill('120');
  await page.waitForSelector('.finish', { timeout: 60000 });
  await shot('25-result');
  const txt = await page.textContent('.finish');
  ok(/75%/.test(txt), 'play along: missing every D scores 75%: ' + txt);
  ok(/Practise (D to Em|Em to D)/.test(txt), 'suggests the change that went wrong');
  await page.click('.finish button:has-text("Practise")'); await page.waitForSelector('.drill'); ok(true, 'and opens that drill');
  ok(c.errors.length === 0, 'no console errors ' + c.errors);
});
