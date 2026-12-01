// UI glue: parameter form, tabs, exports, persistence. The 3D viewer is loaded lazily so the
// cut list and drawings keep working even if three.js (CDN) or WebGL is unavailable.
import {
  GROUPS, PARAMS, defaults, sanitize, compute, bom, checks, fmt,
  toMarkdown, toCSV, summaryLines, setupLines,
} from './model.js';
import {
  jointDetail, dovetailDrawing, sectionDrawing, topDrawing, feltTemplate, routerDrawing, routerTemplateSVG,
} from './drawings.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const STORE = 'bg-board:params:v1';

let params = loadInitial();
let current = null;
let viewer = null;

// ------------------------------------------------------------ persistence

function loadInitial() {
  const hash = location.hash.slice(1);
  if (hash) return sanitize({ ...defaults(), ...Object.fromEntries(new URLSearchParams(hash)) });
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) return sanitize({ ...defaults(), ...saved });
  } catch { /* storage unavailable */ }
  return defaults();
}

function persist() {
  try { localStorage.setItem(STORE, JSON.stringify(params)); } catch { /* ignore */ }
  const d = defaults(), diff = {};
  for (const k of Object.keys(params)) if (params[k] !== d[k]) diff[k] = params[k];
  const qs = new URLSearchParams(diff).toString();
  history.replaceState(null, '', qs ? `#${qs}` : location.pathname + location.search);
}

// ------------------------------------------------------------ parameter form

function buildForm() {
  const host = $('#params');
  host.innerHTML = '';
  for (const grp of GROUPS) {
    const det = document.createElement('details');
    det.open = true;
    det.innerHTML = `<summary>${esc(grp.title)}</summary>`;
    const body = document.createElement('div');
    body.className = 'grp';
    for (const d of PARAMS.filter((q) => q.group === grp.id)) body.appendChild(paramRow(d));
    det.appendChild(body);
    host.appendChild(det);
  }
  syncForm();
}

function paramRow(d) {
  const row = document.createElement('div');
  row.className = 'prow';
  const id = `p_${d.key}`;
  const help = d.help ? `<small class="help">${esc(d.help)}</small>` : '';
  if (d.type === 'select') {
    row.innerHTML = `<label for="${id}">${esc(d.label)}</label>
      <select id="${id}">${d.options.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>${help}`;
    $('select', row).addEventListener('change', (e) => set(d.key, e.target.value));
  } else if (d.type === 'color') {
    row.classList.add('prow-color');
    row.innerHTML = `<label for="${id}">${esc(d.label)}</label><input type="color" id="${id}">`;
    $('input', row).addEventListener('input', (e) => set(d.key, e.target.value));
  } else {
    row.innerHTML = `<label for="${id}">${esc(d.label)}</label>
      <div class="pctl">
        <input type="range" min="${d.min}" max="${d.max}" step="${d.step}" aria-label="${esc(d.label)}">
        <input type="number" id="${id}" min="${d.min}" max="${d.max}" step="${d.step}">
        <span class="unit">${esc(d.unit)}</span>
      </div>${help}`;
    const [range, numIn] = $$('input', row);
    range.addEventListener('input', () => { numIn.value = range.value; set(d.key, Number(range.value)); });
    numIn.addEventListener('input', () => {
      const v = Number(numIn.value);
      if (numIn.value !== '' && Number.isFinite(v) && v >= d.min && v <= d.max) { range.value = v; set(d.key, v); }
    });
    numIn.addEventListener('change', () => { syncForm(); });
  }
  row.dataset.key = d.key;
  return row;
}

function syncForm() {
  for (const d of PARAMS) {
    const row = $(`.prow[data-key="${d.key}"]`);
    if (!row) continue;
    for (const el of $$('input, select', row)) el.value = params[d.key];
  }
  syncVisibility();
}

/** Hide parameters that don't apply to the current choices (e.g. the wall latch for the grooves). */
function syncVisibility() {
  for (const d of PARAMS) {
    const row = d.when && $(`.prow[data-key="${d.key}"]`);
    if (row) row.hidden = !d.when(params);
  }
  for (const det of $$('#params details')) det.hidden = $$('.prow', det).every((r) => r.hidden);
}

function set(key, value) {
  params = sanitize({ ...params, [key]: value });
  scheduleUpdate();
}

let raf = 0;
function scheduleUpdate() {
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); });
}

// ------------------------------------------------------------ rendering

function update() {
  const D = compute(params), B = bom(D), C = checks(D);
  current = { D, B, C };
  viewer?.setModel(D);
  renderHeader(D, B, C);
  renderSummary(D, B, C);
  renderBom(D, B);
  renderDrawings(D);
  renderNotes(D, B);
  syncVisibility();
  persist();
}

function renderHeader(D, B, C) {
  const errs = C.filter((c) => c.level === 'error').length, warns = C.filter((c) => c.level === 'warn').length;
  const status = errs ? `<span class="pill err">${errs} error${errs > 1 ? 's' : ''}</span>`
    : warns ? `<span class="pill warn">${warns} warning${warns > 1 ? 's' : ''}</span>` : '<span class="pill ok">all checks ok</span>';
  $('#keyDims').innerHTML = `<span><b>Open</b> ${fmt(2 * D.W)} × ${fmt(D.L)} × ${fmt(D.H)}</span>
    <span><b>Closed</b> ${fmt(D.W)} × ${fmt(D.L)} × ${fmt(2 * D.H)} mm</span>
    <span>≈ ${fmt(B.mass.box, 1)} kg</span>${status}`;
}

const kvTable = (rows) => `<table class="kv">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
const ICON = { error: '✕', warn: '!', info: 'i', ok: '✓' };

function renderSummary(D, B, C) {
  const p = D.p;
  $('#tab-summary').innerHTML = `
    <section class="card"><h3>Checks</h3><ul class="checks">${C.map((c) => `<li class="${c.level}"><span class="ic">${ICON[c.level]}</span>
      <div><b>${esc(c.title)}</b>${c.detail ? `<br><small>${esc(c.detail)}</small>` : ''}</div></li>`).join('')}</ul></section>
    <section class="card"><h3>Key dimensions <small class="muted">mm</small></h3>${kvTable(summaryLines(D, B))}</section>
    <section class="card"><h3>Saw, ${D.rt ? 'router &amp; ' : ''}drill setup</h3>${kvTable(setupLines(D))}</section>
    <section class="card muted-card"><h3>How the depth is derived</h3>
      <p>Stack: ${p.stackCount} × ${fmt(p.checkerT)} + ${fmt(p.stackClear)} clearance = ${fmt(D.stackH)} mm,
      ${p.stackMode === 'closed' ? 'shared by both halves when closed' : 'in each half'} → felt to rim ${fmt(D.playDepth)} mm.
      Wall height h = ${fmt(D.playDepth)} + felt ${fmt(p.feltT)} + ${D.joint.type === 'latches' ? 'k' : '2k'} ${fmt(D.joint.zone)} = ${fmt(D.h)} mm.
      Half height H = r2 ${fmt(D.r2)} + h = ${fmt(D.H)} mm.</p>
      <p>"5 checkers on top of each other" is read as a stack that must fit inside the <i>closed</i> box.
      If you meant each open half, switch <i>Depth &amp; felt → That stack must fit…</i>. Checkers per point (in a row) is a separate setting.</p>
    </section>`;
}

function table(head, rows, cls = '') {
  return `<div class="tbl-wrap"><table class="tbl ${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function renderBom(D, B) {
  $('#tab-bom').innerHTML = `
    <section class="card"><h3>Wood parts <small class="muted">both halves · L × W × T in mm</small></h3>
      ${table(['#', 'Part', 'Qty', 'L', 'W', 'T', 'Notes'], B.parts.map((r, i) => [i + 1, `<b>${esc(r.part)}</b><br><small class="muted">${esc(r.material)}</small>`, r.qty, fmt(r.l), fmt(r.w), fmt(r.t), `<small>${esc(r.notes)}</small>`]), 'num')}
    </section>
    <section class="card"><h3>Felt &amp; points <small class="muted">${fmt(D.p.feltT)} mm</small></h3>
      ${table(['Part', 'Qty', 'L / height', 'W / base', 'Notes'], B.felt.map((r) => [esc(r.part), r.qty, fmt(r.l), fmt(r.w), `<small>${esc(r.notes)}</small>`]), 'num')}
    </section>
    <section class="card"><h3>Hardware &amp; accessories</h3>
      ${table(['Item', 'Qty', 'Notes'], B.hardware.map((r) => [esc(r.item), r.qty, `<small>${esc(r.notes)}</small>`]))}
    </section>
    <section class="card"><h3>Stock to buy <small class="muted">+${fmt(D.p.waste, 0)} % waste</small></h3>
      ${table(['Item', 'Section', 'Net', 'To buy'], B.stock.map((r) => [`<b>${esc(r.item)}</b>${r.notes ? `<br><small class="muted">${esc(r.notes)}</small>` : ''}`, esc(r.size), esc(r.amount), esc(r.total)]))}
    </section>
    <section class="card"><h3>Weight</h3>${kvTable([
      ['Hardwood', `${fmt(B.mass.wood, 2)} kg`], ['Bottom panels', `${fmt(B.mass.panel, 2)} kg`], ['Felt', `${fmt(B.mass.felt, 2)} kg`],
      ['Checkers (30)', `${fmt(B.mass.checkers, 2)} kg`], ['Total', `${fmt(B.mass.total, 2)} kg`]])}</section>`;
}

function renderDrawings(D) {
  let bar = `<div class="dl-bar"><button id="btnFelt">Felt template (SVG, 1:1)</button>
    <span>${fmt(D.fieldX)} × ${fmt(D.innerZ)} mm, cut 2 — for a laser cutter or to print as a knife template</span></div>`;
  let router = '';
  if (D.rt?.tail) {
    bar += `<div class="dl-bar"><button id="btnTplTail">Tail template (SVG)</button><button id="btnTplPin">Pin template (SVG)</button>
      <span>router templates, 1:1 in mm, ${fmt(D.p.tplT)} mm sheet — red cut, blue engrave</span></div>`;
    router = routerDrawing(D, 'tail') + routerDrawing(D, 'pin');
  }
  $('#tab-drawings').innerHTML = bar + topDrawing(D) + jointDetail(D) + dovetailDrawing(D) + router + sectionDrawing(D);
}

/** Build steps for the wall ↔ bottom joint: saw steps (the last one goes after the dovetails) and glue-up steps. */
function jointSteps(D) {
  const { t, k, r1, r2, s } = D, J = D.joint;
  const notch = J.cuts.map((c) => `${fmt(c.h)} × ${fmt(c.depth)}`).join(' + ');
  const cut = J.cuts[0].name;
  const ends = [`${cut[0].toUpperCase()}${cut.slice(1)} ends in the pin boards`, `The through-${cut} exits in the bottom half-pin and shows on the outside of the tail board as a ${notch} mm notch (4 per half). `
    + `Stop it ${fmt(Math.max(0, J.stop))} mm short of each end in the pin boards (router), or glue in a long-grain plug after glue-up.`];
  if (J.type === 'grooves') {
    return {
      cut,
      saw: [
        ['One saw setup for all grooves', `Fence ${fmt(k)} mm from the blade (= kerf), blade height ${fmt(J.gWall)} mm (= t − r1 + s). Test on scrap: two grooved offcuts must interlock snugly.`],
        ['Groove the walls', `Inside face down, bottom edge against the fence. Gives a ${fmt(k)} mm groove ${fmt(k)} mm above the bottom edge and a ${fmt(k)} mm lip below it.`],
        ['Groove the bottom panels', `On edge, top (felt) face against the fence, all four edges. Gives a ${fmt(k)} mm tongue at the top and a ${fmt(k)} mm groove below it.`],
        ends,
      ],
      glue: [['Dry fit, then glue up', 'The bottom floats: put a dab of glue only in the middle of its two end-grain edges (the short ends), so it stays centred and can move.']],
    };
  }
  const one = Math.abs(J.a - J.b) < 1e-9;
  return {
    cut,
    saw: [
      ['Saw setup', `Sacrificial fence touching the blade, so one pass cuts exactly k = ${fmt(k)} mm (the kerf). `
        + (one ? `Both latches are ${fmt(J.a)} mm, so one blade height does walls and bottoms: ${fmt(J.gWall)} mm (= latch + s).`
          : `Only the blade height changes: ${fmt(J.gWall)} mm for the walls, ${fmt(J.gPanel)} mm for the bottoms.`)
        + ' Test on scrap: a wall offcut must sit on a bottom offcut with the faces flush and the gap s inside.'],
      ['Step the walls', `Inside face down, bottom edge against the fence, blade ${fmt(J.gWall)} mm (= bottom latch ${fmt(J.b)} + s). `
        + `Leaves ${fmt(r1 + J.a)} mm of the wall's thickness at the bottom edge; it sits on the bottom's lip.`],
      ['Step the bottom panels', `On edge, top (felt) face against the fence, blade ${fmt(J.gPanel)} mm (= wall latch ${fmt(J.a)} + s), all four edges. `
        + `Leaves a ${fmt(r2)} mm lip that sticks out ${fmt(J.gPanel)} mm.`],
      ends,
    ],
    glue: [
      ['Glue up the walls', 'Dovetails only — the bottom goes in afterwards, from below (or with the glue-up, it just sits under the walls).'],
      ['Fit the bottom', `Push it up into the walls' steps until the walls sit on its lip; ${fmt(s)} mm free along each long edge. The lap does not hook, so glue holds it: `
        + 'glue only over the middle ~50 mm of each short end (that glue line runs across the grain, so keep it short) — it stays centred and can move. '
        + `For a sturdier hold add 2–3 small screws per long side from below, ${fmt(t - J.b / 2)} mm in from the outside (through the full thickness), in slots across the grain, up into the walls.`],
    ],
  };
}

/** Build steps for routing the dovetails with the laser-cut templates. */
function routerSteps(D, tailsOn, chain) {
  const { p, t } = D, R = D.rt;
  if (!R.tail) return [['Cut the dovetails', 'The dovetail layout does not fit the wall — see the checks.']];
  return [
    ['Make the router templates', `Drawings → Tail template / Pin template (SVG, 1:1 in mm). Laser-cut both from ${fmt(p.tplT)} mm MDF or birch ply: red = cut, blue = engrave. `
      + `The kerf (${fmt(p.laserKerf, 2)} mm) is already compensated — check it on a 20 mm test square first. `
      + "Glue the fence's tabs into the plate, square, with the fence pressed towards the wall side of its slots (that edge is the reference). "
      + "Glue the two stops into the fence the same way, pressed towards the wall's edge. Sand the tabs flush with the top of the plate."],
    ['Set up for routing', 'Clamp a wall end-up in the vise: inside face against the fence, bottom edge against a stop — station L if the bottom edge is on your left, R if it is on your right. '
      + "Against the outside face clamp a sacrificial support board (≥ 18 mm thick, as wide as the router base), its top flush with the wall's end: the template rests on both, and the bit exits into it, so the outside face does not tear out. "
      + `Keep the vise jaws ≥ ${fmt(R.depth + 5)} mm below the wall's end — the bit reaches ${fmt(R.depth)} mm down and swings out in front of the fence. `
      + 'Centre the bushing with a centring pin and keep the router turned the same way for every cut.'],
    ['Test joint first', `Rout one corner in offcuts of the wall stock (same ${fmt(t)} mm thickness and width). `
      + 'Too tight or too loose → change "Fit: gap per flank" and re-cut only the pin template.'],
    ['Rout the tails', `${tailsOn}. Tail template, Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}° dovetail bit, tip ${fmt(R.setting)} mm below the base. `
      + 'A dovetail bit cannot plunge: set the router on the template with the bit in the air in front of the inside face, switch on, push straight through to the end of the slot and pull back the same way. '
      + 'Keep the bushing against the slot edge towards the tail; in wide slots run along both edges. '
      + (R.roughOK ? `In hard wood, hog out first with the Ø${fmt(p.sbDia)} straight bit through the same template — it stays inside the dovetail cut. ` : '')
      + `Layout from the bottom edge (outside face): ${chain} mm, slope 1:${fmt(D.dt.ratio, 2)}.`],
    ['Rout the pins', `Pin template, Ø${fmt(p.sbDia)} straight bit, same depth (${fmt(R.setting)} mm). Same set-up; run the bushing along both slanted edges and clear the middle. `
      + `Tails and pins stand ${fmt(p.dtProud)} mm proud — plane them flush after the glue-up.`],
  ];
}

function renderNotes(D) {
  const { p, t, r1, h, tb, dt } = D;
  const J = jointSteps(D);
  const run = 2 * D.L + 2 * D.W + 3 * 4 + 2 * 25;
  const chain = [p.dtHalfBot, ...dt.tails.flatMap(([a, b], i) => (i ? [p.dtPin, b - a] : [b - a])), p.dtHalfTop].map((x) => fmt(x)).join(' | ');
  const tailsOn = p.tailsOn === 'long' ? 'Tails on the long walls (hinge + front), pins on the end walls' : 'Tails on the end walls, pins on the long walls (hinge + front)';
  const steps = [
    ['Mill the stock', `Walls ${fmt(t)} × ${fmt(h)} mm. For each half rip one board ≥ ${fmt(run, 0)} mm long and cut the walls in sequence (front → end → hinge → end) so the grain runs around the corners. Bottoms from the same wood, ${fmt(tb)} × ${fmt(D.L - 2 * r1)} × ${fmt(D.W - 2 * r1)} mm, grain along the long side — quartersawn if you can, and pick nice boards: the bottom shows through the points.`],
    ...J.saw.slice(0, -1),
    ...(D.rt ? routerSteps(D, tailsOn, chain)
      : [['Cut the dovetails', `${tailsOn}. Baseline ${fmt(t)} mm, slope 1:${fmt(dt.ratio)}. Layout from the bottom edge, outside face: ${chain} mm. The bottom half-pin hides the ${J.cut}.`]]),
    J.saw.at(-1),
    p.barStrip > 0 ? ['Bar strip', `Glue the ${fmt(p.barStrip)} × ${fmt(D.innerDepth)} × ${fmt(D.innerZ)} mm strip to the hinge wall only — not to the bottom panel, which must stay free.`] : null,
    D.hasTray ? ['Bear-off tray', `Fit the ${fmt(p.dividerT)} mm divider between the end walls (glue to the end walls only, not to the bottom).`
      + (D.tray.crosses.length ? ` After the felt is in, glue the ${D.tray.crosses.length} cross dividers per half between divider and front wall — they stand on the felt.` : '')
      + (D.tray.rack ? ` Then the ribs: ${p.rackPer} per compartment, ${fmt(D.tray.rack.Lc)} mm compartments; position them with a spacer block so the checkers lean ${fmt(D.tray.rack.angleDeg, 0)}°.` : '')
      + ` The middle bay (${fmt(p.bayLen)} mm) takes the doubling cube on one side and the dice on the other.`] : null,
    ['Pre-finish the bottoms', `Sand and finish both faces of each bottom before ${D.joint.type === 'latches' ? 'fitting it' : 'glue-up'} (equal finish on both sides keeps it flat). The top is visible through the point cut-outs, and a pre-finished panel shows no bare stripe when it shrinks.`],
    ...J.glue,
    ['Flatten the rims & drill the hinges', `Plane/sand both rims flat so the closed box shows no gap. Bore Ø${fmt(p.hingeDia)} × ${fmt(p.hingeDepth)} mm into both hinge-wall rims, centre ${fmt(p.hingeOffset)} mm from the outside face, at ${D.hinge.z.map((z) => fmt(z)).join(' / ')} mm from the far end. Mark both halves from one story stick. Verify edge distance and depth against your hinge's datasheet first.`],
    ['Finish', 'Ease the edges, sand, oil or wax the box.'],
    ['Cut the felt', `Two ground felts ${fmt(D.fieldX)} × ${fmt(D.innerZ)} mm, each with 12 triangular cut-outs ${fmt(D.pointBase)} × ${fmt(D.pl)} mm (Drawings → felt template, 1:1). A laser cutter gives the cleanest edges; otherwise a sharp knife against a hardboard or MDF template.`
      + (p.pointStyle === 'wood' ? '' : ` Cut the inlay triangles${p.pointStyle === 'alternate' ? ' (felt B, even points)' : ' (felt A odd, felt B even)'} from the same template so they fill the holes exactly.`)],
    ['Glue in the felt', `Spray or contact adhesive on the felt only, kept just short of the cut-out edges so no glue shows on the finished wood.${D.hasTray ? ` Plain felt in the bear-off trays (${fmt(p.trayW)} × ${fmt(D.innerZ)} mm).` : ''}`],
    ['Install the hinges', 'As per the datasheet (glue or expanding screws), then check that the open board lies flat at 180°.'],
  ].filter(Boolean);
  $('#tab-notes').innerHTML = `<ol class="steps">${steps.map(([t1, d]) => `<li><b>${esc(t1)}</b><p>${esc(d)}</p></li>`).join('')}</ol>`;
}

// ------------------------------------------------------------ tabs, toolbar, exports

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 1800);
}

async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(msg);
}

function download(name, text, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function wireUi() {
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
    $$('.sidebar .tab').forEach((x) => x.classList.toggle('active', x.id === `tab-${b.dataset.tab}`));
  }));

  $('#btnMd').addEventListener('click', () => copy(toMarkdown(current.D, current.B, current.C), 'Cut list copied as Markdown'));
  $('#btnCsv').addEventListener('click', () => download('backgammon-bom.csv', toCSV(current.D, current.B), 'text/csv'));
  $('#btnJson').addEventListener('click', () => download('backgammon-params.json', JSON.stringify(params, null, 2), 'application/json'));
  $('#fileJson').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      params = sanitize({ ...defaults(), ...JSON.parse(await f.text()) });
      syncForm(); update(); toast('Parameters loaded');
    } catch (err) { toast(`Could not read JSON: ${err.message}`); }
    e.target.value = '';
  });
  $('#btnLink').addEventListener('click', () => copy(location.href, 'Link with all parameters copied'));
  $('#tab-drawings').addEventListener('click', (e) => {
    if (e.target.id === 'btnFelt') download('backgammon-felt-template.svg', feltTemplate(current.D), 'image/svg+xml');
    if (e.target.id === 'btnTplTail') download('backgammon-router-template-tails.svg', routerTemplateSVG(current.D, 'tail'), 'image/svg+xml');
    if (e.target.id === 'btnTplPin') download('backgammon-router-template-pins.svg', routerTemplateSVG(current.D, 'pin'), 'image/svg+xml');
  });
  $('#btnReset').addEventListener('click', () => {
    if (!confirm('Reset all parameters to the defaults?')) return;
    params = defaults(); syncForm(); update();
  });

  const openIn = $('#open');
  openIn.addEventListener('input', () => { viewer?.setView({ open: Number(openIn.value) }); $('#openOut').textContent = `${openIn.value}°`; });
  $('#btnAnim').addEventListener('click', () => viewer?.toggleLid());
  $('#explode').addEventListener('input', (e) => viewer?.setView({ explode: Number(e.target.value) }));
  $('#section').addEventListener('change', (e) => {
    viewer?.setView({ section: e.target.checked });
    if (e.target.checked) viewer?.preset('section');
  });
  $('#sectionPos').addEventListener('input', (e) => viewer?.setView({ sectionPos: Number(e.target.value) }));
  $('#checkers').addEventListener('change', (e) => viewer?.setView({ checkers: e.target.checked }));
  const offChanged = () => {
    $('#offWOut').textContent = $('#offW').value;
    $('#offBOut').textContent = $('#offB').value;
    viewer?.setView({ off: { white: Number($('#offW').value), black: Number($('#offB').value) } });
  };
  $('#offW').addEventListener('input', offChanged);
  $('#offB').addEventListener('input', offChanged);
  $$('[data-preset]').forEach((b) => b.addEventListener('click', () => viewer?.preset(b.dataset.preset)));
}

function viewFromControls() {
  return {
    open: Number($('#open').value), explode: Number($('#explode').value), section: $('#section').checked,
    sectionPos: Number($('#sectionPos').value), checkers: $('#checkers').checked,
    off: { white: Number($('#offW').value), black: Number($('#offB').value) },
  };
}

// ------------------------------------------------------------ boot

buildForm();
wireUi();
update();

import('./viewer.js')
  .then(({ Viewer }) => {
    viewer = new Viewer($('#viewport'), {
      onViewChange: (v) => { $('#open').value = Math.round(v.open); $('#openOut').textContent = `${Math.round(v.open)}°`; },
    });
    Object.assign(viewer.view, viewFromControls());
    viewer.setModel(current.D);
  })
  .catch((err) => {
    const el = $('#glError');
    el.hidden = false;
    el.textContent = `3D view unavailable (${err.message}). three.js is loaded from cdn.jsdelivr.net and needs WebGL. Cut list and drawings still work.`;
    console.error(err);
  });
