/**
 * Cosmopolitan 3.0 — Motion, Kinetic Scroll, Hero WebGL & On-Demand Point Cloud Engine
 * Zero external CDN dependencies. Never hijacks native scroll.
 */

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Kinetic Scroll Observer: drives CSS `--scroll-p`, reveals `[data-reveal]`,
 * and expands `[data-curtain]` GPU transforms without layout thrashing.
 */
export function initKineticScroll({ onFrame } = {}) {
  const root = document.documentElement;
  const reveals = [...document.querySelectorAll('[data-reveal]')];
  const curtains = [...document.querySelectorAll('[data-curtain]')];

  if (REDUCED_MOTION.matches) {
    reveals.forEach((el) => el.classList.add('is-in'));
    root.style.setProperty('--scroll-p', '0');
    return { destroy() {}, remeasure() {} };
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -5% 0px' }
  );
  reveals.forEach((el) => io.observe(el));

  let smoothY = window.scrollY;
  let lastY = smoothY;
  let vel = 0;
  let lastWrittenP = -1;
  let lastTime = performance.now();
  let rafId = 0;

  let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  let vh = window.innerHeight || 900;
  let curtainData = [];

  const measure = () => {
    vh = window.innerHeight || 900;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const curY = window.scrollY;
    curtainData = curtains.map((el) => ({
      el,
      docTop: el.getBoundingClientRect().top + curY,
      val: -1,
    }));
  };
  measure();
  window.addEventListener('resize', measure, { passive: true });

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    const damp = 1 - Math.exp(-12 * dt);

    const targetY = window.scrollY;
    smoothY += (targetY - smoothY) * damp;
    const rawVel = Math.max(-40, Math.min(40, targetY - lastY));
    vel += (rawVel - vel) * damp;
    lastY = targetY;

    const p = Math.max(0, Math.min(1, smoothY / maxScroll));
    if (Math.abs(p - lastWrittenP) > 0.0001) {
      lastWrittenP = p;
      root.style.setProperty('--scroll-p', p.toFixed(4));
    }

    for (let i = 0; i < curtainData.length; i++) {
      const item = curtainData[i];
      const viewTop = item.docTop - smoothY;
      const targetT = Math.max(0, Math.min(1, (vh - viewTop) / (vh * 0.85)));
      if (Math.abs(targetT - item.val) > 0.0005) {
        item.val = targetT;
        item.el.style.setProperty('--curtain-p', targetT.toFixed(4));
      }
    }

    if (onFrame) onFrame({ y: smoothY, progress: p, velocity: vel });
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return {
    remeasure: measure,
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      io.disconnect();
    },
  };
}

/**
 * Magnetic attraction micro-interaction for pill CTAs.
 */
export function initMagneticButtons(selector = '[data-magnetic]') {
  if (REDUCED_MOTION.matches || window.matchMedia('(pointer: coarse)').matches) return;
  const nodes = document.querySelectorAll(selector);
  for (const el of nodes) {
    const strength = Number(el.dataset.magneticStrength || 0.28);
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * strength;
      const dy = (e.clientY - (r.top + r.height / 2)) * strength;
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  }
}

/**
 * Delegated pointer-reactive surface lighting (--mx/--my) across cards and modules.
 */
export function initReactiveModules({
  sheenSelector = '.fx-sheen, .ledger-panel, .dir-tree-panel, .memory-bars, .bench-wrap, .crimson-finale, .sub-card, .selected-obj-strip, .strip-card, .kpi-mini',
} = {}) {
  if (REDUCED_MOTION.matches || window.matchMedia('(pointer: coarse)').matches) {
    return { destroy() {} };
  }

  let activeSheen = null;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;

  const clearSheen = () => {
    if (!activeSheen) return;
    activeSheen.classList.remove('is-pointer-active');
    activeSheen = null;
  };

  const flush = () => {
    rafId = 0;
    if (activeSheen) {
      const r = activeSheen.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        activeSheen.style.setProperty('--mx', `${(lastX - r.left).toFixed(1)}px`);
        activeSheen.style.setProperty('--my', `${(lastY - r.top).toFixed(1)}px`);
      }
    }
  };

  const onMove = (e) => {
    lastX = e.clientX;
    lastY = e.clientY;
    const tgt = e.target && typeof e.target.closest === 'function' ? e.target : null;
    const nextSheen = tgt ? tgt.closest(sheenSelector) : null;

    if (nextSheen !== activeSheen) {
      clearSheen();
      if (nextSheen) {
        activeSheen = nextSheen;
        activeSheen.classList.add('is-pointer-active');
      }
    }

    if (activeSheen && !rafId) {
      rafId = requestAnimationFrame(flush);
    }
  };

  const onLeaveWindow = () => {
    clearSheen();
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeaveWindow, { passive: true });

  return {
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeaveWindow);
      clearSheen();
    },
  };
}

/**
 * Lightweight 2D spatial canvas fallback if WebGL is unavailable.
 */
function initSpatialFallbackCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy() {} };

  const vertices = [
    [0, 1.35, 0], [0, -1.35, 0], [1.15, 0, 0], [-1.15, 0, 0], [0, 0, 1.15], [0, 0, -1.15],
    [0.72, 0.72, 0.72], [-0.72, 0.72, 0.72], [0.72, -0.72, 0.72], [-0.72, -0.72, 0.72],
    [0.72, 0.72, -0.72], [-0.72, 0.72, -0.72], [0.72, -0.72, -0.72], [-0.72, -0.72, -0.72],
  ];
  const edges = [
    [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2],
    [6, 7], [7, 9], [9, 8], [8, 6], [10, 11], [11, 13], [13, 12], [12, 10], [6, 10], [7, 11], [8, 12], [9, 13],
  ];

  let w = 0;
  let h = 0;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  let t = 0;
  let rafId = 0;
  const render = () => {
    if (!REDUCED_MOTION.matches) t += 0.0045;
    const rotY = t + (window.scrollY || 0) * 0.0014;
    const rotX = 0.28 + Math.sin(t * 0.7) * 0.1;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const scale = Math.min(w, h) * 0.24;
    const cx = w * 0.54;
    const cy = h * 0.48;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const proj = vertices.map((v) => {
      const x1 = v[0] * cosY - v[2] * sinY;
      const z1 = v[0] * sinY + v[2] * cosY;
      const y2 = v[1] * cosX - z1 * sinX;
      const z2 = v[1] * sinX + z1 * cosX;
      const persp = 4.2 / (4.2 + z2);
      return [cx + x1 * scale * persp, cy + y2 * scale * persp];
    });
    ctx.strokeStyle = 'rgba(206, 212, 222, 0.38)';
    ctx.lineWidth = 1.1;
    edges.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(proj[a][0], proj[a][1]);
      ctx.lineTo(proj[b][0], proj[b][1]);
      ctx.stroke();
    });
    if (!REDUCED_MOTION.matches) rafId = requestAnimationFrame(render);
  };
  render();
  return {
    setIntroState() {},
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    },
  };
}

/**
 * Blender-style WebGL SDF Raymarched Obsidian Cross-Cube Sculpture for Hero.
 * Solid dark obsidian 3-axis cross-cube with top-left icy-white rim light,
 * 35mm crimson-pink halation, real SDF ambient occlusion, film grain, and drag inertia.
 */
export function initObsidianCubeCanvas(canvas, yoloCanvas = null) {
  if (!canvas) return { destroy() {} };

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });

  if (!gl) {
    return initSpatialFallbackCanvas(canvas);
  }

  const vsSrc = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fsSrc = `
    precision highp float;
    uniform vec2 u_resolution;
    uniform vec2 u_center;
    uniform vec2 u_rot;
    uniform float u_scale;
    uniform float u_time;

    mat2 rot2(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    vec3 applyPose(vec3 p) {
      p.xz = rot2(u_rot.y) * p.xz;
      p.yz = rot2(u_rot.x) * p.yz;
      return p;
    }

    float mapScene(vec3 p) {
      vec3 q = applyPose(p);
      float dArmX = sdRoundBox(q, vec3(0.92, 0.34, 0.34), 0.065);
      float dArmY = sdRoundBox(q, vec3(0.34, 0.92, 0.34), 0.065);
      float dArmZ = sdRoundBox(q, vec3(0.34, 0.34, 0.92), 0.065);

      float d = smin(dArmX, dArmY, 0.04);
      d = smin(d, dArmZ, 0.04);
      return d;
    }

    float filmGrain(vec2 fragCoord, float t) {
      vec2 p = mod(fragCoord + floor(mod(t, 60.0) * 18.0) * vec2(17.13, 31.71), 1024.0);
      float n1 = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      float n2 = fract(sin(dot(p * 0.5, vec2(269.5, 183.3))) * 24634.6345);
      return mix(n1, n2, 0.45);
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0022, 0.0);
      return normalize(vec3(
        mapScene(p + e.xyy) - mapScene(p - e.xyy),
        mapScene(p + e.yxy) - mapScene(p - e.yxy),
        mapScene(p + e.yyx) - mapScene(p - e.yyx)
      ));
    }

    float calcAO(vec3 pos, vec3 nor) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 4; i++) {
        float h = 0.035 + 0.095 * float(i);
        float d = mapScene(pos + h * nor);
        occ += (h - d) * sca;
        sca *= 0.72;
      }
      return clamp(1.0 - 2.3 * occ, 0.08, 1.0);
    }

    float calcSoftShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.04;
      for (int i = 0; i < 14; i++) {
        float h = mapScene(ro + rd * t);
        res = min(res, 7.0 * h / t);
        t += clamp(h, 0.03, 0.22);
        if (res < 0.01 || t > 2.8) break;
      }
      return clamp(res, 0.0, 1.0);
    }

    void main() {
      float minRes = min(u_resolution.x, u_resolution.y);
      vec2 uv = (gl_FragCoord.xy - u_resolution * u_center) / (minRes * u_scale);

      float diag = (uv.x * 0.62 + uv.y * 0.78);
      float glint = exp(-abs(diag) * 24.0) * exp(-dot(uv, uv) * 1.15);
      float outerHalo = exp(-dot(uv, uv) * 1.65);

      if (dot(uv, uv) > 2.35) {
        vec3 farGlow = vec3(0.95, 0.20, 0.30) * outerHalo * 0.10;
        gl_FragColor = vec4(farGlow, clamp(outerHalo * 0.10, 0.0, 1.0));
        return;
      }

      vec3 ro = vec3(0.0, 0.0, 3.35);
      vec3 rd = normalize(vec3(uv, -1.78));

      float bSph = dot(ro, rd);
      float cSph = dot(ro, ro) - 1.52 * 1.52;
      float disc = bSph * bSph - cSph;
      if (disc < 0.0) {
        vec3 farGlow = vec3(0.95, 0.20, 0.30) * outerHalo * 0.10 + vec3(0.85, 0.97, 1.0) * glint * 0.14;
        float alphaOut = clamp(outerHalo * 0.10 + glint * 0.12, 0.0, 0.30);
        gl_FragColor = vec4(min(farGlow, vec3(alphaOut)), alphaOut);
        return;
      }

      float tStart = max(0.0, -bSph - sqrt(disc));
      float tEnd = min(6.2, -bSph + sqrt(disc));
      float t = tStart;
      float minDist = 10.0;
      bool hit = false;
      for (int i = 0; i < 44; i++) {
        vec3 p = ro + rd * t;
        float d = mapScene(p);
        minDist = min(minDist, d);
        if (d < 0.002) {
          hit = true;
          break;
        }
        t += d;
        if (t > tEnd) break;
      }

      if (!hit) {
        float edgeGlow = exp(-minDist * 10.5);
        float pinkHalo = exp(-minDist * 4.2);
        float gHalo = (filmGrain(gl_FragCoord.xy, u_time) - 0.5) * 0.04;
        vec3 haloCol = vec3(0.84, 0.99, 1.0) * edgeGlow * 0.34
                     + vec3(1.0, 0.16, 0.28) * pinkHalo * 0.28
                     + vec3(0.85, 0.97, 1.0) * glint * 0.16;
        float alpha = clamp(edgeGlow * 0.34 + pinkHalo * 0.26 + glint * 0.14, 0.0, 0.58);
        haloCol = clamp(haloCol + gHalo * alpha, vec3(0.0), vec3(alpha));
        gl_FragColor = vec4(haloCol, alpha);
        return;
      }

      vec3 pos = ro + rd * t;
      vec3 N = calcNormal(pos);
      vec3 V = -rd;
      float ao = calcAO(pos, N);

      vec3 L1 = normalize(vec3(-0.78, 0.72, 0.54));
      vec3 H1 = normalize(L1 + V);
      float sh1 = calcSoftShadow(pos + N * 0.005, L1);
      float diff1 = max(dot(N, L1), 0.0) * sh1;
      float nh1 = max(dot(N, H1), 0.0001);
      float spec1 = pow(nh1, 48.0) * sh1;
      float broadSpec = pow(nh1, 10.0) * sh1;

      vec3 L2 = normalize(vec3(0.68, -0.58, 0.42));
      float diff2 = max(dot(N, L2), 0.0);

      float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);
      float keyMask = smoothstep(-0.35, 0.85, dot(N, L1));

      vec3 albedo = vec3(0.020, 0.014, 0.019);
      vec3 col = albedo * (0.35 + 0.65 * ao);

      col += vec3(0.82, 0.98, 1.0) * diff1 * 0.14;
      col += vec3(0.92, 0.99, 1.0) * spec1 * 1.15;
      col += vec3(0.75, 0.95, 0.98) * broadSpec * 0.16;
      col += vec3(0.42, 0.025, 0.055) * diff2 * ao * 0.58;
      col += vec3(0.84, 0.99, 1.0) * fresnel * (0.28 + 1.05 * keyMask);
      col += vec3(0.98, 0.16, 0.30) * fresnel * (1.0 - keyMask * 0.55) * 0.45;

      col = col / (col + vec3(0.85));
      col = pow(max(col, vec3(0.0001)), vec3(0.94));
      float grain = filmGrain(gl_FragCoord.xy, u_time);
      col = clamp(col + (grain - 0.5) * 0.082, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return initSpatialFallbackCanvas(canvas);

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    return initSpatialFallbackCanvas(canvas);
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  const uRes = gl.getUniformLocation(prog, 'u_resolution');
  const uCenter = gl.getUniformLocation(prog, 'u_center');
  const uRot = gl.getUniformLocation(prog, 'u_rot');
  const uScale = gl.getUniformLocation(prog, 'u_scale');
  const uTime = gl.getUniformLocation(prog, 'u_time');

  let w = 0;
  let h = 0;
  let dpr = 1;
  const yoloCtx = yoloCanvas ? yoloCanvas.getContext('2d') : null;
  let yoloDpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);

    if (yoloCanvas && yoloCtx) {
      yoloDpr = Math.min(window.devicePixelRatio || 1, 2);
      yoloCanvas.width = Math.max(1, Math.round(w * yoloDpr));
      yoloCanvas.height = Math.max(1, Math.round(h * yoloDpr));
    }
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const state = {
    rotX: 0.42,
    rotY: -0.62,
    velX: 0,
    velY: 0,
    hoverX: 0,
    hoverY: 0,
    targetHoverX: 0,
    targetHoverY: 0,
    scrollRot: (window.scrollY || 0) * 0.0011,
    dragging: false,
    lastX: 0,
    lastY: 0,
    time: 0,
    visible: true,
    dirty: true,
  };

  const onPtrDown = (e) => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  const onPtrMove = (e) => {
    state.targetHoverX = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.28;
    state.targetHoverY = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.36;
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.velY = dx * 0.0085;
    state.velX = dy * 0.0085;
    state.rotY += state.velY;
    state.rotX = Math.max(-1.35, Math.min(1.35, state.rotX + state.velX));
    state.dirty = true;
  };
  const onPtrUp = (e) => {
    state.dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grab';
  };

  canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', onPtrDown);
  window.addEventListener('pointermove', onPtrMove, { passive: true });
  window.addEventListener('pointerup', onPtrUp);

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        state.visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);
  }

  let rafId = 0;
  let lastTickTime = performance.now();
  const mountStartMs = lastTickTime;

  // 24 outer corners of the 3-axis rounded cross-cube (matches shader geometry)
  const crossCorners = [];
  const L = 0.985;
  const S = 0.405;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        crossCorners.push([sx * L, sy * S, sz * S]);
        crossCorners.push([sx * S, sy * L, sz * S]);
        crossCorners.push([sx * S, sy * S, sz * L]);
      }
    }
  }

  function getYoloEnvelope(wallSec) {
    // Wall-clock cadence: every 60 seconds for 10 seconds (first lock-on at 4.2s..14.2s right after opening curtain)
    const FIRST_ONSET = 4.2;
    if (wallSec < FIRST_ONSET) return 0;
    const inCycle = (wallSec - FIRST_ONSET) % 60.0;
    if (inCycle >= 10.0) return 0;

    let alpha = 1.0;
    // Detector acquisition flicker (0.0s .. 0.65s)
    if (inCycle < 0.65) {
      alpha = Math.sin(inCycle * 46.0) > -0.15 ? 0.94 : 0.14;
    } else if (inCycle > 9.3) {
      // Lock-off flicker (9.3s .. 10.0s)
      const fade = (10.0 - inCycle) / 0.7;
      alpha = (Math.sin(inCycle * 44.0) > -0.25 ? 0.92 : 0.12) * fade;
    } else {
      // Subtle occasional frame-jitter flicker mid-window
      const micro = Math.sin(inCycle * 17.3) * Math.cos(inCycle * 7.1);
      alpha = micro > 0.86 ? 0.44 : 0.96;
    }
    return Math.max(0, Math.min(1, alpha));
  }

  const drawYoloOverlay = (rx, ry, cx, cy, scale, wallSec) => {
    if (!yoloCanvas || !yoloCtx) return;
    yoloCtx.setTransform(yoloDpr, 0, 0, yoloDpr, 0, 0);
    yoloCtx.clearRect(0, 0, w, h);

    if (REDUCED_MOTION.matches) return;
    const envAlpha = getYoloEnvelope(wallSec);
    if (envAlpha <= 0.02) return;

    const cRx = Math.cos(rx);
    const sRx = Math.sin(rx);
    const cRy = Math.cos(ry);
    const sRy = Math.sin(ry);
    const minRes = Math.min(w, h);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < crossCorners.length; i++) {
      const [qx, qy, qz] = crossCorners[i];
      // Exact inverse of shader applyPose(rot2(rx), rot2(ry))
      const ty = cRx * qy - sRx * qz;
      const tz = sRx * qy + cRx * qz;
      const tx = qx;

      const wx = cRy * tx - sRy * tz;
      const wz = sRy * tx + cRy * tz;
      const wy = ty;

      const persp = 1.78 / Math.max(0.4, 3.35 - wz);
      const uvx = wx * persp;
      const uvy = wy * persp;

      const sx = w * cx + uvx * minRes * scale;
      const sy = h * (1 - cy) - uvy * minRes * scale;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }

    const pad = 8;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    const bw = maxX - minX;
    const bh = maxY - minY;

    yoloCtx.save();
    yoloCtx.globalAlpha = envAlpha;

    // 1. Crisp deep Burgundy rectangular YOLO bounding box with subtle outer contrast shadow
    yoloCtx.shadowColor = 'rgba(7, 4, 6, 0.78)';
    yoloCtx.shadowBlur = 4;
    yoloCtx.strokeStyle = 'rgba(124, 10, 30, 0.96)';
    yoloCtx.lineWidth = 1.6;
    yoloCtx.strokeRect(minX, minY, bw, bh);

    // Reinforced deep Burgundy L-corner reticles
    yoloCtx.shadowBlur = 0;
    const arm = 16;
    yoloCtx.strokeStyle = '#9e0e2a';
    yoloCtx.lineWidth = 2.5;
    yoloCtx.beginPath();
    yoloCtx.moveTo(minX, minY + arm); yoloCtx.lineTo(minX, minY); yoloCtx.lineTo(minX + arm, minY);
    yoloCtx.moveTo(maxX - arm, minY); yoloCtx.lineTo(maxX, minY); yoloCtx.lineTo(maxX, minY + arm);
    yoloCtx.moveTo(minX, maxY - arm); yoloCtx.lineTo(minX, maxY); yoloCtx.lineTo(minX + arm, maxY);
    yoloCtx.moveTo(maxX - arm, maxY); yoloCtx.lineTo(maxX, maxY); yoloCtx.lineTo(maxX, maxY - arm);
    yoloCtx.stroke();

    // 2. Deep Burgundy YOLO class label badge outside bottom-right ('cube 0.98')
    const conf = (0.97 + 0.02 * (0.5 + 0.5 * Math.sin(wallSec * 2.1))).toFixed(2);
    const label = `cube ${conf}`;
    yoloCtx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = yoloCtx.measureText(label).width;
    const tagW = textW + 14;
    const tagH = 22;
    const tagX = maxX - tagW;
    const tagY = maxY + 3;

    yoloCtx.fillStyle = '#4a0411';
    yoloCtx.fillRect(tagX, tagY, tagW, tagH);
    yoloCtx.strokeStyle = '#8c1026';
    yoloCtx.lineWidth = 1;
    yoloCtx.strokeRect(tagX, tagY, tagW, tagH);

    yoloCtx.fillStyle = '#f5dfe4';
    yoloCtx.textBaseline = 'middle';
    yoloCtx.fillText(label, tagX + 7, tagY + tagH * 0.5 + 0.5);

    yoloCtx.restore();
  };

  let introState = null;

  const getViewportCenterCy = () => {
    const rect = canvas.getBoundingClientRect();
    const ch = Math.max(1, rect.height || h || window.innerHeight);
    const vpCenterY = (window.innerHeight * 0.5) - rect.top;
    return Math.max(0.08, Math.min(0.92, 1 - vpCenterY / ch));
  };

  const drawFrame = () => {
    const mobile = w < 960;
    const heroCx = mobile ? 0.50 : 0.76;
    const heroCy = mobile ? 0.67 : 0.63;
    const heroScale = mobile ? 0.42 : 0.48;
    let cx = heroCx;
    let cy = heroCy;
    let scale = heroScale;
    const rx = state.rotX + state.hoverX;
    let ry = state.rotY + state.hoverY + state.scrollRot;
    const wallSec = (performance.now() - mountStartMs) * 0.001;

    if (introState?.active) {
      if ((introState.scale ?? 0) <= 0.004) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (yoloCanvas && yoloCtx) {
          yoloCtx.setTransform(yoloDpr, 0, 0, yoloDpr, 0, 0);
          yoloCtx.clearRect(0, 0, w, h);
        }
        return;
      }
      const t = Math.max(0, Math.min(1, introState.centerT ?? 0));
      const startCy = getViewportCenterCy();
      cx = 0.50 + (heroCx - 0.50) * t;
      cy = startCy + (heroCy - startCy) * t;
      scale = introState.scale ?? heroScale;
      ry += introState.rotYOffset ?? 0;
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uCenter, cx, cy);
    gl.uniform2f(uRot, rx, ry);
    gl.uniform1f(uScale, scale);
    gl.uniform1f(uTime, state.time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (introState?.active) {
      if (yoloCanvas && yoloCtx) {
        yoloCtx.setTransform(yoloDpr, 0, 0, yoloDpr, 0, 0);
        yoloCtx.clearRect(0, 0, w, h);
      }
    } else {
      drawYoloOverlay(rx, ry, cx, cy, scale, wallSec);
    }
  };

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTickTime) * 0.001));
    lastTickTime = now;
    if (state.visible || introState?.active) {
      if (!REDUCED_MOTION.matches) {
        const damp = 1 - Math.exp(-10 * dt);
        state.time += dt;
        const targetScrollRot = introState?.active ? 0 : (window.scrollY || 0) * 0.0011;
        state.scrollRot += introState?.active ? -state.scrollRot : (targetScrollRot - state.scrollRot) * damp;
        if (!state.dragging) {
          state.rotY += 0.23 * dt + state.velY;
          state.rotX = Math.max(-1.35, Math.min(1.35, state.rotX + state.velX));
          const decay = Math.exp(-5.0 * dt);
          state.velX *= decay;
          state.velY *= decay;
        }
        state.hoverX += (state.targetHoverX - state.hoverX) * damp;
        state.hoverY += (state.targetHoverY - state.hoverY) * damp;
        drawFrame();
      } else if (state.dirty) {
        state.dirty = false;
        drawFrame();
      }
    }
    rafId = requestAnimationFrame(tick);
  };

  drawFrame();
  rafId = requestAnimationFrame(tick);

  return {
    setIntroState(next) {
      introState = next;
      if (next?.active) {
        state.scrollRot = 0;
        if (w === 0 || h === 0) resize();
      }
      state.dirty = true;
      drawFrame();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      io?.disconnect();
      canvas.removeEventListener('pointerdown', onPtrDown);
      window.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('pointerup', onPtrUp);
      window.removeEventListener('resize', resize);
    },
  };
}

/**
 * Lazily load CosmopolitanViewport3D + real cloud.bin + scene.json into any container.
 * Supports crisp Retina pointSize, boxes/relations/rooms layers, and smooth auto-orbit.
 */
export async function mountOnDemandCloud(container, seq, statusEl, { autoOrbit = false, pointSize = 3.0 } = {}) {
  if (!container) throw new Error('Missing 3D viewport container');
  container.innerHTML = '';

  if (statusEl) statusEl.textContent = `Streaming real metric 3D point cloud (${seq.title})…`;

  const [{ CosmopolitanViewport3D, decodeCloudBin }, cloudRes, sceneRes] = await Promise.all([
    import('../dashboard/viewport3d.js'),
    fetch(seq.cloudUrl),
    fetch(seq.sceneUrl),
  ]);

  if (!cloudRes.ok) throw new Error(`Failed to fetch ${seq.cloudUrl}: ${cloudRes.status}`);
  const [cloudBuf, sceneJson] = await Promise.all([
    cloudRes.arrayBuffer(),
    sceneRes.ok ? sceneRes.json() : Promise.resolve({ objects: [], relations: [] }),
  ]);

  const decoded = decodeCloudBin(cloudBuf);
  const vp = new CosmopolitanViewport3D(container, {});
  vp.setPointSize(pointSize);
  vp.setLayer('boxes', true);
  vp.setLayer('relations', true);
  vp.setLayer('labels', false);
  vp.setCloud(decoded);
  vp.setSceneData({
    objects: sceneJson.objects || [],
    relations: sceneJson.relations || [],
    trajectory: sceneJson.trajectory || [],
    rooms: sceneJson.rooms || [],
  });

  if (statusEl) {
    const pts = `${(decoded.count / 1000).toFixed(1)}k metric points`;
    const objs = `${(sceneJson.objects || []).length} objects`;
    statusEl.textContent = `${seq.title} · ${pts} · ${objs} · Drag to orbit · Scroll to zoom`;
  }

  let orbiting = Boolean(autoOrbit) && !REDUCED_MOTION.matches;
  let visible = true;
  let orbitRaf = 0;
  let lastT = performance.now();

  const onUserDown = () => {
    orbiting = false;
  };
  container.addEventListener('pointerdown', onUserDown, { passive: true });

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);
  }

  const orbitTick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) * 0.001));
    lastT = now;
    if (orbiting && visible && !REDUCED_MOTION.matches) {
      vp.yaw += 0.14 * dt;
      vp.schedule();
    }
    orbitRaf = requestAnimationFrame(orbitTick);
  };
  orbitRaf = requestAnimationFrame(orbitTick);

  return {
    viewport: vp,
    setAutoOrbit(enabled) {
      orbiting = Boolean(enabled) && !REDUCED_MOTION.matches;
    },
    isAutoOrbit() {
      return orbiting;
    },
    resetView() {
      vp.fitBounds();
    },
    async switchSequence(nextSeq) {
      if (statusEl) statusEl.textContent = `Streaming ${nextSeq.title} metric cloud…`;
      const [cRes, sRes] = await Promise.all([fetch(nextSeq.cloudUrl), fetch(nextSeq.sceneUrl)]);
      if (!cRes.ok) throw new Error(`Failed to fetch ${nextSeq.cloudUrl}: ${cRes.status}`);
      const [buf, sJson] = await Promise.all([
        cRes.arrayBuffer(),
        sRes.ok ? sRes.json() : Promise.resolve({ objects: [], relations: [] }),
      ]);
      const nextCloud = decodeCloudBin(buf);
      vp.setCloud(nextCloud);
      vp.setSceneData({
        objects: sJson.objects || [],
        relations: sJson.relations || [],
        trajectory: sJson.trajectory || [],
        rooms: sJson.rooms || [],
      });
      if (statusEl) {
        statusEl.textContent = `${nextSeq.title} · ${(nextCloud.count / 1000).toFixed(1)}k metric points · ${(sJson.objects || []).length} objects · Drag to orbit`;
      }
    },
    destroy() {
      cancelAnimationFrame(orbitRaf);
      io?.disconnect();
      container.removeEventListener('pointerdown', onUserDown);
    },
  };
}

/**
 * Helper to populate a benchmark table from BENCHMARKS[key].
 */
export function renderBenchmarkTable(rootEl, tableData, { firstClass = 'rank-first', secondClass = 'rank-second' } = {}) {
  if (!rootEl || !tableData) return;
  const ths = tableData.headers.map((h) => `<th>${h}</th>`).join('');
  const trs = tableData.rows
    .map((row) => {
      const tds = row.cells
        .map((c, idx) => {
          const rank = row.ranks?.[idx];
          const cls = rank === 'first' ? firstClass : rank === 'second' ? secondClass : '';
          return `<td class="${cls}">${c}</td>`;
        })
        .join('');
      return `<tr class="${row.highlight ? 'row-ours' : ''}">${tds}</tr>`;
    })
    .join('');

  rootEl.innerHTML = `
    <p class="bench-caption">${tableData.caption}</p>
    <div class="bench-scroll">
      <table class="bench-table">
        <thead><tr>${ths}</tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
    <p class="bench-note">${tableData.footnote}</p>
  `;
}
