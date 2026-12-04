/**
 * Cosmopolitan 3.0 — Metric WebGL + High-DPI 2D Precision 3D Viewport Engine
 * Zero external CDN dependencies. Equal-scale XYZ meters. Preserves 100% true sensor RGB colors.
 */

const MAGIC = 0x4d534f43; // 'COSM' little-endian

const CATEGORY_PALETTE = [
  '#8ceef3', '#34d399', '#d8b4fe', '#c084fc', '#fb7185',
  '#38bdf8', '#a3e635', '#a78bfa', '#2dd4bf', '#e879f9',
  '#60a5fa', '#f1f5f9', '#4ade80', '#f472b6', '#22d3ee',
];

export const STATE_COLORS = {
  P: '#34d399',
  O: '#c084fc',
  A: '#ff3b54',
  unknown: '#8ceef3',
};

/**
 * Decode compact binary point cloud (cloud.bin):
 * Header (32 bytes):
 *   uint32 magic ('COSM'), uint32 count,
 *   float32 minX, minY, minZ, maxX, maxY, maxZ
 * Records (count * 10 bytes):
 *   int16 qx, qy, qz (mapped linearly to [min, max] over [-32767, 32767])
 *   uint8 r, g, b, flags (bit 0: has_color, bit 1: in_mapping_range)
 */
export function decodeCloudBin(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 32) throw new Error('cloud.bin truncated header');
  const magic = view.getUint32(0, true);
  if (magic !== MAGIC) throw new Error(`Invalid cloud.bin magic: 0x${magic.toString(16)}`);
  const count = view.getUint32(4, true);
  const min = [view.getFloat32(8, true), view.getFloat32(12, true), view.getFloat32(16, true)];
  const max = [view.getFloat32(20, true), view.getFloat32(24, true), view.getFloat32(28, true)];
  const span = [
    Math.max(1e-5, max[0] - min[0]),
    Math.max(1e-5, max[1] - min[1]),
    Math.max(1e-5, max[2] - min[2]),
  ];
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const flags = new Float32Array(count);
  let off = 32;
  const inv = 1 / 65534;
  for (let i = 0; i < count; i++) {
    const qx = view.getInt16(off, true);
    const qy = view.getInt16(off + 2, true);
    const qz = view.getInt16(off + 4, true);
    const r = view.getUint8(off + 6);
    const g = view.getUint8(off + 7);
    const b = view.getUint8(off + 8);
    const f = view.getUint8(off + 9);
    off += 10;
    const p3 = i * 3;
    positions[p3] = min[0] + (qx + 32767) * inv * span[0];
    positions[p3 + 1] = min[1] + (qy + 32767) * inv * span[1];
    positions[p3 + 2] = min[2] + (qz + 32767) * inv * span[2];
    colors[p3] = r / 255;
    colors[p3 + 1] = g / 255;
    colors[p3 + 2] = b / 255;
    flags[i] = f;
  }
  return { count, min, max, positions, colors, flags };
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-5) {
    // Fallback up vector when looking straight along Z
    xx = 1; xy = 0; xz = 0;
  } else {
    xx /= len; xy /= len; xz /= len;
  }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const out = new Float32Array(16);
  out[0] = xx; out[4] = xy; out[8] = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[1] = yx; out[5] = yy; out[9] = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[3] = 0;  out[7] = 0;  out[11] = 0;  out[15] = 1;
  return out;
}

function projectPoint(mvp, x, y, z, w, h) {
  const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  const cz = mvp[2] * x + mvp[6] * y + mvp[10] * z + mvp[14];
  const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
  if (cw <= 0.05) return null;
  const invW = 1 / cw;
  const ndcX = cx * invW;
  const ndcY = cy * invW;
  const ndcZ = cz * invW;
  if (ndcZ < -1.1 || ndcZ > 1.1) return null;
  return [(ndcX * 0.5 + 0.5) * w, (0.5 - ndcY * 0.5) * h, cw];
}

function boxCorners(box) {
  const { min, max } = box;
  return [
    [min[0], min[1], min[2]],
    [max[0], min[1], min[2]],
    [min[0], max[1], min[2]],
    [max[0], max[1], min[2]],
    [min[0], min[1], max[2]],
    [max[0], min[1], max[2]],
    [min[0], max[1], max[2]],
    [max[0], max[1], max[2]],
  ];
}

const BOX_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export class CosmopolitanViewport3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.className = 'vp-canvas vp-gl';
    this.glCanvas.setAttribute('aria-hidden', 'true');
    this.glCanvas.dataset.noStardust = 'true';

    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.className = 'vp-canvas vp-hud';
    this.hudCanvas.setAttribute('tabindex', '0');
    this.hudCanvas.setAttribute('aria-label', 'Interactive metric 3D scene viewport: drag to orbit, Shift-drag to pan, scroll to zoom, click object boxes to inspect');
    this.hudCanvas.dataset.noStardust = 'true';

    container.append(this.glCanvas, this.hudCanvas);
    this.hud = this.hudCanvas.getContext('2d');
    this.gl = this._initWebGL(this.glCanvas);

    // Camera orbital state (Z-up world convention)
    this.target = [0, 0, 1];
    this.yaw = -0.85;
    this.pitch = 0.52;
    this.distance = 8.0;
    this.fovDeg = 48;
    this.bounds = { min: [-3, -3, 0], max: [3, 3, 3] };

    // Scene data
    this.cloud = null;
    this.cloudBuffers = null;
    this.objects = [];
    this.objectMap = new Map();
    this.relations = [];
    this.trajectory = [];
    this.activePose = null;
    this.rooms = [];
    this.frontierVoxels = null;
    this.highlightPoints = null;
    this.targetPin = null;

    // Selection / focus state
    this.selectedObjectId = null;
    this.hoveredObjectId = null;
    this.selectedRoomId = null;
    this.selectedFloorId = null;
    this.twoHopMap = new Map(); // id -> 0 | 1 | 2
    this.colorMode = 'state'; // 'state' | 'category'
    this.pointSize = 2.6;
    this.visibleUpToIndex = Infinity;

    // Layer toggles
    this.layers = {
      cloud: true,
      boxes: true,
      relations: true,
      rooms: true,
      frontier: false,
      trajectory: true,
      absent: true,
      labels: true,
    };

    // Hit-test cache rebuilt on draw
    this.projectedBoxes = [];
    this.rafId = 0;
    this.drag = null;
    this.anim = null;

    this._bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.schedule());
    this.resizeObserver.observe(container);
    this.schedule();
  }

  _initWebGL(canvas) {
    const gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return null;
    const vsSrc = `
      attribute vec3 a_pos;
      attribute vec3 a_col;
      uniform mat4 u_mvp;
      uniform float u_pointSize;
      varying vec3 v_col;
      void main() {
        gl_Position = u_mvp * vec4(a_pos, 1.0);
        float dist = max(0.6, gl_Position.w);
        gl_PointSize = clamp(u_pointSize * (6.5 / dist), 1.4, 10.0);
        v_col = a_col;
      }
    `;
    const fsSrc = `
      precision mediump float;
      varying vec3 v_col;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        if (dot(c, c) > 0.25) discard;
        gl_FragColor = vec4(v_col, 1.0);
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
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    this.glProgram = prog;
    this.glLoc = {
      pos: gl.getAttribLocation(prog, 'a_pos'),
      col: gl.getAttribLocation(prog, 'a_col'),
      mvp: gl.getUniformLocation(prog, 'u_mvp'),
      pointSize: gl.getUniformLocation(prog, 'u_pointSize'),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    return gl;
  }

  setCloud(decoded) {
    this.cloud = decoded;
    if (decoded) {
      this.bounds = { min: [...decoded.min], max: [...decoded.max] };
      if (this.gl) {
        if (this.cloudBuffers) {
          this.gl.deleteBuffer(this.cloudBuffers.pos);
          this.gl.deleteBuffer(this.cloudBuffers.col);
        }
        const pos = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, pos);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, decoded.positions, this.gl.STATIC_DRAW);
        const col = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, col);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, decoded.colors, this.gl.STATIC_DRAW);
        this.cloudBuffers = { pos, col, count: decoded.count };
      }
      this.fitBounds();
    } else {
      this.cloudBuffers = null;
    }
    this.schedule();
  }

  setSceneData({ objects = [], relations = [], trajectory = [], rooms = [], frontierVoxels = null } = {}) {
    this.objects = objects;
    this.objectMap = new Map(objects.map((o) => [o.id, o]));
    this.relations = relations;
    this.trajectory = trajectory;
    this.rooms = rooms;
    this.frontierVoxels = frontierVoxels;
    if (!this.cloud && objects.length) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const o of objects) {
        if (!o.bbox) continue;
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], o.bbox.min[k]);
          max[k] = Math.max(max[k], o.bbox.max[k]);
        }
      }
      if (Number.isFinite(min[0])) {
        this.bounds = { min, max };
        this.fitBounds();
      }
    }
    this.schedule();
  }

  setTimelineState({ activePose = null, visibleUpToIndex = Infinity, frontierVoxels = undefined, objects = undefined } = {}) {
    this.activePose = activePose;
    this.visibleUpToIndex = visibleUpToIndex;
    if (frontierVoxels !== undefined) this.frontierVoxels = frontierVoxels;
    if (objects !== undefined) {
      this.objects = objects;
      this.objectMap = new Map(objects.map((o) => [o.id, o]));
    }
    this.schedule();
  }

  setSelection({ objectId = undefined, roomId = undefined, floorId = undefined, twoHopMap = undefined, highlightPoints = undefined, targetPin = undefined } = {}) {
    if (objectId !== undefined) this.selectedObjectId = objectId;
    if (roomId !== undefined) this.selectedRoomId = roomId;
    if (floorId !== undefined) this.selectedFloorId = floorId;
    if (twoHopMap !== undefined) this.twoHopMap = twoHopMap;
    if (highlightPoints !== undefined) this.highlightPoints = highlightPoints;
    if (targetPin !== undefined) this.targetPin = targetPin;
    this.schedule();
  }

  setLayer(name, enabled) {
    if (name in this.layers) {
      this.layers[name] = Boolean(enabled);
      this.schedule();
    }
  }

  setPointSize(size) {
    this.pointSize = Math.max(1, Math.min(6, Number(size) || 2.6));
    this.schedule();
  }

  setColorMode(mode) {
    this.colorMode = mode === 'category' ? 'category' : 'state';
    this.schedule();
  }

  fitBounds(box = this.bounds, preset = 'iso') {
    const cx = (box.min[0] + box.max[0]) * 0.5;
    const cy = (box.min[1] + box.max[1]) * 0.5;
    const cz = (box.min[2] + box.max[2]) * 0.5;
    const span = Math.hypot(
      box.max[0] - box.min[0],
      box.max[1] - box.min[1],
      box.max[2] - box.min[2]
    );
    const dist = Math.max(1.8, span * 0.92);
    let yaw = -0.82, pitch = 0.54;
    if (preset === 'top') { yaw = 0; pitch = 1.48; }
    else if (preset === 'front') { yaw = 0; pitch = 0.08; }
    else if (preset === 'side') { yaw = Math.PI / 2; pitch = 0.12; }
    this._animateCamera([cx, cy, cz], yaw, pitch, dist);
  }

  focusObject(id) {
    const obj = this.objectMap.get(id);
    if (!obj?.bbox) return;
    this.selectedObjectId = id;
    const cx = (obj.bbox.min[0] + obj.bbox.max[0]) * 0.5;
    const cy = (obj.bbox.min[1] + obj.bbox.max[1]) * 0.5;
    const cz = (obj.bbox.min[2] + obj.bbox.max[2]) * 0.5;
    const span = Math.hypot(
      obj.bbox.max[0] - obj.bbox.min[0],
      obj.bbox.max[1] - obj.bbox.min[1],
      obj.bbox.max[2] - obj.bbox.min[2]
    );
    this._animateCamera([cx, cy, cz], this.yaw, Math.max(0.28, Math.min(0.9, this.pitch)), Math.max(2.0, span * 2.8));
  }

  focusPose(poseMatrix) {
    if (!poseMatrix || poseMatrix.length < 12) return;
    // Pose T_world_from_camera (row-major 4x4), camera looks along +Z in OpenCV convention
    const ex = poseMatrix[3], ey = poseMatrix[7], ez = poseMatrix[11];
    const fx = poseMatrix[2], fy = poseMatrix[6], fz = poseMatrix[10];
    const dist = 2.6;
    const tx = ex + fx * dist, ty = ey + fy * dist, tz = ez + fz * dist;
    const dx = ex - tx, dy = ey - ty, dz = ez - tz;
    const r = Math.hypot(dx, dy, dz) || 1;
    const pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dz / r)));
    const yaw = Math.atan2(dy, dx);
    this._animateCamera([tx, ty, tz], yaw, pitch, r);
  }

  _animateCamera(target, yaw, pitch, distance) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) {
      this.target = target; this.yaw = yaw; this.pitch = pitch; this.distance = distance;
      this.anim = null;
      this.schedule();
      return;
    }
    this.anim = {
      start: performance.now(),
      dur: 320,
      from: { target: [...this.target], yaw: this.yaw, pitch: this.pitch, distance: this.distance },
      to: { target, yaw, pitch, distance },
    };
    this.schedule();
  }

  _eyePosition() {
    const cp = Math.cos(this.pitch);
    return [
      this.target[0] + this.distance * cp * Math.cos(this.yaw),
      this.target[1] + this.distance * cp * Math.sin(this.yaw),
      this.target[2] + this.distance * Math.sin(this.pitch),
    ];
  }

  _bindEvents() {
    const el = this.hudCanvas;
    let moved = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.anim = null;
      moved = false;
      this.drag = {
        x: e.clientX,
        y: e.clientY,
        pan: e.shiftKey || e.button === 2,
        startX: e.clientX,
        startY: e.clientY,
      };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (this.drag) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 4) moved = true;
        if (this.drag.pan) {
          const scale = (this.distance * 0.0016);
          const rightX = -Math.sin(this.yaw), rightY = Math.cos(this.yaw);
          const upX = -Math.sin(this.pitch) * Math.cos(this.yaw);
          const upY = -Math.sin(this.pitch) * Math.sin(this.yaw);
          const upZ = Math.cos(this.pitch);
          this.target[0] -= (dx * rightX - dy * upX) * scale;
          this.target[1] -= (dx * rightY - dy * upY) * scale;
          this.target[2] -= (-dy * upZ) * scale;
        } else {
          this.yaw -= dx * 0.0068;
          this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch + dy * 0.0068));
        }
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        this.schedule();
      } else {
        const hit = this._pickBox(mx, my);
        if (hit !== this.hoveredObjectId) {
          this.hoveredObjectId = hit;
          el.style.cursor = hit ? 'pointer' : 'grab';
          this.callbacks.onHoverObject?.(hit);
          this.schedule();
        }
      }
    });
    const endDrag = (e) => {
      if (!this.drag) return;
      const wasClick = !moved;
      this.drag = null;
      if (wasClick) {
        const rect = el.getBoundingClientRect();
        const hit = this._pickBox(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) {
          this.selectedObjectId = hit;
          this.callbacks.onSelectObject?.(hit);
          this.schedule();
        }
      }
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', () => { this.drag = null; });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.anim = null;
      this.distance = Math.max(0.7, Math.min(80, this.distance * Math.exp(e.deltaY * 0.0012)));
      this.schedule();
    }, { passive: false });
    el.addEventListener('dblclick', () => this.fitBounds());
  }

  _pickBox(mx, my) {
    let bestId = null;
    let bestDepth = Infinity;
    for (const item of this.projectedBoxes) {
      if (mx >= item.x0 && mx <= item.x1 && my >= item.y0 && my <= item.y1) {
        if (item.depth < bestDepth) {
          bestDepth = item.depth;
          bestId = item.id;
        }
      }
    }
    return bestId;
  }

  schedule() {
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((now) => this.draw(now));
    }
  }

  draw(now = performance.now()) {
    this.rafId = 0;
    if (this.anim) {
      const t = Math.min(1, (now - this.anim.start) / this.anim.dur);
      const ease = 1 - Math.pow(1 - t, 3);
      const { from, to } = this.anim;
      this.target = [
        from.target[0] + (to.target[0] - from.target[0]) * ease,
        from.target[1] + (to.target[1] - from.target[1]) * ease,
        from.target[2] + (to.target[2] - from.target[2]) * ease,
      ];
      this.yaw = from.yaw + (to.yaw - from.yaw) * ease;
      this.pitch = from.pitch + (to.pitch - from.pitch) * ease;
      this.distance = from.distance + (to.distance - from.distance) * ease;
      if (t >= 1) this.anim = null;
      else this.schedule();
    }

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);

    if (this.hudCanvas.width !== pw || this.hudCanvas.height !== ph) {
      this.hudCanvas.width = pw;
      this.hudCanvas.height = ph;
    }

    const eye = this._eyePosition();
    const view = mat4LookAt(eye, this.target, [0, 0, 1]);
    const proj = mat4Perspective((this.fovDeg * Math.PI) / 180, w / h, 0.05, 180);
    const mvp = mat4Multiply(proj, view);

    // 1. WebGL True-Color Point Cloud Pass
    if (this.gl) {
      const gl = this.gl;
      if (this.glCanvas.width !== pw || this.glCanvas.height !== ph) {
        this.glCanvas.width = pw;
        this.glCanvas.height = ph;
      }
      gl.viewport(0, 0, pw, ph);
      gl.clearColor(0.031, 0.020, 0.027, 1.0); // #080507 obsidian matte
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (this.layers.cloud && this.cloudBuffers && this.cloudBuffers.count > 0) {
        gl.useProgram(this.glProgram);
        gl.uniformMatrix4fv(this.glLoc.mvp, false, mvp);
        gl.uniform1f(this.glLoc.pointSize, this.pointSize * dpr);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuffers.pos);
        gl.enableVertexAttribArray(this.glLoc.pos);
        gl.vertexAttribPointer(this.glLoc.pos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuffers.col);
        gl.enableVertexAttribArray(this.glLoc.col);
        gl.vertexAttribPointer(this.glLoc.col, 3, gl.FLOAT, false, 0, 0);

        gl.drawArrays(gl.POINTS, 0, this.cloudBuffers.count);
      }
    }

    // 2. High-DPI 2D Precision HUD Pass
    const ctx = this.hud;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Software fallback point cloud if WebGL unavailable
    if (!this.gl) {
      ctx.fillStyle = '#080507';
      ctx.fillRect(0, 0, w, h);
      if (this.layers.cloud && this.cloud) {
        const stride = Math.max(1, Math.ceil(this.cloud.count / 18000));
        const pos = this.cloud.positions;
        const col = this.cloud.colors;
        for (let i = 0; i < this.cloud.count; i += stride) {
          const p3 = i * 3;
          const q = projectPoint(mvp, pos[p3], pos[p3 + 1], pos[p3 + 2], w, h);
          if (!q) continue;
          ctx.fillStyle = `rgb(${Math.round(col[p3] * 255)},${Math.round(col[p3 + 1] * 255)},${Math.round(col[p3 + 2] * 255)})`;
          ctx.fillRect(q[0], q[1], 1.6, 1.6);
        }
      }
    }

    // Subtle metric reference grid on floor plane
    this._drawMetricGrid(ctx, mvp, w, h);

    // Watershed room footprints
    if (this.layers.rooms && this.rooms.length) {
      this._drawRooms(ctx, mvp, w, h);
    }

    // Exploration frontier voxels
    if (this.layers.frontier && this.frontierVoxels) {
      this._drawFrontierVoxels(ctx, mvp, w, h);
    }

    // Highlighted 3D surface points P_{t,k} (Stage 2 mask hover)
    if (this.highlightPoints && this.highlightPoints.length) {
      ctx.save();
      ctx.fillStyle = '#c9fafa';
      ctx.shadowColor = '#54bedf';
      ctx.shadowBlur = 6;
      for (const p of this.highlightPoints) {
        const q = projectPoint(mvp, p[0], p[1], p[2], w, h);
        if (!q) continue;
        ctx.beginPath();
        ctx.arc(q[0], q[1], 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Camera trajectory & active frustum
    if (this.layers.trajectory && this.trajectory.length) {
      this._drawTrajectory(ctx, mvp, w, h);
    }
    if (this.activePose) {
      this._drawCameraFrustum(ctx, mvp, this.activePose, w, h);
    }

    // 3D Object AABBs
    this.projectedBoxes = [];
    if (this.layers.boxes && this.objects.length) {
      this._drawObjects(ctx, mvp, w, h);
    }

    // Directed structural relations
    if (this.layers.relations && this.relations.length) {
      this._drawRelations(ctx, mvp, w, h);
    }

    // Target 3D retrieval pin (Stage 6 SQR / Walks)
    if (this.targetPin) {
      this._drawTargetPin(ctx, mvp, this.targetPin, w, h);
    }

    // Metric Scale Bar & XYZ Axis Triad
    this._drawScaleBar(ctx, mvp, w, h);
    this._drawAxisTriad(ctx, view, w, h);
  }

  _drawMetricGrid(ctx, mvp, w, h) {
    const z = this.bounds.min[2];
    const minX = Math.floor(this.bounds.min[0] - 1);
    const maxX = Math.ceil(this.bounds.max[0] + 1);
    const minY = Math.floor(this.bounds.min[1] - 1);
    const maxY = Math.ceil(this.bounds.max[1] + 1);
    const step = Math.max(1, Math.ceil(Math.max(maxX - minX, maxY - minY) / 18));
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 238, 243, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += step) {
      const a = projectPoint(mvp, x, minY, z, w, h);
      const b = projectPoint(mvp, x, maxY, z, w, h);
      if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    }
    for (let y = minY; y <= maxY; y += step) {
      const a = projectPoint(mvp, minX, y, z, w, h);
      const b = projectPoint(mvp, maxX, y, z, w, h);
      if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawRooms(ctx, mvp, w, h) {
    ctx.save();
    for (let i = 0; i < this.rooms.length; i++) {
      const rm = this.rooms[i];
      if (this.selectedFloorId && rm.floor_id && rm.floor_id !== this.selectedFloorId) continue;
      const isSelected = this.selectedRoomId === rm.id;
      const col = rm.color || CATEGORY_PALETTE[i % CATEGORY_PALETTE.length];
      const alpha = this.selectedRoomId ? (isSelected ? 0.28 : 0.03) : 0.11;
      const z = (rm.z ?? this.bounds.min[2]) + 0.02;

      if (rm.runs && rm.runs.length) {
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        for (const [x0, y0, x1, y1] of rm.runs) {
          const p0 = projectPoint(mvp, x0, y0, z, w, h);
          const p1 = projectPoint(mvp, x1, y0, z, w, h);
          const p2 = projectPoint(mvp, x1, y1, z, w, h);
          const p3 = projectPoint(mvp, x0, y1, z, w, h);
          if (!p0 || !p1 || !p2 || !p3) continue;
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (rm.bbox && (!this.selectedRoomId || isSelected)) {
        ctx.globalAlpha = isSelected ? 0.9 : 0.35;
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 2 : 1;
        const b = rm.bbox;
        const pts = [
          projectPoint(mvp, b.min[0], b.min[1], z, w, h),
          projectPoint(mvp, b.max[0], b.min[1], z, w, h),
          projectPoint(mvp, b.max[0], b.max[1], z, w, h),
          projectPoint(mvp, b.min[0], b.max[1], z, w, h),
        ];
        if (pts.every(Boolean)) {
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let k = 1; k < 4; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _drawFrontierVoxels(ctx, mvp, w, h) {
    const vox = this.frontierVoxels;
    if (!vox || !vox.length) return;
    ctx.save();
    for (let i = 0; i < vox.length; i += 4) {
      const q = projectPoint(mvp, vox[i], vox[i + 1], vox[i + 2], w, h);
      if (!q) continue;
      const t = vox[i + 3];
      ctx.fillStyle = t === 3 ? '#ff243d' : t === 2 ? 'rgba(140,238,243,0.45)' : 'rgba(84,190,223,0.16)';
      const s = t === 3 ? 3.2 : 2.0;
      ctx.fillRect(q[0] - s * 0.5, q[1] - s * 0.5, s, s);
    }
    ctx.restore();
  }

  _drawTrajectory(ctx, mvp, w, h) {
    const count = Math.min(this.trajectory.length, this.visibleUpToIndex + 1);
    if (count < 2) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 238, 243, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < count; i++) {
      const p = this.trajectory[i];
      const q = projectPoint(mvp, p[0], p[1], p[2], w, h);
      if (!q) { started = false; continue; }
      if (!started) { ctx.moveTo(q[0], q[1]); started = true; }
      else ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
    // Highlight current head position
    const last = this.trajectory[count - 1];
    const qLast = projectPoint(mvp, last[0], last[1], last[2], w, h);
    if (qLast) {
      ctx.fillStyle = '#c9fafa';
      ctx.shadowColor = '#8ceef3';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(qLast[0], qLast[1], 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCameraFrustum(ctx, mvp, m, w, h) {
    if (!m || m.length < 12) return;
    const xform = (lx, ly, lz) => [
      m[0] * lx + m[1] * ly + m[2] * lz + m[3],
      m[4] * lx + m[5] * ly + m[6] * lz + m[7],
      m[8] * lx + m[9] * ly + m[10] * lz + m[11],
    ];
    const s = 0.28, d = 0.42;
    const origin = projectPoint(mvp, m[3], m[7], m[11], w, h);
    const corners = [
      xform(-s, -s * 0.75, d),
      xform(s, -s * 0.75, d),
      xform(s, s * 0.75, d),
      xform(-s, s * 0.75, d),
    ].map((p) => projectPoint(mvp, p[0], p[1], p[2], w, h));
    if (!origin || corners.some((c) => !c)) return;
    ctx.save();
    ctx.strokeStyle = '#ff243d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const c of corners) {
      ctx.moveTo(origin[0], origin[1]);
      ctx.lineTo(c[0], c[1]);
    }
    ctx.moveTo(corners[0][0], corners[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i][0], corners[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(201, 250, 250, 0.14)';
    ctx.fill();
    ctx.restore();
  }

  _drawObjects(ctx, mvp, w, h) {
    const has2Hop = this.twoHopMap && this.twoHopMap.size > 0;
    const labelsToDraw = [];

    for (let idx = 0; idx < this.objects.length; idx++) {
      const obj = this.objects[idx];
      if (!obj.bbox) continue;
      const state = obj.existence || 'P';
      if (state === 'A' && !this.layers.absent) continue;
      if (this.selectedFloorId && obj.floor_id && obj.floor_id !== this.selectedFloorId) continue;
      if (this.selectedRoomId && obj.room_id !== this.selectedRoomId && obj.id !== this.selectedObjectId) continue;

      const corners = boxCorners(obj.bbox).map((p) => projectPoint(mvp, p[0], p[1], p[2], w, h));
      if (corners.some((c) => !c)) continue;

      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, depthSum = 0;
      for (const c of corners) {
        if (c[0] < x0) x0 = c[0];
        if (c[1] < y0) y0 = c[1];
        if (c[0] > x1) x1 = c[0];
        if (c[1] > y1) y1 = c[1];
        depthSum += c[2];
      }
      const depth = depthSum / 8;
      this.projectedBoxes.push({ id: obj.id, x0, y0, x1, y1, depth });

      const isSelected = obj.id === this.selectedObjectId;
      const isHovered = obj.id === this.hoveredObjectId;
      const hop = has2Hop ? this.twoHopMap.get(obj.id) : undefined;

      let color = this.colorMode === 'state'
        ? (STATE_COLORS[state] || STATE_COLORS.P)
        : CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
      let alpha = 0.62;
      let lineWidth = 1.15;

      if (has2Hop) {
        if (hop === 0) { color = '#c9fafa'; alpha = 1.0; lineWidth = 2.4; }
        else if (hop === 1) { color = '#ffffff'; alpha = 0.96; lineWidth = 2.0; }
        else if (hop === 2) { color = '#c084fc'; alpha = 0.88; lineWidth = 1.6; }
        else { alpha = 0.14; lineWidth = 0.8; }
      }
      if (isSelected) { color = '#c9fafa'; alpha = 1.0; lineWidth = 2.5; }
      else if (isHovered) { alpha = 0.96; lineWidth = 2.0; }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      if (state === 'A') ctx.setLineDash([5, 4]);
      else if (state === 'O') ctx.setLineDash([2, 3]);

      ctx.beginPath();
      for (const [a, b] of BOX_EDGES) {
        ctx.moveTo(corners[a][0], corners[a][1]);
        ctx.lineTo(corners[b][0], corners[b][1]);
      }
      ctx.stroke();

      // Non-color X cue for Absent [A] / Ghost boxes
      if (state === 'A') {
        ctx.setLineDash([]);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(corners[0][0], corners[0][1]);
        ctx.lineTo(corners[7][0], corners[7][1]);
        ctx.moveTo(corners[1][0], corners[1][1]);
        ctx.lineTo(corners[6][0], corners[6][1]);
        ctx.stroke();
      }
      ctx.restore();

      if (this.layers.labels && (isSelected || isHovered || hop !== undefined || (state === 'A' && obj.highlight) || obj.highlight)) {
        labelsToDraw.push({
          x: (x0 + x1) * 0.5,
          y: Math.max(18, y0 - 6),
          text: `${obj.name || obj.id} [${state}]${hop !== undefined ? ` · ${hop}h` : ''}`,
          color,
          priority: isSelected ? 3 : isHovered ? 2 : 1,
        });
      }
    }

    // Render crisp floating tag pills on top
    labelsToDraw.sort((a, b) => a.priority - b.priority);
    ctx.save();
    ctx.font = '600 11px Optima, "Avenir Next", sans-serif';
    for (const lbl of labelsToDraw.slice(-14)) {
      const tw = ctx.measureText(lbl.text).width;
      const px = Math.max(6, Math.min(w - tw - 14, lbl.x - tw * 0.5 - 5));
      const py = lbl.y - 12;
      ctx.fillStyle = 'rgba(8, 5, 7, 0.90)';
      ctx.fillRect(px, py, tw + 10, 17);
      ctx.strokeStyle = lbl.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, tw + 10, 17);
      ctx.fillStyle = '#e6fefe';
      ctx.fillText(lbl.text, px + 5, py + 12);
    }
    ctx.restore();
  }

  _drawRelations(ctx, mvp, w, h) {
    ctx.save();
    for (const rel of this.relations) {
      if (rel.status === 'invalid') continue;
      const src = this.objectMap.get(rel.source);
      const dst = this.objectMap.get(rel.target);
      if (!src?.bbox || !dst?.bbox) continue;
      const active =
        !this.selectedObjectId ||
        rel.source === this.selectedObjectId ||
        rel.target === this.selectedObjectId ||
        (this.twoHopMap.has(rel.source) && this.twoHopMap.has(rel.target));
      if (!active && this.relations.length > 24) continue;

      const cA = [(src.bbox.min[0] + src.bbox.max[0]) * 0.5, (src.bbox.min[1] + src.bbox.max[1]) * 0.5, (src.bbox.min[2] + src.bbox.max[2]) * 0.5];
      const cB = [(dst.bbox.min[0] + dst.bbox.max[0]) * 0.5, (dst.bbox.min[1] + dst.bbox.max[1]) * 0.5, (dst.bbox.min[2] + dst.bbox.max[2]) * 0.5];
      const pA = projectPoint(mvp, cA[0], cA[1], cA[2], w, h);
      const pB = projectPoint(mvp, cB[0], cB[1], cB[2], w, h);
      if (!pA || !pB) continue;

      const isFocus = rel.source === this.selectedObjectId || rel.target === this.selectedObjectId;
      ctx.strokeStyle = rel.status === 'supported' ? '#8ceef3' : '#c084fc';
      ctx.globalAlpha = isFocus ? 0.95 : active ? 0.42 : 0.14;
      ctx.lineWidth = isFocus ? 2 : 1.1;
      ctx.setLineDash(rel.status === 'tentative' ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(pA[0], pA[1]);
      ctx.lineTo(pB[0], pB[1]);
      ctx.stroke();

      // Arrowhead
      ctx.setLineDash([]);
      const ang = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
      ctx.beginPath();
      ctx.moveTo(pB[0], pB[1]);
      ctx.lineTo(pB[0] - 8 * Math.cos(ang - 0.42), pB[1] - 8 * Math.sin(ang - 0.42));
      ctx.moveTo(pB[0], pB[1]);
      ctx.lineTo(pB[0] - 8 * Math.cos(ang + 0.42), pB[1] - 8 * Math.sin(ang + 0.42));
      ctx.stroke();

      if (isFocus) {
        const mx = (pA[0] + pB[0]) * 0.5;
        const my = (pA[1] + pB[1]) * 0.5;
        const tag = rel.predicate === 'supported_by' ? 'sup' : rel.predicate === 'inside' ? 'in' : 'cnt';
        ctx.font = '600 10px Optima, "Avenir Next", sans-serif';
        const tw = ctx.measureText(tag).width;
        ctx.fillStyle = 'rgba(8,5,7,0.88)';
        ctx.fillRect(mx - tw * 0.5 - 3, my - 8, tw + 6, 13);
        ctx.fillStyle = '#c9fafa';
        ctx.fillText(tag, mx - tw * 0.5, my + 2);
      }
    }
    ctx.restore();
  }

  _drawTargetPin(ctx, mvp, pin, w, h) {
    const q = projectPoint(mvp, pin.pos[0], pin.pos[1], pin.pos[2], w, h);
    if (!q) return;
    ctx.save();
    ctx.strokeStyle = '#34d399';
    ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(q[0], q[1], 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(q[0], q[1], 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (pin.label) {
      ctx.font = '700 11px Optima, "Avenir Next", sans-serif';
      const tw = ctx.measureText(pin.label).width;
      ctx.fillStyle = 'rgba(8,5,7,0.94)';
      ctx.fillRect(q[0] + 16, q[1] - 10, tw + 10, 18);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.strokeRect(q[0] + 16, q[1] - 10, tw + 10, 18);
      ctx.fillStyle = '#e6fefe';
      ctx.fillText(pin.label, q[0] + 21, q[1] + 3);
    }
    ctx.restore();
  }

  _drawScaleBar(ctx, mvp, w, h) {
    const p0 = projectPoint(mvp, this.target[0], this.target[1], this.target[2], w, h);
    const right = [-Math.sin(this.yaw), Math.cos(this.yaw), 0];
    const p1 = projectPoint(mvp, this.target[0] + right[0], this.target[1] + right[1], this.target[2], w, h);
    if (!p0 || !p1) return;
    const pxPerMeter = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (!Number.isFinite(pxPerMeter) || pxPerMeter < 2) return;
    const targetPx = 96;
    const rawM = targetPx / pxPerMeter;
    const pow = Math.pow(10, Math.floor(Math.log10(rawM)));
    const nice = [1, 2, 5, 10].map((v) => v * pow).find((v) => v * pxPerMeter >= 52) || pow;
    const barPx = nice * pxPerMeter;
    const x = 18, y = h - 22;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 7, 0.82)';
    ctx.fillRect(x - 6, y - 22, barPx + 14, 30);
    ctx.strokeStyle = '#8ceef3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + barPx, y); ctx.lineTo(x + barPx, y - 5);
    ctx.stroke();
    ctx.fillStyle = '#c9fafa';
    ctx.font = '10px Optima, "Avenir Next", sans-serif';
    ctx.fillText(`${nice < 1 ? nice.toFixed(1) : nice} m (equal XYZ)`, x, y - 9);
    ctx.restore();
  }

  _drawAxisTriad(ctx, view, w, h) {
    const ox = w - 42, oy = h - 42, len = 24;
    const axes = [
      { v: [view[0], view[1]], col: '#ff3b54', lbl: 'X' },
      { v: [view[4], view[5]], col: '#34d399', lbl: 'Y' },
      { v: [view[8], view[9]], col: '#8ceef3', lbl: 'Z' },
    ];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 7, 0.78)';
    ctx.beginPath();
    ctx.arc(ox, oy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 238, 243, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '700 10px Optima, "Avenir Next", sans-serif';
    for (const ax of axes) {
      const ex = ox + ax.v[0] * len;
      const ey = oy - ax.v[1] * len;
      ctx.strokeStyle = ax.col;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = ax.col;
      ctx.fillText(ax.lbl, ex + (ex >= ox ? 3 : -9), ey + 3);
    }
    ctx.restore();
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    if (this.gl && this.cloudBuffers) {
      this.gl.deleteBuffer(this.cloudBuffers.pos);
      this.gl.deleteBuffer(this.cloudBuffers.col);
    }
  }
}
