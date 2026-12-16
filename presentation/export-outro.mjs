// Requires Playwright, installed Chrome and ffmpeg. Run from any directory.
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = resolve(process.argv[2] || fileURLToPath(new URL('../output', import.meta.url)));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let encoder;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => { throw error; });
  await page.goto(new URL('outro.html?manual=1&clean=1', import.meta.url).href);
  await page.waitForFunction(() => window.sparkieOutro);
  await page.evaluate(() => document.fonts.ready);
  const fps = 30;
  const duration = await page.evaluate(() => window.sparkieOutro.duration);
  const video = resolve(output, 'sparkie-outro.mp4');
  encoder = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe',
    '-framerate', String(fps), '-vcodec', 'png', '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  const finished = new Promise((resolve, reject) => {
    encoder.once('error', reject);
    encoder.once('close', code => code === 0 ? resolve() : reject(new Error('ffmpeg exited with ' + code)));
  });
  // Attach immediately so a startup failure never becomes an unhandled rejection.
  finished.catch(() => {});
  let pipeError;
  encoder.stdin.on('error', error => { pipeError = error; });
  for (let frame = 0; frame < duration * fps; frame++) {
    const data = await page.evaluate(time => {
      window.sparkieOutro.render(time);
      return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
    }, frame / fps);
    if (pipeError) throw pipeError;
    if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain');
    if (frame % 60 === 0) console.log('Rendered ' + frame + '/' + duration * fps + ' frames');
  }
  encoder.stdin.end();
  await finished;
  const poster = await page.evaluate(() => {
    window.sparkieOutro.render(window.sparkieOutro.duration);
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  });
  await writeFile(resolve(output, 'sparkie-outro-poster.png'), Buffer.from(poster, 'base64'));
  console.log('Saved ' + video);
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await browser.close();
}
