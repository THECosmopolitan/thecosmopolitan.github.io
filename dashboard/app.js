/**
 * COSMOPOLITAN 3.0 — Spatial Workbench Controller (Lusion × Crimson-Obsidian-Ice)
 * Coordinates lazy dataset loading, metric 3D viewport, sliding stage stepper, Zen 3D focus mode, and Stages 01–07.
 */

import { CosmopolitanViewport3D, decodeCloudBin } from './viewport3d.js?v=6';
import { initLusionMouseExperience } from '../assets/lusion-cursor.js?v=6';
import { initMagneticButtons, initReactiveModules } from '../assets/motion-engine.js?v=6';
import { renderStage1 } from './stages/stage1_frontier.js?v=6';
import { renderStage2 } from './stages/stage2_frontend.js?v=6';
import { renderStage3 } from './stages/stage3_slowloop.js?v=6';
import { renderStage4, computeTwoHop } from './stages/stage4_backend.js?v=6';
import { renderStage5 } from './stages/stage5_hierarchy.js?v=6';
import { renderStage6 } from './stages/stage6_memory.js?v=6';
import { renderStage7 } from './stages/stage7_benchmarks.js?v=6';

const $ = (id) => document.getElementById(id);

const state = {
  manifest: null,
  benchmarks: null,
  controlledAblation: null,
  dataset: 'hm3d',
  seqId: 'hm3d_00862',
  stage: 1,
  frameIndex: 0,
  selectedObjectId: null,
  selectedRoomId: null,
  selectedFloorId: null,
  tesseVariant: 'ours',
  playing: false,
  playSpeed: 1,
  zenMode: false,
  compareMode: true,
  rgbMode: 'rgb',
  showRgbBoxes: true,
  followPov: false,
  hoveredRegionId: null,
  layers: {
    cloud: true,
    boxes: true,
    relations: true,
    rooms: true,
    frontier: false,
    trajectory: true,
    absent: true,
  },
  cache: new Map(),
};

let viewport = null;
let playTimer = 0;

function currentSeqMeta() {
  return state.manifest?.sequences?.find((s) => s.id === state.seqId) || state.manifest?.sequences?.[0] || null;
}

function currentBundle() {
  return state.cache.get(state.seqId) || null;
}

async function fetchJsonOptional(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchBinOptional(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

function updateUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set('dataset', state.dataset);
  url.searchParams.set('scene', state.seqId);
  url.searchParams.set('stage', String(state.stage));
  if (state.selectedObjectId) url.searchParams.set('object', state.selectedObjectId);
  else url.searchParams.delete('object');
  history.replaceState(null, '', url);
}

function syncStageGlide() {
  const bar = $('stage-bar');
  const glide = $('stage-glide');
  const active = bar?.querySelector('.stage-tab.active');
  if (!bar || !glide || !active) return;
  glide.style.opacity = '1';
  glide.style.width = `${active.offsetWidth}px`;
  glide.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
}

function escAttr(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

function getArchivedRgbFrames(bundle) {
  const frames = bundle?.timeline?.frames || [];
  const out = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f && (f.rgb || f.som)) out.push({ frame: f, idx: i });
  }
  return out;
}

function findNearestArchivedFrame(bundle, frameIndex) {
  const archived = getArchivedRgbFrames(bundle);
  if (!archived.length) return { frame: null, idx: -1, delta: Infinity };
  let best = archived[0];
  let bestDelta = Math.abs(archived[0].idx - frameIndex);
  for (let i = 1; i < archived.length; i++) {
    const d = Math.abs(archived[i].idx - frameIndex);
    if (d < bestDelta) {
      best = archived[i];
      bestDelta = d;
    }
  }
  return { frame: best.frame, idx: best.idx, delta: bestDelta };
}

function findArchivedFrameForObject(bundle, objectId) {
  if (!objectId || !bundle) return null;
  const archived = getArchivedRgbFrames(bundle);
  for (const entry of archived) {
    if ((entry.frame.regions || []).some((r) => r.object_id === objectId)) {
      return entry;
    }
  }
  const obj = (bundle.scene?.objects || []).find((o) => o.id === objectId);
  const evSet = new Set(obj?.evidence_ids || []);
  if (evSet.size) {
    for (const entry of archived) {
      if (evSet.has(entry.frame.frame_id)) return entry;
    }
  }
  return null;
}

function applyWorkspaceLayoutMode() {
  const grid = $('workspace-grid');
  if (!grid) return;
  const fullStage = state.stage === 7 || state.dataset === 'ablation';
  grid.classList.toggle('full-stage', fullStage);

  if (fullStage && state.zenMode) {
    state.zenMode = false;
    $('btn-zen-mode')?.setAttribute('aria-pressed', 'false');
    const zenBtn = $('btn-zen-mode');
    if (zenBtn) zenBtn.textContent = 'Zen 3D';
  }

  const isZen = !fullStage && state.zenMode;
  const isCompare = !fullStage && state.compareMode && !isZen;
  grid.classList.toggle('is-zen', isZen);
  grid.classList.toggle('is-compare', isCompare);

  const cmpBtn = $('btn-compare-mode');
  if (cmpBtn) {
    cmpBtn.classList.toggle('active', state.compareMode && !isZen);
    cmpBtn.setAttribute('aria-pressed', String(state.compareMode && !isZen));
    cmpBtn.disabled = fullStage;
  }

  requestAnimationFrame(() => viewport?.schedule());
}

function syncTabsUI() {
  document.querySelectorAll('#dataset-tabs .tab-btn').forEach((b) => {
    const active = b.dataset.dataset === state.dataset;
    b.setAttribute('aria-selected', String(active));
    b.classList.toggle('active', active);
  });

  const seqs = (state.manifest?.sequences || []).filter((s) => s.dataset === state.dataset);
  const pillsEl = $('sequence-pills');
  pillsEl.innerHTML = seqs.map((s) => `
    <button class="seq-pill ${s.id === state.seqId ? 'active' : ''}" data-seq="${s.id}" type="button">${s.label}</button>
  `).join('');
  pillsEl.querySelectorAll('button').forEach((b) => {
    b.onclick = () => selectSequence(b.dataset.seq);
  });

  document.querySelectorAll('#stage-bar .stage-tab').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.stage) === state.stage);
  });
  syncStageGlide();
  applyWorkspaceLayoutMode();
}

function updateTelemetry(meta, bundle) {
  if (!meta) return;
  $('tele-fast').textContent = meta.fast_loop_ms ? `${Number(meta.fast_loop_ms).toFixed(1)} ms/f` : '—';
  $('tele-e2e').textContent = meta.e2e_s_per_frame ? `${Number(meta.e2e_s_per_frame).toFixed(2)} s/f` : '—';
  $('tele-calls').textContent = meta.vlm_calls !== undefined && meta.vlm_calls !== null ? String(meta.vlm_calls) : '0 (replay)';
  $('tele-reuse').textContent = meta.reuse_pct !== undefined && meta.reuse_pct !== null ? `${Number(meta.reuse_pct).toFixed(1)}%` : '—';

  const objs = bundle?.scene?.objects || [];
  const p = objs.filter((o) => (o.existence || 'P') === 'P').length;
  const o = objs.filter((o) => o.existence === 'O').length;
  const a = objs.filter((o) => o.existence === 'A').length;
  $('tele-objs').innerHTML = `<span class="ok">${p}</span> / <span class="warn">${o}</span> / <span class="bad">${a}</span>`;
  $('tele-mem').textContent = meta.text_memory_kb ? `${(meta.text_memory_kb / 1024).toFixed(2)} MB` : '—';
  $('tele-prov').textContent = meta.batch_tag || 'Cosmopolitan 3.0';
}

function updateSelectedObjectStrip() {
  const bundle = currentBundle();
  const obj = bundle?.scene?.objects?.find((o) => o.id === state.selectedObjectId);
  const focusBtn = $('sel-obj-focus');
  const hopBtn = $('sel-obj-2hop');
  const clearBtn = $('sel-obj-clear');

  if (!obj) {
    $('sel-obj-title').textContent = 'Click any 3D box or directory node to inspect';
    $('sel-obj-desc').textContent = 'True-color RGB point cloud · Equal-scale metric XYZ · Click objects to trace 2-hop relations, masks, and source frames.';
    focusBtn.hidden = true;
    hopBtn.hidden = true;
    clearBtn.hidden = true;
    return;
  }

  const st = obj.existence || 'P';
  const relCount = (bundle?.scene?.relations || []).filter((r) => r.source === obj.id || r.target === obj.id).length;
  $('sel-obj-title').textContent = `${obj.name || obj.id} [${st}] · ${obj.id} · ${obj.floor_id || 'root'} / ${obj.room_id || 'unzoned'}`;
  $('sel-obj-desc').textContent = `${obj.description || 'Structured object node'} · ${relCount} relations · ${(obj.evidence_ids || []).length} source frames`;
  focusBtn.hidden = false;
  hopBtn.hidden = false;
  clearBtn.hidden = false;
}

function applyTesseVariantToObjects(bundle) {
  const baseObjs = bundle?.scene?.objects || [];
  if (!bundle?.tesse || !baseObjs.length) return baseObjs;
  const variant = state.tesseVariant;
  const changesByObj = new Map((bundle.tesse.cases || []).filter((c) => c.object_id).map((c) => [c.object_id, c]));
  return baseObjs.map((o) => {
    const ch = changesByObj.get(o.id);
    if (!ch) return o;
    if (variant === 'frozen') {
      if (ch.kind === 'vacate') return { ...o, existence: 'P', highlight: true };
      if (ch.kind === 'appear') return { ...o, existence: 'A', highlight: false };
    } else if (variant === 'append') {
      if (ch.kind === 'vacate') return { ...o, existence: 'P', highlight: true };
      if (ch.kind === 'appear') return { ...o, existence: 'P', highlight: true };
    } else {
      if (ch.kind === 'vacate') return { ...o, existence: 'A', highlight: true };
      if (ch.kind === 'appear') return { ...o, existence: 'P', highlight: true };
    }
    return o;
  });
}

function renderCompareFilmstrip(meta, bundle) {
  const strip = $('cmp-filmstrip');
  const ticksEl = $('tl-kf-ticks');
  if (!strip || !ticksEl) return;

  if (!meta || !bundle || meta.dataset === 'ablation') {
    strip.innerHTML = '';
    ticksEl.innerHTML = '';
    return;
  }

  const frames = bundle?.timeline?.frames || [];
  const maxIdx = Math.max(1, frames.length - 1);
  const archived = getArchivedRgbFrames(bundle);

  strip.innerHTML = archived.map(({ frame: kf, idx }) => {
    const m = String(kf.frame_id || '').match(/(\d+)$/);
    const tag = m ? `#${m[1]}` : `${Number(kf.elapsed || 0).toFixed(0)}s`;
    const thumbRel = kf.rgb || kf.som;
    return `
      <button class="rgb-thumb-btn" data-kfi="${idx}" data-fid="${escAttr(kf.frame_id)}" type="button" title="${escAttr(`${kf.frame_id} · t = ${Number(kf.elapsed || 0).toFixed(2)}s`)}">
        <img src="${escAttr(`${meta.base_url}/${thumbRel}`)}" loading="lazy" alt="${escAttr(kf.frame_id)}">
        <span class="rgb-thumb-tag">${escAttr(tag)}</span>
      </button>
    `;
  }).join('');

  strip.querySelectorAll('.rgb-thumb-btn').forEach((btn) => {
    btn.onclick = () => {
      stopPlayback();
      actions.setFrameIndex(Number(btn.dataset.kfi));
    };
  });

  ticksEl.innerHTML = archived.map(({ frame: kf, idx }) => {
    const pct = (idx / maxIdx) * 100;
    return `<button class="tl-kf-dot" data-kfi="${idx}" type="button" style="left:${pct.toFixed(2)}%" title="${escAttr(`Jump to ${kf.frame_id}`)}"></button>`;
  }).join('');

  ticksEl.querySelectorAll('.tl-kf-dot').forEach((dot) => {
    dot.onclick = () => {
      stopPlayback();
      actions.setFrameIndex(Number(dot.dataset.kfi));
    };
  });
}

function updateCompareBoxStyles(kf) {
  const svg = $('cmp-rgb-svg');
  if (!svg) return;
  const regions = kf?.regions || [];
  const regById = new Map(regions.map((r) => [r.region_id, r]));
  const w = kf?.width || $('cmp-rgb-img')?.naturalWidth || 640;

  let activeReg = null;
  svg.querySelectorAll('.rgb-box-hit').forEach((g) => {
    const rid = g.dataset.rid;
    const reg = regById.get(rid);
    const rect = g.querySelector('rect');
    if (!reg || !rect) return;
    const isSel = Boolean(state.selectedObjectId && reg.object_id === state.selectedObjectId);
    const isHov = state.hoveredRegionId === rid;
    const active = isSel || isHov;
    const col = active ? '#c9fafa' : reg.reused ? '#34d399' : '#c084fc';
    rect.setAttribute('fill', active ? 'rgba(201, 250, 250, 0.14)' : 'rgba(7, 4, 6, 0.01)');
    rect.setAttribute('stroke', col);
    rect.setAttribute('stroke-width', active ? '2.6' : '1.3');
    rect.setAttribute('stroke-opacity', active ? '1' : '0.72');
    if (isHov || (!activeReg && isSel)) activeReg = reg;
  });

  const pillLayer = svg.querySelector('#cmp-hover-pill');
  if (!pillLayer) return;
  if (!activeReg?.bbox || activeReg.bbox.length < 4) {
    pillLayer.innerHTML = '';
    return;
  }
  const [x, y] = activeReg.bbox;
  const labelTxt = `${activeReg.region_id} ${activeReg.label || activeReg.detector_label || ''}`.trim();
  const pillW = Math.min(w - x, Math.max(54, labelTxt.length * 6.8 + 10));
  const pillY = Math.max(0, y - 18);
  pillLayer.innerHTML = `
    <rect x="${x}" y="${pillY}" width="${pillW}" height="18" rx="3" fill="rgba(7, 4, 6, 0.90)" stroke="#c9fafa" stroke-width="1"/>
    <text x="${x + 5}" y="${pillY + 12.5}" fill="#c9fafa" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="700">${escAttr(labelTxt)}</text>
  `;
}

function renderCompareBoxes(kf) {
  const svg = $('cmp-rgb-svg');
  const img = $('cmp-rgb-img');
  if (!svg) return;

  const w = kf?.width || img?.naturalWidth || 640;
  const h = kf?.height || img?.naturalHeight || 363;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const regions = kf?.regions || [];
  if (!state.showRgbBoxes || !regions.length) {
    svg.innerHTML = '';
    return;
  }

  // Render larger background regions first so smaller foreground objects stay clickable on top
  const sorted = regions
    .filter((r) => r.bbox && r.bbox.length >= 4)
    .slice()
    .sort((a, b) => (b.bbox[2] * b.bbox[3]) - (a.bbox[2] * a.bbox[3]));

  svg.innerHTML = sorted.map((r) => {
    const [x, y, bw, bh] = r.bbox;
    return `
      <g class="rgb-box-hit" data-rid="${escAttr(r.region_id)}" data-oid="${escAttr(r.object_id || '')}">
        <rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="rgba(7, 4, 6, 0.01)" stroke="#c084fc" stroke-width="1.3" stroke-opacity="0.72"/>
      </g>
    `;
  }).join('') + '<g id="cmp-hover-pill" style="pointer-events:none"></g>';

  updateCompareBoxStyles(kf);

  svg.querySelectorAll('.rgb-box-hit').forEach((g) => {
    const rid = g.dataset.rid;
    const reg = regions.find((r) => r.region_id === rid);
    if (!reg) return;

    g.addEventListener('mouseenter', () => {
      state.hoveredRegionId = rid;
      viewport?.setSelection({ highlightPoints: reg.points_3d || null });
      updateCompareBoxStyles(kf);
    });
    g.addEventListener('mouseleave', () => {
      if (state.hoveredRegionId === rid) state.hoveredRegionId = null;
      const selReg = state.selectedObjectId ? regions.find((r) => r.object_id === state.selectedObjectId) : null;
      viewport?.setSelection({ highlightPoints: selReg?.points_3d || null });
      updateCompareBoxStyles(kf);
    });
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (reg.object_id) {
        actions.focusObject(reg.object_id);
      }
      if (reg.points_3d?.length) {
        viewport?.setSelection({ highlightPoints: reg.points_3d });
      }
    });
  });
}

function renderCompareImagePanel() {
  const meta = currentSeqMeta();
  const bundle = currentBundle();
  const img = $('cmp-rgb-img');
  const fit = $('rgb-media-fit');
  const emptyEl = $('rgb-empty');
  const statusEl = $('rgb-status');
  const somBtn = $('rgb-mode-som');
  const rgbBtn = $('rgb-mode-rgb');
  const boxesBtn = $('rgb-boxes-toggle');
  const jumpBtn = $('rgb-jump-obj');
  if (!img || !fit || !emptyEl || !statusEl) return;

  if (!meta || !bundle || meta.dataset === 'ablation') {
    if (fit) fit.hidden = true;
    if (emptyEl) emptyEl.hidden = false;
    if (jumpBtn) jumpBtn.hidden = true;
    statusEl.textContent = 'No RGB Stream';
    return;
  }

  const { frame: kf, idx: kfArrIdx, delta } = findNearestArchivedFrame(bundle, state.frameIndex);
  if (!kf) {
    fit.hidden = true;
    emptyEl.hidden = false;
    if (somBtn) somBtn.disabled = true;
    if (boxesBtn) boxesBtn.disabled = true;
    if (jumpBtn) jumpBtn.hidden = true;
    statusEl.textContent = `${meta.scene} · No RGB keyframes`;
    return;
  }

  fit.hidden = false;
  emptyEl.hidden = true;

  const hasSom = Boolean(kf.som);
  const useSom = state.rgbMode === 'som' && hasSom;
  if (somBtn) {
    somBtn.disabled = !hasSom;
    somBtn.classList.toggle('active', useSom);
  }
  if (rgbBtn) rgbBtn.classList.toggle('active', !useSom);
  if (boxesBtn) {
    boxesBtn.disabled = !(kf.regions && kf.regions.length);
    boxesBtn.classList.toggle('active', state.showRgbBoxes && Boolean(kf.regions?.length));
    boxesBtn.setAttribute('aria-pressed', String(state.showRgbBoxes));
  }

  const rel = useSom ? kf.som : (kf.rgb || kf.som);
  const src = `${meta.base_url}/${rel}`;
  if (kf.width && kf.height) {
    fit.style.setProperty('--rgb-ar', `${kf.width} / ${kf.height}`);
  }
  if (img.dataset.srcRel !== src) {
    img.dataset.srcRel = src;
    img.onload = () => {
      if (!kf.width && img.naturalWidth && img.naturalHeight) {
        fit.style.setProperty('--rgb-ar', `${img.naturalWidth} / ${img.naturalHeight}`);
      }
      renderCompareBoxes(kf);
    };
    img.src = src;
  }
  img.alt = `${useSom ? 'YOLOE SoM overlay' : 'Raw sensor RGB'} · ${kf.frame_id}`;

  if (delta > 0) {
    statusEl.textContent = `Nearest RGB: ${kf.frame_id} (Δ${delta}f)`;
  } else {
    const tail = kf.regions?.length
      ? `${kf.regions.length} masks`
      : (kf.reason ? kf.reason.replace(/_/g, ' ') : 'RGB');
    statusEl.textContent = `${kf.frame_id} · t=${Number(kf.elapsed || 0).toFixed(1)}s · ${tail}`;
  }

  renderCompareBoxes(kf);

  if (jumpBtn) {
    const inCurrent = Boolean(state.selectedObjectId && (kf.regions || []).some((r) => r.object_id === state.selectedObjectId));
    if (state.selectedObjectId && !inCurrent) {
      const targetEntry = findArchivedFrameForObject(bundle, state.selectedObjectId);
      if (targetEntry) {
        jumpBtn.hidden = false;
        jumpBtn.textContent = `Locate in RGB (${targetEntry.frame.frame_id}) ↗`;
        jumpBtn.onclick = () => {
          stopPlayback();
          actions.setFrameIndex(targetEntry.idx);
        };
      } else {
        jumpBtn.hidden = true;
      }
    } else {
      jumpBtn.hidden = true;
    }
  }

  const strip = $('cmp-filmstrip');
  if (strip) {
    strip.querySelectorAll('.rgb-thumb-btn').forEach((btn) => {
      const isAct = Number(btn.dataset.kfi) === kfArrIdx;
      btn.classList.toggle('active', isAct);
      if (isAct && Math.abs(strip.scrollLeft + strip.clientWidth * 0.5 - (btn.offsetLeft + btn.offsetWidth * 0.5)) > strip.clientWidth * 0.35) {
        strip.scrollTo({
          left: Math.max(0, btn.offsetLeft - strip.clientWidth * 0.5 + btn.offsetWidth * 0.5),
          behavior: 'smooth',
        });
      }
    });
  }
  document.querySelectorAll('#tl-kf-ticks .tl-kf-dot').forEach((dot) => {
    dot.classList.toggle('active', Number(dot.dataset.kfi) === kfArrIdx);
  });
}

function syncTimelineUI() {
  const bundle = currentBundle();
  const frames = bundle?.timeline?.frames || [];
  const maxIdx = Math.max(0, frames.length - 1);
  state.frameIndex = Math.max(0, Math.min(maxIdx, state.frameIndex));

  const range = $('tl-range');
  range.max = String(maxIdx);
  range.value = String(state.frameIndex);

  const f = frames[state.frameIndex];
  const last = frames[maxIdx];
  $('tl-start').textContent = frames[0] ? `t = ${Number(frames[0].elapsed || 0).toFixed(1)} s` : 't = 0.0 s';
  $('tl-end').textContent = last ? `t = ${Number(last.elapsed || 0).toFixed(1)} s` : '—';
  $('tl-mid').textContent = f ? `${f.frame_id}${f.is_keyframe ? ' · KEYFRAME' : ' · RAY-ONLY'}` : 'TIMELINE';
  $('tl-frame-info').textContent = frames.length ? `Frame ${state.frameIndex + 1} / ${frames.length}` : '—';

  if (viewport && bundle) {
    viewport.setTimelineState({
      activePose: f?.pose || null,
      visibleUpToIndex: state.frameIndex,
      objects: applyTesseVariantToObjects(bundle),
    });
    if (state.followPov && f?.pose) {
      viewport.focusPose(f.pose);
    }
  }

  renderCompareImagePanel();
}

function renderActiveStage() {
  const panel = $('stage-panel');
  const meta = currentSeqMeta();
  const bundle = currentBundle();
  if (!meta) return;

  const ctx = {
    seqMeta: meta,
    scene: bundle?.scene || null,
    timeline: bundle?.timeline || null,
    exploration: bundle?.exploration || null,
    hierarchy: bundle?.hierarchy || null,
    queries: bundle?.queries || null,
    tesse: bundle?.tesse || null,
    benchmarks: state.benchmarks,
    controlledAblation: state.controlledAblation,
    state,
    actions,
  };

  panel.classList.remove('is-switching');
  if (state.stage === 1) renderStage1(panel, ctx);
  else if (state.stage === 2) renderStage2(panel, ctx);
  else if (state.stage === 3) renderStage3(panel, ctx);
  else if (state.stage === 4) renderStage4(panel, ctx);
  else if (state.stage === 5) renderStage5(panel, ctx);
  else if (state.stage === 6) renderStage6(panel, ctx);
  else renderStage7(panel, ctx);

  // Protect true-color media & charts inside stages from fluid trail tinting
  panel.querySelectorAll('.media-box, .som-grid-2x3, .chart-box').forEach((el) => {
    el.setAttribute('data-no-fluid', 'true');
  });
  void panel.offsetWidth;
  panel.classList.add('is-switching');
}

async function loadSequenceBundle(meta) {
  if (state.cache.has(meta.id)) return state.cache.get(meta.id);
  const base = meta.base_url;
  const [cloudBuf, scene, timeline, exploration, hierarchy, queries, tesse] = await Promise.all([
    meta.files?.cloud ? fetchBinOptional(`${base}/${meta.files.cloud}?v=2`) : Promise.resolve(null),
    meta.files?.scene ? fetchJsonOptional(`${base}/${meta.files.scene}`) : Promise.resolve(null),
    meta.files?.timeline ? fetchJsonOptional(`${base}/${meta.files.timeline}`) : Promise.resolve(null),
    meta.files?.exploration ? fetchJsonOptional(`${base}/${meta.files.exploration}`) : Promise.resolve(null),
    meta.files?.hierarchy ? fetchJsonOptional(`${base}/${meta.files.hierarchy}`) : Promise.resolve(null),
    meta.files?.queries ? fetchJsonOptional(`${base}/${meta.files.queries}`) : Promise.resolve(null),
    meta.files?.tesse ? fetchJsonOptional(`${base}/${meta.files.tesse}`) : Promise.resolve(null),
  ]);

  const cloud = cloudBuf ? decodeCloudBin(cloudBuf) : null;
  const bundle = { cloud, scene, timeline, exploration, hierarchy, queries, tesse };
  state.cache.set(meta.id, bundle);
  return bundle;
}

async function selectSequence(seqId, keepStage = true) {
  stopPlayback();
  const meta = state.manifest?.sequences?.find((s) => s.id === seqId);
  if (!meta) return;
  state.seqId = meta.id;
  state.dataset = meta.dataset;
  state.selectedObjectId = null;
  state.selectedRoomId = null;
  state.selectedFloorId = null;
  state.frameIndex = 0;

  if (!keepStage) {
    if (meta.dataset === 'tesse') state.stage = 4;
    else if (meta.dataset === 'ablation') state.stage = 4;
    else if (meta.id === 'hm3d_00862') state.stage = 6;
  }

  syncTabsUI();
  updateUrl();

  const loadingEl = $('vp-loading');
  if (meta.dataset !== 'ablation') {
    loadingEl.hidden = false;
    loadingEl.textContent = `Loading ${meta.dataset_label || meta.dataset} · ${meta.scene}…`;
  }

  const bundle = await loadSequenceBundle(meta);
  loadingEl.hidden = true;

  const frames = bundle?.timeline?.frames || [];
  const firstRgb = frames.findIndex((f) => f.rgb);
  state.frameIndex = firstRgb >= 0 ? firstRgb : Math.max(0, frames.length - 1);

  if (viewport && meta.dataset !== 'ablation') {
    const flatRooms = (bundle?.hierarchy?.floors || []).flatMap((fl) =>
      (fl.rooms || []).map((r) => ({ ...r, floor_id: fl.id, z: fl.z }))
    );
    const traj = frames.map((f) => (f.pose && f.pose.length >= 12 ? [f.pose[3], f.pose[7], f.pose[11]] : null)).filter(Boolean);
    viewport.setSelection({ objectId: null, roomId: null, floorId: null, twoHopMap: new Map(), highlightPoints: null, targetPin: null });
    viewport.setPointSize(2.9);
    viewport.setCloud(bundle.cloud);
    viewport.setSceneData({
      objects: applyTesseVariantToObjects(bundle),
      relations: bundle.scene?.relations || [],
      trajectory: traj,
      rooms: flatRooms,
      frontierVoxels: bundle.exploration?.voxels_3d || null,
    });
    const ptCount = bundle.cloud ? `${(bundle.cloud.count / 1000).toFixed(1)}k pts` : 'boxes';
    $('vp-status').textContent = `${meta.dataset.toUpperCase()} · ${meta.scene} · ${ptCount} · ${(bundle.scene?.objects || []).length} objs`;
  }

  state.hoveredRegionId = null;
  renderCompareFilmstrip(meta, bundle);
  updateTelemetry(meta, bundle);
  syncTimelineUI();
  updateSelectedObjectStrip();
  renderActiveStage();
}

function stopPlayback() {
  state.playing = false;
  if (playTimer) { clearInterval(playTimer); playTimer = 0; }
  const btn = $('tl-play');
  if (btn) {
    btn.classList.remove('playing');
    const lbl = btn.querySelector('.tl-play-label');
    if (lbl) lbl.textContent = 'Play';
  }
}

function togglePlayback() {
  if (state.playing) { stopPlayback(); return; }
  const frames = currentBundle()?.timeline?.frames || [];
  if (frames.length < 2) return;
  state.playing = true;
  const btn = $('tl-play');
  btn.classList.add('playing');
  const lbl = btn.querySelector('.tl-play-label');
  if (lbl) lbl.textContent = 'Pause';
  const stepMs = Math.max(90, Math.round(420 / state.playSpeed));
  playTimer = setInterval(() => {
    state.frameIndex = (state.frameIndex + 1) % frames.length;
    syncTimelineUI();
    if (state.stage <= 3) renderActiveStage();
  }, stepMs);
}

const actions = {
  setFrameIndex(idx) {
    state.frameIndex = idx;
    syncTimelineUI();
    renderActiveStage();
  },
  jumpToFrameId(frameId) {
    const frames = currentBundle()?.timeline?.frames || [];
    const idx = frames.findIndex((f) => f.frame_id === frameId);
    if (idx >= 0) {
      state.frameIndex = idx;
      syncTimelineUI();
      const f = frames[idx];
      if (f?.pose) viewport?.focusPose(f.pose);
      renderActiveStage();
    }
  },
  focusObject(id) {
    state.selectedObjectId = id;
    viewport?.focusObject(id);
    updateSelectedObjectStrip();
    updateUrl();
    renderCompareImagePanel();
    if (state.stage === 4 || state.stage === 6) renderActiveStage();
  },
  focusPosition(pos) {
    if (!pos || pos.length < 3 || !viewport) return;
    viewport.fitBounds({
      min: [pos[0] - 1.1, pos[1] - 1.1, pos[2] - 0.9],
      max: [pos[0] + 1.1, pos[1] + 1.1, pos[2] + 0.9],
    }, 'iso');
  },
  selectRoom(roomId) {
    state.selectedRoomId = roomId;
    viewport?.setSelection({ roomId });
  },
  selectFloor(floorId) {
    state.selectedFloorId = floorId;
    viewport?.setSelection({ floorId });
  },
  setTwoHopMap(map) {
    viewport?.setSelection({ twoHopMap: map });
  },
  setHighlightPoints(pts) {
    viewport?.setSelection({ highlightPoints: pts });
  },
  setTargetPin(pin) {
    viewport?.setSelection({ targetPin: pin });
  },
  setTesseVariant(variant) {
    state.tesseVariant = variant;
    const bundle = currentBundle();
    if (bundle) {
      viewport?.setTimelineState({ objects: applyTesseVariantToObjects(bundle) });
      updateTelemetry(currentSeqMeta(), { ...bundle, scene: { ...bundle.scene, objects: applyTesseVariantToObjects(bundle) } });
    }
  },
  toggleLayer(name) {
    state.layers[name] = !state.layers[name];
    viewport?.setLayer(name, state.layers[name]);
    const chk = document.querySelector(`[data-layer="${name}"]`);
    if (chk) chk.checked = state.layers[name];
    renderActiveStage();
  },
};

function setStage(stageNum) {
  if (stageNum !== state.stage) {
    viewport?.setSelection({ highlightPoints: null, targetPin: null });
  }
  state.stage = stageNum;
  syncTabsUI();
  updateUrl();
  renderActiveStage();
}

function toggleCompareMode(force) {
  if (state.dataset === 'ablation') return;
  const next = typeof force === 'boolean' ? force : !state.compareMode;
  state.compareMode = next;
  if (next && state.stage === 7) state.stage = 1;
  if (next && state.zenMode) {
    state.zenMode = false;
    $('btn-zen-mode').setAttribute('aria-pressed', 'false');
    $('btn-zen-mode').textContent = 'Zen 3D';
  }
  syncTabsUI();
  updateUrl();
}

function toggleZenMode(force) {
  if (state.stage === 7 || state.dataset === 'ablation') return;
  state.zenMode = typeof force === 'boolean' ? force : !state.zenMode;
  const btn = $('btn-zen-mode');
  btn.setAttribute('aria-pressed', String(state.zenMode));
  btn.textContent = state.zenMode ? 'Exit Zen' : 'Zen 3D';
  applyWorkspaceLayoutMode();
}

function toggleLayersMenu(force) {
  const menu = $('vp-layers-menu');
  const btn = $('vp-layers-toggle');
  const open = typeof force === 'boolean' ? force : menu.hidden;
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

function toggleShortcuts(force) {
  const modal = $('shortcuts-modal');
  const btn = $('btn-shortcuts');
  const open = typeof force === 'boolean' ? force : modal.hidden;
  modal.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

function bindShellControls() {
  document.querySelectorAll('#dataset-tabs .tab-btn').forEach((b) => {
    b.onclick = () => {
      const ds = b.dataset.dataset;
      const first = (state.manifest?.sequences || []).find((s) => s.dataset === ds);
      if (first) selectSequence(first.id, false);
    };
  });

  document.querySelectorAll('#stage-bar .stage-tab').forEach((b) => {
    b.onclick = () => setStage(Number(b.dataset.stage));
  });

  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.onclick = () => {
      const mode = b.dataset.cam;
      if (mode === 'pov') {
        const f = (currentBundle()?.timeline?.frames || [])[state.frameIndex];
        if (f?.pose) viewport?.focusPose(f.pose);
      } else {
        viewport?.fitBounds(viewport.bounds, mode);
      }
    };
  });

  $('vp-color-mode').onclick = (e) => {
    const next = viewport.colorMode === 'state' ? 'category' : 'state';
    viewport.setColorMode(next);
    e.currentTarget.textContent = `Color: ${next === 'state' ? 'State' : 'Category'}`;
  };

  $('vp-layers-toggle').onclick = (e) => {
    e.stopPropagation();
    toggleLayersMenu();
  };
  document.addEventListener('click', (e) => {
    const menu = $('vp-layers-menu');
    if (!menu.hidden && !e.target.closest('.vp-layers-anchor')) {
      toggleLayersMenu(false);
    }
  });

  document.querySelectorAll('[data-layer]').forEach((chk) => {
    chk.onchange = () => {
      state.layers[chk.dataset.layer] = chk.checked;
      viewport?.setLayer(chk.dataset.layer, chk.checked);
    };
  });

  $('vp-pt-size').oninput = (e) => viewport?.setPointSize(Number(e.target.value));

  $('tl-play').onclick = togglePlayback;
  $('tl-prev').onclick = () => { stopPlayback(); actions.setFrameIndex(Math.max(0, state.frameIndex - 1)); };
  $('tl-next').onclick = () => {
    stopPlayback();
    const max = Math.max(0, (currentBundle()?.timeline?.frames?.length || 1) - 1);
    actions.setFrameIndex(Math.min(max, state.frameIndex + 1));
  };
  const stepArchivedKf = (dir) => {
    stopPlayback();
    const archived = getArchivedRgbFrames(currentBundle());
    if (!archived.length) return;
    let targetIdx = archived[0].idx;
    if (dir < 0) {
      const prevs = archived.filter((e) => e.idx < state.frameIndex);
      targetIdx = prevs.length ? prevs[prevs.length - 1].idx : archived[0].idx;
    } else {
      const nexts = archived.filter((e) => e.idx > state.frameIndex);
      targetIdx = nexts.length ? nexts[0].idx : archived[archived.length - 1].idx;
    }
    actions.setFrameIndex(targetIdx);
  };
  if ($('tl-prev-kf')) $('tl-prev-kf').onclick = () => stepArchivedKf(-1);
  if ($('tl-next-kf')) $('tl-next-kf').onclick = () => stepArchivedKf(1);

  document.querySelectorAll('[data-rgb-mode]').forEach((b) => {
    b.onclick = () => {
      state.rgbMode = b.dataset.rgbMode === 'som' ? 'som' : 'rgb';
      renderCompareImagePanel();
    };
  });
  if ($('rgb-boxes-toggle')) {
    $('rgb-boxes-toggle').onclick = () => {
      state.showRgbBoxes = !state.showRgbBoxes;
      renderCompareImagePanel();
    };
  }
  if ($('rgb-follow-pov')) {
    $('rgb-follow-pov').onclick = (e) => {
      state.followPov = !state.followPov;
      e.currentTarget.classList.toggle('active', state.followPov);
      e.currentTarget.setAttribute('aria-pressed', String(state.followPov));
      const f = (currentBundle()?.timeline?.frames || [])[state.frameIndex];
      if (state.followPov && f?.pose) viewport?.focusPose(f.pose);
    };
  }
  $('tl-speed').onchange = (e) => {
    state.playSpeed = Number(e.target.value) || 1;
    if (state.playing) { stopPlayback(); togglePlayback(); }
  };
  $('tl-range').oninput = (e) => {
    stopPlayback();
    actions.setFrameIndex(Number(e.target.value));
  };

  $('sel-obj-focus').onclick = () => { if (state.selectedObjectId) viewport?.focusObject(state.selectedObjectId); };
  $('sel-obj-2hop').onclick = () => {
    if (!state.selectedObjectId) return;
    const rels = currentBundle()?.scene?.relations || [];
    viewport?.setSelection({ twoHopMap: computeTwoHop(state.selectedObjectId, rels) });
  };
  $('sel-obj-clear').onclick = () => {
    state.selectedObjectId = null;
    viewport?.setSelection({ objectId: null, twoHopMap: new Map(), highlightPoints: null });
    updateSelectedObjectStrip();
    updateUrl();
    renderCompareImagePanel();
  };

  if ($('btn-compare-mode')) $('btn-compare-mode').onclick = () => toggleCompareMode();
  $('btn-zen-mode').onclick = () => toggleZenMode();
  $('btn-shortcuts').onclick = () => toggleShortcuts();
  $('btn-close-shortcuts').onclick = () => toggleShortcuts(false);
  $('shortcuts-modal').addEventListener('click', (e) => {
    if (e.target === $('shortcuts-modal')) toggleShortcuts(false);
  });

  window.addEventListener('resize', syncStageGlide, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key >= '1' && e.key <= '7') {
      setStage(Number(e.key));
    } else if (e.key === ' ') {
      e.preventDefault();
      togglePlayback();
    } else if (e.key === 'c' || e.key === 'C') {
      toggleCompareMode();
    } else if (e.key === 'z' || e.key === 'Z') {
      toggleZenMode();
    } else if (e.key === 'r' || e.key === 'R') {
      viewport?.fitBounds(viewport.bounds, 'iso');
    } else if (e.key === 'l' || e.key === 'L') {
      toggleLayersMenu();
    } else if (e.key === '?') {
      toggleShortcuts();
    } else if (e.key === 'Escape') {
      toggleShortcuts(false);
      toggleLayersMenu(false);
    }
  });
}

function createWorkbenchLoaderController() {
  const loader = $('wb-loader');
  const numEl = $('wb-num');
  const barEl = $('wb-progress-bar');
  if (!loader || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.body.classList.remove('is-wb-loading');
    loader?.remove();
    return { finish() {} };
  }

  let lifted = false;
  let pct = 0;
  let targetPct = 65;
  let rafId = 0;

  requestAnimationFrame(() => loader.classList.add('is-entering'));

  const lift = () => {
    if (lifted) return;
    lifted = true;
    cancelAnimationFrame(rafId);
    if (numEl) numEl.textContent = '100';
    if (barEl) barEl.style.transform = 'scaleX(1)';
    loader.classList.add('is-exiting');
    setTimeout(() => {
      loader.classList.add('is-lifting');
      document.body.classList.remove('is-wb-loading');
      setTimeout(() => loader.remove(), 820);
    }, 280);
  };

  loader.addEventListener('click', lift);

  const tick = () => {
    pct += (targetPct - pct) * 0.14;
    const rounded = Math.min(100, Math.round(pct));
    if (numEl) numEl.textContent = rounded < 10 ? `0${rounded}` : String(rounded);
    if (barEl) barEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    if (targetPct === 100 && pct >= 98.5) {
      lift();
      return;
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return {
    finish() {
      targetPct = 100;
    },
  };
}

async function boot() {
  const wbLoader = createWorkbenchLoaderController();
  initLusionMouseExperience();
  initMagneticButtons('[data-magnetic]');
  initReactiveModules();

  viewport = new CosmopolitanViewport3D($('vp-frame'), {
    onSelectObject(id) {
      state.selectedObjectId = id;
      updateSelectedObjectStrip();
      updateUrl();
      renderCompareImagePanel();
      if (state.stage === 4 || state.stage === 6) renderActiveStage();
    },
  });

  bindShellControls();

  const [manifest, benchmarks, controlledAblation] = await Promise.all([
    fetchJsonOptional('../data/manifest.json'),
    fetchJsonOptional('../data/benchmarks.json'),
    fetchJsonOptional('../data/controlled_ablation.json'),
  ]);

  state.manifest = manifest;
  state.benchmarks = benchmarks;
  state.controlledAblation = controlledAblation;

  if (!manifest?.sequences?.length) {
    $('vp-loading').textContent = 'DATA MANIFEST NOT FOUND — RUN tools/export_dashboard_bundle.py FIRST';
    wbLoader.finish();
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const qStage = Number(params.get('stage'));
  if (qStage >= 1 && qStage <= 7) state.stage = qStage;

  const qScene = params.get('scene');
  const qDataset = params.get('dataset');
  let initialSeq = manifest.sequences.find((s) => s.id === qScene || s.scene === qScene);
  if (!initialSeq && qDataset) initialSeq = manifest.sequences.find((s) => s.dataset === qDataset);
  if (!initialSeq) initialSeq = manifest.sequences.find((s) => s.id === 'replica_room0') || manifest.sequences[0];

  await selectSequence(initialSeq.id, true);
  const qObj = params.get('object');
  if (qObj) actions.focusObject(qObj);

  syncStageGlide();
  wbLoader.finish();
}

boot();
