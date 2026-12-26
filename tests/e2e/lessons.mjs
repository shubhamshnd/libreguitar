import { launch, lessonsUpTo, ok, run } from './helper.mjs';
await run('lessons', async (use) => {
  const c = await launch('lessons'); use(c);
  const { page, shot } = c;
  await shot('01-course');
  const at = (t) => page.waitForSelector(`h1:has-text("${t}")`);
  const string = (i, f = 0) => page.evaluate(([a, b]) => robot.string(a, b), [i, f]);
  const click = (t) => page.click(`button:has-text("${t}")`);
  await click('Start lesson one');
  await at('Sit comfortably'); await page.waitForTimeout(400); await shot('02-hold'); await page.click('.prose .btn'); await shot('03-strings'); await page.click('.prose .btn'); await page.waitForTimeout(400); await shot('04-pick'); await page.click('.prose .btn');
  await click('Next lesson');
  await at('Let the app hear you');
  await page.waitForTimeout(600); await string(2); await page.waitForSelector('text=I can hear you'); await page.click('.prose .btn');
  await at('Tune all six');
  for (let i = 0; i < 6; i++) { await string(i); await page.waitForSelector(`.tstring:nth-child(${i + 1}).done`); }
  ok(true, 'tuner recognises all six strings'); await shot('05-tuner');
  await click('All in tune'); await click('Next lesson');
  await at('Pluck each string'); await page.waitForSelector('.micbar:has-text("Listening")');
  await string(3); await page.waitForTimeout(600);
  ok(await page.locator('.pips .on').count() === 0, 'plucking the wrong string does not count');
  for (const order of [[0, 1, 2, 3, 4, 5], [5, 2, 4, 0, 3, 1]]) { for (const [k, i] of order.entries()) { await string(i); await page.waitForFunction((n) => document.querySelectorAll('.pips .on').length >= n || document.querySelector('.finish') || document.querySelector('h1')?.textContent.startsWith('Now jump') && n === 6, k + 1); if (k === 2 && order[0] === 0) await shot('06-pluck'); } await page.waitForTimeout(900); }
  await page.waitForSelector('.finish');
  await click('Next lesson'); await page.click('.prose .btn'); await page.click('.prose .btn');
  await page.waitForTimeout(2200); // long enough for the idle mic to switch off and have to come back
  await click('Next lesson');
  await at('E minor'); await page.click('.prose .btn');
  await at('Build Em'); await click('Next finger'); await shot('07-fingers'); await click('Fingers are in place');
  await at('Does every string ring'); await page.waitForSelector('.micbar:has-text("Listening")');
  for (const [i, f] of [0, 2, 2, 0, 0, 0].entries()) { await string(i, f); await page.waitForFunction((n) => document.querySelectorAll('.chordbox .string.ok').length >= n || !document.querySelector('.chordbox .string.now'), i + 1); if (i === 2) await shot('08-pickthrough'); }
  await at('Strum Em 5 times');
  const chord = (n) => page.evaluate((x) => robot.chord(x), n);
  await chord('D'); await page.waitForTimeout(900);
  ok(await page.locator('.pips .on').count() === 0, 'strumming D when Em is wanted does not count');
  ok((await page.textContent('.big')).includes('closer to D'), 'and it says what it heard'); await shot('09-wrong');
  for (let i = 0; i < 5; i++) { await chord('Em'); await page.waitForFunction((n) => document.querySelectorAll('.pips .on').length >= n || document.querySelector('.finish'), i + 1); await page.waitForTimeout(150); if (i < 4) ok(await page.locator('.pips .on').count() === i + 1, `one strum counts once (${i + 1})`); await page.waitForTimeout(300); }
  await page.waitForSelector('.finish'); await shot('10-done');
  await page.click('.finish .btn:not(.primary)');
  await c.app.close();
  const again = await c.restart(); use(again);
  ok((await again.page.textContent('.unithead >> nth=1')).includes('1/2 lessons'), 'progress survives a restart');
  ok((await again.page.textContent('.railfoot')).includes('1 day streak'), 'practice time and streak are recorded');
  ok(await again.page.locator('.fretrow.locked').count() === 9, 'later chords are locked');
  ok(c.errors.length + again.errors.length === 0, 'no console errors ' + c.errors + again.errors);
});
