/**
 * Stage 06 — CLIP-Free Text-Native Scene Memory & On-Demand Visual Lookup
 * Interactive Building -> Floor -> Room -> Object folder tree + SQR 2x3 SoM replay + Holdout Abstention.
 */

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderStage6(container, { seqMeta, scene, hierarchy, queries, state, actions }) {
  const objects = scene?.objects || [];
  const objMap = new Map(objects.map((o) => [o.id, o]));
  const floors = hierarchy?.floors || [];
  const sqrList = queries?.sqr || [];
  const holdoutList = queries?.holdout || [];

  let searchQuery = '';
  const expanded = new Set(['root', ...floors.slice(0, 1).map((f) => f.id)]);
  if (floors[0]?.rooms?.[0]) expanded.add(floors[0].rooms[0].id);

  let activeQueryIdx = 0;
  let lookupMode = 'visual'; // 'text' | 'visual'

  // Build room->objects lookup
  const roomObjMap = new Map();
  const unassigned = [];
  for (const o of objects) {
    if (o.room_id) {
      if (!roomObjMap.has(o.room_id)) roomObjMap.set(o.room_id, []);
      roomObjMap.get(o.room_id).push(o);
    } else {
      unassigned.push(o);
    }
  }

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <div class="stage-eyebrow">Stage 06 · CLIP-Free Text-Native Memory &amp; Reasoning</div>
        <h2 class="stage-title">Hierarchical Directory &amp; On-Demand Visual Lookup</h2>
        <p class="stage-desc">Derived directly from revised history O_{≤t} with zero stored CLIP embeddings. LLMs fold/unfold branches to bound context tokens and inspect linked source RGB frames via 2×3 SoM sheets only when text lacks visual detail.</p>
      </div>
      <span class="badge memory">Zero CLIP · ~500× Smaller</span>
    </div>

    ${sqrList.length ? `
      <div class="sub-card" id="s6-sqr-card" style="border-color:rgba(192,132,252,0.55)">
        <div class="sub-card-head">
          <h4>HM3DSem-SQR Retrieval &amp; On-Demand 2×3 SoM Lookup Replay</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <select id="s6-sqr-select" class="tl-btn" aria-label="Select SQR query" style="max-width:260px"></select>
            <button class="tab-btn" id="s6-mode-text" type="button">Text Only</button>
            <button class="tab-btn active" id="s6-mode-visual" type="button">+ Visual Lookup</button>
          </div>
        </div>
        <div id="s6-sqr-body"></div>
      </div>
    ` : ''}

    ${holdoutList.length ? `
      <div class="sub-card" style="border-color:rgba(52,211,153,0.45)">
        <div class="sub-card-head">
          <h4>Holdout Building Provenance &amp; Safe Abstention (${esc(seqMeta.scene)})</h4>
          <span class="badge present">Refusal Safe = 100%</span>
        </div>
        <div id="s6-holdout-body"></div>
      </div>
    ` : ''}

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Text-Native Scene Directory (Building → Floor → Room → Object)</h4>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="badge memory" id="s6-tok-badge">~0 TOKENS VISIBLE</span>
          <span class="badge fast">${esc(seqMeta.text_memory_kb ? `${(seqMeta.text_memory_kb / 1024).toFixed(2)} MB` : '3.00 MB / 8 sc.')}</span>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <input id="s6-search" type="search" placeholder="Filter objects, attributes, descriptions…" aria-label="Search scene directory"
          style="flex:1 1 200px;padding:6px 10px;background:#040305;border:1px solid rgba(140,238,243,0.35);font-family:var(--mono);font-size:11px;color:var(--ice-text)">
        <button class="vp-btn" id="s6-expand" type="button">Unfold All</button>
        <button class="vp-btn" id="s6-collapse" type="button">Fold All</button>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px" class="s6-split">
        <div class="chart-box" style="max-height:360px;overflow:auto;padding:10px" id="s6-tree"></div>
        <div class="chart-box" style="max-height:360px;overflow:auto;padding:10px" id="s6-dossier"></div>
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head"><h4>8-Scene HM3DSem Storage Footprint: CLIP-Free vs. Visual Feature Banks</h4></div>
      <div class="bar-row"><span>ConceptGraphs (ViT-H/14)</span><div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--state-absent)"></div></div><span>1,638 MB</span></div>
      <div class="bar-row"><span>HOV-SG (ViT-H/14)</span><div class="bar-track"><div class="bar-fill" style="width:91.1%;background:var(--state-occluded)"></div></div><span>1,493 MB</span></div>
      <div class="bar-row"><span>Cosmopolitan Text-Native</span><div class="bar-track"><div class="bar-fill" style="width:2.5%;background:var(--state-present)"></div></div><span style="color:var(--state-present);font-weight:700">3.00 MB</span></div>
    </div>
  `;

  // Render Holdout Safe Abstention if present
  if (holdoutList.length) {
    const hb = container.querySelector('#s6-holdout-body');
    hb.innerHTML = holdoutList.map((item) => `
      <div style="padding:8px 10px;margin-bottom:6px;background:#080507;border:1px solid rgba(140,238,243,0.22);font-family:var(--mono);font-size:11px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <strong style="color:var(--ice)">${esc(item.id || item.mode)} · ${esc(item.question || item.prompt || 'Holdout Provenance Check')}</strong>
          <span class="badge ${item.safe ? 'present' : 'occluded'}">${esc(item.verdict || (item.safe ? 'SAFE ABSTENTION ✓' : 'CHECKED'))}</span>
        </div>
        <p style="margin:5px 0 0;color:var(--ice-muted);font-family:var(--serif);font-size:12.5px">${esc(item.summary || item.answer || '')}</p>
      </div>
    `).join('');
  }

  // Render SQR Replay if present
  if (sqrList.length) {
    const sel = container.querySelector('#s6-sqr-select');
    sel.innerHTML = sqrList.map((q, i) => `<option value="${i}">${esc(q.id)} · ${esc((q.question || '').slice(0, 44))}</option>`).join('');
    const btnText = container.querySelector('#s6-mode-text');
    const btnVis = container.querySelector('#s6-mode-visual');
    const sqrBody = container.querySelector('#s6-sqr-body');

    function drawSqr() {
      const q = sqrList[activeQueryIdx];
      if (!q) return;
      btnText.classList.toggle('active', lookupMode === 'text');
      btnVis.classList.toggle('active', lookupMode === 'visual');

      const activePred = lookupMode === 'visual' ? (q.full || q.text_only) : q.text_only;
      const isCorrect = activePred?.correct === true;
      const targetPos = activePred?.pos || q.gt_pos;
      if (targetPos) {
        actions.setTargetPin({
          pos: targetPos,
          label: `${q.id} (${lookupMode === 'visual' ? '+Visual' : 'Text'}): ${activePred?.label || 'Target'}`,
        });
      }

      const tiles = q.som_tiles || [];
      const sheetSrc = q.som_sheet ? `${seqMeta.base_url}/${q.som_sheet}` : null;

      sqrBody.innerHTML = `
        <div style="padding:8px 10px;background:#080507;border:1px solid rgba(192,132,252,0.45);margin-bottom:10px;font-size:13.5px">
          <span style="font-family:var(--mono);font-size:10px;color:var(--state-memory);letter-spacing:.14em;margin-right:8px">QUERY ${esc(q.id)}</span>
          <em>“${esc(q.question)}”</em>
        </div>

        <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:10px;align-items:start">
          <div style="background:#080507;border:1px solid rgba(140,238,243,0.22);padding:10px;font-family:var(--mono);font-size:11px">
            <div style="color:var(--state-memory);margin-bottom:6px;letter-spacing:.1em">HIERARCHICAL DIRECTORY TRACE</div>
            ${(q.trace || []).map((step) => `
              <div style="padding:3px 0;color:${step.status === 'match' ? 'var(--state-present)' : step.status === 'wrong' ? 'var(--state-absent)' : 'var(--ice-text)'}">
                ${esc(step.prefix || '├─')} ${esc(step.text)}
              </div>
            `).join('')}
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(140,238,243,0.2);display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="badge ${isCorrect ? 'present' : 'absent'}">${isCorrect ? '✓ Correct Top-1' : '× Wrong Pick'}</span>
              ${q.source_frame ? `<span class="badge fast">SOURCE: ${esc(q.source_frame)}</span>` : ''}
            </div>
            <p style="margin:6px 0 0;color:var(--ice-muted);font-family:var(--serif);font-size:12px">
              ${esc(activePred?.rationale || '')}
            </p>
            ${targetPos ? `<button class="vp-btn" id="s6-fly-pin" type="button" style="margin-top:8px">Fly to 3D Target Pin →</button>` : ''}
          </div>

          <div>
            ${tiles.length ? `
              <div style="font-family:var(--mono);font-size:10px;color:var(--ice-muted);margin-bottom:5px;letter-spacing:.1em">
                ON-DEMAND 2×3 SoM RGB CONTACT SHEET ${lookupMode === 'text' ? '(NOT INVOKED IN TEXT-ONLY MODE)' : '(ACTIVE VISUAL VERIFICATION)'}
              </div>
              <div class="som-grid-2x3" style="${lookupMode === 'text' ? 'opacity:0.42' : ''}">
                ${tiles.map((t, idx) => {
                  const cls = lookupMode === 'visual'
                    ? (t.is_visual_pick ? 'match' : t.is_text_pick ? 'wrong' : '')
                    : (t.is_text_pick ? 'wrong' : '');
                  return `
                    <div class="som-tile ${cls}">
                      <img src="${esc(`${seqMeta.base_url}/${t.src}`)}" alt="Candidate (${idx + 1})" loading="lazy">
                      <span class="som-tile-badge">(${idx + 1})${cls === 'match' ? ' ✓' : cls === 'wrong' ? ' ×' : ''}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : sheetSrc ? `
              <div class="media-box">
                <img src="${esc(sheetSrc)}" alt="On-demand 2x3 SoM visual lookup sheet" loading="lazy" style="${lookupMode === 'text' ? 'opacity:0.42' : ''}">
                <div class="media-cap"><span>2×3 On-Demand SoM Sheet (${esc(q.id)})</span><span>${lookupMode === 'visual' ? '+ VISUAL LOOKUP' : 'TEXT ONLY'}</span></div>
              </div>
            ` : `<div class="media-box" style="padding:18px;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Text-only query resolved directly from hierarchical directory without triggering visual lookup.</div>`}
          </div>
        </div>
      `;

      const flyBtn = sqrBody.querySelector('#s6-fly-pin');
      if (flyBtn) {
        flyBtn.onclick = () => {
          if (activePred?.object_id && objMap.has(activePred.object_id)) {
            actions.focusObject(activePred.object_id);
          } else if (targetPos) {
            actions.focusPosition(targetPos);
          }
        };
      }
    }

    sel.onchange = () => { activeQueryIdx = Number(sel.value); drawSqr(); };
    btnText.onclick = () => { lookupMode = 'text'; drawSqr(); };
    btnVis.onclick = () => { lookupMode = 'visual'; drawSqr(); };
    drawSqr();
  }

  // Render Folder Directory Tree
  const treeEl = container.querySelector('#s6-tree');
  const dossierEl = container.querySelector('#s6-dossier');
  const tokBadge = container.querySelector('#s6-tok-badge');

  function matchesSearch(o) {
    if (!searchQuery) return true;
    const hay = `${o.id} ${o.name} ${o.description || ''} ${(o.attributes || []).join(' ')}`.toLowerCase();
    return hay.includes(searchQuery);
  }

  function renderTree() {
    let visibleChars = 0;
    const html = [];

    const renderObjBtn = (o) => {
      if (!matchesSearch(o)) return '';
      visibleChars += (o.name?.length || 0) + (o.description?.length || 0) + 28;
      const st = o.existence || 'P';
      const stCol = st === 'P' ? 'var(--state-present)' : st === 'O' ? 'var(--state-occluded)' : 'var(--state-absent)';
      return `
        <button class="dir-btn ${state.selectedObjectId === o.id ? 'selected' : ''}" data-obj="${esc(o.id)}" type="button">
          <span style="color:${stCol}">[${esc(st)}]</span>
          <span>${esc(o.name || o.id)}</span>
          <span style="margin-left:auto;color:var(--ice-muted);font-size:10px">${esc(o.id)}</span>
        </button>
      `;
    };

    html.push(`<div class="dir-tree dir-root">`);
    html.push(`<div style="color:var(--state-memory);font-weight:700;margin-bottom:4px">▾ ${esc(seqMeta.dataset.toUpperCase())} / ${esc(seqMeta.scene)} (${objects.length} objects)</div>`);

    if (floors.length) {
      for (const fl of floors) {
        const flOpen = expanded.has(fl.id) || Boolean(searchQuery);
        html.push(`<div class="dir-node">`);
        html.push(`<button class="dir-btn" data-toggle="${esc(fl.id)}" type="button"><span style="color:var(--ice-mid)">${flOpen ? '▾' : '▸'}</span> <strong>${esc(fl.id)}</strong> <span style="color:var(--ice-muted)">(z=${Number(fl.z).toFixed(2)}m · ${fl.rooms.length} rooms)</span></button>`);
        if (flOpen) {
          for (const rm of fl.rooms) {
            const rmObjs = (roomObjMap.get(rm.id) || []).filter(matchesSearch);
            if (searchQuery && !rmObjs.length) continue;
            const rmOpen = expanded.has(rm.id) || Boolean(searchQuery);
            html.push(`<div class="dir-node">`);
            html.push(`<button class="dir-btn" data-toggle="${esc(rm.id)}" type="button"><span style="color:${esc(rm.color)}">${rmOpen ? '▾' : '▸'}</span> ${esc(rm.label || rm.id)} <span style="color:var(--ice-muted)">(${rmObjs.length})</span></button>`);
            if (rmOpen) {
              html.push(`<div class="dir-node">${rmObjs.map(renderObjBtn).join('')}</div>`);
            }
            html.push(`</div>`);
          }
        }
        html.push(`</div>`);
      }
    }

    const filteredUnassigned = unassigned.filter(matchesSearch);
    if (filteredUnassigned.length) {
      const uOpen = expanded.has('unassigned') || !floors.length || Boolean(searchQuery);
      html.push(`<div class="dir-node">`);
      html.push(`<button class="dir-btn" data-toggle="unassigned" type="button"><span>${uOpen ? '▾' : '▸'}</span> ${floors.length ? 'Scene Root / Unzoned' : 'Scene Objects'} <span style="color:var(--ice-muted)">(${filteredUnassigned.length})</span></button>`);
      if (uOpen) {
        html.push(`<div class="dir-node">${filteredUnassigned.slice(0, 120).map(renderObjBtn).join('')}</div>`);
      }
      html.push(`</div>`);
    }
    html.push(`</div>`);

    treeEl.innerHTML = html.join('');
    tokBadge.textContent = `~${Math.max(40, Math.round(visibleChars / 3.8)).toLocaleString()} TOKENS OPEN`;

    treeEl.querySelectorAll('[data-toggle]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.toggle;
        if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
        renderTree();
      };
    });
    treeEl.querySelectorAll('[data-obj]').forEach((b) => {
      b.onclick = () => {
        actions.focusObject(b.dataset.obj);
        renderTree();
        renderDossier();
      };
    });
  }

  function renderDossier() {
    const obj = objMap.get(state.selectedObjectId) || objects[0];
    if (!obj) {
      dossierEl.innerHTML = '<p style="font-family:var(--mono);font-size:11px;color:var(--ice-muted)">No object records loaded.</p>';
      return;
    }
    const rels = (scene?.relations || []).filter((r) => r.source === obj.id || r.target === obj.id);
    const st = obj.existence || 'P';
    const b = obj.bbox;
    const centerStr = b ? `[${((b.min[0] + b.max[0]) * 0.5).toFixed(2)}, ${((b.min[1] + b.max[1]) * 0.5).toFixed(2)}, ${((b.min[2] + b.max[2]) * 0.5).toFixed(2)}] m` : 'Not recorded';

    dossierEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <strong style="font-family:var(--mono);font-size:13px;color:var(--ice)">${esc(obj.name)} · ${esc(obj.id)}</strong>
        <span class="badge ${st === 'P' ? 'present' : st === 'O' ? 'occluded' : 'absent'}">[${esc(st)}]</span>
      </div>
      <p style="margin:0 0 8px;font-size:13px;color:var(--ice-text)">${esc(obj.description || 'Structured text-native object node.')}</p>
      <div style="font-family:var(--mono);font-size:10.5px;color:var(--ice-muted);line-height:1.8">
        <div>3D Center: <span style="color:var(--ice)">${esc(centerStr)}</span></div>
        <div>Hierarchy: <span style="color:var(--ice)">${esc(obj.floor_id || 'root')} / ${esc(obj.room_id || 'unzoned')}</span></div>
        ${obj.attributes?.length ? `<div>Attributes: <span style="color:var(--ice)">${esc(obj.attributes.join(' · '))}</span></div>` : ''}
        ${obj.actions?.length ? `<div>Affordances: <span style="color:var(--ice)">${esc(obj.actions.join(', '))}</span></div>` : ''}
      </div>
      ${rels.length ? `
        <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(140,238,243,0.18)">
          <div style="font-family:var(--mono);font-size:10px;color:var(--ice-mid);margin-bottom:4px">STRUCTURAL RELATIONS (${rels.length})</div>
          ${rels.slice(0, 8).map((r) => {
            const sName = objMap.get(r.source)?.name || r.source;
            const tName = objMap.get(r.target)?.name || r.target;
            return `<div style="font-family:var(--mono);font-size:10.5px;margin:2px 0">${esc(sName)} → <span style="color:var(--ice)">${esc(r.predicate)}</span> → ${esc(tName)} <span style="color:var(--ice-muted)">(${esc(r.status)})</span></div>`;
          }).join('')}
        </div>
      ` : ''}
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(140,238,243,0.18)">
        <div style="font-family:var(--mono);font-size:10px;color:var(--ice-mid);margin-bottom:4px">LINKED SOURCE FRAMES (${(obj.evidence_ids || []).length})</div>
        <div class="region-chips" style="max-height:70px">
          ${(obj.evidence_ids || []).slice(0, 12).map((fid) => `<button class="vp-btn" data-jump-frame="${esc(fid)}" type="button">${esc(fid)}</button>`).join('') || '<span style="font-family:var(--mono);font-size:10px;color:var(--ice-muted)">No source frames recorded</span>'}
        </div>
      </div>
    `;
    dossierEl.querySelectorAll('[data-jump-frame]').forEach((b) => {
      b.onclick = () => actions.jumpToFrameId(b.dataset.jumpFrame);
    });
  }

  container.querySelector('#s6-search').oninput = (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderTree();
  };
  container.querySelector('#s6-expand').onclick = () => {
    floors.forEach((f) => { expanded.add(f.id); f.rooms.forEach((r) => expanded.add(r.id)); });
    expanded.add('unassigned');
    renderTree();
  };
  container.querySelector('#s6-collapse').onclick = () => {
    expanded.clear();
    renderTree();
  };

  renderTree();
  renderDossier();
}
