/**
 * Cosmopolitan 3.0 — Verified Ground-Truth Data Store
 * 100% aligned with EXPERIMENT_TRUTH.md & RSS Stage 1 Tables I–V.
 * Zero local paths, zero server IPs, strictly double-blind safe.
 */

export const SITE_CONFIG = {
  anonymousReviewMode: true,
  title: 'COSMOPOLITAN',
  subtitle: 'Online Text-Native, Revisable 3D Scene Graphs for Lifelong Mapping',
  venueLine: 'Anonymous Submission · Double-Blind Review',
  cameraReadyAuthors: 'Cosmopolitan Authors',
  dashboardUrl: './dashboard/',
};

export const HEADLINE_METRICS = [
  {
    id: 'fast-loop',
    value: '0.14–0.22 s/f',
    label: 'Fast-loop 3D update',
    detail: '0.14 s/f ScanNet · 0.19 s/f HM3DSem · 0.22 s/f Replica (beats DualMap 0.28 s/f); 0.85–1.16 s/f end-to-end.',
  },
  {
    id: 'stale-rate',
    value: '0.0%',
    label: 'Dynamic stale rate',
    detail: 'Zero stale returns on Khronos TESSE revisits (Office 76.9% Change F1, 5/9 Query SR vs. Append 80.0% stale).',
  },
  {
    id: 'query-memory',
    value: '7.40 MB',
    label: '8-scene HM3DSem query memory',
    detail: '~200× smaller than CLIP banks (1,493–1,638 MB); full 3D-sampled map 140.7 MB, SQLite history 223.7 MB/scene.',
  },
  {
    id: 'retrieval',
    value: '58.06% / 61.54%',
    label: 'HM3DSem-Walks Top-10',
    detail: 'More than doubles HOV-SG (31.48% / 28.00%); SQR main_192 reaches 39.58% Top-1 / 71.88% R@5 with visual lookup.',
  },
];

export const HYPOTHESES = [
  {
    id: 'H1',
    title: 'Revisable local inference',
    body: '2-hop local MAP with zero-VLM selective replay over cached observation history bounds routine updates (~3.5% of nodes across 50–200-node graphs) while eliminating stale ghosts and propagated errors missed by local overwrites.',
  },
  {
    id: 'H2',
    title: 'CLIP-free text-native memory',
    body: 'Exporting a hierarchical Building → Floor → Room → Object text directory directly from revised history cuts query memory to 7.40 MB across 8 HM3DSem scenes and enables on-demand 2×3 SoM RGB lookup without stored visual banks.',
  },
  {
    id: 'H3',
    title: 'Fast–slow decoupled perception',
    body: 'Decoupling 5–7 Hz TensorRT YOLOE geometry from asynchronous two-image SoM VLM enrichment with bidirectional cross-view reuse avoids 19.4× sync blocking (6,158 ms) and eliminates late-semantic conflicts.',
  },
];

export const MODULES = [
  {
    id: 'mod-1',
    step: '01 · Front end',
    title: 'Fast–slow decoupled perception',
    summary: 'Geometric frontier gating (I_geo + Laplacian sharpness) feeds prompt-free TensorRT FP16 YOLOE and bidirectional 3D–2D cross-view reuse; novel regions enter an asynchronous 2-image colored SoM queue (≤1 VLM call/KF).',
    highlights: [
      '0.14–0.22 s/f warm fast loop across ScanNet, HM3DSem, and Replica',
      '20.0% VLM call reduction from cross-view anchor reuse (+0.30 mIoU)',
      '19.4× faster median latency than synchronous VLM (6,158 ms, 2 failures)',
    ],
    stageLink: './dashboard/?stage=2',
  },
  {
    id: 'mod-2',
    step: '02 · Backend',
    title: 'Factorized 2-hop local MAP & hierarchy',
    summary: 'Viewpoint-grouped ray visibility (φ_vis) resists dwell-time bias; relation-guided Max-Sum belief propagation (ψ_rel, φ_assoc + ψ_pair) resolves existence and 1-to-1 associations inside a 2-hop Markov blanket, paired with decoupled identity links and EDT watershed rooms.',
    highlights: [
      '0.0% stale rate on TESSE Office (76.9% Change F1) & Apartment',
      '74.5% F1 / 1.33 ms p95 vs. 33.3% F1 uncoupled single-step baseline',
      '93.75% floor accuracy & 91.99% watershed room precision on HM3DSem',
    ],
    stageLink: './dashboard/?stage=4',
  },
  {
    id: 'mod-3',
    step: '03 · Memory',
    title: 'CLIP-free text-native lookup',
    summary: 'Revised observation history exports directly into a foldable Building → Floor → Room → Object directory linked to source RGB frame IDs. When text lacks fine appearance cues, LLM search fetches an on-demand 2×3 SoM contact sheet.',
    highlights: [
      '7.40 MB 8-scene query memory vs. 1,493–1,638 MB CLIP feature banks',
      '58.06% / 61.54% HM3DSem-Walks Top-10 (>2× HOV-SG without visual banks)',
      '39.58% Top-1 / 71.88% R@5 on HM3DSem-SQR (main_192) via 2×3 SoM lookup',
    ],
    stageLink: './dashboard/?stage=6',
  },
];

export const SEQUENCES = [
  {
    id: 'hm3d_00862',
    dataset: 'hm3d',
    datasetLabel: 'HM3DSem / SQR',
    scene: '00862-LT9Jq6dN3Ea',
    title: 'HM3DSem · 00862',
    statLine: '3 floors · 832 objects · 142 relations · SQR E1-0008',
    summary: 'Multi-floor residence showcasing Δz floor discovery, watershed room partitioning, and SQR E1-0008 where on-demand 2×3 SoM visual lookup corrects the stone bathtub selection to frame #524.',
    thumb: './data/sequences/hm3d_00862/thumb.webp',
    cloudUrl: './data/sequences/hm3d_00862/cloud.bin',
    sceneUrl: './data/sequences/hm3d_00862/scene.json',
    dashboardUrl: './dashboard/?dataset=hm3d&scene=hm3d_00862&stage=6',
    hasCloud: true,
  },
  {
    id: 'tesse_office',
    dataset: 'tesse',
    datasetLabel: 'TESSE Dynamic',
    scene: 'office',
    title: 'TESSE · Office',
    statLine: '8 changes · 4,346 events · 76.9% Change F1 · 0.0% stale',
    summary: 'Lifelong dynamic revisit benchmark: free-space ray visibility flips vacated desk O(361) from [P] to [A], eliminating Append’s 80.0% stale ghosts while inserting storage cabinet O(369) [P].',
    thumb: './data/assets/tesse_office_t2.png',
    cloudUrl: './data/sequences/tesse_office/cloud.bin',
    sceneUrl: './data/sequences/tesse_office/scene.json',
    dashboardUrl: './dashboard/?dataset=tesse&scene=tesse_office&stage=4',
    hasCloud: true,
  },
  {
    id: 'replica_room0',
    dataset: 'replica',
    datasetLabel: 'Replica',
    scene: 'room0',
    title: 'Replica · room0',
    statLine: '200 frames · 59 objects · 18 relations · 0.22 s/f fast loop',
    summary: 'Clean RGB-D living-room benchmark anchoring front-end ablations: prompt-free YOLOE segmentation, bidirectional cross-view anchor reuse, and dense physical support chains.',
    thumb: './data/sequences/replica_room0/thumb.webp',
    cloudUrl: './data/sequences/replica_room0/cloud.bin',
    sceneUrl: './data/sequences/replica_room0/scene.json',
    dashboardUrl: './dashboard/?dataset=replica&scene=replica_room0&stage=2',
    hasCloud: true,
  },
  {
    id: 'scannet_scene0050_00',
    dataset: 'scannet',
    datasetLabel: 'ScanNet',
    scene: 'scene0050_00',
    title: 'ScanNet · scene0050_00',
    statLine: '465 frames · 101 objects · 19 relations · 0.14 s/f fast loop',
    summary: 'Real-world cluttered RGB-D scan where text-native dossiers outperform same-geometry OpenCLIP ViT-H/14 fusion (+4.39 mIoU across ScanNet) and local rigid alignment refines noisy depth.',
    thumb: './data/sequences/scannet_scene0050_00/thumb.webp',
    cloudUrl: './data/sequences/scannet_scene0050_00/cloud.bin',
    sceneUrl: './data/sequences/scannet_scene0050_00/scene.json',
    dashboardUrl: './dashboard/?dataset=scannet&scene=scannet_scene0050_00&stage=3',
    hasCloud: true,
  },
  {
    id: 'hm3d_00824',
    dataset: 'hm3d',
    datasetLabel: 'HM3DSem / SQR',
    scene: '00824-Dd4bFSTQ8gi',
    title: 'HM3DSem · 00824',
    statLine: '226 frames · 12 rooms · 261 objects · Holdout building',
    summary: 'Holdout residence validating multi-room hierarchy partitioning and evidence-grounded safe abstention when queried visual attributes are unobserved in history.',
    thumb: './data/sequences/hm3d_00824/thumb.webp',
    cloudUrl: './data/sequences/hm3d_00824/cloud.bin',
    sceneUrl: './data/sequences/hm3d_00824/scene.json',
    dashboardUrl: './dashboard/?dataset=hm3d&scene=hm3d_00824&stage=6',
    hasCloud: true,
  },
  {
    id: 'tesse_apartment',
    dataset: 'tesse',
    datasetLabel: 'TESSE Dynamic',
    scene: 'apartment',
    title: 'TESSE · Apartment',
    statLine: '6 changes · 50.0% Change F1 · 100% precision · 0.0% stale',
    summary: 'Sparse apartment furniture edits highlighting conservative ray-evidence updates: zero false deletions under brief occlusion and 0.0% stale rate vs. 25.0% for Frozen and Append.',
    thumb: './data/sequences/tesse_apartment/thumb.webp',
    cloudUrl: './data/sequences/tesse_apartment/cloud.bin',
    sceneUrl: './data/sequences/tesse_apartment/scene.json',
    dashboardUrl: './dashboard/?dataset=tesse&scene=tesse_apartment&stage=4',
    hasCloud: true,
  },
  {
    id: 'replica_office0',
    dataset: 'replica',
    datasetLabel: 'Replica',
    scene: 'office0',
    title: 'Replica · office0',
    statLine: '200 frames · 68 objects · 11 relations · 74.8 KB text',
    summary: 'Structured workspace illustrating frontier-gated keyframe selection, tabletop relation chains, and compact text-native object dossiers.',
    thumb: './data/sequences/replica_office0/thumb.webp',
    cloudUrl: './data/sequences/replica_office0/cloud.bin',
    sceneUrl: './data/sequences/replica_office0/scene.json',
    dashboardUrl: './dashboard/?dataset=replica&scene=replica_office0&stage=1',
    hasCloud: true,
  },
  {
    id: 'scannet_scene0011_00',
    dataset: 'scannet',
    datasetLabel: 'ScanNet',
    scene: 'scene0011_00',
    title: 'ScanNet · scene0011_00',
    statLine: '238 frames · 4 rooms · 71 objects · 23 relations',
    summary: 'Multi-zone real indoor scan highlighting EDT watershed room boundaries, inter-room passage detection, and non-blocking async VLM queue draining.',
    thumb: './data/sequences/scannet_scene0011_00/thumb.webp',
    cloudUrl: './data/sequences/scannet_scene0011_00/cloud.bin',
    sceneUrl: './data/sequences/scannet_scene0011_00/scene.json',
    dashboardUrl: './dashboard/?dataset=scannet&scene=scannet_scene0011_00&stage=5',
    hasCloud: true,
  },
];

export const TESSE_CASE = {
  title: 'Zero stale ghosts under physical revisit',
  sceneLabel: 'Khronos TESSE Office · 8 ground-truth changes across 4,346 events',
  t1Img: './data/assets/tesse_office_t1.png',
  t2Img: './data/assets/tesse_office_t2.png',
  t1Label: 't1 · Initial visit: Office Desk O(361) observed [P]',
  t2Label: 't2 · Revisit: Desk removed, Storage Cabinet O(369) added',
  // Percentage boxes aligned to tesse.json qualitative_pair
  t1Box: { left: 52.8, top: 41.4, width: 39.6, height: 56.0, label: 'Office Desk O(361) [P]' },
  t2GhostBox: { left: 47.7, top: 40.7, width: 38.4, height: 52.7 },
  t2NewBox: { left: 42.0, top: 39.8, width: 19.9, height: 37.4, label: 'Storage Cabinet O(369) [P]' },
  ledgerEvents: [
    {
      id: 'desk-o361',
      title: 'Office Desk O(361)',
      transition: '[P] → [A] Retracted',
      focus: 'desk',
      trace: 'Viewpoint-grouped free-space rays pass cleanly through the vacated desk volume on revisit t2, overwhelming stale dwell-time evidence via φ_vis and flipping O(361) to [A] without overwriting raw history.',
    },
    {
      id: 'cabinet-o369',
      title: 'Storage Cabinet O(369)',
      transition: '∅ → [P] Inserted',
      focus: 'cabinet',
      trace: 'Newly intersecting cabinet surface observations instantiate O(369) inside the same room context and trigger pairwise exclusivity (ψ_pair) against co-located stale anchors.',
    },
    {
      id: 'blanket-replay',
      title: '2-Hop Markov Blanket Replay',
      transition: '0.10 s · 0 VLM calls',
      focus: 'all',
      trace: 'Belief propagation re-evaluates only O(361), O(369), and their 2-hop relational neighbors (~3.5% of graph nodes in 1.33 ms p95), re-exporting a conflict-free text dossier in 0.10 s with zero VLM recomputation.',
    },
  ],
  variants: {
    frozen: {
      name: 'Frozen (static map)',
      changeF1: '0.0%',
      querySR: '0 / 9',
      staleRate: '60.0%',
      delay: '—',
      deskStatus: 'Stale Ghost [P] — map frozen after t1',
      cabinetStatus: 'Missed — new cabinet ignored',
      ghostState: 'stale',
      cabinetVisible: false,
      summary: 'Freezing the map after the first visit leaves removed furniture active (60.0% stale rate) and misses every newly placed object.',
    },
    append: {
      name: 'Append (additive update)',
      changeF1: '22.2%',
      querySR: '1 / 9',
      staleRate: '80.0%',
      delay: '0.20 s',
      deskStatus: 'Stale Ghost [P] — uninvalidated history persists',
      cabinetStatus: 'Added [P] — overlaps vacated desk space',
      ghostState: 'stale',
      cabinetVisible: true,
      summary: 'Additive updates detect the new Storage Cabinet O(369), but never retract O(361), creating an 80.0% stale-ghost rate at the same location.',
    },
    ours: {
      name: 'Cosmopolitan (Ours)',
      changeF1: '76.9%',
      querySR: '5 / 9',
      staleRate: '0.0%',
      delay: '0.10 s',
      deskStatus: 'Retracted [P] → [A] via free-space ray visibility',
      cabinetStatus: 'Added [P] — clean non-destructive revision',
      ghostState: 'retracted',
      cabinetVisible: true,
      summary: 'Viewpoint-grouped free-space rays flip vacated Desk O(361) from [P] to [A] at 0.10 s latency while adding Cabinet O(369), achieving 0.0% stale rate.',
    },
  },
  dashboardUrl: './dashboard/?dataset=tesse&scene=tesse_office&stage=4',
};

export const SQR_CASE = {
  id: 'E1-0008',
  scene: 'HM3DSem · 00862-LT9Jq6dN3Ea',
  question: 'Find a white bathtub made of stone in the floor 2.',
  sourceFrame: 'frame #524',
  memoryComparison: {
    oursLabel: 'Cosmopolitan 8-scene HM3DSem text memory',
    oursMB: 7.40,
    hovsgLabel: 'HOV-SG visual CLIP bank',
    hovsgMB: 1493,
    cgLabel: 'ConceptGraphs visual CLIP bank',
    cgMB: 1638,
    note: 'Full 3D-sampled map occupies 140.7 MB; revisable SQLite observation history averages 223.7 MB/scene.',
  },
  directoryTree: [
    {
      id: 'bldg',
      label: 'building / 00862-LT9Jq6dN3Ea (3 floors · 9 watershed rooms · 832 objects · 0.93 MB text)',
      children: [
        {
          id: 'flr1',
          label: 'floor_1 / z = +3.31 m (1 room · 4 objects)',
          children: [{ id: 'f1r22', label: 'room_22 / upper landing' }],
        },
        {
          id: 'flr2',
          label: 'floor_2 / z = +0.05 m (4 rooms · 89 objects)',
          children: [
            { id: 'f2r5', label: 'room_5 / primary living zone (29 objects)' },
            { id: 'f2r7', label: 'room_7 / dining & gallery (36 objects)' },
          ],
        },
        {
          id: 'flr3',
          label: 'floor_3 (0-indexed floor 2) / z = −3.25 m (4 rooms · 113 objects)',
          expanded: true,
          children: [
            {
              id: 'bathA',
              label: 'room_3 / Bathroom A (candidate #1)',
              children: [
                {
                  id: 'cand1',
                  label: '(1) white built-in bathtub [object-c59896b] — Text-only false match',
                  status: 'wrong',
                },
              ],
            },
            {
              id: 'bathB',
              label: 'room_4 / Bathroom B (candidate #2)',
              children: [
                {
                  id: 'cand2',
                  label: '(2) white freestanding stone bathtub [object-bd33e1d] — frame #524',
                  status: 'match',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  tiles: [
    { idx: 1, src: './data/assets/som_tile_1.jpg', caption: '(1) Built-in tub · text pick', role: 'text' },
    { idx: 2, src: './data/assets/som_tile_2.jpg', caption: '(2) Stone tub · frame #524', role: 'visual' },
    { idx: 3, src: './data/assets/som_tile_3.jpg', caption: '(3) Vanity & sink', role: 'neutral' },
    { idx: 4, src: './data/assets/som_tile_4.jpg', caption: '(4) Shower alcove', role: 'neutral' },
    { idx: 5, src: './data/assets/som_tile_5.jpg', caption: '(5) Bath wall fixture', role: 'neutral' },
    { idx: 6, src: './data/assets/som_tile_6.jpg', caption: '(6) Adjacent corridor', role: 'neutral' },
  ],
  modes: {
    text: {
      name: 'Text only',
      picked: '(1) Built-in white bathtub',
      correct: false,
      detail: 'Folding the text directory finds two white bathtubs on floor 2. Because the compact dossier omits stone surface texture, text-only reasoning selects candidate (1).',
    },
    visual: {
      name: '+ Visual lookup (2×3 SoM)',
      picked: '(2) Freestanding stone bathtub (frame #524)',
      correct: true,
      detail: 'Triggered on demand via provenance links without storing CLIP embeddings: the 2×3 SoM sheet verifies stone material on candidate (2) and grounds the answer to frame #524.',
    },
  },
  dashboardUrl: './dashboard/?dataset=hm3d&scene=hm3d_00862&stage=6',
};

export const BENCHMARKS = {
  runtime: {
    id: 'runtime',
    tabLabel: 'Table III · Speed & Memory',
    caption: 'Mapping time (s/frame ↓) and 8-scene HM3DSem query memory (MB ↓) on RTX 4090.',
    headers: ['Method', 'Replica (s/f ↓)', 'ScanNet (s/f ↓)', 'Query Mem. (MB ↓)'],
    rows: [
      { cells: ['ConceptGraphs', '4.19', '6.30', '1,638'], ranks: [null, null, null, null] },
      { cells: ['HOV-SG', '42.01', '8.04', '1,493'], ranks: [null, null, null, 'second'] },
      { cells: ['DualMap† (object map, non-scene-graph)', '0.28', '—', '—'], ranks: [null, 'second', null, null] },
      { cells: ['Cosmopolitan (fast loop)', '0.22', '0.14', '—'], ranks: [null, 'first', 'first', null], highlight: true },
      { cells: ['Cosmopolitan (end-to-end w/ VLM)', '1.10', '0.85', '7.40'], ranks: [null, null, 'second', 'first'], highlight: true },
    ],
    footnote: 'HM3DSem runs at 0.19 s/frame fast loop and 1.16 s/frame end-to-end with zero dropped frames. Full 3D-sampled maps occupy 140.7 MB; SQLite history averages 223.7 MB/scene.',
  },
  dynamic: {
    id: 'dynamic',
    tabLabel: 'Table IV · TESSE Dynamic',
    caption: 'Lifelong scene maintenance on Khronos TESSE (ground-truth poses, identical open-vocab front end).',
    headers: ['Method', 'Apt. F1 (% ↑)', 'Apt. QSR (↑)', 'Apt. Stale (% ↓)', 'Apt. Delay (s ↓)', 'Off. F1 (% ↑)', 'Off. QSR (↑)', 'Off. Stale (% ↓)', 'Off. Delay (s ↓)'],
    rows: [
      { cells: ['Frozen (static map)', '0.0', '0/7', '25.0', '—', '0.0', '0/9', '60.0', '—'], ranks: [null, null, null, null, null, null, null, null, null] },
      { cells: ['Append (additive update)', '50.0', '2/7', '25.0', '0.00', '22.2', '1/9', '80.0', '0.20'], ranks: [null, 'first', 'first', null, 'first', null, null, null, null] },
      { cells: ['Cosmopolitan (Ours)', '50.0', '2/7', '0.0', '0.80', '76.9', '5/9', '0.0', '0.10'], ranks: [null, 'first', 'first', 'first', null, 'first', 'first', 'first', 'first'], highlight: true },
    ],
    footnote: 'Closed-set Khronos reports 64.6%/66.2% object-level F1 under a separate closed-set protocol without open-vocabulary queries. Append and Ours both achieve 100% update precision.',
  },
  retrieval: {
    id: 'retrieval',
    tabLabel: 'Table V · Retrieval',
    caption: 'Hierarchical language-grounded retrieval on HM3DSem (% ↑).',
    headers: ['Method', 'Walks Obj–Rm', 'Walks Obj–Rm–Flr', 'SQR Top-1', 'SQR R@5'],
    rows: [
      { cells: ['ConceptGraphs† (GT floors)', '29.26', '16.31', '17.25', '48.61'], ranks: [null, null, null, null, null] },
      { cells: ['HOV-SG', '31.48', '28.00', '25.00', '45.25'], ranks: [null, 'second', 'second', null, null] },
      { cells: ['INHerit-SG', '—', '—', '32.99', '62.27'], ranks: [null, null, null, null, null] },
      { cells: ['Cosmopolitan (Text only · 8-sc.)', '58.06', '61.54', '38.02', '71.35'], ranks: [null, 'first', 'first', 'second', 'second'], highlight: true },
      { cells: ['Cosmopolitan (+ Visual lookup · 8-sc.)', '—', '—', '39.58', '71.88'], ranks: [null, null, null, 'first', 'first'], highlight: true },
    ],
    footnote: 'Walks evaluated at Top-10 across all 8 scenes (279 Obj–Rm, 325 Obj–Rm–Flr); SQR evaluated on the 8-scene main_192 subset (192 queries). Prior SQR baselines use 36 scenes.',
  },
  mapping: {
    id: 'mapping',
    tabLabel: 'Table II · 3D Semantics',
    caption: 'Open-vocabulary 3D semantic segmentation (% ↑, HOV-SG protocol).',
    headers: ['Method (variant)', 'Rep. mIoU', 'Rep. fwIoU', 'Rep. mAcc', 'Scan. mIoU', 'Scan. fwIoU', 'Scan. mAcc'],
    rows: [
      { cells: ['ConceptGraphs (ViT-H/14)', '18', '23', '30', '16', '20', '28'], ranks: [null, null, null, null, null, null, null] },
      { cells: ['HOV-SG (ViT-H/14)', '23.1', '38.6', '30.4', '22.2', '30.3', '43.1'], ranks: [null, 'second', 'second', null, null, 'second', 'second'] },
      { cells: ['OGScene3D‡ (Gemma, 3DGS)', '30.16', '43.41', '42.11', '29.44', '36.34', '46.41'], ranks: [null, 'first', 'first', 'first', 'first', 'first', 'first'] },
      { cells: ['Cosmopolitan (ViT-H/14)', '22.87', '37.85', '38.97', '17.91', '20.35', '38.62'], ranks: [null, null, null, 'second', null, null, null], highlight: true },
      { cells: ['Cosmopolitan (CLIP-free)', '20.71', '37.64', '32.54', '22.30', '25.63', '36.89'], ranks: [null, null, null, null, 'second', null, null], highlight: true },
    ],
    footnote: 'Our two rows share identical geometry and backend, isolating 0.65/0.35 OpenCLIP ViT-H/14 fusion vs. CLIP-free text dossiers. On HM3DSem, text dossiers also improve 1,624-class object Top-5 from 25.00% to 27.26% and hit 93.75% floor accuracy.',
  },
  capability: {
    id: 'capability',
    tabLabel: 'Table I · Capabilities',
    caption: 'Qualitative comparison across open-vocabulary 3D scene graphs and online semantic maps.',
    headers: ['Method', 'OV', 'Onl.', 'CLIP-free', 'Rev.', 'Img.', 'Hier.'],
    rows: [
      { cells: ['Hydra', '×', '✓', '✓', '×', '×', '✓'], ranks: [] },
      { cells: ['ConceptGraphs', '✓', '×', '×', '×', '×', '×'], ranks: [] },
      { cells: ['HOV-SG', '✓', '×', '×', '×', '×', '✓'], ranks: [] },
      { cells: ['Khronos', '○', '✓', '○', '○', '×', '✓'], ranks: [] },
      { cells: ['DualMap† (object map)', '✓', '✓', '×', '○', '×', '×'], ranks: [] },
      { cells: ['SuperMap', '○', '✓', '✓', '○', '×', '×'], ranks: [] },
      { cells: ['DAAAM', '✓', '✓', '×', '○', '×', '✓'], ranks: [] },
      { cells: ['INHerit-SG', '✓', '✓', '✓', '×', '○', '✓'], ranks: [] },
      { cells: ['Cosmopolitan', '✓', '✓', '✓', '✓', '✓', '✓'], ranks: [], highlight: true },
    ],
    footnote: 'OV: prompt-free open-vocabulary · Onl.: online · CLIP-free: no CLIP bank · Rev.: non-destructive revision · Img.: on-demand lookup via revisable links · Hier.: hierarchy. ○: partial or predefined-prompt.',
  },
  ablations: {
    id: 'ablations',
    tabLabel: 'Sec. IV-C · Ablations',
    caption: 'Controlled front-end, local-alignment, and 2-hop MAP backend solver ablations.',
    headers: ['Ablation axis', 'Baseline / Variant', 'Cosmopolitan (Full)', 'Verified delta'],
    rows: [
      { cells: ['Sync vs. Async VLM', 'Sync VLM: 6,158 ms median (2 Replica fail)', 'Async 2-image SoM', '19.4× lower median block · +9.50 mIoU'], ranks: [null, null, 'first', 'first'], highlight: true },
      { cells: ['Cross-view anchor reuse', 'No reuse: +20% VLM calls', 'Bidirectional 3D–2D reuse', '−20.0% VLM calls · +0.30 mIoU (22.57 vs 22.27)'], ranks: [null, null, 'first', 'first'], highlight: true },
      { cells: ['Local rigid alignment', 'No alignment', 'Static-surface ICP align', '+2.62 mean mIoU (+3.91 Replica, +1.35 ScanNet)'], ranks: [null, null, 'first', 'first'], highlight: true },
      { cells: ['2-hop relational MAP (6 tests)', 'Uncoupled single-step: 33.3% F1 · 50.0% stale', 'Full relational solver (1.33 ms p95)', '74.5% F1 · 22.2% stale · 3.5% node retraction scope'], ranks: [null, null, 'first', 'first'], highlight: true },
    ],
    footnote: '2-hop truncation limits retractions across 50–200-node graphs to 3.5% of nodes with zero VLM recomputation.',
  },
};

export const ROADMAP = [
  {
    title: '3RScan / 3DSSG spatial triplets',
    detail: 'Planned evaluation of {sup, in, cnt} relation triplet Recall@K against Open3DSG.',
  },
  {
    title: 'Controlled revisits & local-overwrite baseline',
    detail: 'Compare Append and a visibility-matched local-overwrite baseline on brief-occlusion false deletions and replay depth/degree cost.',
  },
  {
    title: 'Full 36-scene HM3DSem-SQR (864 queries)',
    detail: 'Scale from the 8-scene 192-query subset to all 36 scenes with attribute-wise visual-lookup flip logs and multi-building provenance checks.',
  },
  {
    title: 'Unitree Go2 + Livox Mid-360S real-robot navigation',
    detail: 'Indoor/outdoor static and dynamic language-grounded navigation on Go2 with Mid-360S, RealSense D435i, and Jetson Orin.',
  },
];

export const BIBTEX = `@inproceedings{cosmopolitan2027,
  title     = {Cosmopolitan: Online Text-Native, Revisable 3D Scene Graphs for Lifelong Mapping},
  author    = {Anonymous Authors},
  booktitle = {Robotics: Science and Systems (RSS)},
  year      = {2027},
  note      = {Double-blind review submission}
}`;
