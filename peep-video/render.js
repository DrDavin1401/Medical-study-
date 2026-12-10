// Usage:
//   node render.js frames <out_dir> <t1> <t2> ...   -> PNG stills at the given times (for checking)
//   node render.js video  <silent.mp4>               -> full 30fps 1080x1920 H.264 render (no audio)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await page.goto('file://' + path.resolve(__dirname, 'index.html'));
  const dur = await page.evaluate(() => window.DURATION);
  const sfx = await page.evaluate(() => window.SFX_TIMES);
  fs.writeFileSync(path.join(__dirname, 'sfx_times.json'), JSON.stringify(sfx));

  if (mode === 'frames') {
    fs.mkdirSync(out, { recursive: true });
    for (const t of rest.map(Number)) {
      await page.evaluate((tt) => window.render(tt), t);
      await page.screenshot({ path: path.join(out, `t_${t.toFixed(2)}.png`) });
    }
  } else if (mode === 'video') {
    const FPS = 30, total = Math.round(dur * FPS);
    const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
      { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let i = 0; i < total; i++) {
      await page.evaluate((tt) => window.render(tt), i / FPS);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 60 === 0) console.log(`frame ${i}/${total}`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
  await browser.close();
})();
