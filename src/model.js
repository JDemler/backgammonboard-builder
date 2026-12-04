// Backgammon board — parametric model.
//
// Pure functions only (no DOM, no three.js), so it can be checked with plain node:
//   node -e "import('./src/model.js').then(m => console.log(m.compute({})))"
//
// Units: millimetres. Coordinates of ONE half ("tray"); the other half is its mirror image.
//   X  across the tray:  0 = outer face of the hinge wall,  W = outer face of the front wall
//   Y  up:               0 = bottom edge of the walls (on the table), H = rim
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
  { id: 'router', title: 'Router templates (laser-cut)' },
  { id: 'bottom', title: 'Bottom & slots (routed)' },
  { id: 'hinge', title: 'Hinges (Einbohrscharniere)' },
  { id: 'material', title: 'Material & look' },
];

const num = (key, group, label, def, min, max, step, extra = {}) =>
  ({ key, group, label, def, min, max, step, unit: 'mm', ...extra });
const byRouter = (p) => p.dtMethod === 'router';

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
  num('dividerT', 'tray', 'Tray divider thickness', 6, 3, 15, 0.5, { help: '= width of its slots in the end walls (router bit Ø)' }),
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
  num('crossT', 'tray', 'Cross divider thickness', 4, 2, 10, 0.5, { help: '= width of its slots in the front wall and the divider' }),
  num('bayLen', 'tray', 'Cube & dice bay length', 60, 0, 200, 1,
    { help: 'In the middle of each tray: cube in the right half, dice in the left' }),
  num('cubeSize', 'tray', 'Doubling cube', 22, 12, 40, 0.5),
  num('diceSize', 'tray', 'Dice', 15, 8, 22, 0.5),

  {
    key: 'dtMethod', group: 'dovetail', label: 'Cut with', type: 'select', def: 'router',
    options: [['router', 'router + laser-cut templates'], ['hand', 'by hand (any slope)']],
  },
  num('dtTails', 'dovetail', 'Tails per corner', 1, 1, 6, 1,
    { unit: 'pcs', int: true, help: 'Router: the checks say how many fit with your bits' }),
  num('dtRatio', 'dovetail', 'Slope 1 :', 8, 4, 12, 0.5, { unit: '', when: (p) => p.dtMethod === 'hand' }),
  num('dtPin', 'dovetail', 'Pin width (narrow side)', 3.5, 1, 40, 0.5,
    { help: 'Router: at least the dovetail bit\'s width at the outside face (see the checks)' }),
  num('dtHalfTop', 'dovetail', 'Top half-pin (narrow side)', 5, 1, 20, 0.5),
  num('dtHalfBot', 'dovetail', 'Bottom half-pin (narrow side)', 15, 1, 30, 0.5,
    { help: 'Hides the bottom groove — should be ≥ groove offset + bottom thickness + 1' }),

  num('dbDia', 'router', 'Dovetail bit Ø (at the tip)', 19.1, 6, 40, 0.1, { when: byRouter }),
  num('dbAngle', 'router', 'Dovetail bit angle', 7, 4, 16, 0.5,
    { unit: '°', when: byRouter, help: 'Sets the slope of the dovetails (7° ≈ 1:8.1)' }),
  num('dbHeight', 'router', 'Dovetail bit cutting height', 22.2, 5, 50, 0.1, { when: byRouter }),
  num('sbDia', 'router', 'Straight bit Ø', 12, 3, 30, 0.5,
    { when: byRouter, help: 'Cuts the pins. A smaller bit allows narrower tails' }),
  num('bushDia', 'router', 'Guide bushing Ø (outside)', 24, 8, 50, 0.1, { when: byRouter }),
  num('routerBase', 'router', 'Router base Ø', 150, 80, 250, 5,
    { when: byRouter, help: 'Sizes the template plates so the base is supported everywhere' }),
  num('tplT', 'router', 'Template sheet thickness', 6, 3, 12, 0.5,
    { when: byRouter, help: 'MDF / birch ply / acrylic — at least as thick as the bushing sticks out below the base' }),
  num('laserKerf', 'router', 'Laser kerf', 0.2, 0, 0.6, 0.01,
    { when: byRouter, help: 'Width of the laser\'s cut — compensated in the SVG. Measure it on a test square' }),
  num('dtFit', 'router', 'Fit: gap per flank', 0, -0.3, 0.5, 0.05,
    { when: byRouter, help: '+ looser, − tighter. Goes into the pin template only, so after a test joint you re-cut just that one' }),
  num('dtProud', 'router', 'Rout deeper than t (proud)', 0.5, 0, 3, 0.1,
    { when: byRouter, help: 'Tails and pins stand proud by this; plane them flush after the glue-up' }),

  num('grooveW', 'bottom', 'Groove width = bit Ø', 10, 4, 20, 0.5,
    { help: 'The bottom goes into the groove with its felt on: bottom thickness = this − felt thickness' }),
  num('grooveUp', 'bottom', 'Groove above the bottom edge', 4, 2, 20, 0.5, { help: 'Wall left below the groove' }),
  num('grooveDepth', 'bottom', 'Groove depth', 6, 2, 15, 0.5, { help: 'Into the inside face of the walls; ≤ half the wall thickness' }),
  num('smidge', 'bottom', 'Clearance s in the groove', 1.5, 0, 4, 0.1, { help: 'Room for the bottom to swell' }),
  num('movementPct', 'bottom', 'Bottom: seasonal movement', 0.7, 0, 3, 0.1,
    { unit: '%', help: 'Across the grain. ≈ 0.5–0.8 % quartersawn, 1–1.5 % flatsawn' }),
  num('slotDepth', 'bottom', 'Divider slot depth', 4, 1.5, 10, 0.5,
    { help: 'Tray divider and cross dividers stand in routed slots this deep (in the divider: at most half its thickness)', when: (p) => p.trayW > 0 }),

  num('hingeCount', 'hinge', 'Hinges', 2, 2, 5, 1, { unit: 'pcs', int: true }),
  num('hingeDia', 'hinge', 'Hinge / bore Ø', 10, 4, 20, 0.5),
  num('hingeDepth', 'hinge', 'Bore depth per half', 11, 4, 40, 0.5, { help: 'From your hinge\'s datasheet' }),
  num('hingeOffset', 'hinge', 'Bore centre from outer face', 7, 2, 20, 0.5,
    { help: 'From your hinge\'s datasheet (180° opening)' }),
  num('hingeInset', 'hinge', 'Outer hinges from box end', 80, 20, 250, 1),

  num('density', 'material', 'Hardwood density', 700, 300, 1200, 10, { unit: 'kg/m³' }),
  num('waste', 'material', 'Waste allowance', 20, 0, 100, 5, { unit: '%' }),
  { key: 'woodColor', group: 'material', label: 'Wood — frame', type: 'color', def: '#9b6a3f' },
  { key: 'bottomColor', group: 'material', label: 'Wood — bottom', type: 'color', def: '#9b6a3f' },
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
  const t = p.wallT, s = p.smidge;
  const R = p.checkerDia / 2;

  // Playing field
  const pw = p.checkerDia + p.pointClear;                    // point width
  const pl = p.pointCheckers * p.checkerDia + p.pointExtra;  // point length
  const pointBase = pw - p.pointNeck;                         // width of the cut-out at its base
  const fieldX = 6 * pw + 2 * p.fieldMargin;
  const innerZ = 2 * p.fieldMargin + 2 * pl + p.centerGap;
  const hasTray = p.trayW > 0;
  const innerX = p.barStrip + fieldX + (hasTray ? p.dividerT + p.trayW : 0);

  // Depth. The walls stand on the table; the felt's top face (felt on the bottom, both in the groove)
  // is `joint.zone` above their bottom edge.
  const stackH = p.stackCount * p.checkerT + p.stackClear;
  const playDepth = (p.stackMode === 'closed' ? stackH / 2 : stackH) + p.extraDepth; // felt top → rim
  const joint = jointLayout(p, t);
  const tb = joint.tb;                      // bottom panel thickness (wood only)
  const innerDepth = playDepth + p.feltT;   // panel top → rim
  const h = playDepth + joint.zone;         // wall height
  const H = h;                              // one half: table → rim

  const W = innerX + 2 * t;
  const L = innerZ + 2 * t;

  const x = { bar0: t, field0: t + p.barStrip };
  x.field1 = x.field0 + fieldX;
  x.div0 = x.field1;
  x.div1 = x.div0 + (hasTray ? p.dividerT : 0);
  x.tray1 = W - t;
  const y = { wallBottom: 0, panelBottom: joint.gu, panelTop: joint.gu + tb, felt: joint.zone, rim: H };
  // The bottom floats in the groove: s short of its floor all round.
  const pi = joint.inset;
  const panel = { x0: pi, x1: W - pi, z0: pi, z1: L - pi, w: W - 2 * pi, l: L - 2 * pi };

  // Dovetail layout, measured on the outside face of the pin board (tails widest there).
  // Routed: the slope is the dovetail bit's angle.
  const n = p.dtTails, m = p.dtMethod === 'router' ? Math.tan((p.dbAngle * Math.PI) / 180) : 1 / p.dtRatio, taper = t * m;
  const tailW = (h - p.dtHalfBot - p.dtHalfTop - (n - 1) * p.dtPin) / n;
  const tails = [];
  if (tailW > 0) {
    let v = p.dtHalfBot;
    for (let j = 0; j < n; j++) { tails.push([v, v + tailW]); v += tailW + p.dtPin; }
  }
  const dt = {
    n, ratio: 1 / m, m, taper, angleDeg: (Math.atan(m) * 180) / Math.PI, method: p.dtMethod,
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
    { id: 'hinge', name: 'Hinge wall', len: L, joint: longJoint, origin: [0, 0, L], u: [0, 0, -1], w: [1, 0, 0], explode: [-1, 0, 0] },
    { id: 'front', name: 'Front wall', len: L, joint: longJoint, origin: [W, 0, 0], u: [0, 0, 1], w: [-1, 0, 0], explode: [1, 0, 0] },
    { id: 'far', name: 'Far end wall', len: W, joint: shortJoint, origin: [0, 0, 0], u: [1, 0, 0], w: [0, 0, 1], explode: [0, 0, -1] },
    { id: 'near', name: 'Near end wall', len: W, joint: shortJoint, origin: [W, 0, L], u: [-1, 0, 0], w: [0, 0, -1], explode: [0, 0, 1] },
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

  // Routed slots for the tray dividers, open at the rim, down to the felt (v from the wall's bottom edge).
  // Per wall: [u0, u1] along the wall. The divider has the cross dividers' slots too (full height).
  const slots = {
    depth: p.slotDepth, divDepth: Math.min(p.slotDepth, p.dividerT / 2), v0: y.felt,
    walls: { hinge: [], front: [], far: [], near: [] }, divider: [],
  };
  if (hasTray) {
    slots.walls.far.push([x.div0, x.div1]);
    slots.walls.near.push([W - x.div1, W - x.div0]);
    for (const c of tray.crosses) { slots.walls.front.push([...c]); slots.divider.push([...c]); }
  }

  const D = {
    p, t, s, joint, h, tb, H, W, L, R, pw, pl, pointBase, fieldX, innerX, innerZ, hasTray,
    stackH, playDepth, innerDepth, closedInterior: 2 * playDepth, panel, slots,
    barWidth: 2 * (t + p.barStrip), x, y, dt, hinge, walls, points, checkers, stacks, tray,
  };
  D.rt = routerLayout(D);
  return D;
}

// ---------------------------------------------------------------- router templates
//
// Through dovetails with a hand router, a guide bushing and two laser-cut templates (the
// Leigh / Keller way): the wall stands end-up in the vise, the template lies on its end, the
// router rides on the template and the bit cuts down into the end, t + proud deep.
//   tail template: dovetail bit, straight slots — the bit's angle makes the tails' slope
//   pin template:  straight bit, slots slanted like the tails seen from the end
// Station frame (v, w): v along the joint from the wall's bottom edge, w through the thickness
// (0 = outside face, t = inside face). The operator stands on the inside face's side, where the
// template's fence is; the bit starts in the air there and exits on the outside face into a
// sacrificial support board. Each slot is stored as C, the region the bit's (= bushing's)
// centre may visit (convex); the hole in the template is C grown by the bushing radius.
// Every template has two mirrored stations: L for wall ends whose bottom edge is on the
// operator's left, R for the others.

const TAB_W = 16;          // fence tabs
const STOP_H = 24;         // stop height (along the wall)

function routerLayout(D) {
  const { p, t, h, dt } = D;
  if (p.dtMethod !== 'router') return null;
  const al = (p.dbAngle * Math.PI) / 180, ta = Math.tan(al), ca = Math.cos(al), sa = Math.sin(al);
  const Rt = p.dbDia / 2, Rb = p.bushDia / 2, rs = p.sbDia / 2, T = p.tplT, f = p.dtFit;
  const depth = t + p.dtProud;          // bit tip below the wall's end (= the template's underside)
  const Rtop = Rt - depth * ta;         // dovetail bit radius at the wall's end
  const { tails, taper } = dt, n = tails.length;
  const tw = [-1, t + Rt + 1];          // tail template: bit centre from 1 mm past the outside face to clear of the inside face
  const pw = [-(1 + rs * sa), t + rs + 1];
  const R = {
    valid: dt.valid, depth, setting: T + depth, Rt, Rb, rs, Rtop, T, ta, ca, stopD: t - 1,
    offDt: Rb - Rt,                     // tail template: slot edge outside the flank (at the baseline)
    offS: (Rb - rs) / ca,               // pin template: slot edge outside the flank, measured along v
    pinMin: 2 * Rt - 2 * taper,         // narrowest interior pin (outside face) the dovetail bit can leave
    tailMin: 2 * pw[1] * ta + 2 * rs / ca - 2 * f, // narrowest tail (outside face) the straight bit can clear
    roughOK: rs <= Rtop,                // the straight bit stays inside the dovetail bit's cut
  };
  // What to aim for: + room for the bushing to move, and ≥ 3 mm fingers in both templates.
  R.pinNeed = Math.max(R.pinMin + 1, (3 + 2 * Rb - 2 * rs) / ca + 2 * f - 2 * pw[0] * ta);
  R.tailNeed = Math.max(R.tailMin, 3 + 2 * R.offDt + 2 * taper);
  const halves = p.dtHalfBot + p.dtHalfTop;
  R.nMax = Math.max(0, Math.floor((h - halves + R.pinNeed) / (R.tailNeed + R.pinNeed)));
  R.hFor = (k) => halves + k * R.tailNeed + (k - 1) * R.pinNeed;
  if (!dt.valid) return R;

  const rect = (v0, v1, [w0, w1]) => [[v0, w0], [v1, w0], [v1, w1], [v0, w1]];
  // Tail template. The edge slots run on past the wall's edge, so one pass clears the half-pin
  // socket; 3 mm extra keeps the bushing free in its slot. Interior slots: one per pin.
  const tailSlots = [];
  const e0 = tails[0][0] + taper - Rt;                    // bit centre on the bottom half-pin's flank
  tailSlots.push({ C: rect(Math.min(e0 - 3, Rtop - 1), e0, tw), guide: [1] });
  for (let j = 0; j < n - 1; j++) {
    const c0 = tails[j][1] - taper + Rt, c1 = tails[j + 1][0] + taper - Rt;
    tailSlots.push({ C: rect(c0, Math.max(c0, c1), tw), guide: [0, 1], play: c1 - c0 });
  }
  const e1 = tails[n - 1][1] - taper + Rt;
  tailSlots.push({ C: rect(e1, Math.max(e1 + 3, h - Rtop + 1), tw), guide: [0] });

  // Pin template: one slanted slot per tail. The fit allowance f widens each socket flank.
  const pinSlots = tails.map(([A, B]) => {
    const cl = (w) => A + w * ta - f + rs / ca, cr = (w) => B - w * ta + f - rs / ca;
    const wx = (B - A + 2 * f - 2 * rs / ca) / (2 * ta);  // where the two centre lines meet
    const [w0, w1] = pw;
    const C = wx >= w1 ? [[cl(w0), w0], [cr(w0), w0], [cr(w1), w1], [cl(w1), w1]]
      : wx > w0 ? [[cl(w0), w0], [cr(w0), w0], [cl(wx), wx]] : [[(A + B) / 2, w0]];
    return { C, guide: [0, 1], play: cr(w1) - cl(w1), cl, cr };
  });

  // Template material left between neighbouring slots (the fingers).
  const fingers = (slots) => slots.slice(1).map((s, i) => polyDist(slots[i].C, s.C) - 2 * Rb);

  const layout = (slots, reach, name) => {
    const bb = (pad) => {
      const vs = slots.flatMap((s) => s.C.map((q) => q[0])), ws = slots.flatMap((s) => s.C.map((q) => q[1]));
      return { v0: Math.min(...vs) - pad, v1: Math.max(...vs) + pad, w0: Math.min(...ws) - pad, w1: Math.max(...ws) + pad };
    };
    const S = bb(Rb);                   // the holes
    const N = bb(reach + 2);            // where the bit passes the fence → notches in the fence
    const M = Math.max(30, p.routerBase / 2 - Rb);
    const XL = Math.max(M - S.v0, TAB_W + 8 - N.v0);                        // station L: wall's bottom edge
    const XR = XL + Math.max(2 * S.v1 + 10, 2 * N.v1 + TAB_W + 8);          // station R (mirrored)
    const W = XL + XR, Yo = M - S.w0, Dp = Yo + S.w1 + M;
    const zNotch = depth + 3, zs0 = depth + 5, Hf = zs0 + STOP_H + 8;
    const g = 6, yFence = g + Dp + g + T;                                    // sheet layout: plate, fence, stops
    return {
      name, slots, reach, S, N, M, XL, XR, W, Dp, Yo, zNotch, zs0, Hf, fingers: fingers(slots),
      tabW: TAB_W, stopH: STOP_H, tabs: [4, W / 2 - TAB_W / 2, W - 4 - TAB_W],
      notches: [[XL + N.v0, XL + N.v1], [XR - N.v1, XR - N.v0]],
      sheet: { g, yFence, w: W + 2 * g, h: yFence + Hf + g + STOP_H + g },
      // station frame → plate (X right, Y towards the operator)
      at: [(v, w) => [XL + v, Yo + w], (v, w) => [XR - v, Yo + w]],
    };
  };
  R.tail = layout(tailSlots, Rt, 'tail');
  R.pin = layout(pinSlots, rs, 'pin');
  return R;
}

// ---------------------------------------------------------------- 2D helpers

const area2 = (P) => P.reduce((a, [x, y], i) => { const [x2, y2] = P[(i + 1) % P.length]; return a + x * y2 - x2 * y; }, 0);

function cleanPoly(P) {
  const Q = [];
  for (const q of P) { const l = Q[Q.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-9) Q.push(q); }
  while (Q.length > 1 && Math.hypot(Q[0][0] - Q.at(-1)[0], Q[0][1] - Q.at(-1)[1]) <= 1e-9) Q.pop();
  return Q;
}

/**
 * Convex polygon P grown by r (edges pushed out, corners rounded, arcs sampled every `step` rad):
 * the hole a guide bushing of radius r needs so its centre can reach every point of P.
 */
export function roundedHull(P, r, step = Math.PI / 60) {
  const Q = cleanPoly(P), n = Q.length;
  const arc = (c, a0, d, out) => {
    const k = Math.max(1, Math.ceil(Math.abs(d) / step));
    for (let j = 0; j <= k; j++) { const a = a0 + (d * j) / k; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
  };
  if (n === 1) { const out = []; arc(Q[0], 0, 2 * Math.PI, out); return out.slice(0, -1); }
  const s = area2(Q) >= 0 ? 1 : -1;
  const nrm = Q.map((a, i) => {
    const b = Q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    return Math.atan2(-s * dx / len, s * dy / len);
  });
  const out = [];
  Q.forEach((c, i) => {
    const a0 = nrm[(i - 1 + n) % n];
    let d = nrm[i] - a0;
    if (Math.abs(d) < 1e-9) d = 0;
    if (s > 0) { while (d < 0) d += 2 * Math.PI; } else { while (d > 0) d -= 2 * Math.PI; }
    if (n === 2) d = s * Math.PI;
    arc(c, a0, d, out);
  });
  return cleanPoly(out);
}

/** Simple polygon offset with mitred corners; d > 0 grows it (laser kerf compensation). */
export function offsetPoly(P, d) {
  const Q = cleanPoly(P), n = Q.length;
  if (!d || n < 3) return Q;
  const s = area2(Q) >= 0 ? 1 : -1;
  const L = Q.map((a, i) => {
    const b = Q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    return { p: [a[0] + (d * s * dy) / len, a[1] - (d * s * dx) / len], dir: [dx, dy] };
  });
  return Q.map((_, i) => {
    const A = L[(i - 1 + n) % n], B = L[i];
    const cross = A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0];
    if (Math.abs(cross) < 1e-12) return B.p;
    const u = ((B.p[0] - A.p[0]) * B.dir[1] - (B.p[1] - A.p[1]) * B.dir[0]) / cross;
    return [A.p[0] + u * A.dir[0], A.p[1] + u * A.dir[1]];
  });
}

/** Smallest distance between two convex polygons that don't overlap (points and segments allowed). */
function polyDist(P, Q) {
  const seg = (q, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const u = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy);
  };
  let m = Infinity;
  for (const [A, B] of [[P, Q], [Q, P]]) for (const q of A) for (let i = 0; i < B.length; i++) m = Math.min(m, seg(q, B[i], B[(i + 1) % B.length]));
  return m;
}

/**
 * Wall ↔ bottom joint: the bottom, with the felt glued on edge to edge, floats in a routed groove in
 * the inside face of all four walls. Groove width gw = bottom tb + felt.
 *   wall:  bands [v0, v1, wMax] up from the wall's bottom edge to `zone`; in each band the wall keeps
 *          w ∈ [0, wMax]. Above `zone` it has its full thickness t.
 * The groove (width gw, depth gd) runs through in the tail boards — it comes out in
 * the socket of the bottom half-pin — and stops `stop` short of the ends in the pin boards, so it stays
 * hidden inside the half-pin. The bottom's edge sits s short of the groove's floor (`inset` from outside).
 */
function jointLayout(p, t) {
  const gu = p.grooveUp, gw = p.grooveW, tb = gw - p.feltT, gd = Math.min(p.grooveDepth, t - 1), s = Math.min(p.smidge, gd);
  return {
    gu, gw, tb, gd, s, zone: gu + gw,
    inset: t - gd + s,         // the bottom's edge, from the box's outer face
    engage: gd - s,            // how far the bottom reaches into the groove
    stop: t - gd,              // pin boards: the groove stops this far from the end (full width)
    wall: [[0, gu, t], [gu, gu + gw, t - gd]],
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
  const J = D.joint, S = D.slots, P = D.panel;
  const groove = (j) => `groove ${fmt(J.gw)} × ${fmt(J.gd)} deep, ${fmt(J.gu)} above the bottom edge (inside), `
    + (j === 'pins' ? `stopped ${fmt(J.stop)} mm before each end` : 'through');
  const vSlot = `from the rim down to ${fmt(S.v0)} above the bottom edge`;
  const endSlot = D.hasTray ? `; slot ${fmt(p.dividerT)} × ${fmt(S.depth)} deep for the tray divider, ${fmt(D.x.div0)}–${fmt(D.x.div1)} mm from the hinge-wall end, ${vSlot}` : '';
  const nc = S.walls.front.length;
  const frontSlots = nc ? `; ${nc} slots ${fmt(p.crossT)} × ${fmt(S.depth)} deep for the cross dividers, ${vSlot}` : '';

  const parts = [
    { part: 'Hinge wall (long side)', qty: 2, l: D.L, w: D.h, t: D.t, material: 'Hardwood — frame', notes: `${longJ} both ends; ${groove(longJ)}; ${D.hinge.count} hinge bores Ø${fmt(p.hingeDia)} × ${fmt(p.hingeDepth)}` },
    { part: 'Front wall (long side)', qty: 2, l: D.L, w: D.h, t: D.t, material: 'Hardwood — frame', notes: `${longJ} both ends; ${groove(longJ)}${frontSlots}` },
    { part: 'End wall (short side)', qty: 4, l: D.W, w: D.h, t: D.t, material: 'Hardwood — frame', notes: `${shortJ} both ends; ${groove(shortJ)}${endSlot}` },
    { part: 'Bottom panel', qty: 2, l: P.l, w: P.w, t: D.tb, material: 'Hardwood — bottom, grain along L', notes: `felt glued on top edge to edge, then both float in the groove, no glue; ${fmt(J.engage)} mm in the groove and ${fmt(J.s)} mm free on each side; shows through the point cut-outs` },
  ];
  if (p.barStrip > 0) parts.push({ part: 'Bar strip', qty: 2, l: D.innerZ, w: D.playDepth, t: p.barStrip, material: 'Hardwood — frame', notes: 'stands on the felt; glue to the hinge wall' });
  if (D.hasTray) parts.push({ part: 'Bear-off divider', qty: 2, l: D.innerZ + 2 * S.depth, w: D.playDepth, t: p.dividerT, material: 'Hardwood — frame', notes: `stands on the felt, ends in the end walls' slots; tray ${fmt(p.trayW)} mm wide`
    + (nc ? `; ${nc} slots ${fmt(p.crossT)} × ${fmt(S.divDepth)} deep, full height, on the tray side` : '') });
  if (nc) parts.push({ part: 'Tray cross divider', qty: 2 * nc, l: p.trayW + S.depth + S.divDepth, w: D.playDepth, t: p.crossT, material: 'Hardwood — frame', notes: 'stands on the felt; slides into the slots in the front wall and the divider' });
  if (D.tray.ribs.length) parts.push({ part: 'Rack rib', qty: 2 * D.tray.ribs.length, l: p.trayW, w: RIB_H, t: RIB_T, material: 'Hardwood — frame', notes: `stop for the lower edge of each checker (they lean ${fmt(D.tray.rack.angleDeg, 0)}°); glue onto the felt between tray divider and front wall` });

  const tri = `${fmt(D.pointBase)} × ${fmt(D.pl)}`;
  const felt = [
    { part: 'Ground felt — whole bottom panel', qty: 2, l: D.panel.l, w: D.panel.w, notes: `glued onto the bottom panel edge to edge before the glue-up, goes into the groove with it (bar strip and dividers stand on it); 12 triangular cut-outs, base × height ${tri} (see felt template)` },
  ];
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
  if (D.rt?.tail) {
    const s = [D.rt.tail.sheet, D.rt.pin.sheet];
    hardware.push(
      { item: `Template sheet ${fmt(p.tplT)} mm (MDF, birch ply or acrylic)`, qty: 2, notes: `laser-cut: tail template ${fmt(s[0].w, 0)} × ${fmt(s[0].h, 0)}, pin template ${fmt(s[1].w, 0)} × ${fmt(s[1].h, 0)} mm` },
      { item: `Router bits: Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}° dovetail, Ø${fmt(p.sbDia)} straight; guide bushing Ø${fmt(p.bushDia)}`, qty: 1, notes: 'plus a centring pin for the bushing' },
      { item: 'Sacrificial support board (≥ 18 mm, ≥ router base wide)', qty: 1, notes: 'clamped against the outside face while routing' },
    );
  }

  // Stock
  const waste = 1 + p.waste / 100;
  const runPerTray = 2 * D.L + 2 * D.W + 3 * 4 + 2 * 25; // 3 saw cuts + trimming both ends
  const wallBoardW = Math.ceil(D.h + 5);
  const panelArea = 2 * P.l * P.w / 1e6;
  const fieldFeltArea = felt.filter((f) => f.part.startsWith('Ground felt')).reduce((a, f) => a + f.qty * f.l * f.w, 0) / 1e6;
  const stock = [
    { item: 'Wall stock', size: `${fmt(D.t)} × ${wallBoardW} mm`, amount: `2 × ${fmt(runPerTray / 1000, 2)} m`, total: `${fmt((2 * runPerTray * waste) / 1000, 2)} m incl. waste`, notes: 'one continuous board per half so the grain wraps around the corners' },
    { item: 'Bottom stock', size: `${fmt(D.tb)} mm finished`, amount: `2 × ${fmt(P.l, 0)} × ${fmt(P.w, 0)}`, total: `${fmt(panelArea * waste, 2)} m² incl. waste`, notes: `shows through the points — pick nice boards; quartersawn if you can (half the movement); glue up with the grain along L, then thickness so bottom + felt slide into the ${fmt(J.gw)} mm groove` },
  ];
  if (p.barStrip > 0 || D.hasTray) {
    const len = (p.barStrip > 0 ? 2 * D.innerZ : 0) + (D.hasTray ? 2 * (D.innerZ + 2 * S.depth) : 0) + 2 * nc * (p.trayW + S.depth + S.divDepth + 5);
    const thick = Math.max(p.barStrip, D.hasTray ? p.dividerT : 0);
    if (D.tray.ribs.length) {
      const ribLen = 2 * D.tray.ribs.length * (p.trayW + 3);
      stock.push({ item: 'Rib strip', size: `${fmt(RIB_T)} × ${fmt(RIB_H)} mm`, amount: `${fmt(ribLen / 1000, 2)} m`, total: `${fmt((ribLen * waste) / 1000, 2)} m incl. waste`, notes: 'rip from an offcut of the wall stock' });
    }
    stock.push({ item: 'Strip stock (bar / dividers)', size: `${fmt(thick)} × ${fmt(D.playDepth + 3, 0)} mm`, amount: `${fmt(len / 1000, 2)} m`, total: `${fmt((len * waste) / 1000, 2)} m incl. waste`, notes: '' });
  }
  stock.push(
    { item: 'Ground felt', size: `${fmt(p.feltT)} mm`, amount: `${fmt(fieldFeltArea, 3)} m²`, total: `${fmt(fieldFeltArea * waste, 3)} m² incl. waste`, notes: `pieces ≥ ${fmt(P.w + 10, 0)} × ${fmt(P.l + 10, 0)} mm (glue on oversize, trim flush with the panel)` },
  );
  for (const c of p.pointStyle === 'inlay' ? ['A', 'B'] : p.pointStyle === 'alternate' ? ['B'] : []) {
    stock.push({ item: `Inlay felt ${c}`, size: `${fmt(p.feltT)} mm`, amount: '12 triangles', total: `strip ${fmt(pointStrip.l, 0)} × ${fmt(pointStrip.w, 0)} mm`, notes: 'same thickness as the ground felt; triangles nest alternately' });
  }

  // Mass (mm³ → m³ = 1e-9)
  const perimeter = 2 * (D.L + D.W);
  const cutArea = J.wall.reduce((a, [v0, v1, wm]) => a + Math.max(0, D.t - wm) * (v1 - v0), 0);
  const wallVol = 2 * (2 * D.L * D.h * D.t + 2 * (D.W - 2 * D.t) * D.h * D.t - perimeter * cutArea);
  const panelVol = 2 * P.l * P.w * D.tb;
  const stripVol = 2 * D.innerZ * D.playDepth * (p.barStrip + (D.hasTray ? p.dividerT : 0));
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

  if (D.rt) routerChecks(D, add);

  if (p.dtHalfBot < J.zone + 1) add('warn', 'Bottom half-pin smaller than the groove zone', `The bottom groove (up to ${fmt(J.zone)} mm from the bottom edge) would cut through a tail and show on the outside. Make it ≥ ${fmt(J.zone + 1)} mm.`);

  // Bottom in its groove. Worst case: made in the dry season, it swells the full amount, split over
  // both long edges — and the other way round, made wet, it shrinks that much out of the groove.
  const need = (D.panel.w * p.movementPct) / 100 / 2;
  if (p.grooveDepth > t - 1) add('error', `Groove deeper than the wall allows`, `Wall ${fmt(t)} mm — the groove is limited to ${fmt(J.gd)} mm.`);
  else if (J.gd > t / 2 + 1e-9) add('warn', `The groove leaves only ${fmt(t - J.gd)} mm of the ${fmt(t)} mm wall`, 'Keep it at most half the wall thickness.');
  if (J.gu < 3) add('warn', `Only ${fmt(J.gu)} mm of wall below the groove`, 'That lip breaks off easily — make it ≥ 3 mm.');
  if (J.engage - need < 2) add('warn', `The bottom sits only ${fmt(J.engage - need)} mm in the groove when it has shrunk`, 'Deeper groove or a smaller s.');
  else add('ok', `Bottom ${fmt(J.tb)} + felt ${fmt(p.feltT)} mm in a ${fmt(J.gw)} × ${fmt(J.gd)} mm groove, ${fmt(J.engage)} mm in it on each side`);
  if (J.tb < 3) add('error', `Bottom only ${fmt(J.tb)} mm thick`, `Groove ${fmt(J.gw)} − felt ${fmt(p.feltT)}. Use a wider groove (bigger bit).`);
  else if (J.tb < 5) add('warn', `Bottom only ${fmt(J.tb)} mm thick`, `Groove ${fmt(J.gw)} − felt ${fmt(p.feltT)}: a thin solid-wood panel this size may cup. Use a wider groove (bigger bit).`);
  if (J.stop - J.gw / 2 < 1) add('warn', 'The stopped grooves run out at the ends of the pin boards',
    `The routed groove's round end reaches ${fmt(J.stop - J.gw / 2)} mm from the end, so it shows. Use a shallower or narrower groove, or round the bottom's corners and stop the groove earlier.`);

  if (D.hasTray) {
    const S = D.slots;
    if (S.depth > t / 2 + 1e-9) add('warn', `Divider slots ${fmt(S.depth)} mm deep in ${fmt(t)} mm walls`, 'Keep them at most half the wall thickness.');
    if (S.walls.front.length && S.divDepth < S.depth - 1e-9) add('info', `Cross-divider slots in the divider only ${fmt(S.divDepth)} mm deep`, `Half of the ${fmt(p.dividerT)} mm divider; ${fmt(S.depth)} mm in the front wall.`);
  }

  const skinOut = p.hingeOffset - p.hingeDia / 2;
  const skinIn = t - (p.hingeOffset + p.hingeDia / 2);
  if (skinOut < 1) add('warn', `Hinge bore leaves only ${fmt(skinOut)} mm to the outer face`, 'Check the edge distance on your hinge datasheet.');
  if (skinIn < 1) {
    if (p.barStrip > 0 && skinIn + p.barStrip >= 1) add('info', 'Hinge bore runs into the bar strip', 'Glue the bar strip to the hinge wall before drilling.');
    else add('error', `Hinge bore breaks through the inside of the wall`, `Wall ${fmt(t)} mm, bore reaches ${fmt(p.hingeOffset + p.hingeDia / 2)} mm.`);
  }
  if (p.hingeDepth > h - J.zone - 1.5) add('error', 'Hinge bore reaches the bottom groove', `Max. depth ≈ ${fmt(h - J.zone - 1.5)} mm for this wall height.`);
  if (p.hingeInset < t + p.hingeDia) add('warn', 'Outer hinges sit in the dovetail corners', `Move them at least ${fmt(t + p.hingeDia)} mm from the ends.`);

  if (D.barWidth < p.checkerDia) add('warn', `Bar is ${fmt(D.barWidth)} mm — narrower than a checker`, 'Hit checkers will not fit on the bar. Increase the bar strip.');

  if (J.s < need) add('warn', `Bottom may swell up to ${fmt(need)} mm per side, s is only ${fmt(J.s)} mm`, 'Increase s (and the groove depth) or use quartersawn stock.');
  else add('ok', `Bottom movement up to ${fmt(need)} mm per side is covered by s = ${fmt(J.s)} mm`);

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

function routerChecks(D, add) {
  const { p, dt, h } = D, R = D.rt;
  const bits =`Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}° dovetail bit`;
  const fits = R.nMax >= 1
    ? `With h = ${fmt(h)} mm there is room for ${R.nMax} tail${R.nMax > 1 ? 's' : ''}`
      + (dt.n > R.nMax ? `; ${dt.n} tails need h ≥ ${fmt(R.hFor(dt.n))} mm (tails ≥ ${fmt(R.tailNeed)}, pins ≥ ${fmt(R.pinNeed)} mm on the outside).` : '.')
    : `Not even one tail fits h = ${fmt(h)} mm with these bits — smaller half-pins or a smaller straight bit.`;
  if (p.dbHeight < R.depth) add('error', `The dovetail bit cuts only ${fmt(p.dbHeight)} mm deep`, `It has to reach t + proud = ${fmt(R.depth)} mm into the wall's end.`);
  add('info', `The dovetail bit is up to ${fmt(2 * R.Rtop)} mm wide inside the guide bushing`,
    `Check that the bushing's bore clears it. The bushing may stick out at most ${fmt(p.tplT)} mm (the template's thickness) below the base.`);
  add('ok', `Router: ${bits} for the tails, Ø${fmt(p.sbDia)} straight bit for the pins, bushing Ø${fmt(p.bushDia)}`,
    `Slope 1:${fmt(dt.ratio, 2)} from the bit. Bit tip ${fmt(R.setting)} mm below the router base for both.`);
  if (!dt.valid) return;

  const pinPlay = Math.min(...R.tail.slots.filter((s) => s.play !== undefined).map((s) => s.play));
  const tailPlay = Math.min(...R.pin.slots.map((s) => s.play));
  if (dt.n > 1 && pinPlay < -1e-9) {
    add('error', `Pins too narrow for the ${bits}`,
      `The bit is ${fmt(R.pinMin)} mm wide at the outside face of the pin board, so interior pins can't be narrower — aim for ≥ ${fmt(R.pinNeed)} mm. ${fits}`);
  } else if (dt.n > 1 && pinPlay < 0.5) {
    add('warn', 'Pin slots leave the bushing no room to move', `Make the pins ≥ ${fmt(R.pinMin + 1)} mm (narrow side) so the slots are a bit wider than the bushing.`);
  }
  if (tailPlay < -1e-9) {
    add('error', `Tails too narrow for the Ø${fmt(p.sbDia)} mm straight bit`,
      `Tails must be ≥ ${fmt(R.tailMin)} mm on the outside (here ${fmt(dt.tailW)}). ${dt.n > 1 ? fits : ''} A smaller straight bit allows narrower tails.`);
  }
  if (pinPlay < -1e-9 || tailPlay < -1e-9) return;
  for (const [name, fg] of [['tail', R.tail.fingers], ['pin', R.pin.fingers]]) {
    const m = Math.min(Infinity, ...fg);
    if (m < 1.5) add('error', `The ${name} template's fingers are only ${fmt(m)} mm wide`, 'They would break. Wider tails / pins or a smaller bushing.');
    else if (m < 3) add('warn', `The ${name} template's fingers are only ${fmt(m)} mm wide`, 'Fragile in MDF — use birch ply or acrylic, or make the tails / pins wider.');
  }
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
    ['Bottom panel (+ felt)', `${fmt(D.panel.l)} × ${fmt(D.panel.w)} × ${fmt(D.tb)} (+ ${fmt(p.feltT)}) mm`],
    ['Weight (box / with checkers)', `≈ ${fmt(B.mass.box, 1)} / ${fmt(B.mass.total, 1)} kg`],
  ];
}

/** Router setup for the bottom groove and the divider slots. */
export function slotSetup(D) {
  const { p } = D, J = D.joint, S = D.slots;
  const pins = D.walls[0].joint === 'pin' ? 'long walls' : 'end walls', tails = pins === 'long walls' ? 'end walls' : 'long walls';
  const out = [
    ['Router — bottom groove', `Ø${fmt(J.gw)} straight bit, ${fmt(J.gd)} mm deep, fence ${fmt(J.gu)} mm from the bit (wall's bottom edge on the fence); `
      + `through in the ${tails}, stopped ${fmt(J.stop)} mm before each end in the ${pins}`],
  ];
  if (D.hasTray) {
    const z = (r) => r.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(', ');
    out.push(['Router — divider slots', `Ø${fmt(p.dividerT)} bit, ${fmt(S.depth)} mm deep, from the rim down to ${fmt(S.v0)} mm above the bottom edge; end walls at ${fmt(D.x.div0)}–${fmt(D.x.div1)} mm from the hinge-wall end`]);
    if (S.walls.front.length) out.push(['Router — cross-divider slots', `Ø${fmt(p.crossT)} bit; front wall ${fmt(S.depth)} mm deep, same height, at ${z(S.walls.front)} mm from the far end; `
      + `divider ${fmt(S.divDepth)} mm deep, full height, at ${z(S.divider.map(([a, b]) => [a - D.t + S.depth, b - D.t + S.depth]))} mm from its end`]);
  }
  return out;
}

export function setupLines(D) {
  const { p } = D, R = D.rt;
  const router = R ? [
    ['Router — tails', `Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}° dovetail bit, bushing Ø${fmt(p.bushDia)}, tail template; bit tip ${fmt(R.setting)} mm below the base (template ${fmt(p.tplT)} + t ${fmt(D.t)} + ${fmt(p.dtProud)} proud)`],
    ['Router — pins', `Ø${fmt(p.sbDia)} straight bit, bushing Ø${fmt(p.bushDia)}, pin template; same depth, ${fmt(R.setting)} mm`],
  ] : [];
  return [
    ...slotSetup(D),
    ['Bottom panel', `${fmt(D.panel.l)} × ${fmt(D.panel.w)} × ${fmt(D.tb)} mm + ${fmt(p.feltT)} felt (inner size + 2 × ${fmt(D.joint.engage)})`],
    ['Dovetail baseline', `${fmt(D.t)} mm, slope 1:${fmt(D.dt.ratio, R ? 2 : 1)} (${fmt(D.dt.angleDeg)}°)${R ? ' — from the bit' : ''}`],
    ...router,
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
