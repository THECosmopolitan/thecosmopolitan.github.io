/**
 * Cosmopolitan 3.0 — Lusion-Inspired Interactive Mouse Experience
 * 1) Real-time WebGL Navier-Stokes GPU Fluid Wake (Crimson / Ice-Cyan dye)
 *    with automatic Canvas2D luminous ribbon fallback when half-float FBOs are unsupported.
 * 2) Spring-damped velocity-squashed circular Lusion cursor ring + center dot.
 * Automatically attenuates over true-color RGB / 3D containers marked [data-no-fluid].
 */

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const COARSE_POINTER = window.matchMedia('(pointer: coarse)');

function hexToRgbNorm(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

const DYE_PALETTE = [
  hexToRgbNorm('#ff2442'), // Vivid Crimson
  hexToRgbNorm('#7ef2f8'), // Ice Cyan
  hexToRgbNorm('#d90b19'), // Scarlet Silk
  hexToRgbNorm('#f6d2dc'), // Blush Highlight
];

/**
 * Attempt to initialize WebGL Navier-Stokes solver on fluidCanvas.
 * Returns null cleanly if GPU/driver lacks renderable half-float FBOs.
 */
function createWebGLFluidSolver(canvas) {
  const params = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: false };
  let gl = canvas.getContext('webgl2', params);
  const isWebGL2 = Boolean(gl);
  if (!gl) gl = canvas.getContext('webgl', params);
  if (!gl) return null;

  let halfFloatTexType;
  let internalRGBA;
  let internalRG;
  let formatRG;

  if (isWebGL2) {
    const extCBF = gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    if (!extCBF) return null;
    halfFloatTexType = gl.HALF_FLOAT;
    internalRGBA = gl.RGBA16F;
    internalRG = gl.RG16F;
    formatRG = gl.RG;
  } else {
    const extHF = gl.getExtension('OES_texture_half_float');
    const extLin = gl.getExtension('OES_texture_half_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
    if (!extHF || !extLin) return null;
    halfFloatTexType = extHF.HALF_FLOAT_OES;
    internalRGBA = gl.RGBA;
    internalRG = gl.RGBA;
    formatRG = gl.RGBA;
  }

  const baseVS = `
    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform vec2 texelSize;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      vL = vUv - vec2(texelSize.x, 0.0);
      vR = vUv + vec2(texelSize.x, 0.0);
      vT = vUv + vec2(0.0, texelSize.y);
      vB = vUv - vec2(0.0, texelSize.y);
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const splatFS = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio;
    uniform vec3 color;
    uniform vec2 point;
    uniform float radius;
    void main() {
      vec2 p = vUv - point.xy;
      p.x *= aspectRatio;
      vec3 splat = exp(-dot(p, p) / radius) * color;
      vec3 base = texture2D(uTarget, vUv).xyz;
      gl_FragColor = vec4(base + splat, 1.0);
    }
  `;

  const curlFS = `
    precision mediump float;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uVelocity, vL).y;
      float R = texture2D(uVelocity, vR).y;
      float T = texture2D(uVelocity, vT).x;
      float B = texture2D(uVelocity, vB).x;
      float vorticity = R - L - T + B;
      gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
    }
  `;

  const vorticityFS = `
    precision highp float;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float curl;
    uniform float dt;
    void main() {
      float L = texture2D(uCurl, vL).x;
      float R = texture2D(uCurl, vR).x;
      float T = texture2D(uCurl, vT).x;
      float B = texture2D(uCurl, vB).x;
      float C = texture2D(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      force /= length(force) + 0.0001;
      force *= curl * C;
      force.y *= -1.0;
      vec2 vel = texture2D(uVelocity, vUv).xy;
      gl_FragColor = vec4(vel + force * dt, 0.0, 1.0);
    }
  `;

  const divergenceFS = `
    precision mediump float;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uVelocity, vL).x;
      float R = texture2D(uVelocity, vR).x;
      float T = texture2D(uVelocity, vT).y;
      float B = texture2D(uVelocity, vB).y;
      vec2 C = texture2D(uVelocity, vUv).xy;
      if (vL.x < 0.0) L = -C.x;
      if (vR.x > 1.0) R = -C.x;
      if (vT.y > 1.0) T = -C.y;
      if (vB.y < 0.0) B = -C.y;
      float div = 0.5 * (R - L + T - B);
      gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
    }
  `;

  const clearFS = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float value;
    void main() {
      gl_FragColor = value * texture2D(uTexture, vUv);
    }
  `;

  const pressureFS = `
    precision mediump float;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      float div = texture2D(uDivergence, vUv).x;
      float pressure = (L + R + B + T - div) * 0.25;
      gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
    }
  `;

  const gradSubFS = `
    precision mediump float;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      vec2 vel = texture2D(uVelocity, vUv).xy;
      vel.xy -= vec2(R - L, T - B);
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `;

  const advectionFS = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 texelSize;
    uniform float dt;
    uniform float dissipation;
    void main() {
      vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
      vec4 res = texture2D(uSource, coord);
      float decay = 1.0 + dissipation * dt;
      gl_FragColor = res / decay;
    }
  `;

  const displayFS = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTexture;
    void main() {
      vec3 c = texture2D(uTexture, vUv).rgb;
      float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 0.82);
      gl_FragColor = vec4(c * 0.72, a * 0.65);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(fsSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, baseVS);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const uniforms = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(p, i).name;
      uniforms[name] = gl.getUniformLocation(p, name);
    }
    return { program: p, uniforms };
  }

  function createFBO(w, h, internalFormat, format, type, param) {
    gl.activeTexture(gl.TEXTURE0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      return null;
    }
    return {
      texture: tex,
      fbo,
      width: w,
      height: h,
      texelSizeX: 1 / w,
      texelSizeY: 1 / h,
      attach(id) {
        gl.activeTexture(gl.TEXTURE0 + id);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        return id;
      },
    };
  }

  function createDoubleFBO(w, h, internalFormat, format, type, param) {
    let fbo1 = createFBO(w, h, internalFormat, format, type, param);
    let fbo2 = createFBO(w, h, internalFormat, format, type, param);
    if (!fbo1 || !fbo2) return null;
    return {
      width: w,
      height: h,
      texelSizeX: fbo1.texelSizeX,
      texelSizeY: fbo1.texelSizeY,
      get read() { return fbo1; },
      set read(v) { fbo1 = v; },
      get write() { return fbo2; },
      set write(v) { fbo2 = v; },
      swap() {
        const tmp = fbo1;
        fbo1 = fbo2;
        fbo2 = tmp;
      },
    };
  }

  const programs = {
    splat: createProgram(splatFS),
    curl: createProgram(curlFS),
    vorticity: createProgram(vorticityFS),
    divergence: createProgram(divergenceFS),
    clear: createProgram(clearFS),
    pressure: createProgram(pressureFS),
    gradSub: createProgram(gradSubFS),
    advection: createProgram(advectionFS),
    display: createProgram(displayFS),
  };
  if (Object.values(programs).some((p) => !p)) return null;

  const simW = 128;
  const simH = 128;
  const dyeW = 384;
  const dyeH = 384;

  const velocity = createDoubleFBO(simW, simH, internalRG, formatRG, halfFloatTexType, gl.LINEAR);
  const dye = createDoubleFBO(dyeW, dyeH, internalRGBA, gl.RGBA, halfFloatTexType, gl.LINEAR);
  const divergence = createFBO(simW, simH, internalRG, formatRG, halfFloatTexType, gl.NEAREST);
  const curl = createFBO(simW, simH, internalRG, formatRG, halfFloatTexType, gl.NEAREST);
  const pressure = createDoubleFBO(simW, simH, internalRG, formatRG, halfFloatTexType, gl.NEAREST);

  if (!velocity || !dye || !divergence || !curl || !pressure) return null;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);

  function blit(target) {
    if (target == null) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } else {
      gl.viewport(0, 0, target.width, target.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  }
  resize();

  function splat(nx, ny, dx, dy, rgb) {
    const aspect = canvas.width / Math.max(1, canvas.height);

    gl.useProgram(programs.splat.program);
    gl.uniform1i(programs.splat.uniforms.uTarget, velocity.read.attach(0));
    gl.uniform1f(programs.splat.uniforms.aspectRatio, aspect);
    gl.uniform2f(programs.splat.uniforms.point, nx, ny);
    gl.uniform3f(programs.splat.uniforms.color, dx, dy, 0.0);
    gl.uniform1f(programs.splat.uniforms.radius, 0.0022);
    blit(velocity.write);
    velocity.swap();

    gl.uniform1i(programs.splat.uniforms.uTarget, dye.read.attach(0));
    gl.uniform3f(programs.splat.uniforms.color, rgb[0], rgb[1], rgb[2]);
    gl.uniform1f(programs.splat.uniforms.radius, 0.0038);
    blit(dye.write);
    dye.swap();
  }

  function step(dt) {
    gl.disable(gl.BLEND);

    gl.useProgram(programs.curl.program);
    gl.uniform2f(programs.curl.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.curl.uniforms.uVelocity, velocity.read.attach(0));
    blit(curl);

    gl.useProgram(programs.vorticity.program);
    gl.uniform2f(programs.vorticity.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.vorticity.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(programs.vorticity.uniforms.uCurl, curl.attach(1));
    gl.uniform1f(programs.vorticity.uniforms.curl, 26.0);
    gl.uniform1f(programs.vorticity.uniforms.dt, dt);
    blit(velocity.write);
    velocity.swap();

    gl.useProgram(programs.divergence.program);
    gl.uniform2f(programs.divergence.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.divergence.uniforms.uVelocity, velocity.read.attach(0));
    blit(divergence);

    gl.useProgram(programs.clear.program);
    gl.uniform1i(programs.clear.uniforms.uTexture, pressure.read.attach(0));
    gl.uniform1f(programs.clear.uniforms.value, 0.8);
    blit(pressure.write);
    pressure.swap();

    gl.useProgram(programs.pressure.program);
    gl.uniform2f(programs.pressure.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.pressure.uniforms.uDivergence, divergence.attach(0));
    for (let i = 0; i < 12; i++) {
      gl.uniform1i(programs.pressure.uniforms.uPressure, pressure.read.attach(1));
      blit(pressure.write);
      pressure.swap();
    }

    gl.useProgram(programs.gradSub.program);
    gl.uniform2f(programs.gradSub.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.gradSub.uniforms.uPressure, pressure.read.attach(0));
    gl.uniform1i(programs.gradSub.uniforms.uVelocity, velocity.read.attach(1));
    blit(velocity.write);
    velocity.swap();

    gl.useProgram(programs.advection.program);
    gl.uniform2f(programs.advection.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.advection.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(programs.advection.uniforms.uSource, velocity.read.attach(0));
    gl.uniform1f(programs.advection.uniforms.dt, dt);
    gl.uniform1f(programs.advection.uniforms.dissipation, 1.35);
    blit(velocity.write);
    velocity.swap();

    gl.useProgram(programs.advection.program);
    gl.uniform2f(programs.advection.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(programs.advection.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(programs.advection.uniforms.uSource, dye.read.attach(1));
    gl.uniform1f(programs.advection.uniforms.dt, dt);
    gl.uniform1f(programs.advection.uniforms.dissipation, 1.95);
    blit(dye.write);
    dye.swap();

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(programs.display.program);
    gl.uniform1i(programs.display.uniforms.uTexture, dye.read.attach(0));
    blit(null);
  }

  return { resize, splat, step, mode: 'webgl-fluid' };
}

/**
 * Silky 60fps Canvas2D Viscous Luminous Ribbon Wake Fallback.
 */
function createCanvas2DRibbonFallback(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const nodes = [];
  let w = window.innerWidth;
  let h = window.innerHeight;
  let dpr = 1;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();

  function splat(nx, ny, dx, dy, rgb) {
    nodes.push({
      x: nx * w,
      y: (1 - ny) * h,
      vx: dx * 0.008,
      vy: -dy * 0.008,
      life: 1.0,
      rgb,
    });
    if (nodes.length > 42) nodes.shift();
  }

  function step(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.vx *= 0.92;
      n.vy *= 0.92;
      n.life -= dt * 1.65;
      if (n.life <= 0) nodes.splice(i, 1);
    }
    if (nodes.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const alpha = Math.max(0, b.life * 0.42);
      const col = `rgba(${Math.round(b.rgb[0] * 255)}, ${Math.round(b.rgb[1] * 255)}, ${Math.round(b.rgb[2] * 255)}, ${alpha.toFixed(3)})`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4 + b.life * 18;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  return { resize, splat, step, mode: 'canvas2d-ribbon' };
}

export function initLusionMouseExperience() {
  if (REDUCED_MOTION.matches || COARSE_POINTER.matches) {
    return { destroy() {} };
  }

  const fluidCanvas = document.createElement('canvas');
  fluidCanvas.id = 'lusion-fluid-canvas';
  fluidCanvas.className = 'lusion-fluid-canvas';
  fluidCanvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fluidCanvas);

  const cursorEl = document.createElement('div');
  cursorEl.id = 'lusion-cursor';
  cursorEl.className = 'lusion-cursor';
  cursorEl.setAttribute('aria-hidden', 'true');
  cursorEl.innerHTML = `
    <span class="lc-ring"></span>
    <span class="lc-dot"></span>
  `;
  document.body.appendChild(cursorEl);

  const ringEl = cursorEl.querySelector('.lc-ring');

  const fluid = createWebGLFluidSolver(fluidCanvas) || createCanvas2DRibbonFallback(fluidCanvas);

  let ptrX = window.innerWidth * 0.5;
  let ptrY = window.innerHeight * 0.5;
  let lastPtrX = ptrX;
  let lastPtrY = ptrY;
  let curX = ptrX;
  let curY = ptrY;
  let seenPointer = false;
  let lastMoveTime = performance.now();
  let palettePhase = 0;

  function updateContextState(target) {
    if (!(target instanceof Element)) return;

    const muteFluid = Boolean(target.closest('[data-no-fluid], [data-no-stardust]'));
    fluidCanvas.classList.toggle('is-muted', muteFluid);

    const isInteractive = Boolean(target.closest('a, button, summary, [role="button"]'));
    cursorEl.classList.toggle('is-link', isInteractive);
  }

  const onMove = (e) => {
    ptrX = e.clientX;
    ptrY = e.clientY;
    lastMoveTime = performance.now();
    if (!seenPointer) {
      seenPointer = true;
      lastPtrX = ptrX;
      lastPtrY = ptrY;
      curX = ptrX;
      curY = ptrY;
    }
    cursorEl.classList.add('is-visible');

    const dx = ptrX - lastPtrX;
    const dy = ptrY - lastPtrY;
    lastPtrX = ptrX;
    lastPtrY = ptrY;

    if (fluid && (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4)) {
      palettePhase += 0.055;
      const idxA = Math.floor(palettePhase) % DYE_PALETTE.length;
      const idxB = (idxA + 1) % DYE_PALETTE.length;
      const f = palettePhase - Math.floor(palettePhase);
      const a = DYE_PALETTE[idxA];
      const b = DYE_PALETTE[idxB];
      const rgb = [
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
      ];
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = ptrX / w;
      const ny = 1 - ptrY / h;
      const forceScale = 5.4;
      fluid.splat(nx, ny, (dx / w) * 60 * forceScale, (-dy / h) * 60 * forceScale, rgb);
    }

    updateContextState(e.target);
  };

  const onDown = (e) => {
    cursorEl.classList.add('is-down');
    lastMoveTime = performance.now();
    if (fluid) {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const ice = DYE_PALETTE[1];
      fluid.splat(e.clientX / w, 1 - e.clientY / h, 45, 45, ice);
    }
  };

  const onUp = () => cursorEl.classList.remove('is-down');
  const onLeave = () => {
    seenPointer = false;
    cursorEl.classList.remove('is-visible', 'is-down');
  };
  const onResize = () => fluid?.resize();

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('mouseleave', onLeave, { passive: true });
  window.addEventListener('blur', onLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  let rafId = 0;
  let lastTime = performance.now();

  const tick = (now) => {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;

    // Lusion damped cursor follower + velocity stretch
    const damp = 1 - Math.exp(-20 * dt);
    const vx = (ptrX - curX) * damp;
    const vy = (ptrY - curY) * damp;
    curX += vx;
    curY += vy;

    cursorEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

    const speed = Math.min(18, Math.hypot(vx, vy));
    const stretch = 1 + speed * 0.025;
    const squash = Math.max(0.72, 1 - speed * 0.012);
    const angle = speed > 0.6 ? Math.atan2(vy, vx) * (180 / Math.PI) : 0;
    if (!cursorEl.classList.contains('is-link')) {
      ringEl.style.transform = `translate3d(-50%, -50%, 0) rotate(${angle.toFixed(1)}deg) scale(${stretch.toFixed(3)}, ${squash.toFixed(3)})`;
    } else {
      ringEl.style.transform = 'translate3d(-50%, -50%, 0)';
    }

    // Run GPU fluid solver while active (sleep cleanly after 2.6s idle)
    if (fluid && now - lastMoveTime < 2600) {
      fluid.step(dt);
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return {
    fluidMode: fluid?.mode || 'none',
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', onResize);
      fluidCanvas.remove();
      cursorEl.remove();
    },
  };
}
