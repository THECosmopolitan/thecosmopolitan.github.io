import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import {
  BIBTEX,
  BENCHMARKS,
  HEADLINE_METRICS,
  MODULES,
  ROADMAP,
  SEQUENCES,
  SITE_CONFIG,
  SQR_CASE,
  TESSE_CASE,
} from './assets/truth-data.js';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

// 1. Core Asset, Workbench & Favicon Presence (Single Tilted Obsidian Cube v5)
for (const reqFile of [
  'index.html',
  'style.css',
  'script.js',
  'assets/truth-data.js',
  'assets/motion-engine.js',
  'assets/lusion-cursor.js',
  'dashboard/index.html',
  'dashboard/dashboard.css',
  'dashboard/app.js',
  'dashboard/viewport3d.js',
  'favicon-32.png',
  'favicon-256.png',
  'favicon.ico',
]) {
  assert.equal(fs.existsSync(path.join(rootDir, reqFile)), true, `Missing required file: ${reqFile}`);
}

// 2. HTML Contract, Obys Loader & Lusion Workbench Integrity
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
assert.equal(indexHtml.includes('curtain-compare') || indexHtml.includes('compare-clip'), false, 'TESSE curtain wipe must not appear in production homepage');
assert.equal(indexHtml.includes('./favicon-32.png') && indexHtml.includes('./favicon-256.png'), true, 'Production index.html must link obsidian cube favicons');
assert.equal(indexHtml.includes('nav-star') || indexHtml.includes('brand-icon'), false, 'Topbar wordmark must remain text-only with no icon');
const scriptJs = fs.readFileSync(path.join(rootDir, 'script.js'), 'utf8');
assert.equal(
  indexHtml.includes('id="obys-loader"') &&
  indexHtml.includes('id="obys-bg"') &&
  indexHtml.includes('id="obys-logo"') &&
  indexHtml.includes('id="obys-axes"') &&
  !indexHtml.includes('id="obys-scanline"') &&
  indexHtml.includes('class="hero-line"') &&
  indexHtml.includes('id="obys-prg"') &&
  !indexHtml.includes('obys-reel') &&
  !indexHtml.includes('obys-title') &&
  scriptJs.includes('./assets/lusion-cursor.js'),
  true,
  'Homepage must mount Cosmopolitan Cube-as-Bridge opening sequence and circular Lusion cursor'
);
assert.equal(indexHtml.includes('revision-lab') && indexHtml.includes('lookup-lab') && indexHtml.includes('filmstrip'), true, 'All Form B micro-labs must be present');

const dashboardHtml = fs.readFileSync(path.join(rootDir, 'dashboard/index.html'), 'utf8');
const dashboardJs = fs.readFileSync(path.join(rootDir, 'dashboard/app.js'), 'utf8');
assert.equal(dashboardHtml.includes('id="wb-loader"') && dashboardJs.includes('../assets/lusion-cursor.js'), true, 'Workbench must mount Lusion/Obys loader and shared Lusion cursor');
assert.equal(dashboardHtml.includes('stardust'), false, 'Workbench HTML must not reference legacy stardust cursor');
assert.equal(dashboardHtml.includes('id="stage-bar"') && dashboardHtml.includes('id="vp-frame"'), true, 'Workbench core stage bar and viewport frame must remain intact');
assert.equal(
  dashboardHtml.includes('id="rgb-frame"') &&
  dashboardHtml.includes('id="cmp-rgb-img"') &&
  dashboardHtml.includes('id="cmp-filmstrip"') &&
  dashboardHtml.includes('id="btn-compare-mode"'),
  true,
  'Workbench must include synchronized RGB <-> 3D Map comparison panel and toggle'
);

const cursorJs = fs.readFileSync(path.join(rootDir, 'assets/lusion-cursor.js'), 'utf8');
assert.equal(cursorJs.includes('DRAG 3D'), false, 'Circular Lusion cursor must not show DRAG 3D pill text');

// 3. Double-Blind Anonymity & Privacy Hygiene
assert.equal(SITE_CONFIG.anonymousReviewMode, true, 'anonymousReviewMode must default true');
assert.equal(BIBTEX.includes('Anonymous Authors'), true, 'BibTeX must stay anonymous');

const forbidden = /\b(?:10|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+\b|\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|\/data\d+\/[A-Za-z0-9._-]+|sk-[A-Za-z0-9]{12,}|[A-Z0-9_]+API_KEY/;
function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name === 'tools') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

for (const file of walkFiles(rootDir)) {
  if (/\.(html|css|js|mjs|json|svg)$/i.test(file) && path.basename(file) !== 'verify.mjs') {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(forbidden.test(text), false, `Forbidden private path/IP/secret found in ${path.relative(rootDir, file)}`);
  }
}

// 4. Verified Data Contract & Asset Existence
assert.equal(SEQUENCES.length, 8, 'Expected 8 showcased simulation sequences');
assert.equal(HEADLINE_METRICS.length, 4, 'Expected 4 headline KPI cells');
assert.equal(MODULES.length, 3, 'Expected 3 architecture module rows');
assert.equal(ROADMAP.length, 4, 'Expected 4 Stage-2 roadmap items');
assert.equal(TESSE_CASE.variants.ours.staleRate, '0.0%');
assert.equal(TESSE_CASE.variants.ours.changeF1, '76.9%');
assert.equal(TESSE_CASE.ledgerEvents.length, 3, 'Expected 3 interactive TESSE belief ledger events');
assert.equal(SQR_CASE.memoryComparison.oursMB, 7.4);
assert.equal(BENCHMARKS.runtime.rows.find((r) => r.cells[0].includes('end-to-end')).cells[3], '7.40');

for (const relMedia of [
  TESSE_CASE.t1Img,
  TESSE_CASE.t2Img,
  ...SQR_CASE.tiles.map((t) => t.src),
  ...SEQUENCES.flatMap((s) => [s.thumb, s.cloudUrl, s.sceneUrl]),
]) {
  const cleanRel = relMedia.replace(/^\.\//, '');
  assert.equal(fs.existsSync(path.join(rootDir, cleanRel)), true, `Missing referenced media/data file: ${cleanRel}`);
}

// 5. GitHub Pages Static Bundle Budget
const dataDir = path.join(rootDir, 'data');
if (fs.existsSync(dataDir)) {
  let totalBytes = 0;
  for (const f of walkFiles(dataDir)) {
    const sz = fs.statSync(f).size;
    totalBytes += sz;
    assert(sz < 10 * 1024 * 1024, `File exceeds 10 MB limit: ${path.relative(rootDir, f)}`);
  }
  assert(totalBytes <= 65 * 1024 * 1024, `Total data/ bundle exceeds 65 MB budget: ${(totalBytes / 1048576).toFixed(2)} MB`);
}

console.log('PASS: production favicons, Demo 1 + Form B layout contract, TESSE ledger, SQR 2x3 SoM, 8 sequences, anonymity hygiene, and data integrity.');
