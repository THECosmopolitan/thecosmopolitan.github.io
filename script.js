import {
  BIBTEX,
  BENCHMARKS,
  HEADLINE_METRICS,
  MODULES,
  ROADMAP,
  SEQUENCES,
  SQR_CASE,
  TESSE_CASE,
} from './assets/truth-data.js';
import {
  initKineticScroll,
  initMagneticButtons,
  initObsidianCubeCanvas,
  initReactiveModules,
  mountOnDemandCloud,
  renderBenchmarkTable,
} from './assets/motion-engine.js?v=7';
import { initLusionMouseExperience } from './assets/lusion-cursor.js?v=7';

function samplePolylineUniform(anchors, count) {
  const segLens = [];
  let total = 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    const len = Math.hypot(anchors[i + 1][0] - anchors[i][0], anchors[i + 1][1] - anchors[i][1]);
    segLens.push(len);
    total += len;
  }
  const out = [];
  for (let k = 0; k < count; k++) {
    let target = (k / Math.max(1, count - 1)) * total;
    let idx = 0;
    while (idx < segLens.length - 1 && target > segLens[idx]) {
      target -= segLens[idx];
      idx++;
    }
    const u = segLens[idx] > 1e-6 ? Math.min(1, target / segLens[idx]) : 0;
    const p0 = anchors[idx];
    const p1 = anchors[idx + 1];
    out.push([p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u]);
  }
  return out;
}

function buildCosmopolitanMorphShapes() {
  const halfN = 24;

  // Source: Isometric 3D bounding cube split into paired left & right halves
  const srcOuterL = samplePolylineUniform(
    [[196, 64], [82, 130], [82, 270], [196, 336]],
    halfN
  );
  const srcInnerL = samplePolylineUniform(
    [[196, 336], [196, 200], [196, 64]],
    halfN
  );

  // Target: Cosmopolitan 3.0 faceted 45-deg chamfered spatial reticle brackets [ ]
  const tgtOuterL = samplePolylineUniform(
    [[152, 58], [66, 58], [48, 76], [48, 324], [66, 342], [152, 342]],
    halfN
  );
  const tgtInnerL = samplePolylineUniform(
    [[152, 342], [152, 316], [80, 316], [74, 310], [74, 90], [80, 84], [152, 84], [152, 58]],
    halfN
  );

  const srcL = [...srcOuterL, ...srcInnerL];
  const tgtL = [...tgtOuterL, ...tgtInnerL];
  const mirror = (pts) => pts.map(([x, y]) => [400 - x, y]);

  return {
    srcL,
    tgtL,
    srcR: mirror(srcL),
    tgtR: mirror(tgtL),
    strokeSegs: [srcOuterL, srcInnerL, mirror(srcOuterL), mirror(srcInnerL)],
    axisSegs: [
      [[82, 130], [200, 198]],
      [[318, 130], [200, 198]],
      [[200, 198], [200, 336]],
    ],
    graphNodes: [
      [200, 64],
      [200, 198],
      [82, 270],
      [318, 270],
    ],
  };
}

function pointsToPath(pts, closed = true) {
  const body = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  return closed ? `${body} Z` : body;
}

function lerpPoints(a, b, t) {
  const out = new Array(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = [a[i][0] + (b[i][0] - a[i][0]) * t, a[i][1] + (b[i][1] - a[i][1]) * t];
  }
  return out;
}

function snapScrollTop() {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

function getDeepHashTarget() {
  const hash = window.location.hash;
  if (!hash || hash === '#top') return null;
  try {
    return document.querySelector(hash);
  } catch {
    return null;
  }
}

// Cosmopolitan 3.0 Cube-as-Bridge Opening Sequence (Isometric Wireframe -> [ Live 3D Cross-Cube ] -> Continuous Glide to Hero)
function runObysOpening(cubeCtrl, { deepTarget = null, onRevealComplete = null } = {}) {
  const loader = document.getElementById('obys-loader');
  const bg = document.getElementById('obys-bg');
  const logo = document.getElementById('obys-logo');
  const axesG = document.getElementById('obys-axes');
  const strokesG = document.getElementById('obys-strokes');
  const pathL = document.getElementById('obys-path-l');
  const pathR = document.getElementById('obys-path-r');
  const prg = document.getElementById('obys-prg');
  const phaseEl = document.getElementById('obys-phase');
  const numEl = document.getElementById('obys-num');
  if (
    !loader || !bg || !logo || !axesG || !pathL || !pathR || !strokesG || !prg ||
    deepTarget ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    cubeCtrl?.setIntroState?.(null);
    document.body.classList.add('is-hero-revealed');
    document.body.classList.remove('is-obys-loading');
    loader?.remove();
    bg?.remove();
    if (deepTarget) {
      deepTarget.scrollIntoView({ behavior: 'auto' });
    }
    onRevealComplete?.();
    return;
  }

  snapScrollTop();
  cubeCtrl?.setIntroState?.({ active: true, centerT: 0, scale: 0, rotYOffset: -0.85 });

  const shapes = buildCosmopolitanMorphShapes();
  const ns = 'http://www.w3.org/2000/svg';
  const strokeEls = shapes.strokeSegs.map((seg) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', pointsToPath(seg, false));
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', '#eafefe');
    p.setAttribute('stroke-width', '1.9');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    strokesG.appendChild(p);
    const len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 280;
    p.style.strokeDasharray = String(len);
    p.style.strokeDashoffset = String(len);
    return { el: p, len };
  });

  const axisEls = shapes.axisSegs.map((seg) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', pointsToPath(seg, false));
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', '#eafefe');
    p.setAttribute('stroke-opacity', '0.55');
    p.setAttribute('stroke-width', '1.2');
    p.setAttribute('stroke-linecap', 'round');
    axesG.appendChild(p);
    const len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 140;
    p.style.strokeDasharray = String(len);
    p.style.strokeDashoffset = String(len);
    return { el: p, len };
  });

  const nodeEls = shapes.graphNodes.map(([cx, cy]) => {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', String(cy));
    c.setAttribute('r', '3.2');
    c.setAttribute('fill', '#8ceef3');
    c.style.opacity = '0';
    axesG.appendChild(c);
    return c;
  });

  let rafId = 0;
  const timers = [];
  let finished = false;
  let settling = false;
  let skipping = false;
  let phase2Armed = false;
  let framingTriggered = false;
  let phase3Triggered = false;

  const later = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  };
  const setCounter = (val, phaseName) => {
    if (phaseName && phaseEl && phaseEl.textContent !== phaseName) {
      phaseEl.textContent = phaseName;
    }
    if (!numEl) return;
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    numEl.textContent = clamped < 10 ? `0${clamped}` : String(clamped);
  };

  const easeInOutQuint = (t) => (t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2);
  const easeInOutExpo = (t) => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  const keepTop = () => {
    if (!settling && !finished) snapScrollTop();
  };
  window.addEventListener('load', keepTop, { passive: true });
  window.addEventListener('pageshow', keepTop, { passive: true });

  const finishOpening = () => {
    if (settling || finished) return;
    settling = true;
    window.removeEventListener('pointerdown', onSkipClick);
    window.removeEventListener('keydown', onSkipKey);
    window.removeEventListener('load', keepTop);
    window.removeEventListener('pageshow', keepTop);
    snapScrollTop();
    setCounter(100, 'SCENE');
    prg.classList.add('is-exit');
    cubeCtrl?.setIntroState?.(null);
    document.body.classList.add('is-hero-revealed');
    later(() => {
      logo.classList.add('is-cleared');
      loader.classList.add('is-done');
      document.body.classList.remove('is-obys-loading');
      onRevealComplete?.();
      later(() => {
        finished = true;
        loader.remove();
        bg.remove();
      }, 640);
    }, 260);
  };

  const skipAll = () => {
    if (skipping || settling || finished) return;
    skipping = true;
    cancelAnimationFrame(rafId);
    while (timers.length) clearTimeout(timers.pop());
    strokesG.replaceChildren();
    pathL.setAttribute('d', pointsToPath(shapes.tgtL, true));
    pathR.setAttribute('d', pointsToPath(shapes.tgtR, true));
    pathL.setAttribute('fill', '#eafefe');
    pathR.setAttribute('fill', '#eafefe');
    pathL.setAttribute('fill-opacity', '1');
    pathR.setAttribute('fill-opacity', '1');
    pathL.setAttribute('stroke-opacity', '0');
    pathR.setAttribute('stroke-opacity', '0');
    logo.classList.remove('is-framing');
    logo.classList.add('is-morphed', 'is-crimson-lit', 'is-spread');
    bg.classList.add('is-parted');
    document.body.classList.add('is-hero-revealed');
    cubeCtrl?.setIntroState?.(null);
    finishOpening();
  };

  const onSkipClick = () => skipAll();
  const onSkipKey = (e) => {
    if (e.key === 'Escape' || e.key === ' ') skipAll();
  };
  window.addEventListener('pointerdown', onSkipClick, { once: true });
  window.addEventListener('keydown', onSkipKey, { once: true });

  // Phase windows (ms)
  const T1_END = 950;
  const T2_END = 1850;
  const T3_END = 2700;
  const startMs = performance.now();

  const frame = (now) => {
    if (skipping || settling || finished) return;
    if ((window.scrollY || 0) !== 0) snapScrollTop();
    const t = now - startMs;

    if (t <= T1_END) {
      // Phase 1: Isometric 3D wireframe cube + internal XYZ depth axes & nodes (RAY, 00 -> 35)
      const u = Math.max(0, Math.min(1, t / T1_END));
      const e = easeInOutQuint(u);
      for (const s of strokeEls) s.el.style.strokeDashoffset = String(s.len * (1 - e));
      const axU = Math.max(0, Math.min(1, (u - 0.18) / 0.72));
      for (const a of axisEls) a.el.style.strokeDashoffset = String(a.len * (1 - axU));
      const nodeAlpha = Math.max(0, Math.min(1, (u - 0.45) / 0.4));
      for (const c of nodeEls) c.style.opacity = nodeAlpha.toFixed(3);
      setCounter(e * 35, 'RAY');
    } else if (t <= T2_END) {
      // Phase 2: Morph isometric cube -> [ ] spatial brackets + birth live 3D Cross-Cube at exact center (CUBE, 35 -> 75)
      if (!phase2Armed) {
        phase2Armed = true;
        strokesG.replaceChildren();
        logo.classList.add('is-morphed');
      }
      const u = Math.max(0, Math.min(1, (t - T1_END) / (T2_END - T1_END)));
      const e = easeInOutExpo(u);
      pathL.setAttribute('d', pointsToPath(lerpPoints(shapes.srcL, shapes.tgtL, e), true));
      pathR.setAttribute('d', pointsToPath(lerpPoints(shapes.srcR, shapes.tgtR, e), true));
      pathL.setAttribute('fill', '#eafefe');
      pathR.setAttribute('fill', '#eafefe');
      pathL.setAttribute('stroke', '#eafefe');
      pathR.setAttribute('stroke', '#eafefe');
      pathL.setAttribute('stroke-width', '1.9');
      pathR.setAttribute('stroke-width', '1.9');
      pathL.setAttribute('fill-opacity', e.toFixed(3));
      pathR.setAttribute('fill-opacity', e.toFixed(3));
      pathL.setAttribute('stroke-opacity', (1 - e).toFixed(3));
      pathR.setAttribute('stroke-opacity', (1 - e).toFixed(3));

      if (!framingTriggered && u >= 0.28) {
        framingTriggered = true;
        logo.classList.add('is-framing');
      }
      const cubeU = Math.max(0, Math.min(1, (u - 0.18) / 0.82));
      const cubeE = easeOutExpo(cubeU);
      cubeCtrl?.setIntroState?.({
        active: true,
        centerT: 0,
        scale: 0.44 * cubeE,
        rotYOffset: -0.85 * (1 - cubeE),
      });
      setCounter(35 + u * 40, 'CUBE');
    } else {
      // Phase 3: Continuous live 3D Cube glide to Hero home (0.76, 0.63) + Crimson Spotlight & 4-line headline rise (SCENE, 75 -> 100)
      if (!phase3Triggered) {
        phase3Triggered = true;
        pathL.setAttribute('d', pointsToPath(shapes.tgtL, true));
        pathR.setAttribute('d', pointsToPath(shapes.tgtR, true));
        pathL.setAttribute('fill-opacity', '1');
        pathR.setAttribute('fill-opacity', '1');
        pathL.setAttribute('stroke-opacity', '0');
        pathR.setAttribute('stroke-opacity', '0');
        bg.classList.add('is-parted');
        logo.classList.remove('is-framing');
        logo.classList.add('is-crimson-lit', 'is-spread');
        later(() => document.body.classList.add('is-hero-revealed'), 240);
      }

      const u = Math.max(0, Math.min(1, (t - T2_END) / (T3_END - T2_END)));
      const e = easeInOutExpo(u);
      const heroScale = window.innerWidth < 960 ? 0.42 : 0.48;
      cubeCtrl?.setIntroState?.({
        active: true,
        centerT: e,
        scale: 0.44 + (heroScale - 0.44) * e,
        rotYOffset: 0,
      });
      setCounter(75 + u * 25, 'SCENE');
      if (u >= 1) {
        finishOpening();
        return;
      }
    }

    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
}

const deepTarget = getDeepHashTarget();
if (!deepTarget) {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  snapScrollTop();
}

const kinetic = initKineticScroll();
initMagneticButtons();
initReactiveModules();
initLusionMouseExperience();
const heroCube = initObsidianCubeCanvas(
  document.getElementById('hero-canvas'),
  document.getElementById('hero-yolo-canvas')
);
runObysOpening(heroCube, {
  deepTarget,
  onRevealComplete: () => kinetic?.remeasure?.(),
});

// Topbar drawer menu
const menuBtn = document.getElementById('menu-btn');
const drawer = document.getElementById('section-drawer');
menuBtn.addEventListener('click', () => {
  const open = drawer.hidden;
  drawer.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
});
drawer.addEventListener('click', (e) => {
  if (e.target.tagName === 'A') {
    drawer.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
  }
});

// ==================== 1. PORTAL CINEMA CURTAIN + DOUBLE-BUFFERED VIDEO SHOWCASE ====================
const PORTAL_PLAYLIST = [
  {
    id: 'hm3d_00862',
    videoUrl: './data/videos/hm3d_00862.mp4',
    status: 'Real-time 3-floor online mapping (0.19 s/f · 5.3 Hz) & 4-tier scene graph reveal · Auto-cycles',
  },
  {
    id: 'replica_room0',
    videoUrl: './data/videos/replica_room0.mp4',
    status: '200-frame progressive 3D mapping (0.22 s/f · 4.5 Hz) with Fast–Slow scheduler · Auto-cycles',
  },
  {
    id: 'scannet_scene0050_00',
    videoUrl: './data/videos/scannet_scene0050_00.mp4',
    status: 'Real-world RGB-D mapping (0.14 s/f · 7.0 Hz) with I_geo frontier gate & watershed rooms · Auto-cycles',
  },
  {
    id: 'tesse_office',
    videoUrl: './data/videos/tesse_office.mp4',
    status: 'Lifelong dynamic revisit (t₁ → t₂): free-space rays flip Desk [P]→[A] & add Cabinet [P] · Auto-cycles',
  },
];

const portalCurtainEl = document.getElementById('portal-curtain');
const videoA = document.getElementById('portal-video-a');
const videoB = document.getElementById('portal-video-b');
const titleEl = document.getElementById('portal-title');
const statusEl = document.getElementById('portal-status');
const dashLinkEl = document.getElementById('portal-dash-link');

const portalReducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
let frontVideo = videoA;
let backVideo = videoB;
let activePortalSeqId = 'hm3d_00862';
let portalInView = false;
let switchToken = 0;
let swapPauseTimer = null;

function tryPlayVideo(el) {
  if (!el || portalReducedMotion || !portalInView) return;
  const p = el.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
}

function updatePortalHeader(clip) {
  const seqMeta = SEQUENCES.find((s) => s.id === clip.id);
  activePortalSeqId = clip.id;
  if (seqMeta) {
    titleEl.textContent = `${seqMeta.title} — ${seqMeta.statLine}`;
    dashLinkEl.href = seqMeta.dashboardUrl;
  }
  statusEl.textContent = clip.status;
  document.querySelectorAll('#portal-seq-tabs .seg-crimson-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.seq === clip.id);
  });
}

function commitSwap(targetVideo, token) {
  if (token !== switchToken || targetVideo === frontVideo) return;
  if (swapPauseTimer) {
    clearTimeout(swapPauseTimer);
    swapPauseTimer = null;
  }
  const outgoing = frontVideo;
  frontVideo = targetVideo;
  backVideo = outgoing;

  frontVideo.classList.add('is-front');
  outgoing.classList.remove('is-front');
  tryPlayVideo(frontVideo);

  swapPauseTimer = setTimeout(() => {
    swapPauseTimer = null;
    if (outgoing !== frontVideo) {
      outgoing.pause();
    }
  }, 300);
}

function selectPortalSeq(seqId) {
  const clip = PORTAL_PLAYLIST.find((c) => c.id === seqId);
  if (!clip || clip.id === activePortalSeqId) return;
  updatePortalHeader(clip);

  if (!frontVideo || !backVideo) return;
  const myToken = ++switchToken;
  const target = backVideo;
  target._pendingToken = myToken;

  if (target.getAttribute('src') === clip.videoUrl && target.readyState >= 2) {
    target.currentTime = 0;
    commitSwap(target, myToken);
    return;
  }

  target.pause();
  target.preload = 'auto';
  target.setAttribute('src', clip.videoUrl);
  target.load();
}

for (const v of [videoA, videoB]) {
  if (!v) continue;
  v.addEventListener('loadeddata', () => {
    if (v === backVideo && v._pendingToken === switchToken) {
      try { v.currentTime = 0; } catch {}
      commitSwap(v, v._pendingToken);
    }
  });
  v.addEventListener('ended', () => {
    if (v !== frontVideo) return;
    const idx = PORTAL_PLAYLIST.findIndex((c) => c.id === activePortalSeqId);
    const next = PORTAL_PLAYLIST[(idx + 1) % PORTAL_PLAYLIST.length];
    selectPortalSeq(next.id);
  });
}

document.getElementById('portal-seq-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-crimson-btn');
  if (btn) selectPortalSeq(btn.dataset.seq);
});

if ('IntersectionObserver' in window && portalCurtainEl && frontVideo) {
  const portalIo = new IntersectionObserver(
    (entries) => {
      portalInView = Boolean(entries[0]?.isIntersecting);
      if (portalInView) {
        tryPlayVideo(frontVideo);
      } else {
        videoA?.pause();
        videoB?.pause();
      }
    },
    { threshold: 0.1 }
  );
  portalIo.observe(portalCurtainEl);
} else {
  portalInView = true;
}

updatePortalHeader(PORTAL_PLAYLIST[0]);

// ==================== 2. SWISS KPI MATRIX & 3-STAGE PIPELINE ====================
document.getElementById('swiss-kpis').innerHTML = HEADLINE_METRICS.map(
  (m) => `
    <div class="swiss-kpi-cell">
      <span class="swiss-kpi-num">${m.value}</span>
      <span class="swiss-kpi-label">${m.label}</span>
      <p class="swiss-kpi-detail">${m.detail}</p>
    </div>
  `
).join('');

document.getElementById('module-list').innerHTML = MODULES.map(
  (m) => `
    <article class="module-row">
      <div>
        <h3>${m.step}</h3>
        <div class="module-meta">${m.title}</div>
      </div>
      <div>
        <p>${m.summary}</p>
        <div class="module-meta">${m.highlights.join(' · ')}</div>
      </div>
    </article>
  `
).join('');

// ==================== 3. MICRO-LAB 1: TESSE SIDE-BY-SIDE SYNCED PAIR + BELIEF LEDGER ====================
const tesseRoot = document.getElementById('tesse-lab-root');
let activeTesseVariant = 'ours';
let activeLedgerId = 'desk-o361';

function getBoxFocusClass(focusType, boxKind) {
  if (focusType === 'all') return 'is-focused';
  if (focusType === 'desk' && (boxKind === 't1-desk' || boxKind === 't2-ghost')) return 'is-focused';
  if (focusType === 'cabinet' && boxKind === 't2-cabinet') return 'is-focused';
  return 'is-dimmed';
}

function renderTesseLab() {
  const v = TESSE_CASE.variants[activeTesseVariant];
  const ghostCls = v.ghostState === 'retracted' ? 'is-cleared' : 'is-ghost';
  const ghostLbl = v.ghostState === 'retracted' ? 'O(361) [P] → [A] Retracted' : 'O(361) Stale Ghost [P]';
  const activeEvent = TESSE_CASE.ledgerEvents.find((ev) => ev.id === activeLedgerId) || TESSE_CASE.ledgerEvents[0];

  const ledgerHtml = TESSE_CASE.ledgerEvents
    .map(
      (ev) => `
        <button type="button" class="ledger-btn ${ev.id === activeLedgerId ? 'is-active' : ''}" data-ledger="${ev.id}">
          <div class="ledger-row-head">
            <span>${ev.title}</span>
            <span class="ledger-tag">${ev.transition}</span>
          </div>
          <p class="ledger-trace">${ev.trace}</p>
        </button>
      `
    )
    .join('');

  tesseRoot.innerHTML = `
    <div class="col-span-7 tesse-frames">
      <figure class="tesse-fig">
        <div class="tesse-img-stage" data-no-fluid="true">
          <img src="${TESSE_CASE.t1Img}" alt="${TESSE_CASE.t1Label}">
          <div class="lab-box ${getBoxFocusClass(activeEvent.focus, 't1-desk')}" data-box="t1-desk" style="left:${TESSE_CASE.t1Box.left}%;top:${TESSE_CASE.t1Box.top}%;width:${TESSE_CASE.t1Box.width}%;height:${TESSE_CASE.t1Box.height}%">
            <span>${TESSE_CASE.t1Box.label}</span>
          </div>
        </div>
        <figcaption>${TESSE_CASE.t1Label}</figcaption>
      </figure>
      <figure class="tesse-fig">
        <div class="tesse-img-stage" data-no-fluid="true">
          <img src="${TESSE_CASE.t2Img}" alt="${TESSE_CASE.t2Label}">
          <div class="lab-box ${ghostCls} ${getBoxFocusClass(activeEvent.focus, 't2-ghost')}" data-box="t2-ghost" style="left:${TESSE_CASE.t2GhostBox.left}%;top:${TESSE_CASE.t2GhostBox.top}%;width:${TESSE_CASE.t2GhostBox.width}%;height:${TESSE_CASE.t2GhostBox.height}%">
            <span>${ghostLbl}</span>
          </div>
          ${v.cabinetVisible ? `
            <div class="lab-box ${getBoxFocusClass(activeEvent.focus, 't2-cabinet')}" data-box="t2-cabinet" style="left:${TESSE_CASE.t2NewBox.left}%;top:${TESSE_CASE.t2NewBox.top}%;width:${TESSE_CASE.t2NewBox.width}%;height:${TESSE_CASE.t2NewBox.height}%">
              <span>${TESSE_CASE.t2NewBox.label}</span>
            </div>` : ''}
        </div>
        <figcaption>${TESSE_CASE.t2Label}</figcaption>
      </figure>
    </div>
    <div class="col-span-5 ledger-panel">
      <div class="ledger-summary">
        <h3>${v.name}</h3>
        <p>${v.summary}</p>
      </div>
      <div class="ledger-rows" id="ledger-rows">${ledgerHtml}</div>
      <div class="lab-kv-list">
        <div class="lab-kv"><span>Office Change F1</span><strong>${v.changeF1}</strong></div>
        <div class="lab-kv"><span>Query SR</span><strong>${v.querySR}</strong></div>
        <div class="lab-kv"><span>Stale Rate</span><strong>${v.staleRate}</strong></div>
        <div class="lab-kv"><span>Update Delay</span><strong>${v.delay}</strong></div>
      </div>
      <a class="mag-ice" href="${TESSE_CASE.dashboardUrl}" data-magnetic style="align-self:flex-start">
        <span class="dot" aria-hidden="true"></span>
        <span>Inspect TESSE in 3D dashboard ↗</span>
      </a>
    </div>
  `;

  initMagneticButtons('#tesse-lab-root [data-magnetic]');
}

renderTesseLab();

document.getElementById('tesse-variant-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tv]');
  if (!btn) return;
  activeTesseVariant = btn.dataset.tv;
  document.querySelectorAll('#tesse-variant-tabs .seg-crimson-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.tv === activeTesseVariant);
  });
  renderTesseLab();
});

tesseRoot.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-ledger]');
  if (!btn) return;
  activeLedgerId = btn.dataset.ledger;
  renderTesseLab();
});

tesseRoot.addEventListener('pointerover', (e) => {
  const btn = e.target.closest('[data-ledger]');
  if (!btn || btn.dataset.ledger === activeLedgerId) return;
  const ev = TESSE_CASE.ledgerEvents.find((item) => item.id === btn.dataset.ledger);
  if (!ev) return;
  tesseRoot.querySelectorAll('.lab-box[data-box]').forEach((boxEl) => {
    boxEl.classList.remove('is-focused', 'is-dimmed');
    boxEl.classList.add(getBoxFocusClass(ev.focus, boxEl.dataset.box));
  });
});

tesseRoot.addEventListener('pointerleave', () => {
  const ev = TESSE_CASE.ledgerEvents.find((item) => item.id === activeLedgerId);
  if (!ev) return;
  tesseRoot.querySelectorAll('.lab-box[data-box]').forEach((boxEl) => {
    boxEl.classList.remove('is-focused', 'is-dimmed');
    boxEl.classList.add(getBoxFocusClass(ev.focus, boxEl.dataset.box));
  });
});

// ==================== 4. MICRO-LAB 2: COLLAPSIBLE DIRECTORY + 2x3 SOM ====================
const dirPanel = document.getElementById('dir-tree-panel');
const somWrap = document.getElementById('dir-som-wrap');
let sqrMode = 'visual';

function renderTreeNode(node) {
  const hasKids = Array.isArray(node.children) && node.children.length > 0;
  const cls = node.status === 'wrong' ? 'is-wrong' : node.status === 'match' ? 'is-match' : '';
  if (!hasKids) {
    return `<button type="button" class="tree-toggle ${cls}" data-pick-role="${node.status || 'neutral'}">${node.label}</button>`;
  }
  const openAttr = node.expanded || node.id === 'bldg' ? 'open' : '';
  return `
    <details ${openAttr}>
      <summary class="tree-toggle">${node.label}</summary>
      <div class="tree-branch">${node.children.map(renderTreeNode).join('')}</div>
    </details>
  `;
}

dirPanel.innerHTML = SQR_CASE.directoryTree.map(renderTreeNode).join('');

document.getElementById('memory-bars').innerHTML = `
  <div class="mem-bar-row">
    <div class="mem-bar-head"><span>${SQR_CASE.memoryComparison.oursLabel}</span><strong>${SQR_CASE.memoryComparison.oursMB.toFixed(2)} MB</strong></div>
    <div class="mem-track"><div class="mem-fill is-ours"></div></div>
  </div>
  <div class="mem-bar-row">
    <div class="mem-bar-head"><span>${SQR_CASE.memoryComparison.hovsgLabel}</span><strong>${SQR_CASE.memoryComparison.hovsgMB.toLocaleString()} MB</strong></div>
    <div class="mem-track"><div class="mem-fill is-hov"></div></div>
  </div>
  <div class="mem-bar-row">
    <div class="mem-bar-head"><span>${SQR_CASE.memoryComparison.cgLabel}</span><strong>${SQR_CASE.memoryComparison.cgMB.toLocaleString()} MB</strong></div>
    <div class="mem-track"><div class="mem-fill is-cg"></div></div>
  </div>
`;

function renderSqrPanel() {
  const m = SQR_CASE.modes[sqrMode];
  const tilesHtml = SQR_CASE.tiles
    .map((t) => {
      const cls =
        sqrMode === 'text' && t.role === 'text'
          ? 'is-wrong'
          : sqrMode === 'visual' && t.role === 'visual'
          ? 'is-right'
          : '';
      return `<div class="som-tile ${cls}"><img src="${t.src}" alt="${t.caption}" loading="lazy"><span>${t.caption}</span></div>`;
    })
    .join('');

  somWrap.innerHTML = `
    <div class="som-sheet-wrap" data-no-fluid="true">
      <div class="som-grid">${tilesHtml}</div>
      <div class="som-diagnosis">
        <strong>${m.name} → ${m.picked}</strong>
        <p style="margin:6px 0 0">${m.detail}</p>
      </div>
    </div>
  `;
}

renderSqrPanel();

document.getElementById('sqr-mode-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sm]');
  if (!btn) return;
  sqrMode = btn.dataset.sm;
  document.querySelectorAll('#sqr-mode-tabs .seg-surface-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.sm === sqrMode);
  });
  renderSqrPanel();
});

dirPanel.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pick-role]');
  if (!btn) return;
  const role = btn.dataset.pickRole;
  sqrMode = role === 'wrong' ? 'text' : 'visual';
  document.querySelectorAll('#sqr-mode-tabs .seg-surface-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.sm === sqrMode);
  });
  renderSqrPanel();
});

// ==================== 5. MICRO-LAB 3: HORIZONTAL FILMSTRIP + INLINE 3D DRAWER ====================
const inlineToggleBtn = document.getElementById('inline-3d-toggle');
const inlineDrawer = document.getElementById('inline-3d-drawer');
const inlineHost = document.getElementById('inline-3d-host');
const inlineStatus = document.getElementById('inline-3d-status');
const inlineDash = document.getElementById('inline-3d-dash');
const filmstripEl = document.getElementById('filmstrip');

let inlineCloud = null;
let inlineSeqId = 'hm3d_00862';

filmstripEl.innerHTML = SEQUENCES.map(
  (s) => `
    <article class="strip-card" data-strip-id="${s.id}">
      <div>
        <a class="strip-thumb-link" href="${s.dashboardUrl}">
          <img src="${s.thumb}" alt="${s.title}" loading="lazy">
        </a>
        <div class="strip-card-body">
          <div class="strip-stat">${s.statLine}</div>
          <h3>${s.title}</h3>
          <p>${s.summary}</p>
        </div>
      </div>
      <div class="strip-actions">
        <button type="button" class="strip-btn" data-preview-seq="${s.id}">Preview 3D</button>
        <a class="strip-dash" href="${s.dashboardUrl}">Workbench ↗</a>
      </div>
    </article>
  `
).join('');

async function loadInlineSeq(seqId) {
  const seq = SEQUENCES.find((s) => s.id === seqId) || SEQUENCES[0];
  inlineSeqId = seq.id;
  inlineDrawer.hidden = false;
  inlineToggleBtn.setAttribute('aria-expanded', 'true');
  inlineToggleBtn.textContent = `Hide inline 3D drawer (${seq.title})`;
  inlineDash.href = seq.dashboardUrl;
  filmstripEl.querySelectorAll('.strip-card').forEach((card) => {
    card.classList.toggle('is-live', card.dataset.stripId === seq.id);
  });
  kinetic.remeasure();

  try {
    if (!inlineCloud) {
      inlineCloud = await mountOnDemandCloud(inlineHost, seq, inlineStatus);
    } else {
      await inlineCloud.switchSequence(seq);
    }
  } catch (err) {
    inlineStatus.textContent = `Could not load ${seq.title}: ${err.message}`;
  }
}

inlineToggleBtn.addEventListener('click', () => {
  if (!inlineDrawer.hidden) {
    inlineDrawer.hidden = true;
    inlineToggleBtn.setAttribute('aria-expanded', 'false');
    inlineToggleBtn.textContent = 'Open inline 3D point cloud';
    kinetic.remeasure();
    return;
  }
  loadInlineSeq(inlineSeqId);
});

filmstripEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-preview-seq]');
  if (!btn) return;
  loadInlineSeq(btn.dataset.previewSeq);
  inlineDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// ==================== 6. BENCHMARKS + ROADMAP + BIBTEX ====================
const benchTabs = document.getElementById('bench-tabs');
const benchWrap = document.getElementById('bench-wrap');
const benchOrder = ['runtime', 'dynamic', 'retrieval', 'mapping', 'capability', 'ablations'];

benchTabs.innerHTML = benchOrder
  .map((k, idx) => `<button type="button" class="seg-surface-btn ${idx === 0 ? 'is-active' : ''}" data-bk="${k}">${BENCHMARKS[k].tabLabel}</button>`)
  .join('');

function showBench(k) {
  benchTabs.querySelectorAll('.seg-surface-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.bk === k);
  });
  renderBenchmarkTable(benchWrap, BENCHMARKS[k]);
}
showBench('runtime');

benchTabs.addEventListener('click', (e) => {
  const b = e.target.closest('[data-bk]');
  if (b) showBench(b.dataset.bk);
});

document.getElementById('roadmap-cols').innerHTML = ROADMAP.map(
  (r) => `
    <div class="roadmap-col">
      <h3>${r.title}</h3>
      <p>${r.detail}</p>
    </div>
  `
).join('');

document.getElementById('bibtex-pre').textContent = BIBTEX;
const copyBtn = document.getElementById('copy-bib-btn');
copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(BIBTEX);
    copyBtn.textContent = 'Copied ✓';
    setTimeout(() => { copyBtn.textContent = 'Copy BibTeX'; }, 1600);
  } catch {
    copyBtn.textContent = 'Select text below';
  }
});
