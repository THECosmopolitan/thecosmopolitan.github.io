/**
 * Shared signature stardust & ambient audio controller for /dashboard/
 * Preserves exact vertical 4-point star geometry (zero rotation), sparse distance+time sampling,
 * crimson chromatic echo, reduced-motion compliance, and automatic pause over 3D/interactive canvases.
 */

export function initDashboardStardust(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let particles = [], lastPointer = null, frame = 0, width = 0, height = 0;
  let travel = 0, lastSpawn = -Infinity;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function starPath(size) {
    const x = size * 0.66;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(x * 0.12, -size * 0.2, x * 0.23, -size * 0.07, x, 0);
    ctx.bezierCurveTo(x * 0.23, size * 0.07, x * 0.12, size * 0.2, 0, size);
    ctx.bezierCurveTo(-x * 0.12, size * 0.2, -x * 0.23, size * 0.07, -x, 0);
    ctx.bezierCurveTo(-x * 0.23, -size * 0.07, -x * 0.12, -size * 0.2, 0, -size);
    ctx.closePath();
  }

  function render(now) {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    particles = particles.filter((p) => now - p.born < p.life);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const age = (now - p.born) / p.life;
      const opacity = Math.pow(1 - age, 1.7) * p.opacity;
      const size = p.size * (1 - age * 0.65);
      ctx.save();
      ctx.translate(p.x + p.dx * age, p.y + p.dy * age);
      ctx.globalAlpha = opacity;
      if (p.dot) {
        ctx.fillStyle = '#c9fafa';
        ctx.shadowColor = '#54bedf';
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(1.2, 0.5);
        ctx.globalAlpha = opacity * 0.32;
        ctx.fillStyle = '#ff243d';
        ctx.shadowColor = '#ff243d';
        ctx.shadowBlur = 3;
        starPath(size);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#8ceef3';
        ctx.shadowColor = '#54bedf';
        ctx.shadowBlur = size * 0.75;
        starPath(size);
        ctx.fill();
        ctx.fillStyle = '#c9fafa';
        ctx.shadowColor = '#8ceef3';
        ctx.shadowBlur = 3;
        starPath(size * 0.76);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (particles.length) frame = requestAnimationFrame(render);
  }

  window.addEventListener('pointermove', (event) => {
    if (reduced.matches || event.pointerType === 'touch' || document.hidden) return;
    // Pause stardust over 3D WebGL viewports and interactive canvases
    if (event.target?.closest?.('[data-no-stardust]')) {
      lastPointer = null;
      return;
    }
    const now = performance.now();
    const current = { x: event.clientX, y: event.clientY, time: now };
    if (!lastPointer || now - lastPointer.time > 120) {
      lastPointer = current;
      travel = 0;
      lastSpawn = -Infinity;
      return;
    }
    const dx = current.x - lastPointer.x;
    const dy = current.y - lastPointer.y;
    const distance = Math.hypot(dx, dy);
    const speed = distance / Math.max(1, now - lastPointer.time);
    travel += distance;
    const spacing = 14 + Math.min(speed * 14, 65);
    const interval = Math.min(65, 34 + speed * 6);
    if (distance > 0 && travel >= spacing && now - lastSpawn >= interval) {
      particles.push({
        x: current.x,
        y: current.y,
        size: Math.random() < 0.1 ? 18 + Math.random() * 8 : 4.2 + Math.random() * 7.5,
        opacity: 0.28 + Math.random() * 0.26,
        life: 580 + Math.random() * 280,
        born: now,
        dx: (Math.random() - 0.5) * 10,
        dy: (Math.random() - 0.5) * 14,
        dot: Math.random() < 0.34,
      });
      travel = 0;
      lastSpawn = now;
    }
    if (particles.length > 36) particles.splice(0, particles.length - 36);
    lastPointer = current;
    if (!frame && particles.length) frame = requestAnimationFrame(render);
  }, { passive: true });

  function clearTrail() {
    cancelAnimationFrame(frame);
    frame = 0;
    particles = [];
    lastPointer = null;
    travel = 0;
    lastSpawn = -Infinity;
    ctx.clearRect(0, 0, width, height);
  }
  reduced.addEventListener('change', clearTrail);
  window.addEventListener('blur', () => { lastPointer = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTrail(); });
}

export function initDashboardAudio(musicEl, buttonEl) {
  if (!musicEl || !buttonEl) return;
  let context = null, gain = null, playing = false;
  const level = 0.24;

  buttonEl.addEventListener('click', async () => {
    try {
      if (!context) {
        const AC = window.AudioContext || window.webkitAudioContext;
        context = new AC();
        gain = context.createGain();
        gain.gain.value = 0;
        context.createMediaElementSource(musicEl).connect(gain).connect(context.destination);
      }
      if (!playing) {
        await context.resume();
        musicEl.muted = false;
        await musicEl.play();
        playing = true;
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(level, now + 0.8);
        buttonEl.setAttribute('aria-pressed', 'false');
        buttonEl.title = 'Mute ambient soundtrack';
      } else {
        playing = false;
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.25);
        setTimeout(() => { if (!playing) musicEl.pause(); }, 280);
        buttonEl.setAttribute('aria-pressed', 'true');
        buttonEl.title = 'Enable ambient soundtrack';
      }
    } catch {
      buttonEl.setAttribute('aria-pressed', 'true');
    }
  });
}
