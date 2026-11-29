// Renders video/scene.html to PNG frames with Playwright's Chromium.
//
//   node video/render.mjs [--fps 30] [--dur 18.5] [--out video/frames] [--at 0.5,9.7,...]
//
// Writes scene_%05d.png for every frame (the scene, opaque) and code_%05d.png for every frame from the end card's
// start (the typed referral code, transparent). --at renders single preview stills (preview_<t>.png) instead.
// PLAYWRIGHT_DIR names a folder whose node_modules holds playwright; CHROMIUM names the browser binary.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i < 0 ? dflt : args[i + 1]; };
const fps = Number(opt('fps', 30));
const dur = Number(opt('dur', 18.5));
const out = resolve(opt('out', join(here, 'frames')));
const at = opt('at', null);

const pwDir = process.env.PLAYWRIGHT_DIR ?? join(homedir(), '.makefun/tools');
const { chromium } = createRequire(join(pwDir, 'package.json'))('playwright');
const exe = process.env.CHROMIUM ?? join(homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome');

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', e => problems.push(String(e)));
page.on('requestfailed', r => problems.push(`failed: ${r.url()}`));
await page.goto(pathToFileURL(join(here, 'scene.html')).href);
await page.evaluate(async () => {
  await document.fonts.load("800 40px 'Inter'");
  await document.fonts.load("800 40px 'JetBrains Mono'");
  await document.fonts.ready;
});
const fontsOk = await page.evaluate(() =>
  document.fonts.check("800 40px 'Inter'") && document.fonts.check("700 62px 'JetBrains Mono'"));
if (!fontsOk) { console.error('fonts did not load (run build.sh to fetch them)'); process.exit(1); }

const { CARD } = await page.evaluate(() => ({ CARD: window.SCENE.CARD }));
const grab = (id) => page.evaluate((id) => document.getElementById(id).toDataURL('image/png'), id);
const save = (file, url) => writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

if (at) {
  for (const t of at.split(',').map(Number)) {
    await page.evaluate((t) => { window.SCENE.render(t); window.SCENE.renderCode(t); }, t);
    // a preview composes both layers, as the viewport shows them
    save(join(out, `preview_${t.toFixed(2)}.png`), 'data:,' + (await page.screenshot()).toString('base64'));
  }
} else {
  const frames = Math.round(dur * fps);
  const codeFrom = Math.floor(CARD * fps);
  for (let i = 0; i < frames; i++) {
    const t = i / fps;
    await page.evaluate((t) => { window.SCENE.render(t); window.SCENE.renderCode(t); }, t);
    save(join(out, `scene_${String(i).padStart(5, '0')}.png`), await grab('scene'));
    if (i >= codeFrom) save(join(out, `code_${String(i - codeFrom).padStart(5, '0')}.png`), await grab('code'));
    if (i % 60 === 0) process.stdout.write(`frame ${i}/${frames}\r`);
  }
  writeFileSync(join(out, 'meta.json'), JSON.stringify({ fps, dur, frames, codeFrom }) + '\n');
  console.log(`rendered ${frames} frames at ${fps} fps, code layer from frame ${codeFrom}`);
}
await browser.close();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
