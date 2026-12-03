/* Option A Interactive Sakuga Portfolio Runtime
 * Spring physics & burst effect concepts adapted from finktheartist/sakuga-vfx (MIT).
 */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const outCubic = (t) => 1 - (1 - t) ** 3;
  const inCubic = (t) => t * t * t;
  const rnd = (a, b) => a + Math.random() * (b - a);

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reduceQuery.matches;

  // Theme management
  const root = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  const themeLabel = themeBtn?.querySelector('.theme-label');

  function getThemePalette() {
    const isLight = root.getAttribute('data-theme') === 'light';
    return isLight
      ? {
          bg: '#f8f7fc',
          magenta: '#d91b6e',
          cyan: '#0284c7',
          sakura: '#f472b6',
          ink: '#171725',
          white: '#ffffff',
        }
      : {
          bg: '#0b0b14',
          magenta: '#ff2e88',
          cyan: '#18e3ff',
          sakura: '#ffb7d5',
          ink: '#f8f7fc',
          white: '#ffffff',
        };
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (themeBtn && themeLabel) {
      const isLight = theme === 'light';
      themeBtn.setAttribute('aria-pressed', String(isLight));
      themeLabel.textContent = isLight ? 'DARK' : 'LIGHT';
    }
    try {
      localStorage.setItem('option-a-theme', theme);
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem('option-a-theme');
  } catch (_) {
    savedTheme = null;
  }
  const initialTheme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
  applyTheme(initialTheme);

  themeBtn?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(next);
    const r = themeBtn.getBoundingClientRect();
    spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 0.55);
  });

  // Canvases
  const sakuraCanvas = document.getElementById('sakura-canvas');
  const vfxCanvas = document.getElementById('vfx-canvas');
  const sakuraCtx = sakuraCanvas?.getContext('2d');
  const vfxCtx = vfxCanvas?.getContext('2d');
  let dpr = 1;

  function resizeCanvases() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [sakuraCanvas, vfxCanvas]) {
      if (!c) continue;
      c.width = Math.floor(window.innerWidth * dpr);
      c.height = Math.floor(window.innerHeight * dpr);
    }
  }
  resizeCanvases();
  window.addEventListener('resize', resizeCanvases);

  // Sakura drifting petals
  const petals = Array.from({ length: 18 }, () => ({
    x: rnd(0, window.innerWidth),
    y: rnd(0, window.innerHeight),
    size: rnd(4.5, 8.5),
    vx: rnd(12, 26),
    vy: rnd(20, 42),
    rot: rnd(0, TAU),
    vr: rnd(-0.8, 0.8),
    phase: rnd(0, TAU),
  }));

  let intensity = 0.65;
  let overdrive = false;
  let burstCount = 0;

  // Active Sakuga VFX particles
  const effects = [];

  class Spring {
    constructor(x = 1, k = 340, d = 18) {
      this.x = x;
      this.v = 0;
      this.to = x;
      this.k = k;
      this.d = d;
    }
    step(dt) {
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h;
        this.x += this.v * h;
      }
      return this.x;
    }
  }

  function spawnBurst(cx, cy, scale = 1) {
    if (reducedMotion || !vfxCtx) return;
    const pal = getThemePalette();
    const power = (0.7 + intensity * 0.65) * scale * (overdrive ? 1.2 : 1);
    const spikes = Math.round(9 + intensity * 8);
    const points = Array.from({ length: spikes * 2 }, (_, i) =>
      i % 2 ? rnd(0.35, 0.5) : rnd(0.8, 1.18)
    );
    const rot = rnd(0, TAU);
    const maxR = 46 * power;

    // Impact star + expanding cyan ring
    effects.push({
      t: 0,
      life: 0.38,
      draw(k, g) {
        const R = maxR * outCubic(clamp(k / 0.32));
        const hollow = 1 + inCubic(clamp((k - 0.35) / 0.65)) * 1.2;
        const alpha = clamp(1 - inCubic(clamp((k - 0.55) / 0.45)));

        g.save();
        g.globalAlpha = alpha;
        g.strokeStyle = pal.cyan;
        g.lineWidth = 2.4 * (1 - k * 0.6);
        g.beginPath();
        g.arc(cx, cy, R * (0.75 + k * 0.75), 0, TAU);
        g.stroke();

        g.beginPath();
        for (let i = 0; i < points.length; i++) {
          const a = rot + (i / points.length) * TAU;
          const r = R * (i % 2 ? points[i] * hollow : points[i]);
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fillStyle = pal.magenta;
        g.fill();
        g.lineWidth = 1.6;
        g.strokeStyle = pal.white;
        g.stroke();
        g.restore();
      },
    });

    // Crystal shards
    const shardCount = Math.round(6 + intensity * 8);
    for (let i = 0; i < shardCount; i++) {
      const ang = rnd(0, TAU);
      const spd = rnd(120, 260) * power;
      const len = rnd(7, 14) * scale;
      const col = i % 2 === 0 ? pal.cyan : pal.sakura;
      effects.push({
        t: 0,
        life: rnd(0.45, 0.7),
        draw(k, g) {
          const dist = spd * outCubic(k) * 0.42;
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy + Math.sin(ang) * dist + k * k * 48;
          const alpha = clamp(1 - k);
          g.save();
          g.globalAlpha = alpha;
          g.translate(sx, sy);
          g.rotate(ang);
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(len, 0);
          g.lineTo(-len * 0.5, -len * 0.28);
          g.lineTo(-len * 0.5, len * 0.28);
          g.closePath();
          g.fill();
          g.restore();
        },
      });
    }
  }

  function animateButtonSpring(btn) {
    if (reducedMotion) return;
    btn.classList.add('is-flash');
    setTimeout(() => btn.classList.remove('is-flash'), 110);

    const spring = new Spring(0.86, 420, 16);
    spring.to = 1;
    let last = performance.now();
    function stepBtn(now) {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const s = spring.step(dt);
      btn.style.transform = `scale(${s.toFixed(3)}, ${(2 - s).toFixed(3)})`;
      if (Math.abs(s - 1) > 0.004 || Math.abs(spring.v) > 0.02) {
        requestAnimationFrame(stepBtn);
      } else {
        btn.style.transform = '';
      }
    }
    requestAnimationFrame(stepBtn);
  }

  // Wire burst buttons
  const burstCounterEl = document.getElementById('burst-counter');
  document.querySelectorAll('[data-sakuga-burst]').forEach((btn) => {
    btn.addEventListener('click', () => {
      burstCount += 1;
      if (burstCounterEl) burstCounterEl.textContent = `BURSTS: ${burstCount}`;
      animateButtonSpring(btn);
      const r = btn.getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 1);
    });
  });

  // Wire animated toggle
  const labToggle = document.getElementById('lab-toggle');
  const toggleLabel = document.getElementById('toggle-state-label');
  const labPanel = document.getElementById('vfx-lab-panel');

  labToggle?.addEventListener('click', () => {
    overdrive = !overdrive;
    labToggle.setAttribute('aria-checked', String(overdrive));
    if (toggleLabel) toggleLabel.textContent = overdrive ? 'OVERDRIVE' : 'STANDBY';
    if (labPanel) labPanel.classList.toggle('overdrive', overdrive);
    const r = labToggle.getBoundingClientRect();
    spawnBurst(r.left + 44, r.top + r.height / 2, 0.72);
  });

  // Wire threshold slider
  const labSlider = document.getElementById('lab-slider');
  const sliderReadout = document.getElementById('slider-readout');

  function updateSliderReadout(val) {
    intensity = val / 100;
    const tier = val >= 75 ? 'SURGE' : val >= 45 ? 'HIGH' : 'CALM';
    if (sliderReadout) sliderReadout.textContent = `${val} // ${tier}`;
  }

  if (labSlider) {
    updateSliderReadout(Number(labSlider.value));
    labSlider.addEventListener('input', (e) => {
      updateSliderReadout(Number(e.target.value));
    });
    labSlider.addEventListener('change', () => {
      const r = labSlider.getBoundingClientRect();
      const pct = (Number(labSlider.value) - 10) / 90;
      spawnBurst(r.left + r.width * pct, r.top + r.height / 2, 0.6);
    });
  }

  // Main animation loop (stops cleanly when reducedMotion is enabled)
  let rafId = 0;
  let lastTime = performance.now();

  function clearCanvases() {
    if (sakuraCtx && sakuraCanvas) {
      sakuraCtx.setTransform(1, 0, 0, 1, 0, 0);
      sakuraCtx.clearRect(0, 0, sakuraCanvas.width, sakuraCanvas.height);
    }
    if (vfxCtx && vfxCanvas) {
      vfxCtx.setTransform(1, 0, 0, 1, 0, 0);
      vfxCtx.clearRect(0, 0, vfxCanvas.width, vfxCanvas.height);
    }
  }

  function frame(now) {
    if (reducedMotion) {
      clearCanvases();
      rafId = 0;
      return;
    }

    const dt = Math.min(0.034, (now - lastTime) / 1000);
    lastTime = now;
    const pal = getThemePalette();

    // Draw drifting sakura petals
    if (sakuraCtx && sakuraCanvas) {
      sakuraCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sakuraCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const speedMult = 0.65 + intensity * 0.9 + (overdrive ? 0.35 : 0);

      for (const p of petals) {
        p.x += (p.vx + Math.sin(now * 0.001 + p.phase) * 8) * dt * speedMult;
        p.y += p.vy * dt * speedMult;
        p.rot += p.vr * dt;

        if (p.y > window.innerHeight + 20) {
          p.y = -15;
          p.x = rnd(-40, window.innerWidth);
        }
        if (p.x > window.innerWidth + 20) {
          p.x = -15;
        }

        sakuraCtx.save();
        sakuraCtx.translate(p.x, p.y);
        sakuraCtx.rotate(p.rot);
        sakuraCtx.fillStyle = pal.sakura;
        sakuraCtx.globalAlpha = 0.52;
        sakuraCtx.beginPath();
        sakuraCtx.moveTo(0, -p.size);
        sakuraCtx.bezierCurveTo(p.size * 0.7, -p.size * 0.6, p.size * 0.9, p.size * 0.4, 0, p.size * 0.75);
        sakuraCtx.bezierCurveTo(-p.size * 0.9, p.size * 0.4, -p.size * 0.7, -p.size * 0.6, 0, -p.size);
        sakuraCtx.fill();
        sakuraCtx.restore();
      }
    }

    // Draw active Sakuga VFX bursts
    if (vfxCtx && vfxCanvas) {
      vfxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      vfxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i];
        fx.t += dt;
        const k = clamp(fx.t / fx.life);
        fx.draw(k, vfxCtx);
        if (fx.t >= fx.life) effects.splice(i, 1);
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  function startOrStopLoop() {
    if (reducedMotion) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      effects.length = 0;
      clearCanvases();
    } else if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  reduceQuery.addEventListener?.('change', (e) => {
    reducedMotion = e.matches;
    startOrStopLoop();
  });

  startOrStopLoop();
})();
