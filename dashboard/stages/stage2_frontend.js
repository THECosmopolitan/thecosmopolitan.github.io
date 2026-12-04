/**
 * Stage 02 — Fast Loop: Prompt-Free YOLOE Segmentation, 3D Surface Binding & Cross-View Reuse
 */

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderStage2(container, { seqMeta, timeline, scene, state, actions }) {
  const frames = (timeline?.frames || []).filter((f) => f.rgb || f.som || (f.regions && f.regions.length));
  if (!frames.length) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <div class="stage-eyebrow">Stage 02 · Fast-Loop Perception</div>
          <h2 class="stage-title">Prompt-Free YOLOE &amp; Cross-View Reuse</h2>
          <p class="stage-desc">TESSE dynamic replay sequences evaluate the factorized backend directly on pre-extracted Khronos instance observations. Switch to Replica, ScanNet, or HM3DSem to inspect full RGB + YOLOE SoM masks and cross-view reuse.</p>
        </div>
      </div>
    `;
    return;
  }

  // Pick nearest sampled keyframe to global timeline index
  const activeAll = (timeline?.frames || [])[state.frameIndex];
  let kfIdx = frames.findIndex((f) => f.frame_id === activeAll?.frame_id);
  if (kfIdx < 0) {
    const targetIdx = state.frameIndex || 0;
    let bestD = Infinity;
    frames.forEach((f, i) => {
      const d = Math.abs((f.index ?? i) - targetIdx);
      if (d < bestD) { bestD = d; kfIdx = i; }
    });
  }
  const f = frames[Math.max(0, kfIdx)];
  const regions = f.regions || [];
  let selectedRegId = regions[0]?.region_id || null;

  const reusedCount = regions.filter((r) => r.reused).length;
  const novelCount = regions.length - reusedCount;
  const totalReused = frames.reduce((s, fr) => s + (fr.regions || []).filter((r) => r.reused).length, 0);
  const totalRegs = frames.reduce((s, fr) => s + (fr.regions || []).length, 0);
  const reusePct = totalRegs ? ((totalReused / totalRegs) * 100).toFixed(1) : '—';

  const objMap = new Map((scene?.objects || []).map((o) => [o.id, o]));

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <div class="stage-eyebrow">Stage 02 · Real-Time Fast Loop (5–8 Hz · TRT FP16 YOLOE)</div>
        <h2 class="stage-title">Prompt-Free Segmentation, 3D Binding &amp; Cross-View Reuse</h2>
        <p class="stage-desc">Selected keyframes run prompt-free YOLOE to extract instance masks M_{t,k}, bind metric 3D surface sets P_{t,k}, and check recent VLM-described anchors via bidirectional 3D–2D reprojection within depth tolerance τ_d. Unique compatible hits reuse anchor semantics immediately (0 VLM calls).</p>
      </div>
      <span class="badge present">Reuse Rate: ${reusePct}%</span>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Sampled Keyframe Selector (${frames.length} Archived Keyframes)</h4>
        <span class="badge fast">${esc(f.frame_id)} · t = ${Number(f.elapsed || 0).toFixed(2)} s</span>
      </div>
      <div class="region-chips" id="s2-kf-strip" style="max-height:76px">
        ${frames.map((kf, i) => `
          <button class="region-chip ${i === kfIdx ? 'active' : ''}" data-kfi="${i}" type="button">
            <span>${esc(kf.frame_id)}</span>
            <span style="color:var(--ice-muted)">${(kf.regions || []).length}m</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>True-Color Sensor RGB &amp; Interactive Set-of-Mark Overlay</h4>
        <div style="display:flex;gap:6px">
          <span class="badge present">✓ REUSED: ${reusedCount}</span>
          <span class="badge occluded">◌ NOVEL → VLM: ${novelCount}</span>
        </div>
      </div>
      <div class="media-pair">
        <div class="media-box">
          <div style="position:relative;overflow:hidden">
            ${f.rgb ? `<img id="s2-rgb" src="${esc(`${seqMeta.base_url}/${f.rgb}`)}" alt="True-color raw RGB frame ${esc(f.frame_id)}">` : '<div style="padding:40px;text-align:center;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">RGB unavailable</div>'}
            <svg id="s2-rgb-ov" viewBox="0 0 ${f.width || 640} ${f.height || 480}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></svg>
          </div>
          <div class="media-cap"><span>Raw Sensor RGB (Original Colors)</span><span>${f.width || '—'}×${f.height || '—'}</span></div>
        </div>
        <div class="media-box">
          <div style="position:relative;overflow:hidden">
            ${f.som ? `<img id="s2-som" src="${esc(`${seqMeta.base_url}/${f.som}`)}" alt="Colored numbered SoM overlay ${esc(f.frame_id)}">` : (f.rgb ? `<img src="${esc(`${seqMeta.base_url}/${f.rgb}`)}" alt="Frame preview">` : '<div style="padding:40px;text-align:center;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">SoM overlay unavailable</div>')}
            <svg id="s2-som-ov" viewBox="0 0 ${f.width || 640} ${f.height || 480}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></svg>
          </div>
          <div class="media-cap"><span>Numbered SoM Overlay (YOLOE-pf)</span><span>${regions.length} regions</span></div>
        </div>
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Detected Mask Regions (Click to Highlight 3D Surface P_{t,k})</h4>
        <span class="badge">Green = Reused · Violet = Novel</span>
      </div>
      <div class="region-chips" id="s2-regions"></div>
      <div id="s2-reg-detail" style="margin-top:10px"></div>
    </div>
  `;

  container.querySelectorAll('#s2-kf-strip button').forEach((b) => {
    b.onclick = () => {
      const targetKf = frames[Number(b.dataset.kfi)];
      if (targetKf?.index !== undefined) actions.setFrameIndex(targetKf.index);
      else actions.jumpToFrameId(targetKf.frame_id);
    };
  });

  const regList = container.querySelector('#s2-regions');
  const regDetail = container.querySelector('#s2-reg-detail');
  const rgbOv = container.querySelector('#s2-rgb-ov');
  const somOv = container.querySelector('#s2-som-ov');

  function renderRegionFocus() {
    regList.innerHTML = regions.length ? regions.map((r) => `
      <button class="region-chip ${r.reused ? 'reused' : 'novel'} ${r.region_id === selectedRegId ? 'active' : ''}" data-rid="${esc(r.region_id)}" type="button">
        <strong>${esc(r.region_id)}</strong>
        <span>${esc(r.label || r.detector_label || 'region')}</span>
        <span style="color:${r.reused ? 'var(--state-present)' : 'var(--state-occluded)'}">${r.reused ? '✓' : '◌'}</span>
      </button>
    `).join('') : '<span style="font-family:var(--mono);font-size:11px;color:var(--ice-muted)">No mask region records archived for this keyframe.</span>';

    regList.querySelectorAll('button').forEach((b) => {
      b.onclick = () => { selectedRegId = b.dataset.rid; renderRegionFocus(); };
    });

    const reg = regions.find((r) => r.region_id === selectedRegId);
    const drawOverlay = (svgEl) => {
      if (!svgEl) return;
      svgEl.innerHTML = regions.map((r) => {
        if (!r.bbox || r.bbox.length < 4) return '';
        const [x, y, w, h] = r.bbox;
        const isSel = r.region_id === selectedRegId;
        const col = isSel ? '#c9fafa' : r.reused ? '#34d399' : '#c084fc';
        return `
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${isSel ? 'rgba(201,250,250,0.14)' : 'none'}"
            stroke="${col}" stroke-width="${isSel ? 3 : 1.2}" stroke-opacity="${isSel ? 1 : 0.45}"/>
          ${isSel ? `<rect x="${x}" y="${Math.max(0, y - 18)}" width="${Math.max(46, (r.region_id.length + (r.label?.length || 0)) * 7.5)}" height="18" fill="rgba(8,5,7,0.9)" stroke="#c9fafa" stroke-width="1"/>
            <text x="${x + 4}" y="${Math.max(13, y - 5)}" fill="#c9fafa" font-family="Optima, 'Avenir Next', sans-serif" font-size="11" font-weight="700">${esc(r.region_id)} ${esc(r.label || '')}</text>` : ''}
        `;
      }).join('');
    };
    drawOverlay(rgbOv);
    drawOverlay(somOv);

    if (!reg) {
      regDetail.innerHTML = '';
      actions.setHighlightPoints(null);
      return;
    }

    const linkedObj = reg.object_id ? objMap.get(reg.object_id) : null;
    if (reg.points_3d?.length) {
      actions.setHighlightPoints(reg.points_3d);
    } else if (linkedObj?.samples?.length) {
      actions.setHighlightPoints(linkedObj.samples);
    } else {
      actions.setHighlightPoints(null);
    }

    regDetail.innerHTML = `
      <div class="sub-card" style="margin:0;border-color:${reg.reused ? 'var(--state-present)' : 'var(--state-occluded)'}">
        <div class="sub-card-head">
          <h4>${esc(reg.region_id)} · ${esc(reg.label || reg.detector_label || 'Unlabeled')}</h4>
          <span class="badge ${reg.reused ? 'present' : 'occluded'}">
            ${reg.reused ? '✓ Cross-View Reuse (0 VLM Calls)' : '◌ Novel Mask → Async VLM Queue'}
          </span>
        </div>
        <div class="kpi-mini-grid" style="margin-bottom:8px">
          <div class="kpi-mini"><span>Detector Tag</span><strong style="font-size:12px">${esc(reg.detector_label || reg.label || '—')}</strong></div>
          <div class="kpi-mini"><span>Mask Area</span><strong>${reg.area_pct !== undefined ? `${Number(reg.area_pct).toFixed(2)}%` : '—'}</strong></div>
          <div class="kpi-mini"><span>Depth Valid</span><strong>${reg.depth_valid_ratio !== undefined ? `${(Number(reg.depth_valid_ratio) * 100).toFixed(1)}%` : '—'}</strong></div>
          <div class="kpi-mini"><span>Target Object</span><strong style="font-size:12px">${esc(reg.object_id || 'Pending')}</strong></div>
        </div>
        <p style="margin:0;font-size:12px;color:var(--ice-muted)">
          ${reg.reused
            ? `Matched existing VLM-described anchor ${esc(reg.anchor_id || reg.object_id || '')} via bidirectional 3D–2D depth reprojection (≤ τ_d). Reused description directly without invoking slow-loop VLM.`
            : `No unique compatible anchor passed bidirectional depth reprojection; batched into keyframe's single asynchronous 2-image SoM VLM request.`}
        </p>
        ${linkedObj ? `<button class="vp-btn" id="s2-focus-obj" type="button" style="margin-top:8px">LOCATE ${esc(linkedObj.name)} (${esc(linkedObj.id)}) IN 3D →</button>` : ''}
      </div>
    `;
    const btn = regDetail.querySelector('#s2-focus-obj');
    if (btn && linkedObj) btn.onclick = () => actions.focusObject(linkedObj.id);
  }

  renderRegionFocus();
}
