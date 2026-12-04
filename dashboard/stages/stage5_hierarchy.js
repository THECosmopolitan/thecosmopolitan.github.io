/**
 * Stage 05 — Online Spatial Hierarchy (H_t): Multi-Floor & Watershed Rooms
 * Metric 2D SVG floorplan synchronized with the 3D WebGL viewport.
 */

function esc(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}

function runsToPath(runs) {
  if (!runs || !runs.length) return '';
  const parts = new Array(runs.length);
  for (let i = 0; i < runs.length; i++) {
    const [x0, y0, x1, y1] = runs[i];
    parts[i] = `M${x0.toFixed(2)},${(-y1).toFixed(2)}h${(x1 - x0).toFixed(2)}v${(y1 - y0).toFixed(2)}h${(x0 - x1).toFixed(2)}Z`;
  }
  return parts.join('');
}

export function renderStage5(container, { seqMeta, hierarchy, scene, state, actions }) {
  const floors = hierarchy?.floors || [];
  if (!floors.length) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <div class="stage-eyebrow">Stage 05 · Online Spatial Hierarchy H_t</div>
          <h2 class="stage-title">Floors, Watershed Rooms &amp; Doorways</h2>
          <p class="stage-desc">This dynamic benchmark sequence does not archive 2D watershed floor grids (TESSE focuses on 3D object belief revision). Switch to Replica, ScanNet, or HM3DSem (e.g., 3-floor 00862) to inspect multi-floor watershed partitioning.</p>
        </div>
      </div>
    `;
    return;
  }

  let currentFloorId = state.selectedFloorId && floors.some((f) => f.id === state.selectedFloorId)
    ? state.selectedFloorId
    : floors[0].id;
  let showDoorways = true;
  let showConnections = true;

  const objMap = new Map((scene?.objects || []).map((o) => [o.id, o]));

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <div class="stage-eyebrow">Stage 05 · Online Spatial Hierarchy H_t</div>
        <h2 class="stage-title">Multi-Floor &amp; Watershed Room Partitioning</h2>
        <p class="stage-desc">Floors partition from sustained sensor-height changes (Δz); per-floor 2D occupancy grids segment rooms via Euclidean distance-transform (EDT) watershed bounded by 3D-verified doorways.</p>
      </div>
      <span class="badge fast">${floors.length} FLOOR${floors.length > 1 ? 'S' : ''} · ${floors.reduce((s, f) => s + (f.rooms?.length || 0), 0)} ROOMS</span>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4>Floor Selector &amp; Plan Overlays</h4>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <div class="sub-tabs" id="s5-floors" style="margin:0"></div>
          <label class="vp-chk"><input type="checkbox" id="s5-doors" checked>Doorways</label>
          <label class="vp-chk"><input type="checkbox" id="s5-conns" checked>Connections</label>
          <button class="vp-btn" id="s5-all-rooms" type="button">All Rooms</button>
        </div>
      </div>
      <div class="chart-box" id="s5-plan-wrap" style="min-height:300px;position:relative" data-no-stardust="true">
        <svg id="s5-svg" style="height:310px;cursor:grab"></svg>
        <div style="position:absolute;left:10px;bottom:8px;font-family:var(--mono);font-size:10px;color:var(--ice-muted);background:rgba(8,5,7,0.85);padding:3px 7px;border:1px solid rgba(140,238,243,0.22)">
          ↑ +Y · → +X (METRIC) · CLICK ROOM TO ISOLATE IN 3D
        </div>
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <h4 id="s5-rooms-title">Rooms on Floor</h4>
        <span class="badge" id="s5-floor-meta">—</span>
      </div>
      <div id="s5-room-list" class="region-chips" style="max-height:170px"></div>
      <div id="s5-room-detail" style="margin-top:10px"></div>
    </div>
  `;

  const floorTabs = container.querySelector('#s5-floors');
  const svg = container.querySelector('#s5-svg');
  const roomList = container.querySelector('#s5-room-list');
  const roomDetail = container.querySelector('#s5-room-detail');

  function renderFloor() {
    const fl = floors.find((f) => f.id === currentFloorId) || floors[0];
    floorTabs.innerHTML = floors.map((f) => `
      <button class="tab-btn ${f.id === fl.id ? 'active' : ''}" data-fl="${esc(f.id)}" type="button">
        ${esc(f.id)} (${Number(f.z).toFixed(2)} m)
      </button>
    `).join('');
    floorTabs.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        currentFloorId = b.dataset.fl;
        actions.selectFloor(currentFloorId);
        renderFloor();
      };
    });

    container.querySelector('#s5-rooms-title').textContent = `${fl.id} · ${fl.rooms.length} Watershed Rooms`;
    container.querySelector('#s5-floor-meta').textContent = `z = ${Number(fl.z).toFixed(2)} m · res ${fl.resolution || 0.1} m · ${fl.doorways?.length || 0} doors`;

    const [x0, y0, x1, y1] = fl.bounds || [-5, -5, 5, 5];
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    const pad = Math.max(w, h) * 0.08;
    const vb = [x0 - pad, -y1 - pad, w + 2 * pad, h + 2 * pad];
    svg.setAttribute('viewBox', vb.join(' '));

    const freePath = runsToPath(fl.free_runs);
    const occPath = runsToPath(fl.occupied_runs);
    const roomAnchor = new Map(fl.rooms.map((r) => [r.id, r.anchor]));
    const seedR = Math.max(w, h) * 0.012;
    const fontSize = Math.max(w, h) * 0.028;

    let markup = `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#080507"/>`;
    if (freePath) markup += `<path d="${freePath}" fill="rgba(140,238,243,0.07)"/>`;

    for (const rm of fl.rooms) {
      const isSel = state.selectedRoomId === rm.id;
      const dim = state.selectedRoomId && !isSel;
      const rp = runsToPath(rm.runs);
      markup += `
        <g data-room="${esc(rm.id)}" style="cursor:pointer;opacity:${dim ? 0.25 : 1}">
          ${rp ? `<path d="${rp}" fill="${esc(rm.color)}" fill-opacity="${isSel ? 0.55 : 0.34}" stroke="${esc(rm.color)}" stroke-width="${isSel ? seedR * 0.7 : seedR * 0.3}"/>` : ''}
        </g>
      `;
    }

    if (occPath) markup += `<path d="${occPath}" fill="#2b1920" stroke="rgba(201,250,250,0.22)" stroke-width="${seedR * 0.16}" pointer-events="none"/>`;

    // Connections
    if (showConnections && fl.connections?.length) {
      for (const c of fl.connections) {
        const a = roomAnchor.get(c.a), b = roomAnchor.get(c.b);
        if (!a || !b) continue;
        markup += `<line x1="${a[0]}" y1="${-a[1]}" x2="${b[0]}" y2="${-b[1]}" stroke="#8ceef3" stroke-opacity="0.55" stroke-width="${seedR * 0.45}" stroke-dasharray="${seedR} ${seedR * 0.7}" pointer-events="none"/>`;
      }
    }

    // Doorways
    if (showDoorways && fl.doorways?.length) {
      for (const d of fl.doorways) {
        if (!d.segment || d.segment.length < 2 || d.status === 'rejected') continue;
        const [a, b] = d.segment;
        const col = d.status === 'confirmed' ? '#c084fc' : '#ff3b54';
        markup += `<line x1="${a[0]}" y1="${-a[1]}" x2="${b[0]}" y2="${-b[1]}" stroke="${col}" stroke-width="${seedR * 0.9}" ${d.status === 'confirmed' ? '' : `stroke-dasharray="${seedR} ${seedR * 0.6}"`}/>`;
      }
    }

    // EDT Seeds & Labels
    for (const rm of fl.rooms) {
      if (!rm.anchor) continue;
      const [ax, ay] = rm.anchor;
      const isSel = state.selectedRoomId === rm.id;
      const shortLbl = rm.label || rm.id.replace(/^floor_\d+_/, '');
      markup += `
        <g data-room="${esc(rm.id)}" style="cursor:pointer">
          <polygon points="${ax},${-ay - seedR} ${ax + seedR},${-ay} ${ax},${-ay + seedR} ${ax - seedR},${-ay}" fill="${isSel ? '#ffffff' : '#c9fafa'}" stroke="#080507" stroke-width="${seedR * 0.25}"/>
          <text x="${ax}" y="${-ay - seedR * 1.4}" text-anchor="middle" fill="#e6fefe" font-family="Optima, 'Avenir Next', sans-serif" font-size="${fontSize.toFixed(3)}" font-weight="700" paint-order="stroke" stroke="#080507" stroke-width="${(fontSize * 0.25).toFixed(3)}">${esc(shortLbl)}</text>
        </g>
      `;
    }

    svg.innerHTML = markup;
    svg.querySelectorAll('[data-room]').forEach((g) => {
      g.addEventListener('click', () => {
        const rid = g.dataset.room;
        actions.selectRoom(state.selectedRoomId === rid ? null : rid);
        renderFloor();
      });
    });

    // Room chips
    roomList.innerHTML = fl.rooms.map((rm) => `
      <button class="region-chip ${state.selectedRoomId === rm.id ? 'active' : ''}" data-room="${esc(rm.id)}" type="button" style="border-left:3px solid ${esc(rm.color)}">
        <span>${esc(rm.label || rm.id)}</span>
        <span style="color:var(--ice-muted)">${Number(rm.area_m2 || 0).toFixed(1)}m² · ${(rm.object_ids || []).length} obj</span>
      </button>
    `).join('');
    roomList.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const rid = b.dataset.room;
        actions.selectRoom(state.selectedRoomId === rid ? null : rid);
        renderFloor();
      };
    });

    // Selected room details
    const selRoom = fl.rooms.find((r) => r.id === state.selectedRoomId);
    if (selRoom) {
      const objs = (selRoom.object_ids || []).map((id) => objMap.get(id)).filter(Boolean);
      roomDetail.innerHTML = `
        <div class="sub-card" style="margin:0;border-color:${esc(selRoom.color)}">
          <div class="sub-card-head">
            <h4>${esc(selRoom.label || selRoom.id)} (${esc(selRoom.id)})</h4>
            <span class="badge fast">${Number(selRoom.area_m2 || 0).toFixed(2)} m² · ${objs.length} OBJECTS</span>
          </div>
          ${selRoom.summary ? `<p style="margin:0 0 8px;font-size:12.5px;color:var(--ice-text);border-left:2px solid ${esc(selRoom.color)};padding-left:8px">${esc(selRoom.summary)}</p>` : ''}
          <div class="region-chips" style="max-height:140px">
            ${objs.length ? objs.map((o) => `
              <button class="region-chip ${state.selectedObjectId === o.id ? 'active' : ''}" data-oid="${esc(o.id)}" type="button">
                <span>${esc(o.name)}</span>
                <span style="color:var(--ice-muted)">${esc(o.id)}</span>
              </button>
            `).join('') : '<span style="font-family:var(--mono);font-size:11px;color:var(--ice-muted)">No objects assigned to this watershed region.</span>'}
          </div>
        </div>
      `;
      roomDetail.querySelectorAll('[data-oid]').forEach((b) => {
        b.onclick = () => actions.focusObject(b.dataset.oid);
      });
    } else {
      roomDetail.innerHTML = `<p style="margin:0;font-family:var(--mono);font-size:11px;color:var(--ice-muted)">Click any watershed polygon or room pill above to isolate its 3D bounding boxes and assigned objects.</p>`;
    }
  }

  container.querySelector('#s5-doors').onchange = (e) => { showDoorways = e.target.checked; renderFloor(); };
  container.querySelector('#s5-conns').onchange = (e) => { showConnections = e.target.checked; renderFloor(); };
  container.querySelector('#s5-all-rooms').onclick = () => { actions.selectRoom(null); actions.selectFloor(null); renderFloor(); };

  renderFloor();
}
