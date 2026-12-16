(() => {
  'use strict';
  const canvas = document.querySelector('#film');
  const ctx = canvas.getContext('2d', { alpha: false });
  const duration = 10;
  const colors = { forest: '#183b32', paper: '#f3f0e8', amber: '#edb657' };
  const params = new URLSearchParams(location.search);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const manual = params.has('manual');
  document.body.classList.toggle('clean', params.has('clean'));

  // Fixed grain makes the preview and exported frames deterministic.
  const backdrop = document.createElement('canvas');
  backdrop.width = 1920;
  backdrop.height = 1080;
  const bg = backdrop.getContext('2d');
  bg.fillStyle = colors.forest;
  bg.fillRect(0, 0, 1920, 1080);
  const glow = bg.createRadialGradient(960, 430, 50, 960, 490, 1100);
  glow.addColorStop(0, '#34544670');
  glow.addColorStop(0.55, '#183b3200');
  glow.addColorStop(1, '#061d1970');
  bg.fillStyle = glow;
  bg.fillRect(0, 0, 1920, 1080);
  let seed = 7421;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 54000; i++) {
    bg.fillStyle = 'rgba(243,240,232,' + random() * 0.032 + ')';
    bg.fillRect(random() * 1920, random() * 1080, 1, 1);
  }

  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = value => 1 - Math.pow(1 - clamp(value), 3);
  const progress = (time, start, length) => ease((time - start) / length);
  const star = new Path2D('M50 4C53 34 66 47 96 50C66 53 53 66 50 96C47 66 34 53 4 50C34 47 47 34 50 4Z');
  const first = 'voice in the room,';
  const second = 'hands on the work.';
  const firstFont = '46px Arial, Helvetica, sans-serif';
  const secondFont = 'italic 50px Georgia, serif';

  function revealText(text, font, x, y, time, start, color) {
    ctx.font = font;
    ctx.letterSpacing = '0px';
    for (let i = 0; i < text.length; i++) {
      const p = progress(time, start + i * 0.067, 0.65);
      if (!p || text[i] === ' ') continue;
      const offset = ctx.measureText(text.slice(0, i + 1)).width - ctx.measureText(text[i]).width;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.fillStyle = color;
      ctx.fillText(text[i], x + offset, y + (1 - p) * 12);
      ctx.restore();
    }
  }

  function render(time) {
    time = Math.max(0, Math.min(duration, Number(time) || 0));
    ctx.globalAlpha = 1;
    ctx.drawImage(backdrop, 0, 0);
    const p = progress(time, 0.45, 1.65);
    ctx.save();
    ctx.translate(960, 488 + (1 - p) * 22);
    const scale = 0.965 + p * 0.035;
    ctx.scale(scale, scale);
    ctx.globalAlpha = p;
    ctx.font = '600 184px Arial, Helvetica, sans-serif';
    ctx.letterSpacing = '-9px';
    const width = ctx.measureText('Sparkie').width;
    const totalWidth = width + 118;
    ctx.fillStyle = colors.paper;
    ctx.fillText('Sparkie', -totalWidth / 2 + 118, 0);
    ctx.translate(-totalWidth / 2, -106);
    ctx.scale(0.88, 0.88);
    ctx.fillStyle = colors.amber;
    ctx.fill(star);
    ctx.restore();

    ctx.letterSpacing = '0px';
    ctx.font = firstFont;
    const firstWidth = ctx.measureText(first).width;
    ctx.font = secondFont;
    const secondWidth = ctx.measureText(second).width;
    const left = (1920 - firstWidth - 20 - secondWidth) / 2;
    revealText(first, firstFont, left, 596, time, 2.55, colors.paper);
    revealText(second, secondFont, left + firstWidth + 20, 596, time, 4.35, colors.amber);

    const line = progress(time, 6.35, 1.1);
    ctx.globalAlpha = line * 0.55;
    ctx.fillStyle = colors.amber;
    ctx.fillRect(960 - 24 * line, 669, 48 * line, 1);
    ctx.globalAlpha = 1;
    return time;
  }

  let elapsed = reducedMotion.matches ? duration : 0;
  let playing = !manual && !reducedMotion.matches;
  let lastTime = null;
  let frame = null;
  const pauseButton = document.querySelector('#pause');
  function updateControls() {
    document.querySelector('#time').textContent = '00:' + String(Math.floor(elapsed)).padStart(2, '0') + ' / 00:10';
    pauseButton.textContent = playing ? 'Pause' : elapsed >= duration ? 'Play again' : 'Play';
  }
  function tick(now) {
    if (!playing) return;
    if (lastTime !== null) elapsed = Math.min(duration, elapsed + (now - lastTime) / 1000);
    lastTime = now;
    render(elapsed);
    if (elapsed >= duration) playing = false;
    updateControls();
    frame = playing ? requestAnimationFrame(tick) : null;
  }
  function play(restart = false) {
    cancelAnimationFrame(frame);
    if (restart || elapsed >= duration) elapsed = 0;
    lastTime = null;
    playing = true;
    frame = requestAnimationFrame(tick);
    updateControls();
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    lastTime = null;
    updateControls();
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector('#screen').requestFullscreen();
    } catch { document.querySelector('.hint').textContent = 'Fullscreen is unavailable. Open the clean view with ?clean=1.'; }
  }
  document.querySelector('#replay').addEventListener('click', () => play(true));
  pauseButton.addEventListener('click', () => playing ? pause() : play());
  document.querySelector('#fullscreen').addEventListener('click', fullscreen);
  document.addEventListener('keydown', event => {
    if (event.target.closest('button, a, input') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Space') { event.preventDefault(); playing ? pause() : play(); }
    if (event.key.toLowerCase() === 'r') play(true);
    if (event.key.toLowerCase() === 'f') fullscreen();
  });
  document.addEventListener('visibilitychange', () => { lastTime = null; });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { pause(); elapsed = duration; render(elapsed); updateControls(); }
  });
  window.sparkieOutro = Object.freeze({ render, duration, width: 1920, height: 1080 });
  render(elapsed);
  updateControls();
  if (playing) frame = requestAnimationFrame(tick);
})();
