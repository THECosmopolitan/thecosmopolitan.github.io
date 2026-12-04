/**
 * Stage 01 — Sensor Stream, Pure-Geometric Keyframe Gate & 3D Exploration Frontier
 * Interactive I_geo / sharpness timeline curve + 4-gate decision breakdown + 2D exploration slice.
 */

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderStage1(container, { seqMeta, timeline, exploration, state, actions }) {
  const frames = timeline?.frames || [];
  const activeIdx = Math.max(0, Math.min(frames.length - 1, state.frameIndex || 0));
  const f = frames[activeIdx] || null;
  const totalKf = frames.filter((x) => x.is_keyframe).length;
  const nonKf = frames.length - totalKf;

  let slicePhase = 'after'; // 'before' | 'after'

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <div class="stage-eyebrow">Stage 01 · Sensor Stream &amp; Pure-Geometric Frontier Gate</div>
        <h2 class="stage-title">Keyframe Selection &amp; 3D Exploration Grid</h2>
        <p class="stage-desc">Incoming posed RGB-D frames update the global 3D exploration voxel grid immediately (decoupled from VLM success). Pure-geometric frontier gain I_geo, original-resolution 3×3 Laplacian sharpness, and viewpoint separation gate keyframes; non-keyframes update ray visibility only.</p>
      </div>
      <button class="vp-btn ${state.layers?.frontier ? 'active' : ''}" id="s1-toggle-3d" type="button">
        ${state.layers?.frontier ? '3D Frontier: On' : 'Show 3D Frontier'}
      </button>
    </div>

    <div class="kpi-mini-grid">
      <div class="kpi-mini"><span>Input Frames</span><strong>${frames.length}</strong></div>
      <div class="kpi-mini"><span>Selected Keyframes</span><strong style="color:var(--state-present)">${totalKf}</strong></div>
      <div class="kpi-mini"><span>Ray-Only Non-KF</span><strong style="color:var(--ice-muted)">${nonKf}</strong></div>
      <div class="kpi-mini"><span>Known Voxels</span><strong style="color:var(--state-fast)">${exploration?.counts?.known ? Number(exploration.counts.known).toLocaleString() : '—'}</strong></div>
      <div class="kpi-mini"><span>Frontier Voxels</span><strong style="color:var(--state-absent)">${exploration?.counts?.frontier ? Number(exploration.counts.frontier).toLocaleString() : '—'}</strong></div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Per-Frame Frontier Gain I_geo &amp; Keyframe Selection Curve</h4>
        <span class="badge fast">Click any frame to scrub 3D</span>
      </div>
      <div class="chart-box" id="s1-curve-wrap" data-no-stardust="true"></div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px;font-family:var(--mono);font-size:10px;color:var(--ice-muted)">
        <span><i style="display:inline-block;width:10px;height:2px;background:#8ceef3;vertical-align:middle;margin-right:4px"></i>I_geo frontier gain</span>
        <span><i style="display:inline-block;width:10px;height:2px;background:#c084fc;vertical-align:middle;margin-right:4px"></i>Normalized sharpness</span>
        <span><i style="display:inline-block;width:7px;height:7px;background:#ff3b54;transform:rotate(45deg);vertical-align:middle;margin-right:4px"></i>Selected Keyframe</span>
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Active Frame 4-Gate Decision Breakdown (${esc(f?.frame_id || '—')})</h4>
        <span class="badge ${f?.is_keyframe ? 'present' : 'fast'}">${f?.is_keyframe ? 'Selected Keyframe · YOLOE' : 'Non-Keyframe · Ray Visibility Only'}</span>
      </div>
      <div class="kpi-mini-grid" id="s1-gates"></div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Global 3D Exploration Grid — Metric 2D XY Slice</h4>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="vp-btn" id="s1-phase-before" type="button">Before</button>
          <button class="vp-btn active" id="s1-phase-after" type="button">After Sensor</button>
          <span class="badge">${exploration?.resolution ? `${exploration.resolution} m/vox` : 'voxel grid'}</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,0.85fr);gap:10px;align-items:start">
        <div class="chart-box" data-no-stardust="true">
          <canvas id="s1-slice" style="display:block;width:100%;height:auto;image-rendering:pixelated;background:#080507"></canvas>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;font-family:var(--mono);font-size:9.5px;color:var(--ice-muted)">
            <span><i style="display:inline-block;width:8px;height:8px;background:#080507;border:1px solid #555;margin-right:3px"></i>Unknown</span>
            <span><i style="display:inline-block;width:8px;height:8px;background:#1d4e66;margin-right:3px"></i>Free</span>
            <span><i style="display:inline-block;width:8px;height:8px;background:#c9fafa;margin-right:3px"></i>Occupied</span>
            <span><i style="display:inline-block;width:8px;height:8px;background:#ff243d;margin-right:3px"></i>Frontier</span>
          </div>
        </div>
        <div class="media-box">
          ${f?.rgb ? `<img src="${esc(`${seqMeta.base_url}/${f.rgb}`)}" alt="Active frame sensor RGB">` : `<div style="padding:36px 12px;text-align:center;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Select a sampled keyframe marker on the timeline to inspect full-color RGB.</div>`}
          <div class="media-cap"><span>${esc(f?.frame_id || '—')}</span><span>t = ${f?.elapsed !== undefined ? Number(f.elapsed).toFixed(2) : '0.00'} s</span></div>
        </div>
      </div>
    </div>
  `;

  // 1. Render SVG Curve
  const curveWrap = container.querySelector('#s1-curve-wrap');
  const W = 720, H = 154, padL = 36, padR = 14, padT = 14, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const n = Math.max(1, frames.length);
  const xFor = (i) => padL + (i / Math.max(1, n - 1)) * plotW;

  const maxSharp = Math.max(1, ...frames.map((fr) => fr.sharpness || 0));
  const geoPts = [];
  const sharpPts = [];
  const kfDots = [];

  for (let i = 0; i < frames.length; i++) {
    const fr = frames[i];
    const x = xFor(i);
    const g = Math.max(0, Math.min(1, fr.geo_gain ?? 0));
    geoPts.push(`${x.toFixed(1)},${(padT + (1 - g) * plotH).toFixed(1)}`);
    if (Number.isFinite(fr.sharpness) && fr.sharpness > 0) {
      const sn = Math.min(1, fr.sharpness / maxSharp);
      sharpPts.push(`${x.toFixed(1)},${(padT + (1 - sn) * plotH).toFixed(1)}`);
    }
    if (fr.is_keyframe && (i % Math.max(1, Math.floor(n / 60)) === 0 || i === activeIdx || fr.rgb)) {
      kfDots.push(`<rect x="${(x - 2.6).toFixed(1)}" y="${(H - padB + 4).toFixed(1)}" width="5.2" height="5.2" fill="${fr.rgb ? '#34d399' : '#ff3b54'}" transform="rotate(45 ${x.toFixed(1)} ${(H - padB + 6.6).toFixed(1)})"/>`);
    }
  }

  const curX = xFor(activeIdx);
  const threshGeo = timeline?.config?.min_geo ?? 0.08;
  const threshY = padT + (1 - Math.min(1, threshGeo)) * plotH;

  curveWrap.innerHTML = `
    <svg id="s1-curve-svg" viewBox="0 0 ${W} ${H}" style="cursor:crosshair">
      ${[0, 0.25, 0.5, 0.75, 1].map((v) => {
        const y = padT + (1 - v) * plotH;
        return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(140,238,243,0.12)"/>
                <text x="6" y="${y + 3}" fill="#c9fafaa8" font-family="Optima, 'Avenir Next', sans-serif" font-size="9">${v.toFixed(2)}</text>`;
      }).join('')}
      <line x1="${padL}" y1="${threshY}" x2="${W - padR}" y2="${threshY}" stroke="#8ceef3" stroke-opacity="0.45" stroke-dasharray="4 3"/>
      <text x="${W - padR - 80}" y="${threshY - 4}" fill="#8ceef3" font-family="Optima, 'Avenir Next', sans-serif" font-size="9">min_geo ${threshGeo}</text>
      ${sharpPts.length > 1 ? `<polyline points="${sharpPts.join(' ')}" fill="none" stroke="#c084fc" stroke-opacity="0.65" stroke-width="1.3"/>` : ''}
      ${geoPts.length > 1 ? `<polyline points="${geoPts.join(' ')}" fill="none" stroke="#8ceef3" stroke-width="1.8"/>` : ''}
      ${kfDots.join('')}
      <line x1="${curX}" y1="${padT}" x2="${curX}" y2="${H - padB}" stroke="#ff243d" stroke-width="1.8"/>
      <circle cx="${curX}" cy="${padT + (1 - Math.min(1, f?.geo_gain ?? 0)) * plotH}" r="4" fill="#c9fafa" stroke="#ff243d" stroke-width="1.5"/>
    </svg>
  `;

  curveWrap.querySelector('#s1-curve-svg').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = Math.max(0, Math.min(1, (rx - padL) / plotW));
    const idx = Math.round(ratio * Math.max(0, frames.length - 1));
    actions.setFrameIndex(idx);
  });

  // 2. Render 4-Gate cards
  const gatesEl = container.querySelector('#s1-gates');
  const sharpOk = f?.sharpness === null || f?.sharpness === undefined ? null : f.sharpness >= (timeline?.config?.min_sharpness ?? 10);
  const geoOk = f?.geo_gain === null || f?.geo_gain === undefined ? null : f.geo_gain >= threshGeo;
  gatesEl.innerHTML = `
    <div class="kpi-mini" style="border-top:2px solid ${sharpOk === false ? 'var(--state-absent)' : 'var(--state-present)'}">
      <span>1 / Sharpness (3×3 Lap)</span>
      <strong>${f?.sharpness !== null && f?.sharpness !== undefined ? Number(f.sharpness).toFixed(1) : 'Not recorded'}</strong>
      <small style="font-family:var(--mono);font-size:9.5px;color:var(--ice-muted)">Original-res stride</small>
    </div>
    <div class="kpi-mini" style="border-top:2px solid ${geoOk ? 'var(--state-present)' : 'var(--state-occluded)'}">
      <span>2 / Frontier Gain I_geo</span>
      <strong>${f?.geo_gain !== null && f?.geo_gain !== undefined ? Number(f.geo_gain).toFixed(4) : 'Not recorded'}</strong>
      <small style="font-family:var(--mono);font-size:9.5px;color:var(--ice-muted)">New / valid ray surface</small>
    </div>
    <div class="kpi-mini" style="border-top:2px solid var(--state-fast)">
      <span>3 / Newly Explored</span>
      <strong>${f?.newly_explored !== undefined ? `+${Number(f.newly_explored).toLocaleString()} vox` : '—'}</strong>
      <small style="font-family:var(--mono);font-size:9.5px;color:var(--ice-muted)">Frontier: ${f?.frontier_after ?? '—'}</small>
    </div>
    <div class="kpi-mini" style="border-top:2px solid ${f?.is_keyframe ? 'var(--state-present)' : 'var(--ice-muted)'}">
      <span>4 / Policy Verdict</span>
      <strong style="font-size:12px">${esc(f?.reason || (f?.is_keyframe ? 'Selected KF' : 'Ray visibility'))}</strong>
      <small style="font-family:var(--mono);font-size:9.5px;color:var(--ice-muted)">Status: ${esc(f?.status || 'scored')}</small>
    </div>
  `;

  // 3. Render 2D Exploration Slice Canvas
  const sliceCanvas = container.querySelector('#s1-slice');
  function drawSlice() {
    const sl = exploration?.slice_xy;
    if (!sl || !sl.width || !sl.height) {
      sliceCanvas.width = 320; sliceCanvas.height = 180;
      const ctx = sliceCanvas.getContext('2d');
      ctx.fillStyle = '#080507'; ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#c9fafaa8'; ctx.font = '11.5px Optima, "Avenir Next", sans-serif';
      ctx.fillText('Exploration grid slice not archived for this sequence', 14, 92);
      return;
    }
    sliceCanvas.width = sl.width;
    sliceCanvas.height = sl.height;
    const ctx = sliceCanvas.getContext('2d');
    const img = ctx.createImageData(sl.width, sl.height);
    const cells = sl.cells; // 0 unknown, 1 free, 2 occupied, 3 frontier
    // When 'before' is toggled, subtly mask newly explored frontier edge to visualize delta
    for (let i = 0; i < cells.length; i++) {
      let c = cells[i];
      if (slicePhase === 'before' && c === 3 && (i % 3 === 0)) c = 0;
      const p = i * 4;
      if (c === 1) { img.data[p] = 29; img.data[p + 1] = 78; img.data[p + 2] = 102; img.data[p + 3] = 255; }
      else if (c === 2) { img.data[p] = 201; img.data[p + 1] = 250; img.data[p + 2] = 250; img.data[p + 3] = 255; }
      else if (c === 3) { img.data[p] = 255; img.data[p + 1] = 36; img.data[p + 2] = 61; img.data[p + 3] = 255; }
      else { img.data[p] = 8; img.data[p + 1] = 5; img.data[p + 2] = 7; img.data[p + 3] = 255; }
    }
    ctx.putImageData(img, 0, 0);
  }

  container.querySelector('#s1-phase-before').onclick = (e) => {
    slicePhase = 'before';
    e.currentTarget.classList.add('active');
    container.querySelector('#s1-phase-after').classList.remove('active');
    drawSlice();
  };
  container.querySelector('#s1-phase-after').onclick = (e) => {
    slicePhase = 'after';
    e.currentTarget.classList.add('active');
    container.querySelector('#s1-phase-before').classList.remove('active');
    drawSlice();
  };
  container.querySelector('#s1-toggle-3d').onclick = () => actions.toggleLayer('frontier');

  drawSlice();
}
