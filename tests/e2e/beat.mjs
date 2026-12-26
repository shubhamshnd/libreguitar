import { launch, lessonsUpTo, ok, run } from './helper.mjs';
const seed = { lessons: lessonsUpTo('learn-Em', 'learn-D'), settings: { unlockAll: true } };
await run('beat', async (use) => {
  const c = await launch('beat', { seed }); use(c);
  const { page } = c;
  // Note the time of every metronome click the app schedules. Clicks are the only pure tones, so their loudest band is known.
  await page.evaluate(() => {
    window.clicks = []; window.late = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
      const d = this.buffer.getChannelData(0), sr = this.buffer.sampleRate, power = (f) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += d[i] * Math.cos((2 * Math.PI * f * i) / sr); b += d[i] * Math.sin((2 * Math.PI * f * i) / sr); } return Math.hypot(a, b) / d.length; };
      if (Math.abs(this.buffer.duration - 0.05) < 0.002 && Math.max(power(2400), power(3200)) > 0.05) { clicks.push(when); if (when <= this.context.currentTime + 0.001) late++; }
      return start.call(this, when, ...rest);
    };
  });
  const steady = async (label, beat, least) => {
    const { t, late } = await page.evaluate(() => ({ t: clicks, late }));
    const gaps = t.slice(1).map((x, i) => x - t[i]), off = gaps.filter((g) => Math.abs(g - beat) > 0.002);
    ok(t.length >= least && !off.length && late <= 1, `${label}: ${t.length} clicks, all ${beat.toFixed(3)}s apart${off.length || late > 1 ? ` EXCEPT ${off.map((g) => g.toFixed(3))}, late ${late}` : ''}`);
    await page.evaluate(() => { clicks = []; late = 0; });
  };
  await page.click('.rail >> text=Songs'); await page.fill('input[type=search]', 'Shady Grove'); await page.click('.songmain'); await page.waitForSelector('.timeline');
  const first = () => page.evaluate(() => robot.chord(document.querySelector('.ev.cur').textContent.trim()));
  await page.waitForTimeout(500); await first();
  await page.waitForSelector('[aria-label=Pause]'); await page.waitForTimeout(6000);
  const beat = await page.evaluate(() => clicks[2] - clicks[1]);
  await steady('wait for me', beat, 6);
  // The unluckiest timing: a screen frame from the old mode lands right after the switch. It must not move the song off its first chord.
  await page.evaluate(() => {
    const real = [requestAnimationFrame.bind(window), cancelAnimationFrame.bind(window)], dead = new Set(); let n = 1e6;
    window.requestAnimationFrame = (f) => { const id = ++n, c = new MessageChannel(); c.port1.onmessage = () => { if (!dead.has(id)) f(performance.now()); }; c.port2.postMessage(0); return id; };
    window.cancelAnimationFrame = (id) => { dead.add(id); real[1](id); };
    window.calm = () => { window.requestAnimationFrame = real[0]; };
  });
  await page.click('text=Play along'); await page.evaluate(() => calm()); await page.waitForTimeout(100);
  ok(await page.evaluate(() => document.querySelectorAll('.ev')[0].classList.contains('cur')), 'switching to Play along goes back to the first chord');
  await page.locator('.speed input').fill('120'); await page.evaluate(() => { clicks = []; late = 0; });
  await page.waitForTimeout(500); await first(); await page.waitForSelector('[aria-label=Pause]');
  // Freeze the page now and then, as a busy computer would.
  const jam = setInterval(() => page.evaluate(() => { const e = performance.now() + 120; while (performance.now() < e); }).catch(() => {}), 700);
  const beats = await page.$$eval('.ev', (e) => e.reduce((n, x) => n + (parseFloat(x.style.width) + 6) / 62, 0));
  await page.waitForSelector('.finish', { timeout: 60000 }); clearInterval(jam);
  await steady('play along, whole song on a busy computer', (beat * 80) / 120, beats - 1);
  ok(c.errors.length === 0, 'no console errors ' + c.errors);
});
