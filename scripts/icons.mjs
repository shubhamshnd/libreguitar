// Draws the phone icons and start screens from build/icon.svg. Run after changing the logo: node scripts/icons.mjs
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const svg = fs.readFileSync('build/icon.svg', 'utf8'), plate = /<rect[^>]*\/>/, dark = '#14272e', paper = '#f8f2e8';
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '');
const bare = inner.replace(plate, '');
const draw = (w, h, body, view = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
const browser = await chromium.launch(), page = await browser.newPage();
async function save(file, w, h, body, background = 'transparent', view) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<body style="margin:0;background:${background}">${draw(w, h, body, view)}</body>`);
  await page.screenshot({ path: file, omitBackground: background === 'transparent' });
}
const res = 'android/app/src/main/res', full = '60 60 904 904';
await save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, bare, dark, '130 150 764 764');
for (const n of ['', '-1', '-2']) await save(`ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`, 2732, 2732, inner, paper, '-1500 -1500 4024 4024');
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await save(`${res}/mipmap-${d}/ic_launcher.png`, 48 * k, 48 * k, inner, 'transparent', full);
  await save(`${res}/mipmap-${d}/ic_launcher_round.png`, 48 * k, 48 * k, `<circle cx="512" cy="512" r="500" fill="${dark}"/>${bare}`);
  await save(`${res}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, 108 * k, bare, 'transparent', '-90 -70 1204 1204'); // Android trims the outer third
}
const size = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
for (const d of fs.readdirSync(res).filter((x) => x.startsWith('drawable') && fs.existsSync(`${res}/${x}/splash.png`))) { const f = `${res}/${d}/splash.png`; await save(f, ...size(f), inner, paper, '-900 -900 2824 2824'); }
await browser.close();
