// Backgammon board — parametric model.
//
// Pure functions only (no DOM, no three.js), so it can be checked with plain node:
//   node -e "import('./src/model.js').then(m => console.log(m.compute({})))"
//
// Units: millimetres. Coordinates of ONE half ("tray"); the other half is its mirror image.
//   X  across the tray:  0 = outer face of the hinge wall,  W = outer face of the front wall
//   Y  up:               0 = underside of the bottom panel, H = rim
//   Z  along the hinge:  0 = outer face of the far end wall, L = outer face of the near end wall
//
// Each wall also has its own frame (u, v, w):
//   u along the wall (0 … len), v up from the wall's bottom edge (0 … h),
//   w through the thickness (0 = outer face, t = inner face).

export const GROUPS = [
  { id: 'layout', title: 'Checkers & playing field' },
  { id: 'depth', title: 'Depth, felt & points' },
  { id: 'box', title: 'Box' },
  { id: 'tray', title: 'Bear-off tray, cube & dice' },
  { id: 'dovetail', title: 'Dovetails' },
  { id: 'bottom', title: 'Bottom joint' },
  { id: 'hinge', title: 'Hinges (Einbohrscharniere)' },
  { id: 'material', title: 'Material & look' },
];

const num = (key, group, label, def, min, max, step, extra = {}) =>
  ({ key, group, label, def, min, max, step, unit: 'mm', ...extra });

export const PARAMS = [
  num('checkerDia', 'layout', 'Checker Ø', 45, 25, 60, 0.5),
  num('checkerT', 'layout', 'Checker thickness', 10, 4, 16, 0.5),
  num('pointCheckers', 'layout', 'Checkers in a row per point', 5, 3, 8, 1,
    { unit: 'pcs', int: true, help: 'Point length = n × checker Ø + extra' }),
  num('pointClear', 'layout', 'Point width − checker Ø', 4, 0, 15, 0.5, { help: 'Point width = checker Ø + this' }),
  num('pointExtra', 'layout', 'Point length extra', 5, 0, 40, 1),
  num('centerGap', 'layout', 'Gap between point tips', 50, 0, 150, 1, { help: 'Free strip in the middle of each half — the dice land here' }),
  num('fieldMargin', 'layout', 'Margin points ↔ wall', 4, 0, 30, 0.5),
  num('pointNeck', 'layout', 'Felt left between point bases', 2, 0.5, 10, 0.5,
    { help: 'Keeps the cut-out felt in one piece. Point base = point width − this' }),

  num('stackCount', 'depth', 'Checkers stacked on each other', 5, 1, 15, 1, { unit: 'pcs', int: true }),
  {
    key: 'stackMode', group: 'depth', label: 'That stack must fit…', type: 'select', def: 'closed',
    options: [['closed', 'in the closed box (felt ↔ felt)'], ['half', 'in each open half (felt → rim)']],
  },
  num('stackClear', 'depth', 'Stack clearance', 2, 0, 20, 0.5),
  num('extraDepth', 'depth', 'Extra depth per half', 0, 0, 40, 0.5),
  num('feltT', 'depth', 'Felt thickness', 2, 0.5, 5, 0.1),
  {
    key: 'pointStyle', group: 'depth', label: 'Points', type: 'select', def: 'wood',
    options: [
      ['wood', 'cut out of the felt — wood shows through'],
      ['alternate', 'cut out — odd: wood, even: inlaid felt B'],
      ['inlay', 'cut out — inlaid felt A / B, flush'],
    ],
  },

  num('wallT', 'box', 'Wall thickness t', 14, 6, 25, 0.5),
  num('barStrip', 'box', 'Bar strip per half (0 = none)', 11, 0, 40, 0.5,
    { help: 'Strip glued to the inside of the hinge wall. Bar width = 2 × (t + strip)' }),
  {
    key: 'tailsOn', group: 'box', label: 'Tails on', type: 'select', def: 'long',
    options: [['long', 'long walls (fans show on the long sides)'], ['short', 'end walls (fans show on the ends)']],
  },

  num('trayW', 'tray', 'Tray width (0 = none)', 50, 0, 80, 1,
    { help: 'Full length, beside each home board, behind a divider. ≥ checker Ø + 2' }),
  num('dividerT', 'tray', 'Tray divider thickness', 6, 3, 15, 0.5),
  {
    key: 'trayStyle', group: 'tray', label: 'Tray style', type: 'select', def: 'rack',
    options: [
      ['rack', 'rack — compartments, checkers on edge'],
      ['bay', 'open, with a cube & dice bay'],
      ['open', 'open, no dividers'],
    ],
  },
  num('rackSlots', 'tray', 'Compartments per player', 3, 1, 6, 1, { unit: 'pcs', int: true }),
  num('rackPer', 'tray', 'Checkers per compartment / pile', 5, 2, 15, 1, { unit: 'pcs', int: true }),
  num('crossT', 'tray', 'Cross divider thickness', 4, 2, 10, 0.5),
  num('bayLen', 'tray', 'Cube & dice bay length', 60, 0, 200, 1,
    { help: 'In the middle of each tray: cube in the right half, dice in the left' }),
  num('cubeSize', 'tray', 'Doubling cube', 22, 12, 40, 0.5),
  num('diceSize', 'tray', 'Dice', 15, 8, 22, 0.5),

  num('dtTails', 'dovetail', 'Tails per corner', 2, 1, 6, 1, { unit: 'pcs', int: true }),
  num('dtRatio', 'dovetail', 'Slope 1 :', 8, 4, 12, 0.5, { unit: '' }),
  num('dtPin', 'dovetail', 'Pin width (narrow side)', 3.5, 1, 20, 0.5),
  num('dtHalfTop', 'dovetail', 'Top half-pin (narrow side)', 5, 1, 20, 0.5),
  num('dtHalfBot', 'dovetail', 'Bottom half-pin (narrow side)', 7, 1, 25, 0.5,
    { help: 'Hides the bottom joint — should be ≥ joint height + 1 (2k + 1 for the grooves, k + 1 for the lap)' }),

  {
    key: 'bottomJoint', group: 'bottom', label: 'Joint', type: 'select', def: 'grooves',
    options: [
      ['grooves', 'interlocking grooves — one saw setup'],
      ['latches', 'stepped lap — two latches, one k'],
    ],
  },
  num('kerf', 'bottom', 'Saw blade kerf k', 2.5, 1.5, 4, 0.1, { help: 'Measure your blade. Every groove / step is one kerf high' }),
  num('reveal', 'bottom', 'Reveal r1 — inset', 4, 0.5, 12, 0.5, { help: 'The bottom\'s edge sits r1 in from the outside faces' }),
  num('reveal2', 'bottom', 'Reveal r2 — height', 4, 0.5, 12, 0.5, { help: 'The walls stand r2 above the table (the bottom\'s lip below them)' }),
  num('smidge', 'bottom', 'Clearance s', 1.5, 0, 4, 0.1, { help: 'Room for the bottom to swell' }),
  num('latchWall', 'bottom', 'Wall latch (0 = both latches equal)', 0, 0, 30, 0.5,
    { help: 'How far each wall sits on the bottom\'s lip. Bottom latch = t − r1 − s − this', when: (p) => p.bottomJoint === 'latches' }),
  num('movementPct', 'bottom', 'Bottom: seasonal movement', 0.7, 0, 3, 0.1,
    { unit: '%', help: 'Across the grain. ≈ 0.5–0.8 % quartersawn, 1–1.5 % flatsawn' }),

  num('hingeCount', 'hinge', 'Hinges', 2, 2, 5, 1, { unit: 'pcs', int: true }),
  num('hingeDia', 'hinge', 'Hinge / bore Ø', 10, 4, 20, 0.5),
  num('hingeDepth', 'hinge', 'Bore depth per half', 11, 4, 40, 0.5, { help: 'From your hinge\'s datasheet' }),
  num('hingeOffset', 'hinge', 'Bore centre from outer face', 7, 2, 20, 0.5,
    { help: 'From your hinge\'s datasheet (180° opening)' }),
  num('hingeInset', 'hinge', 'Outer hinges from box end', 80, 20, 250, 1),

  num('density', 'material', 'Hardwood density', 700, 300, 1200, 10, { unit: 'kg/m³' }),
  num('waste', 'material', 'Waste allowance', 20, 0, 100, 5, { unit: '%' }),
  { key: 'woodColor', group: 'material', label: 'Wood', type: 'color', def: '#9b6a3f' },
  { key: 'feltColor', group: 'material', label: 'Felt', type: 'color', def: '#1e5a3c' },
  { key: 'pointColorA', group: 'material', label: 'Inlay felt A', type: 'color', def: '#7a1f1f' },
  { key: 'pointColorB', group: 'material', label: 'Inlay felt B', type: 'color', def: '#e6d8b8' },
];

export const PARAM_BY_KEY = Object.fromEntries(PARAMS.map((d) => [d.key, d]));

export function defaults() {
  return Object.fromEntries(PARAMS.map((d) => [d.key, d.def]));
}

/** Coerce any (partial, possibly hand-edited) object into a complete, clamped parameter set. */
export function sanitize(input = {}) {
  const out = {};
  for (const d of PARAMS) {
    const v = input[d.key];
    if (d.type === 'select') out[d.key] = d.options.some((o) => o[0] === v) ? v : d.def;
    else if (d.type === 'color') out[d.key] = /^#[0-9a-f]{6}$/i.test(v ?? '') ? v : d.def;
    else {
      let x = Number(v);
      if (v === '' || v == null || !Number.isFinite(x)) x = d.def;
      x = Math.min(d.max, Math.max(d.min, x));
      out[d.key] = d.int ? Math.round(x) : x;
    }
  }
  return out;
}

export const fmt = (x, d = 1) => {
  if (!Number.isFinite(x)) return '–';
  const v = Math.round(x * 10 ** d) / 10 ** d;
  return (Object.is(v, -0) ? 0 : v).toString();
};

// Standard starting position (white moves 24 → 1, home board bottom right).
export const START = [
  ['white', 24, 2], ['white', 13, 5], ['white', 8, 3], ['white', 6, 5],
  ['black', 1, 2], ['black', 12, 5], ['black', 17, 3], ['black', 19, 5],
];

const RIB_T = 1.5, RIB_H = 5; // rack ribs: thin strips the checkers' lower edges rest against

export function compute(input) {
  const p = sanitize(input);
  const t = p.wallT, k = p.kerf, r1 = p.reveal, r2 = p.reveal2, s = p.smidge;
  const R = p.checkerDia / 2;

  // Playing field
  const pw = p.checkerDia + p.pointClear;                    // point width
  const pl = p.pointCheckers * p.checkerDia + p.pointExtra;  // point length
  const pointBase = pw - p.pointNeck;                         // width of the cut-out at its base
  const fieldX = 6 * pw + 2 * p.fieldMargin;
  const innerZ = 2 * p.fieldMargin + 2 * pl + p.centerGap;
  const hasTray = p.trayW > 0;
  const innerX = p.barStrip + fieldX + (hasTray ? p.dividerT + p.trayW : 0);

  // Depth. The wall reaches `joint.zone` below the panel's top face (2k for the grooves).
  const stackH = p.stackCount * p.checkerT + p.stackClear;
  const playDepth = (p.stackMode === 'closed' ? stackH / 2 : stackH) + p.extraDepth; // felt top → rim
  const innerDepth = playDepth + p.feltT;   // panel top → rim
  const joint = jointLayout(p, t, k, r1, r2, s);
  const tb = joint.tb;                      // bottom panel thickness
  const h = innerDepth + joint.zone;        // wall height
  const H = r2 + h;                         // one half: panel underside → rim

  const W = innerX + 2 * t;
  const L = innerZ + 2 * t;

  const x = { bar0: t, field0: t + p.barStrip };
  x.field1 = x.field0 + fieldX;
  x.div0 = x.field1;
  x.div1 = x.div0 + (hasTray ? p.dividerT : 0);
  x.tray1 = W - t;
  const y = { panelBottom: 0, wallBottom: r2, panelTop: tb, felt: tb + p.feltT, rim: H };

  // Dovetail layout, measured on the outside face of the pin board (tails widest there).
  const n = p.dtTails, m = 1 / p.dtRatio, taper = t * m;
  const tailW = (h - p.dtHalfBot - p.dtHalfTop - (n - 1) * p.dtPin) / n;
  const tails = [];
  if (tailW > 0) {
    let v = p.dtHalfBot;
    for (let j = 0; j < n; j++) { tails.push([v, v + tailW]); v += tailW + p.dtPin; }
  }
  const dt = {
    n, ratio: p.dtRatio, m, taper, angleDeg: (Math.atan(m) * 180) / Math.PI,
    tailW, tailBase: tailW - 2 * taper, pin: p.dtPin, pinBase: p.dtPin + 2 * taper,
    halfBot: p.dtHalfBot, halfTop: p.dtHalfTop, tails, valid: tailW > 0,
  };

  // Hinges, positions along Z (from the far end).
  const hz = [];
  for (let i = 0; i < p.hingeCount; i++) hz.push(p.hingeInset + (i * (L - 2 * p.hingeInset)) / (p.hingeCount - 1));
  const hinge = { count: p.hingeCount, dia: p.hingeDia, depth: p.hingeDepth, offset: p.hingeOffset, z: hz };

  const longJoint = p.tailsOn === 'long' ? 'tail' : 'pin';
  const shortJoint = longJoint === 'tail' ? 'pin' : 'tail';
  // Wall frames: u = up × w keeps every frame right-handed.
  const walls = [
    { id: 'hinge', name: 'Hinge wall', len: L, joint: longJoint, origin: [0, r2, L], u: [0, 0, -1], w: [1, 0, 0], explode: [-1, 0, 0] },
    { id: 'front', name: 'Front wall', len: L, joint: longJoint, origin: [W, r2, 0], u: [0, 0, 1], w: [-1, 0, 0], explode: [1, 0, 0] },
    { id: 'far', name: 'Far end wall', len: W, joint: shortJoint, origin: [0, r2, 0], u: [1, 0, 0], w: [0, 0, 1], explode: [0, 0, -1] },
    { id: 'near', name: 'Near end wall', len: W, joint: shortJoint, origin: [W, r2, L], u: [-1, 0, 0], w: [0, 0, -1], explode: [0, 0, 1] },
  ];

  // Points: tray A = right half (points 1–6 near, 19–24 far), tray B = left half (7–12 near, 13–18 far).
  // col 0 is next to the bar.
  const points = [];
  for (let numb = 1; numb <= 24; numb++) {
    let tray, row, col;
    if (numb <= 6) { tray = 'A'; row = 'near'; col = 6 - numb; }
    else if (numb <= 12) { tray = 'B'; row = 'near'; col = numb - 7; }
    else if (numb <= 18) { tray = 'B'; row = 'far'; col = 18 - numb; }
    else { tray = 'A'; row = 'far'; col = numb - 19; }
    const xc = x.field0 + p.fieldMargin + (col + 0.5) * pw;
    const zBase = row === 'near' ? L - t - p.fieldMargin : t + p.fieldMargin;
    const dir = row === 'near' ? -1 : 1;
    // fill: what shows inside the cut-out — the wooden bottom or an inlaid felt colour
    const fill = p.pointStyle === 'wood' ? 'wood' : p.pointStyle === 'alternate' ? (numb % 2 ? 'wood' : 'B') : (numb % 2 ? 'A' : 'B');
    points.push({ num: numb, tray, row, col, xc, zBase, zTip: zBase + dir * pl, dir, fill });
  }

  const checkers = [];
  for (const [color, numb, count] of START) {
    const pt = points[numb - 1];
    for (let i = 0; i < count; i++) {
      const row = i % p.pointCheckers, layer = Math.floor(i / p.pointCheckers);
      const along = R + 0.6 + row * p.checkerDia + (layer ? R : 0);
      checkers.push({ color, tray: pt.tray, x: pt.xc, z: pt.zBase + pt.dir * along, layer });
    }
  }

  // Closed box: all 30 checkers stored in stacks on tray A's felt.
  const nStacks = Math.ceil(30 / p.stackCount);
  const pitch = p.checkerDia + 4;
  const cols = Math.max(1, Math.min(nStacks, Math.floor(fieldX / pitch)));
  const rows = Math.ceil(nStacks / cols);
  const stacks = [];
  let idx = 0;
  for (let i = 0; i < nStacks; i++) {
    const c = i % cols, rr = Math.floor(i / cols);
    const count = Math.min(p.stackCount, 30 - idx);
    const colors = Array.from({ length: count }, (_, j) => (idx + j < 15 ? 'white' : 'black'));
    idx += count;
    stacks.push({
      x: x.field0 + fieldX / 2 + (c - (cols - 1) / 2) * pitch,
      z: L / 2 + (rr - (rows - 1) / 2) * pitch,
      colors,
    });
  }

  const tray = trayLayout(p, { t, L, R, innerZ, hasTray, x, yFelt: y.felt, playDepth });

  return {
    p, t, k, r1, r2, s, joint, h, tb, H, W, L, R, pw, pl, pointBase, fieldX, innerX, innerZ, hasTray,
    stackH, playDepth, innerDepth, closedInterior: 2 * playDepth,
    barWidth: 2 * (t + p.barStrip), x, y, dt, hinge, walls, points, checkers, stacks, tray,
  };
}

/**
 * Wall ↔ bottom joint, as section profiles (x measured inwards from the box's outer face):
 *   wall:  bands [v0, v1, wMax] up from the wall's bottom edge to `zone`; in each band the wall keeps
 *          w ∈ [0, wMax]. Above `zone` it has its full thickness t.
 *   panel: bands [y0, y1, inset] up from the panel's underside to tb; the panel spans x ≥ inset.
 * The bottom's edge is r1 in from the outside, the walls stand r2 above the table.
 * grooves: one saw setup (fence k, blade t − r1 + s); wall lip and bottom tongue hook t − r1.
 * latches (stepped lap): one k-high step in each part. The wall sits on the bottom's r2 lip
 * (wall latch a) and the bottom reaches under the wall (bottom latch b); a + s + b = t − r1.
 * Nothing hooks: the bottom is held by glue (and screws).
 */
function jointLayout(p, t, k, r1, r2, s) {
  const full = t - r1;
  if (p.bottomJoint === 'latches') {
    const room = full - s;                                   // wall latch + bottom latch
    const a = p.latchWall > 0 ? Math.min(p.latchWall, room) : room / 2;
    const b = room - a;
    return {
      type: 'latches', tb: r2 + k, zone: k, full, room, a, b, clipped: p.latchWall > room,
      gWall: b + s,              // step in the wall, from its inside face = blade height
      gPanel: a + s,             // step in the bottom, from its edge = blade height
      stop: r1 + a,              // the bottom's upper part never comes closer to the outside than this
      wall: [[0, k, r1 + a]],
      panel: [[0, r2, r1], [r2, r2 + k, r1 + a + s]],
      cuts: [{ name: 'step', h: k, depth: b + s }],
    };
  }
  return {
    type: 'grooves', tb: r2 + 2 * k, zone: 2 * k, full, a: full, b: full,
    gWall: full + s, gPanel: full + s,
    skin: r1 - s,              // wood left outside the wall groove
    stop: r1 - s,
    wall: [[0, k, t], [k, 2 * k, r1 - s]],
    panel: [[0, r2, r1], [r2, r2 + k, t + s], [r2 + k, r2 + 2 * k, r1]],
    cuts: [{ name: 'groove', h: k, depth: full + s }],
  };
}

/**
 * The wall's section (w, v) with the joint cut out of its bottom, closed by `top`
 * (default: the rim). Used for the wall body, the bottom half-pin and the drawings.
 */
export function wallProfile(D, top = [[D.t, D.h], [0, D.h]]) {
  const { t } = D, J = D.joint;
  const pts = [[0, 0]];
  for (const [v0, v1, wm] of J.wall) { const w = Math.max(0.05, Math.min(t, wm)); pts.push([w, v0], [w, v1]); }
  pts.push([t, J.zone], ...top);
  return dedupe(pts);
}

/** Panel edge profile (x, y) for the section drawings: from (xFar, 0) along the edge to (xFar, tb). */
export function panelEdge(D, xFar) {
  const pts = [[xFar, 0]];
  for (const [y0, y1, d] of D.joint.panel) pts.push([d, y0], [d, y1]);
  pts.push([xFar, D.tb]);
  return dedupe(pts);
}

function dedupe(pts) {
  const out = [];
  for (const q of pts) {
    const l = out[out.length - 1];
    if (!l || Math.abs(q[0] - l[0]) > 1e-9 || Math.abs(q[1] - l[1]) > 1e-9) out.push(q);
  }
  return out;
}

/**
 * Bear-off tray layout (same in both halves). Along Z: far player's area | cube & dice bay | near
 * player's area. White bears off into the near area of tray A, black into the far area.
 * Rack style: each area has `rackSlots` compartments holding `rackPer` checkers on edge, leaning
 * against ribs at the angle that just fills the compartment.
 */
function trayLayout(p, { t, L, R, innerZ, hasTray, x, yFelt, playDepth }) {
  const T = p.checkerT, ct = p.crossT, D = 2 * R;
  const tray = {
    style: p.trayStyle, x0: x.div1, x1: x.tray1, xc: (x.div1 + x.tray1) / 2, w: p.trayW,
    crosses: [], comps: [], ribs: [], ribH: RIB_H, bay: null, rack: null,
  };
  if (!hasTray) return tray;
  const mid = L / 2;
  if (p.trayStyle !== 'rack') {
    tray.bay = [mid - p.bayLen / 2, mid + p.bayLen / 2];
    if (p.trayStyle === 'bay' && p.bayLen > 0) tray.crosses.push([tray.bay[0] - ct, tray.bay[0]], [tray.bay[1], tray.bay[1] + ct]);
    const side = (L - 2 * t - p.bayLen) / 2 - (p.trayStyle === 'bay' ? ct : 0);
    tray.pileRoom = side;
    return tray;
  }

  const S = p.rackSlots, n = p.rackPer;
  const Lc = (innerZ - p.bayLen - 2 * S * ct) / (2 * S);
  // Footprint of n parallel disks leaning by a (from vertical), touching face to face, + rib + clearance.
  const pitchAt = (a) => T / Math.cos(a) + 0.3;
  const need = (a) => D * Math.sin(a) + T * Math.cos(a) + (n - 1) * pitchAt(a) + RIB_T + 0.8;
  const aMax = (75 * Math.PI) / 180;
  let a = 0;
  const fits = need(0) <= Lc;
  if (fits) {
    if (need(aMax) <= Lc) a = aMax;
    else { let lo = 0, hi = aMax; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (need(m) <= Lc) lo = m; else hi = m; } a = lo; }
  }
  const height = D * Math.cos(a) + T * Math.sin(a);
  tray.rack = { Lc, n, S, angle: a, angleDeg: (a * 180) / Math.PI, height, protrusion: height - playDepth, fits };

  let z = t;
  const addComp = (player, z0) => {
    const z1 = z0 + Lc, s = player === 'white' ? 1 : -1;            // lean towards the own end wall
    const wall = s > 0 ? z1 : z0;
    const cy = yFelt + R * Math.cos(a) + (T / 2) * Math.sin(a);       // lowest corner on the felt
    const slots = [];
    for (let j = 0; j < n; j++) {
      const cz = wall - s * (R * Math.sin(a) + (T / 2) * Math.cos(a) + 0.3) - s * j * pitchAt(a);
      slots.push({ cz, cy });
      const contact = cz - s * (R * Math.sin(a) - (T / 2) * Math.cos(a)); // lower edge on the felt
      const r0 = contact - s * (T * Math.cos(a) + 0.1), r1 = r0 - s * RIB_T;
      tray.ribs.push([Math.min(r0, r1), Math.max(r0, r1)]);
    }
    tray.comps.push({ player, z0, z1, lean: s, slots });
  };
  for (let i = 0; i < S; i++) { addComp('black', z); tray.crosses.push([z + Lc, z + Lc + ct]); z += Lc + ct; }
  tray.bay = [z, z + p.bayLen];
  z += p.bayLen;
  for (let i = 0; i < S; i++) { tray.crosses.push([z, z + ct]); z += ct; addComp('white', z); z += Lc; }
  // fill order: from the player's own end wall towards the bay
  tray.comps.sort((c1, c2) => (c1.player === c2.player ? (c1.player === 'white' ? c2.z0 - c1.z0 : c1.z0 - c2.z0) : 0));
  return tray;
}

/**
 * Checker positions for the simulation. With nothing borne off: the starting position. Otherwise a
 * bear-off position — each side's remaining checkers spread over its home board — plus the borne-off
 * checkers in the tray (or on the table if there is no tray). Also places the doubling cube and dice.
 * Poses: 'flat' { x, y, z } or 'edge' { x, cy, cz, angle, lean } (centre of the disk).
 */
export function position(D, off = {}) {
  const { p, R, L, tray } = D;
  const T = p.checkerT, yF = D.y.felt + 0.1;
  const kW = Math.max(0, Math.min(15, Math.round(off.white ?? 0)));
  const kB = Math.max(0, Math.min(15, Math.round(off.black ?? 0)));
  const out = [];
  const onPoint = (color, numb, count) => {
    const pt = D.points[numb - 1];
    for (let i = 0; i < count; i++) {
      const row = i % p.pointCheckers, layer = Math.floor(i / p.pointCheckers);
      const along = R + 0.6 + row * p.checkerDia + (layer ? R : 0);
      out.push({ color, tray: pt.tray, pose: 'flat', x: pt.xc, y: yF + layer * (T + 0.05), z: pt.zBase + pt.dir * along });
    }
  };
  if (!kW && !kB) for (const [c, numb, cnt] of START) onPoint(c, numb, cnt);
  else {
    const spread = (color, pts, count) => {
      const per = Array(6).fill(0);
      for (let i = 0; i < count; i++) per[i % 6]++;
      pts.forEach((numb, i) => onPoint(color, numb, per[i]));
    };
    spread('white', [6, 5, 4, 3, 2, 1], 15 - kW);
    spread('black', [19, 20, 21, 22, 23, 24], 15 - kB);
  }

  const borne = (color, k) => {
    const s = color === 'white' ? 1 : -1, end = s > 0 ? L - D.t : D.t;
    if (!D.hasTray) { // on the table, next to the front wall of the right half
      for (let i = 0; i < k; i++) {
        const pile = Math.floor(i / p.rackPer), h = i % p.rackPer;
        out.push({ color, tray: 'A', pose: 'flat', x: D.W + 6 + R, y: h * (T + 0.05), z: L / 2 + s * (R + 3 + pile * (2 * R + 4)) });
      }
      return;
    }
    if (tray.style === 'rack') {
      const comps = tray.comps.filter((c) => c.player === color);
      for (let i = 0; i < k; i++) {
        const c = comps[Math.floor(i / tray.rack.n)];
        if (!c || !tray.rack.fits) break;
        const sl = c.slots[i % tray.rack.n];
        out.push({ color, tray: 'A', pose: 'edge', x: tray.xc, cy: sl.cy, cz: sl.cz, angle: tray.rack.angle, lean: c.lean });
      }
      return;
    }
    for (let i = 0; i < k; i++) { // piles from the end wall towards the bay
      const pile = Math.floor(i / p.rackPer), h = i % p.rackPer;
      out.push({ color, tray: 'A', pose: 'flat', x: tray.xc, y: yF + h * (T + 0.05), z: end - s * (R + 1.5 + pile * (2 * R + 3)) });
    }
  };
  borne('white', kW);
  borne('black', kB);

  // Doubling cube in the bay of the right half (on the bar without a tray), dice in the left half.
  const props = [];
  const c = p.cubeSize, d = p.diceSize;
  if (D.hasTray) {
    props.push({ type: 'cube', tray: 'A', x: tray.xc, y: yF + c / 2, z: L / 2, value: 64 });
    const g = d / 2 + 1.5;
    [[-g, -g, 'white', 5], [g, -g, 'white', 3], [-g, g, 'black', 6], [g, g, 'black', 2]].forEach(([dx, dz, col, v]) =>
      props.push({ type: 'die', tray: 'B', x: tray.xc + dx, y: yF + d / 2, z: L / 2 + dz, color: col, value: v }));
  } else {
    props.push({ type: 'cube', tray: 'A', x: 0, y: D.H + c / 2, z: L / 2, value: 64 });
  }
  return { checkers: out, props, off: { white: kW, black: kB } };
}

/** Pin shapes in the pin board's (w, v) plane — narrow at w = 0 (outer face), wide at w = t. */
export function pinPolys(D) {
  const { t, h } = D;
  const { tails, taper } = D.dt;
  if (!tails.length) return [];
  const out = [];
  out.push([[0, 0], [t, 0], [t, tails[0][0] + taper], [0, tails[0][0]]]);
  for (let j = 0; j < tails.length - 1; j++) {
    const e = tails[j][1], s2 = tails[j + 1][0];
    out.push([[0, e], [t, e - taper], [t, s2 + taper], [0, s2]]);
  }
  const last = tails[tails.length - 1][1];
  out.push([[0, last], [t, last - taper], [t, h], [0, h]]);
  return out;
}

/** Tail shapes in the tail board's (u, v) plane for the end at u = uEnd (baseline at uBase). */
export function tailPolys(D, uEnd, uBase) {
  const { taper } = D.dt;
  return D.dt.tails.map(([a, b]) => {
    let lo = a + taper, hi = b - taper;
    if (lo > hi) lo = hi = (a + b) / 2;
    return [[uEnd, a], [uBase, lo], [uBase, hi], [uEnd, b]];
  });
}

// ---------------------------------------------------------------- BOM

export function bom(D) {
  const { p } = D;
  const longJ = D.walls[0].joint === 'tail' ? 'tails' : 'pins';
  const shortJ = longJ === 'tails' ? 'pins' : 'tails';
  const J = D.joint;
  const groove = J.type === 'latches'
    ? `step ${fmt(D.k)} high × ${fmt(J.gWall)} deep on the inside bottom edge`
    : `groove ${fmt(D.k)} × ${fmt(J.gWall)} deep, ${fmt(D.k)} above bottom edge (inside)`;
  const panelNotes = J.type === 'latches'
    ? `shows through the point cut-outs; all 4 edges: step ${fmt(D.k)} high × ${fmt(J.gPanel)} deep on the top edge, leaving a ${fmt(D.r2)} mm lip the walls sit on`
    : `shows through the point cut-outs; all 4 edges: tongue ${fmt(D.k)} thick at top, groove ${fmt(D.k)} × ${fmt(J.gPanel)} deep below it`;

  const parts = [
    { part: 'Hinge wall (long side)', qty: 2, l: D.L, w: D.h, t: D.t, material: 'Hardwood', notes: `${longJ} both ends; ${groove}; ${D.hinge.count} hinge bores Ø${fmt(p.hingeDia)} × ${fmt(p.hingeDepth)}` },
    { part: 'Front wall (long side)', qty: 2, l: D.L, w: D.h, t: D.t, material: 'Hardwood', notes: `${longJ} both ends; ${groove}` },
    { part: 'End wall (short side)', qty: 4, l: D.W, w: D.h, t: D.t, material: 'Hardwood', notes: `${shortJ} both ends; ${groove}` },
    { part: 'Bottom panel', qty: 2, l: D.L - 2 * D.r1, w: D.W - 2 * D.r1, t: D.tb, material: 'Hardwood (same as walls), grain along L', notes: panelNotes },
  ];
  if (p.barStrip > 0) parts.push({ part: 'Bar strip', qty: 2, l: D.innerZ, w: D.innerDepth, t: p.barStrip, material: 'Hardwood', notes: 'glue to the hinge wall only, not to the panel' });
  if (D.hasTray) parts.push({ part: 'Bear-off divider', qty: 2, l: D.innerZ, w: D.innerDepth, t: p.dividerT, material: 'Hardwood', notes: `glue to the end walls only; tray ${fmt(p.trayW)} mm wide` });
  if (D.tray.crosses.length) parts.push({ part: 'Tray cross divider', qty: 2 * D.tray.crosses.length, l: p.trayW, w: D.playDepth, t: p.crossT, material: 'Hardwood', notes: 'stands on the felt; glue between tray divider and front wall' });
  if (D.tray.ribs.length) parts.push({ part: 'Rack rib', qty: 2 * D.tray.ribs.length, l: p.trayW, w: RIB_H, t: RIB_T, material: 'Hardwood', notes: `stop for the lower edge of each checker (they lean ${fmt(D.tray.rack.angleDeg, 0)}°); glue between tray divider and front wall` });

  const tri = `${fmt(D.pointBase)} × ${fmt(D.pl)}`;
  const felt = [
    { part: 'Ground felt — playing field', qty: 2, l: D.innerZ, w: D.fieldX, notes: `12 triangular cut-outs, base × height ${tri} (see felt template)` },
  ];
  if (D.hasTray) felt.push({ part: 'Ground felt — bear-off tray', qty: 2, l: D.innerZ, w: p.trayW, notes: 'plain' });
  if (p.pointStyle === 'inlay') felt.push({ part: 'Point inlay — felt A', qty: 12, l: D.pl, w: D.pointBase, notes: 'odd points; same triangle as the cut-out' });
  if (p.pointStyle !== 'wood') felt.push({ part: 'Point inlay — felt B', qty: 12, l: D.pl, w: D.pointBase, notes: p.pointStyle === 'alternate' ? 'even points; odd points show the wood' : 'even points' });
  const pointStrip = { l: (13 * D.pointBase) / 2, w: D.pl }; // 12 alternating triangles nest in this strip

  const hardware = [
    { item: `Cylinder hinge (Einbohrscharnier) Ø${fmt(p.hingeDia)}, 180°`, qty: p.hingeCount, notes: `bore ${fmt(p.hingeDepth)} deep in each half` },
    { item: `Drill bit Ø${fmt(p.hingeDia)} (Forstner / brad point) + depth stop`, qty: 1, notes: '' },
    { item: `Checkers Ø${fmt(p.checkerDia)} × ${fmt(p.checkerT)}`, qty: 30, notes: '15 per colour' },
    { item: `Doubling cube ${fmt(p.cubeSize)} mm`, qty: 1, notes: D.hasTray ? 'lives in the bay of the right half' : '' },
    { item: `Dice ${fmt(p.diceSize)} mm (2 pairs)`, qty: 4, notes: D.hasTray ? 'live in the bay of the left half' : '' },
    { item: 'Dice cups', qty: 2, notes: 'optional; too tall to store inside' },
    { item: 'Wood glue, felt adhesive (spray / contact), finish (oil / wax)', qty: 1, notes: '' },
  ];

  // Stock
  const waste = 1 + p.waste / 100;
  const runPerTray = 2 * D.L + 2 * D.W + 3 * 4 + 2 * 25; // 3 saw cuts + trimming both ends
  const wallBoardW = Math.ceil(D.h + 5);
  const panelArea = 2 * (D.L - 2 * D.r1) * (D.W - 2 * D.r1) / 1e6;
  const fieldFeltArea = felt.filter((f) => f.part.startsWith('Ground felt')).reduce((a, f) => a + f.qty * f.l * f.w, 0) / 1e6;
  const stock = [
    { item: 'Wall stock', size: `${fmt(D.t)} × ${wallBoardW} mm`, amount: `2 × ${fmt(runPerTray / 1000, 2)} m`, total: `${fmt((2 * runPerTray * waste) / 1000, 2)} m incl. waste`, notes: 'one continuous board per half so the grain wraps around the corners' },
    { item: 'Bottom stock (same hardwood)', size: `${fmt(D.tb)} mm finished`, amount: `2 × ${fmt(D.L - 2 * D.r1, 0)} × ${fmt(D.W - 2 * D.r1, 0)}`, total: `${fmt(panelArea * waste, 2)} m² incl. waste`, notes: 'quartersawn if you can (half the movement); glue up with the grain along L, then thickness' },
  ];
  if (p.barStrip > 0 || D.hasTray) {
    const len = (p.barStrip > 0 ? 2 * D.innerZ : 0) + (D.hasTray ? 2 * D.innerZ : 0) + 2 * D.tray.crosses.length * (p.trayW + 5);
    const thick = Math.max(p.barStrip, D.hasTray ? p.dividerT : 0);
    if (D.tray.ribs.length) {
      const ribLen = 2 * D.tray.ribs.length * (p.trayW + 3);
      stock.push({ item: 'Rib strip', size: `${fmt(RIB_T)} × ${fmt(RIB_H)} mm`, amount: `${fmt(ribLen / 1000, 2)} m`, total: `${fmt((ribLen * waste) / 1000, 2)} m incl. waste`, notes: 'rip from an offcut of the wall stock' });
    }
    stock.push({ item: 'Strip stock (bar / dividers)', size: `${fmt(thick)} × ${fmt(D.innerDepth + 3, 0)} mm`, amount: `${fmt(len / 1000, 2)} m`, total: `${fmt((len * waste) / 1000, 2)} m incl. waste`, notes: '' });
  }
  stock.push(
    { item: 'Ground felt', size: `${fmt(p.feltT)} mm`, amount: `${fmt(fieldFeltArea, 3)} m²`, total: `${fmt(fieldFeltArea * waste, 3)} m² incl. waste`, notes: `field pieces ≥ ${fmt(D.fieldX + 10, 0)} × ${fmt(D.innerZ + 10, 0)} mm` },
  );
  for (const c of p.pointStyle === 'inlay' ? ['A', 'B'] : p.pointStyle === 'alternate' ? ['B'] : []) {
    stock.push({ item: `Inlay felt ${c}`, size: `${fmt(p.feltT)} mm`, amount: '12 triangles', total: `strip ${fmt(pointStrip.l, 0)} × ${fmt(pointStrip.w, 0)} mm`, notes: 'same thickness as the ground felt; triangles nest alternately' });
  }

  // Mass (mm³ → m³ = 1e-9)
  const perimeter = 2 * (D.L + D.W);
  const cutArea = J.wall.reduce((a, [v0, v1, wm]) => a + Math.max(0, D.t - wm) * (v1 - v0), 0);
  const wallVol = 2 * (2 * D.L * D.h * D.t + 2 * (D.W - 2 * D.t) * D.h * D.t - perimeter * cutArea);
  const panelVol = 2 * J.panel.reduce((a, [y0, y1, d]) => a + (D.L - 2 * d) * (D.W - 2 * d) * (y1 - y0), 0);
  const stripVol = 2 * D.innerZ * D.innerDepth * (p.barStrip + (D.hasTray ? p.dividerT : 0));
  const feltVol = fieldFeltArea * 1e6 * p.feltT;
  const checkerVol = 30 * Math.PI * D.R * D.R * p.checkerT;
  const mass = {
    wood: ((wallVol + stripVol) * 1e-9) * p.density,
    panel: panelVol * 1e-9 * p.density,
    felt: feltVol * 1e-9 * 300,
    checkers: checkerVol * 1e-9 * 1450,
  };
  mass.box = mass.wood + mass.panel + mass.felt;
  mass.total = mass.box + mass.checkers;

  return { parts, felt, pointStrip, hardware, stock, mass };
}

// ---------------------------------------------------------------- checks

export function checks(D) {
  const { p, dt, t, h } = D, J = D.joint;
  const out = [];
  const add = (level, title, detail = '') => out.push({ level, title, detail });

  if (!dt.valid) add('error', 'Dovetails do not fit the wall height', `Wall is ${fmt(h)} mm high; reduce tails, pins or half-pins.`);
  else if (dt.tailBase <= 0) add('error', 'Tails taper to nothing before the baseline', 'Use fewer tails, a shallower slope, narrower pins or a taller wall.');
  else if (dt.tailBase < 3) add('warn', `Tails only ${fmt(dt.tailBase)} mm wide at the baseline`, 'Use fewer tails, a shallower slope, narrower pins or a taller wall.');
  else add('ok', `Dovetails: ${dt.n} tail${dt.n > 1 ? 's' : ''}, ${fmt(dt.tailW)} → ${fmt(dt.tailBase)} mm, pins ${fmt(dt.pin)} → ${fmt(dt.pinBase)} mm`);

  const cut = J.type === 'latches' ? 'step' : 'groove';
  if (p.dtHalfBot < J.zone + 1) add('warn', `Bottom half-pin smaller than the ${cut} zone`, `The ${cut} (${fmt(J.zone)} mm from the bottom edge) would cut through a tail and show on the outside. Make it ≥ ${fmt(J.zone + 1)} mm.`);

  // Bottom joint. Worst case: bottom made in the dry season, then swells the full amount, split over
  // both long edges — and the other way round, made wet, it shrinks that much away from the walls.
  const need = ((D.W - 2 * D.r1) * p.movementPct) / 100 / 2;
  if (J.type === 'latches') {
    if (J.a < 1 || J.b < 1) add('error', 'No room for both latches', `Wall latch + bottom latch = t − r1 − s = ${fmt(J.room)} mm; each needs at least 1 mm.`);
    else {
      if (J.clipped) add('info', `Wall latch limited to t − r1 − s = ${fmt(J.room)} mm`, 'There must be something left for the bottom latch.');
      if (J.a - need < 2) add('warn', `Walls rest on only ${fmt(J.a - need)} mm of the bottom's lip when it has shrunk`, 'Make the wall latch longer.');
      if (J.b - need < 2) add('warn', `The bottom reaches only ${fmt(J.b - need)} mm under the walls when it has shrunk`, 'Make the wall latch shorter (the bottom latch gets longer).');
    }
    if (D.r2 < 2) add('warn', `The bottom's lip is only r2 = ${fmt(D.r2)} mm thick`, 'Along the long sides it is short grain and carries the walls. Make r2 larger.');
    add('info', 'The lap does not hook — the bottom is held by glue (and screws)', 'Glue it only in the middle of the short ends so it can move; see the build steps.');
    add('ok', `Lap: wall latch ${fmt(J.a)} / bottom latch ${fmt(J.b)} mm, one ${fmt(D.k)} mm step`
      + (Math.abs(J.a - J.b) < 1e-9 ? `, one blade height ${fmt(J.gWall)} mm` : `, blades ${fmt(J.gWall)} / ${fmt(J.gPanel)} mm`));
  } else if (J.full < 2) add('error', 'Reveal r1 too large for the wall thickness', `The bottom reaches only t − r1 = ${fmt(J.full)} mm under the wall.`);
  else {
    add('ok', `Grooves: latches ${fmt(J.full)} mm, blade ${fmt(J.gWall)} mm, wall skin ${fmt(J.skin)} mm`);
    if (J.skin < 2) add('warn', `Only ${fmt(J.skin)} mm of wall left outside the groove`, 'This thin skin carries the bottom. Use a larger r1, a smaller s, or the stepped lap.');
  }

  const skinOut = p.hingeOffset - p.hingeDia / 2;
  const skinIn = t - (p.hingeOffset + p.hingeDia / 2);
  if (skinOut < 1) add('warn', `Hinge bore leaves only ${fmt(skinOut)} mm to the outer face`, 'Check the edge distance on your hinge datasheet.');
  if (skinIn < 1) {
    if (p.barStrip > 0 && skinIn + p.barStrip >= 1) add('info', 'Hinge bore runs into the bar strip', 'Glue the bar strip to the hinge wall before drilling.');
    else add('error', `Hinge bore breaks through the inside of the wall`, `Wall ${fmt(t)} mm, bore reaches ${fmt(p.hingeOffset + p.hingeDia / 2)} mm.`);
  }
  if (p.hingeDepth > h - J.zone - 1.5) add('error', `Hinge bore reaches the bottom ${cut}`, `Max. depth ≈ ${fmt(h - J.zone - 1.5)} mm for this wall height.`);
  if (p.hingeInset < t + p.hingeDia) add('warn', 'Outer hinges sit in the dovetail corners', `Move them at least ${fmt(t + p.hingeDia)} mm from the ends.`);

  if (D.barWidth < p.checkerDia) add('warn', `Bar is ${fmt(D.barWidth)} mm — narrower than a checker`, 'Hit checkers will not fit on the bar. Increase the bar strip.');

  if (p.smidge < need) add('warn', `Bottom may swell up to ${fmt(need)} mm per side, s is only ${fmt(p.smidge)} mm`, 'Increase s (and r1 if the outer skin gets thin) or use quartersawn stock.');
  else add('ok', `Bottom movement up to ${fmt(need)} mm per side is covered by s = ${fmt(p.smidge)} mm`, `The reveal on the long sides will vary by about that much over the year.`);

  if (D.hasTray && p.trayW < p.checkerDia + 2) add('warn', 'Bear-off tray narrower than a checker', `Checkers need ≥ ${fmt(p.checkerDia + 2)} mm, flat or on edge.`);
  const tr = D.tray;
  if (tr.rack) {
    if (!tr.rack.fits) add('error', `Compartments (${fmt(tr.rack.Lc)} mm) too short for ${p.rackPer} checkers on edge`, 'Fewer compartments or checkers per compartment, a shorter bay or thinner cross dividers.');
    else add(tr.rack.protrusion > 0 ? 'info' : 'ok', `Rack: ${p.rackSlots} × ${p.rackPer} per player, compartments ${fmt(tr.rack.Lc)} mm, checkers lean ${fmt(tr.rack.angleDeg, 0)}°`,
      tr.rack.protrusion > 0 ? `They stand ${fmt(tr.rack.protrusion)} mm above the rim — fine while playing; for storage they lie flat in the field. Longer compartments or a deeper box make them lean lower.` : '');
    if (p.rackSlots * p.rackPer < 15) add('warn', `Rack holds only ${p.rackSlots * p.rackPer} of 15 checkers per player`);
  } else if (D.hasTray) {
    const piles = Math.ceil(15 / p.rackPer);
    if (piles * (p.checkerDia + 3) > tr.pileRoom) add('warn', `${piles} piles of ${p.rackPer} don't fit beside the bay`, `Room per player ${fmt(tr.pileRoom)} mm — larger piles or a shorter bay.`);
  }
  if (D.hasTray) {
    if (p.bayLen < p.cubeSize + 3 || p.trayW < p.cubeSize + 2) add('warn', 'The doubling cube does not fit the bay', `Needs ≥ ${fmt(p.cubeSize + 3)} mm bay length and tray width.`);
    if (p.bayLen < 2 * p.diceSize + 4 || p.trayW < 2 * p.diceSize + 4) add('info', 'Four dice do not fit side by side in the bay', `Needs ≥ ${fmt(2 * p.diceSize + 4)} × ${fmt(2 * p.diceSize + 4)} mm.`);
  }
  if (p.pointNeck < 1.5 && p.pointStyle !== 'inlay') add('info', `Only ${fmt(p.pointNeck)} mm of felt between the point cut-outs`, 'Fragile — cut with a laser or a very sharp knife against a template.');

  if (p.stackMode === 'closed') add('ok', `Closed: ${fmt(D.closedInterior)} mm felt to felt → ${p.stackCount} checkers stacked + ${fmt(p.stackClear + 2 * p.extraDepth)} mm`);
  else add('ok', `Each half: ${fmt(D.playDepth)} mm felt to rim → ${p.stackCount} checkers stacked + ${fmt(p.stackClear + p.extraDepth)} mm`);
  add('ok', `Point ${fmt(D.pw)} × ${fmt(D.pl)} mm holds ${p.pointCheckers} checkers in a row`);

  const order = { error: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ---------------------------------------------------------------- exports

export function summaryLines(D, B) {
  const { p } = D;
  return [
    ['Open (W × L × H)', `${fmt(2 * D.W)} × ${fmt(D.L)} × ${fmt(D.H)} mm`],
    ['Closed', `${fmt(D.W)} × ${fmt(D.L)} × ${fmt(2 * D.H)} mm`],
    ['Playing field per half', `${fmt(D.fieldX)} × ${fmt(D.innerZ)} mm`],
    ['Point pitch / cut-out', `${fmt(D.pw)} mm / ${fmt(D.pointBase)} × ${fmt(D.pl)} mm`],
    ['Bar width', `${fmt(D.barWidth)} mm`],
    ...(D.hasTray ? [['Bear-off tray per half', `${fmt(p.trayW)} × ${fmt(D.innerZ)} mm`]] : []),
    ['Felt → rim (per half)', `${fmt(D.playDepth)} mm`],
    ['Felt ↔ felt (closed)', `${fmt(D.closedInterior)} mm`],
    ['Wall height h', `${fmt(D.h)} mm`],
    ['Bottom panel', `${fmt(D.tb)} mm`],
    ['Weight (box / with checkers)', `≈ ${fmt(B.mass.box, 1)} / ${fmt(B.mass.total, 1)} kg`],
  ];
}

export function jointSetup(D) {
  const J = D.joint, k = fmt(D.k);
  if (J.type === 'grooves') {
    return [['Fence → blade (inside face)', `${k} mm (= kerf)`], ['Blade height', `${fmt(J.gWall)} mm (= t − r1 + s)`]];
  }
  const fence = ['Fence → blade', `0 — sacrificial fence touching the blade, each pass cuts k = ${k} mm`];
  if (Math.abs(J.a - J.b) < 1e-9) return [fence, ['Blade height', `${fmt(J.gWall)} mm (= latch ${fmt(J.a)} + s), walls and bottom`]];
  return [
    fence,
    ['Blade height — walls', `${fmt(J.gWall)} mm (= bottom latch ${fmt(J.b)} + s)`],
    ['Blade height — bottom', `${fmt(J.gPanel)} mm (= wall latch ${fmt(J.a)} + s)`],
  ];
}

export function setupLines(D) {
  return [
    ...jointSetup(D),
    ['Bottom panel thickness', `${fmt(D.tb)} mm (= r2 + ${D.joint.type === 'latches' ? 'k' : '2k'})`],
    ['Bottom panel size', `${fmt(D.L - 2 * D.r1)} × ${fmt(D.W - 2 * D.r1)} mm`],
    ['Dovetail baseline', `${fmt(D.t)} mm, slope 1:${fmt(D.dt.ratio)} (${fmt(D.dt.angleDeg)}°)`],
    ['Hinge bores', `Ø${fmt(D.hinge.dia)} × ${fmt(D.hinge.depth)} deep, centre ${fmt(D.hinge.offset)} mm from outside, at ${D.hinge.z.map((z) => fmt(z)).join(' / ')} mm`],
  ];
}

export function toMarkdown(D, B, C) {
  const md = [];
  const row = (cells) => `| ${cells.join(' | ')} |`;
  md.push('# Backgammon board — cut list', '');
  for (const [k, v] of summaryLines(D, B)) md.push(`- **${k}:** ${v}`);
  md.push('', '## Parts (both halves)', '', row(['#', 'Part', 'Qty', 'L', 'W', 'T', 'Material', 'Notes']), row(['--:', '---', '--:', '--:', '--:', '--:', '---', '---']));
  B.parts.forEach((r, i) => md.push(row([i + 1, r.part, r.qty, fmt(r.l), fmt(r.w), fmt(r.t), r.material, r.notes])));
  md.push('', '## Felt', '', row(['Part', 'Qty', 'L / height', 'W / base', 'Notes']), row(['---', '--:', '--:', '--:', '---']));
  B.felt.forEach((r) => md.push(row([r.part, r.qty, fmt(r.l), fmt(r.w), r.notes])));
  md.push('', '## Hardware & accessories', '', row(['Item', 'Qty', 'Notes']), row(['---', '--:', '---']));
  B.hardware.forEach((r) => md.push(row([r.item, r.qty, r.notes])));
  md.push('', '## Stock to buy', '', row(['Item', 'Section', 'Net', 'To buy', 'Notes']), row(['---', '---', '---', '---', '---']));
  B.stock.forEach((r) => md.push(row([r.item, r.size, r.amount, r.total, r.notes])));
  md.push('', '## Machine setup', '');
  for (const [k, v] of setupLines(D)) md.push(`- **${k}:** ${v}`);
  const issues = C.filter((c) => c.level === 'error' || c.level === 'warn');
  if (issues.length) {
    md.push('', '## Open issues', '');
    for (const c of issues) md.push(`- ${c.level.toUpperCase()}: ${c.title}${c.detail ? ` — ${c.detail}` : ''}`);
  }
  md.push('', '_All dimensions in mm._');
  return md.join('\n');
}

export function toCSV(D, B) {
  const q = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['Section', 'Part', 'Qty', 'Length_mm', 'Width_mm', 'Thickness_mm', 'Material', 'Notes']];
  for (const r of B.parts) rows.push(['Wood', r.part, r.qty, fmt(r.l), fmt(r.w), fmt(r.t), r.material, r.notes]);
  for (const r of B.felt) rows.push(['Felt', r.part, r.qty, fmt(r.l), fmt(r.w), fmt(D.p.feltT), 'Felt', r.notes]);
  for (const r of B.hardware) rows.push(['Hardware', r.item, r.qty, '', '', '', '', r.notes]);
  return rows.map((r) => r.map(q).join(',')).join('\n');
}
