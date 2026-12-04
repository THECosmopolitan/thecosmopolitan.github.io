/**
 * Stage 03 — Slow Loop: Asynchronous Paired Two-Image SoM & Structured VLM Enrichment
 * Dual-lane fast/slow Gantt waterfall + 2-image protocol viewer + normalization & candidate relations.
 */

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderStage3(container, { seqMeta, scene, timeline, benchmarks, state, actions }) {
  const frames = (timeline?.frames || []).filter((f) => f.vlm || f.som || f.rgb);
  const activeAll = (timeline?.frames || [])[state.frameIndex];
  let kfIdx = frames.findIndex((f) => f.frame_id === activeAll?.frame_id);
  if (kfIdx < 0) kfIdx = 0;
  const f = frames[kfIdx] || null;
  let compareSync = false;

  const fastMs = seqMeta.fast_loop_ms || 175;
  const vlmCalls = seqMeta.vlm_calls ?? frames.filter((x) => x.vlm && !x.vlm.skipped).length;
  const tokKf = seqMeta.tokens_per_kf || '—';
  const asyncStats = scene?.async_scheduler_stats || null;

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <div class="stage-eyebrow">Stage 03 · Asynchronous Slow Loop (≤ 1 VLM Call / Keyframe)</div>
        <h2 class="stage-title">Paired Two-Image SoM &amp; Structured VLM Enrichment</h2>
        <p class="stage-desc">Novel masks of a keyframe are batched into a single background qwen3.5-flash call on paired Raw RGB + Numbered SoM Overlay. Outputs normalize category labels, factor attributes, and propose spatial relations r̂_{kl} ∈ {sup, in, cnt} — strictly without editing existence e_i.</p>
      </div>
      <span class="badge occluded">Late-Bind Lock: No e_i Edit</span>
    </div>

    <div class="kpi-mini-grid">
      <div class="kpi-mini"><span>Fast-Loop Geometry</span><strong style="color:var(--state-fast)">${Number(fastMs).toFixed(1)} ms/f</strong></div>
      <div class="kpi-mini"><span>VLM Calls / Scene</span><strong style="color:var(--state-occluded)">${esc(vlmCalls)}</strong></div>
      <div class="kpi-mini"><span>Tokens / Keyframe</span><strong>${typeof tokKf === 'number' ? Math.round(tokKf).toLocaleString() : esc(tokKf)}</strong></div>
      <div class="kpi-mini"><span>Async Applied / Dropped</span><strong style="color:var(--state-present)">${asyncStats ? `${asyncStats.applied ?? 0} / ${asyncStats.droppedContexts ?? 0}` : '0 dropped'}</strong></div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Fast–Slow Dual-Lane Concurrency Waterfall</h4>
        <button class="vp-btn" id="s3-toggle-sync" type="button">Compare Synchronous VLM Stall</button>
      </div>
      <div class="chart-box" id="s3-gantt"></div>
      <p style="margin:6px 0 0;font-family:var(--mono);font-size:10px;color:var(--ice-muted)" id="s3-gantt-note"></p>
    </div>

    ${f ? `
      <div class="sub-card">
        <div class="sub-card-head">
          <h4>Paired Two-Image VLM Input (${esc(f.frame_id)})</h4>
          <select id="s3-kf-select" class="tl-btn" aria-label="Select VLM keyframe">
            ${frames.map((kf, i) => `<option value="${i}" ${i === kfIdx ? 'selected' : ''}>${esc(kf.frame_id)} · ${(kf.vlm?.entities || []).length} entities</option>`).join('')}
          </select>
        </div>
        <div class="media-pair">
          <div class="media-box">
            ${f.rgb ? `<img src="${esc(`${seqMeta.base_url}/${f.rgb}`)}" alt="Image 1: Raw RGB">` : '<div style="padding:36px;text-align:center;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Image 1 unavailable</div>'}
            <div class="media-cap"><span>Image 1 / 2 · Raw RGB</span><span>Context</span></div>
          </div>
          <div class="media-box">
            ${f.som ? `<img src="${esc(`${seqMeta.base_url}/${f.som}`)}" alt="Image 2: Numbered SoM overlay">` : (f.rgb ? `<img src="${esc(`${seqMeta.base_url}/${f.rgb}`)}" alt="Frame preview">` : '<div style="padding:36px;text-align:center;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Image 2 unavailable</div>')}
            <div class="media-cap"><span>Image 2 / 2 · Colored Numbered SoM</span><span>Grounded Masks</span></div>
          </div>
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-head">
          <h4>Structured VLM Output, Normalization &amp; Candidate Relations</h4>
          <span class="badge ${f.vlm?.skipped ? 'present' : 'occluded'}">${f.vlm?.skipped ? 'All Reused · 0 VLM Call' : `${(f.vlm?.entities || []).length} ENTITIES · ${(f.vlm?.relations || []).length} RELS`}</span>
        </div>
        ${f.vlm?.scene_description ? `<p style="margin:0 0 10px;font-size:13px;color:var(--ice-text);border-left:2px solid var(--state-occluded);padding-left:10px">${esc(f.vlm.scene_description)}</p>` : ''}
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Local ID</th><th>Raw → Normalized Class</th><th>Regions</th><th>Factored Attributes / Description</th></tr></thead>
            <tbody>
              ${(f.vlm?.entities || []).length ? f.vlm.entities.map((e) => `
                <tr>
                  <td>${esc(e.local_id)}</td>
                  <td><span style="color:var(--ice-muted)">${esc(e.raw_name || e.name)}</span> → <strong style="color:var(--ice)">${esc(e.name)}</strong></td>
                  <td>${esc((e.region_ids || []).join(', '))}</td>
                  <td style="font-family:var(--serif);font-size:12px">${esc(e.description || (e.attributes ? Object.entries(e.attributes).map(([k, v]) => `${k}:${v}`).join(' · ') : '—'))}</td>
                </tr>
              `).join('') : '<tr><td colspan="4" style="color:var(--ice-muted)">All masks reused from recent anchors or per-frame VLM payload archived in scene graph records.</td></tr>'}
            </tbody>
          </table>
        </div>
        ${(f.vlm?.relations || []).length ? `
          <div style="margin-top:10px">
            <div style="font-family:var(--mono);font-size:10px;color:var(--state-occluded);margin-bottom:4px;letter-spacing:.12em">CANDIDATE SPATIAL RELATIONS r̂_{kl} (PENDING GEOMETRIC VERIFICATION)</div>
            ${f.vlm.relations.map((r) => `
              <span class="badge occluded" style="margin:2px 4px 2px 0">${esc(r.subject)} → ${esc(r.predicate)} → ${esc(r.object)}</span>
            `).join('')}
          </div>
        ` : ''}
        <details style="margin-top:10px">
          <summary style="cursor:pointer;font-family:var(--mono);font-size:11px;color:var(--ice-mid)">Inspect raw cached VLM record JSON</summary>
          <pre class="json-view">${esc(JSON.stringify(f.vlm || { note: 'No VLM call needed for this frame' }, null, 2))}</pre>
        </details>
      </div>
    ` : '<div class="sub-card"><p style="font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Switch to Replica, ScanNet, or HM3DSem to inspect paired 2-image SoM VLM payloads.</p></div>'}
  `;

  function drawGantt() {
    const gantt = container.querySelector('#s3-gantt');
    const note = container.querySelector('#s3-gantt-note');
    const W = 700, H = compareSync ? 136 : 106;
    const timingSample = (timeline?.frames || []).slice(0, 12);
    const fastScale = 0.055; // px per ms in async mode, rescaled in sync mode
    let markup = `<svg viewBox="0 0 ${W} ${H}">`;
    markup += `<text x="8" y="22" fill="#8ceef3" font-family="Optima, 'Avenir Next', sans-serif" font-size="10" font-weight="700">Fast Loop (3D Geom)</text>`;
    markup += `<text x="8" y="64" fill="#c084fc" font-family="Optima, 'Avenir Next', sans-serif" font-size="10" font-weight="700">Slow Loop (Async VLM)</text>`;

    let tFast = 152;
    for (let i = 0; i < 10; i++) {
      const fMs = timingSample[i]?.fast_ms || fastMs;
      const bw = Math.max(14, Math.min(36, fMs * 0.14));
      markup += `<rect x="${tFast.toFixed(1)}" y="11" width="${bw.toFixed(1)}" height="16" fill="#0f3d47" stroke="#8ceef3" stroke-width="1"/>`;
      markup += `<text x="${(tFast + 3).toFixed(1)}" y="22" fill="#c9fafa" font-family="Optima, 'Avenir Next', sans-serif" font-size="8.5">F${i}</text>`;

      if (i % 2 === 0 && i < 8) {
        const vlmW = 115 + (i % 3) * 28;
        const vy = 48 + (i % 4 === 0 ? 0 : 20);
        markup += `<line x1="${(tFast + bw * 0.5).toFixed(1)}" y1="27" x2="${(tFast + bw * 0.5).toFixed(1)}" y2="${vy}" stroke="#c084fc" stroke-dasharray="2 2" stroke-opacity="0.6"/>`;
        markup += `<rect x="${(tFast + bw * 0.5).toFixed(1)}" y="${vy}" width="${vlmW}" height="15" fill="rgba(192,132,252,0.18)" stroke="#c084fc" stroke-width="1"/>`;
        markup += `<text x="${(tFast + bw * 0.5 + 5).toFixed(1)}" y="${vy + 11}" fill="#c084fc" font-family="Optima, 'Avenir Next', sans-serif" font-size="8.5">async VLM #${i / 2 + 1} → bind by sourceSig</text>`;
      }
      tFast += bw + 4;
    }

    if (compareSync) {
      markup += `<text x="8" y="114" fill="#ff3b54" font-family="Optima, 'Avenir Next', sans-serif" font-size="10" font-weight="700">Sync VLM (Ablated)</text>`;
      markup += `<rect x="152" y="102" width="18" height="16" fill="#0f3d47" stroke="#8ceef3"/>`;
      markup += `<rect x="172" y="102" width="240" height="16" fill="rgba(255,59,84,0.28)" stroke="#ff3b54" stroke-dasharray="4 3"/>`;
      markup += `<text x="180" y="113" fill="#ff3b54" font-family="Optima, 'Avenir Next', sans-serif" font-size="9">BLOCKED 5,044 ms (15× STALL · Table V)</text>`;
      markup += `<rect x="414" y="102" width="18" height="16" fill="#0f3d47" stroke="#8ceef3"/>`;
      markup += `<rect x="434" y="102" width="240" height="16" fill="rgba(255,59,84,0.28)" stroke="#ff3b54" stroke-dasharray="4 3"/>`;
      markup += `<text x="442" y="113" fill="#ff3b54" font-family="Optima, 'Avenir Next', sans-serif" font-size="9">BLOCKED 5,044 ms · DROPS REAL-TIME</text>`;
    }
    markup += `</svg>`;
    gantt.innerHTML = markup;
    note.textContent = compareSync
      ? 'Table V Ablation: Synchronous VLM stalls median blocking latency from 331 ms → 5,044 ms (15.2×) and lowers post-drain mIoU (12.42% → 10.32%).'
      : `Real-time fast loop runs uninterrupted (${Number(fastMs).toFixed(1)} ms/frame) while async VLM calls drain in background with zero dropped contexts.`;
  }

  container.querySelector('#s3-toggle-sync').onclick = (e) => {
    compareSync = !compareSync;
    e.currentTarget.classList.toggle('active', compareSync);
    drawGantt();
  };
  const sel = container.querySelector('#s3-kf-select');
  if (sel) {
    sel.onchange = () => {
      const target = frames[Number(sel.value)];
      if (target?.index !== undefined) actions.setFrameIndex(target.index);
      else actions.jumpToFrameId(target.frame_id);
    };
  }
  drawGantt();
}
