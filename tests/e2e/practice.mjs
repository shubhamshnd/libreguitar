import { launch, lessonsUpTo, ok, run } from './helper.mjs';
const seed = { lessons: lessonsUpTo('learn-Em', 'learn-D'), settings: { unlockAll: true } };
await run('practice', async (use) => {
  const c = await launch('practice', { seed }); use(c);
  const { page, shot } = c;
  const openSong = async (t) => { await page.click('.rail >> text=Songs'); await page.fill('input[type=search]', t); await page.click('.songmain'); await page.waitForSelector('.timeline'); };
  const chord = (n, capo = 0) => page.evaluate(([x, k]) => robot.chord(x, k), [n, capo]);
  await page.click('.rail >> text=Practice');
  await page.waitForSelector('.drill'); await page.click('.pairpick .btn.primary'); await page.waitForTimeout(3300);
  for (let i = 0; i < 7; i++) { await chord(await page.textContent('.drill .now h2')); await page.waitForTimeout(450); }
  ok((await page.textContent('.drillmid b')) === '6', 'drill counts 6 changes from 7 strums'); await shot('26-drill');
  await page.click('text=Stop');

  await openSong('Riptide');
  await page.click('text=Capo on fret 1'); await page.click('.playbtn'); await page.waitForTimeout(300);
  await chord('Am', 0); await page.waitForTimeout(700);
  ok(await page.locator('.ev.hit').count() === 0, 'with capo on, un-capoed Am is rejected');
  await chord('Am', 1); await page.waitForSelector('.ev.hit'); ok(true, 'capoed Am is accepted');
  await page.click('text=Listen'); await page.click('.playbtn'); await page.waitForTimeout(4500);
  ok((await page.locator('.ev.hit').count()) === 0 && await page.locator('.slot.active').count() === 1, 'listen mode plays without scoring'); await shot('27-listen');
  await page.keyboard.press('Space'); await page.waitForSelector('[aria-label=Play]'); await page.keyboard.press('Escape'); await page.waitForSelector('.songlist');
  ok(c.errors.length === 0, 'no console errors ' + c.errors);
});
