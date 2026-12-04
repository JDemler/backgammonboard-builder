// Dimensioned 2D drawings (SVG strings) generated from the model.
import { fmt, pinPolys, tailPolys, wallProfile, roundedHull, offsetPoly } from './model.js';

let uid = 0;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const textW = (s) => String(s).length * 6.2 + 4;

/** Maps model mm (x right, y up) onto an SVG canvas of fixed pixel width. */
class Sheet {
  constructor({ x0, x1, y0, y1, width = 460, pad = [30, 30, 30, 30] }) {
    Object.assign(this, { x0, y1, pad, w: width });
    this.s = (width - pad[1] - pad[3]) / (x1 - x0);
    this.h = (y1 - y0) * this.s + pad[0] + pad[2];
    this.out = [];
    this.id = `arrow${++uid}`;
  }
  X(x) { return (x - this.x0) * this.s + this.pad[3]; }
  Y(y) { return (this.y1 - y) * this.s + this.pad[0]; }

  path(pts, cls, close = true, fill = null) {
    if (!pts.length) return;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${this.X(p[0]).toFixed(2)},${this.Y(p[1]).toFixed(2)}`).join('');
    this.out.push(`<path class="${cls}"${fill ? ` style="fill:${fill}"` : ''} d="${d}${close ? 'Z' : ''}"/>`);
  }
  rect(x0, y0, x1, y1, cls) { this.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], cls); }
  line(x0, y0, x1, y1, cls = 'd-line') { this.path([[x0, y0], [x1, y1]], cls, false); }
  circle(x, y, r, cls) { this.out.push(`<circle class="${cls}" cx="${this.X(x).toFixed(2)}" cy="${this.Y(y).toFixed(2)}" r="${(r * this.s).toFixed(2)}"/>`); }
  textPx(px, py, str, { cls = 'd-t', anchor = 'middle' } = {}) {
    this.out.push(`<text class="${cls}" x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="${anchor}">${esc(str)}</text>`);
  }
  text(x, y, str, { dx = 0, dy = 0, ...o } = {}) { this.textPx(this.X(x) + dx, this.Y(y) + dy, str, o); }
  segPx(x1, y1, x2, y2, cls, arrows = false) {
    const m = arrows ? ` marker-start="url(#${this.id})" marker-end="url(#${this.id})"` : '';
    this.out.push(`<line class="${cls}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"${m}/>`);
  }

  /** Horizontal dimension between xa and xb, measured at height y, drawn `off` px away (negative = above). */
  dimH(xa, xb, y, label, off = -14) {
    const yb = this.Y(y), yl = yb + off, X1 = this.X(xa), X2 = this.X(xb), sg = Math.sign(off) || -1;
    this.segPx(X1, yb + sg * 2, X1, yl + sg * 4, 'd-ext');
    this.segPx(X2, yb + sg * 2, X2, yl + sg * 4, 'd-ext');
    this.segPx(X1, yl, X2, yl, 'd-dim', true);
    const ty = off < 0 ? yl - 4 : yl + 12;
    if (Math.abs(X2 - X1) > textW(label)) this.textPx((X1 + X2) / 2, ty, label, { cls: 'd-dt' });
    else this.textPx(Math.max(X1, X2) + 5, yl + 4, label, { cls: 'd-dt', anchor: 'start' });
  }

  /** Vertical dimension between ya and yb, measured at x, drawn `off` px away (negative = left). */
  dimV(ya, yb, x, label, off = -14) {
    const xb = this.X(x), xl = xb + off, Y1 = this.Y(ya), Y2 = this.Y(yb), sg = Math.sign(off) || -1;
    this.segPx(xb + sg * 2, Y1, xl + sg * 4, Y1, 'd-ext');
    this.segPx(xb + sg * 2, Y2, xl + sg * 4, Y2, 'd-ext');
    this.segPx(xl, Y1, xl, Y2, 'd-dim', true);
    const ty = (Y1 + Y2) / 2 + 4;
    this.textPx(off < 0 ? xl - 5 : xl + 5, ty, label, { cls: 'd-dt', anchor: off < 0 ? 'end' : 'start' });
  }

  /** Callout: from model point (x, y) to a label offset by (dx, dy) px. */
  leader(x, y, dx, dy, label) {
    const X = this.X(x), Y = this.Y(y);
    this.out.push(`<circle class="d-dot" cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="1.8"/>`);
    this.segPx(X, Y, X + dx, Y + dy, 'd-ext');
    this.textPx(X + dx + (dx < 0 ? -3 : 3), Y + dy + 4, label, { cls: 'd-dt', anchor: dx < 0 ? 'end' : 'start' });
  }

  svg(title, note = '') {
    const defs = `<defs><marker id="${this.id}" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-arrow" d="M0,1.5 L10,5 L0,8.5z"/></marker></defs>`;
    return `<figure class="drawing"><figcaption>${esc(title)}</figcaption>`
      + `<svg viewBox="0 0 ${Math.ceil(this.w)} ${Math.ceil(this.h)}" role="img" aria-label="${esc(title)}">${defs}${this.out.join('')}</svg>`
      + (note ? `<p class="d-note">${note}</p>` : '') + '</figure>';
  }
}

/** Wall ↔ bottom joint, cross-section, large scale: the bottom floating in its routed groove. */
export function jointDetail(D) {
  const { t, tb } = D, J = D.joint;
  const felt = D.p.feltT, yP = J.gu + tb;
  const xR = t + 14, yTop = J.zone + 10;
  const mmPerPx = (xR + 8) / (460 - 70 - 44);
  const S = new Sheet({ x0: -7, x1: xR + 1, y0: -(2 * 20 + 16) * mmPerPx, y1: yTop, width: 460, pad: [34, 70, 14, 44] });

  S.path(wallProfile(D, [[t, yTop], [0, yTop]]), 'd-wood');
  S.rect(J.inset, J.gu, xR, yP, 'd-panel');
  S.rect(J.inset, yP, xR, J.zone, 'd-felt');
  S.line(-1.5, yTop, t + 1.5, yTop, 'd-break');
  S.line(xR, J.gu - 1, xR, J.zone + 1, 'd-break');
  S.line(-6, 0, t + 6, 0, 'd-ground');

  S.text(t / 2, (yTop + J.zone) / 2, 'wall', { cls: 'd-lbl', dy: 4 });
  S.text((t + xR) / 2, (J.gu + yP) / 2, 'bottom', { cls: 'd-lbl', dy: 4 });
  if (felt >= 1.5) S.text((t + xR) / 2, yP + felt / 2, 'felt', { cls: 'd-lbl d-lbl-light', dy: 4 });

  S.dimH(0, t, yTop, `t ${fmt(t)}`, -16);
  S.dimV(0, J.gu, 0, `${fmt(J.gu)}`, -16);
  S.dimV(J.gu, J.zone, 0, `groove ${fmt(J.gw)}`, -16);
  S.dimV(J.gu, yP, xR, `bottom ${fmt(tb)}`, 14);
  S.dimV(yP, J.zone, xR, `felt ${fmt(felt)}`, 14);
  S.dimH(t - J.gd, t, 0, `depth ${fmt(J.gd)}`, 18);
  S.dimH(J.inset, t, 0, `in groove ${fmt(J.engage)}`, 38);
  if (J.s > 0) S.leader(J.inset - J.s / 2, J.gu + tb / 2, -30, -44, `s ${fmt(J.s)}`);

  return S.svg('Detail — felted bottom in its routed groove (section, any wall)',
    `Router table: Ø${fmt(J.gw)} straight bit ${fmt(J.gd)} mm high, fence ${fmt(J.gu)} mm from the bit; wall inside face down, bottom edge on the fence. `
    + `The felt is glued onto the bottom (${fmt(D.panel.l)} × ${fmt(D.panel.w)} × ${fmt(tb)}) edge to edge first; together they go into the groove. `
    + `Not glued — the bottom floats, ${fmt(J.s)} mm free on each side.`);
}

/** Dovetail layout: tail board outside face + pin board end grain. */
export function dovetailDrawing(D) {
  const { t, h, dt } = D, J = D.joint;
  if (!dt.valid) return '<p class="warn">Dovetail layout does not fit the wall height — see the checks.</p>';
  const tailLen = t + 20, pinX0 = tailLen + 18;
  const S = new Sheet({ x0: -1, x1: pinX0 + t + 1, y0: 0, y1: h, width: 460, pad: [40, 66, 30, 62] });

  const pts = [[tailLen, 0], [t, 0]];
  for (const poly of tailPolys(D, 0, t)) pts.push(poly[1], poly[0], poly[3], poly[2]);
  pts.push([t, h], [tailLen, h]);
  S.path(pts, 'd-wood');
  S.line(t, 0, t, h, 'd-scribe');
  for (const v of new Set(J.wall.map((b) => b[1]))) S.line(t, v, tailLen, v, 'd-hidden');
  S.text(tailLen, h, 'tail board — outside face', { anchor: 'end', dy: -26, cls: 'd-cap' });

  for (const poly of pinPolys(D)) S.path(poly.map(([w, v]) => [pinX0 + w, v]), 'd-endgrain');
  for (const [v0, v1, wm] of J.wall) if (wm < t - 1e-9) S.rect(pinX0 + Math.max(0, wm), v0, pinX0 + t, v1, 'd-hidden');
  S.text(pinX0 + t / 2, h, 'pin board — end', { dy: -26, cls: 'd-cap' });
  S.text(pinX0, 0, 'out', { dy: 13, cls: 'd-dt' });
  S.text(pinX0 + t, 0, 'in', { dy: 13, cls: 'd-dt' });

  const ys = [0, ...dt.tails.flat(), h];
  for (let i = 0; i < ys.length - 1; i++) S.dimV(ys[i], ys[i + 1], 0, fmt(ys[i + 1] - ys[i]), -14);
  S.dimH(0, t, h, `${fmt(t)}`, -10);
  S.dimV(0, h, pinX0 + t, `h ${fmt(h)}`, 14);

  return S.svg(`Dovetails — ${dt.n} tail${dt.n > 1 ? 's' : ''}, 1:${fmt(dt.ratio)} (${fmt(dt.angleDeg)}°)`,
    `Measured on the outside face (left chain). Tails ${fmt(dt.tailW)} → ${fmt(dt.tailBase)} mm, pins ${fmt(dt.pin)} → ${fmt(dt.pinBase)} mm, `
    + `taper ${fmt(dt.taper, 2)} mm per side. Baseline = wall thickness ${fmt(t)} mm. `
    + `The bottom groove (dashed) runs out in the tail board's half-pin socket; in the pin board it is stopped `
    + `${fmt(J.stop)} mm before the end, so it stays hidden inside the bottom half-pin.`);
}

/** Cross-section through the closed box (across X, at mid length). */
export function sectionDrawing(D) {
  const { W, H, t, p } = D, J = D.joint, yF = D.y.felt;
  const S = new Sheet({ x0: 0, x1: W, y0: 0, y1: 2 * H, width: 460, pad: [16, 92, 34, 16] });
  const tray = (flip) => {
    const Y = (y) => (flip ? 2 * H - y : y);
    const P = (pts, cls) => S.path(pts.map(([x, y]) => [x, Y(y)]), cls);
    const box = (x0, x1, y0, y1, cls) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], cls);
    const prof = wallProfile(D);
    const wall = (x0, d) => P(prof.map(([w, v]) => [x0 + d * w, v]), 'd-wood');
    wall(0, 1);
    wall(W, -1);
    box(D.panel.x0, D.panel.x1, J.gu, D.y.panelTop, 'd-panel');
    box(D.panel.x0, D.panel.x1, D.y.panelTop, yF, 'd-felt');
    if (D.hasTray) box(D.x.div0, D.x.div1, yF, H, 'd-wood');
    if (p.barStrip > 0) box(t, t + p.barStrip, yF, H, 'd-wood');
    const e = p.hingeOffset, hd = p.hingeDia / 2;
    box(e - hd, e + hd, H - p.hingeDepth, H, 'd-brass');
  };
  tray(false);
  tray(true);

  const cx = D.x.field0 + D.fieldX * 0.62;
  for (let i = 0; i < p.stackCount; i++) S.rect(cx - D.R, yF + i * p.checkerT, cx + D.R, yF + (i + 1) * p.checkerT, i % 2 ? 'd-checker2' : 'd-checker');

  S.dimH(0, W, 0, `${fmt(W)}`, 18);
  S.dimV(0, H, W, `${fmt(H)}`, 12);
  S.dimV(0, 2 * H, W, `${fmt(2 * H)}`, 50);
  S.dimV(yF, 2 * H - yF, cx + D.R, `${fmt(D.closedInterior)}`, 12);
  return S.svg('Section — closed box (across, through the middle)',
    `Felt ↔ felt ${fmt(D.closedInterior)} mm, felt → rim ${fmt(D.playDepth)} mm per half. The felt is glued onto the bottom and sits in the groove with it; bar strip and divider stand on it. Brass = hinge bore Ø${fmt(p.hingeDia)} × ${fmt(p.hingeDepth)}.`);
}

/** Top view of the open board. */
export function topDrawing(D) {
  const { W, L, t, p } = D;
  const S = new Sheet({ x0: -W, x1: W, y0: 0, y1: L, width: 460, pad: [30, 60, 34, 8] });
  const Z = (z) => L - z; // near end (player side) at the bottom
  for (const sx of [1, -1]) {
    const X = (x) => sx * x;
    const wood = p.woodColor;
    S.path([[X(0), Z(0)], [X(W), Z(0)], [X(W), Z(L)], [X(0), Z(L)]], 'd-wood', true, wood);
    S.path([[X(t), Z(t)], [X(W - t), Z(t)], [X(W - t), Z(L - t)], [X(t), Z(L - t)]], 'd-felt', true, p.feltColor);
    if (p.barStrip > 0) S.path([[X(t), Z(t)], [X(t + p.barStrip), Z(t)], [X(t + p.barStrip), Z(L - t)], [X(t), Z(L - t)]], 'd-wood', true, wood);
    if (D.hasTray) {
      const tr = D.tray, sd = D.slots.depth, dd = D.slots.divDepth;
      S.path([[X(D.x.div0), Z(t - sd)], [X(D.x.div1), Z(t - sd)], [X(D.x.div1), Z(L - t + sd)], [X(D.x.div0), Z(L - t + sd)]], 'd-wood', true, wood);
      for (const [z0, z1] of tr.crosses) S.path([[X(tr.x0 - dd), Z(z0)], [X(tr.x1 + sd), Z(z0)], [X(tr.x1 + sd), Z(z1)], [X(tr.x0 - dd), Z(z1)]], 'd-wood', true, wood);
      for (const [z0, z1] of tr.ribs) S.path([[X(tr.x0), Z(z0)], [X(tr.x1), Z(z0)], [X(tr.x1), Z(z1)], [X(tr.x0), Z(z1)]], 'd-rib');
    }
    for (const z of D.hinge.z) S.circle(X(p.hingeOffset), Z(z), p.hingeDia / 2, 'd-brass');
  }
  for (const pt of D.points) {
    const sx = pt.tray === 'A' ? 1 : -1, hw = D.pointBase / 2;
    const fill = pt.fill === 'wood' ? p.bottomColor : pt.fill === 'A' ? p.pointColorA : p.pointColorB;
    S.path([[sx * (pt.xc - hw), Z(pt.zBase)], [sx * (pt.xc + hw), Z(pt.zBase)], [sx * pt.xc, Z(pt.zTip)]], 'd-pointWood', true, fill);
  }
  for (const c of D.checkers) S.circle((c.tray === 'A' ? 1 : -1) * c.x, Z(c.z), D.R - 0.5, c.color === 'white' ? 'd-checker' : 'd-checker2');

  const pA = D.points[0]; // point 1, tray A near row
  S.dimH(-W, W, L, `${fmt(2 * W)}`, -14);
  S.dimH(0, W, 0, `${fmt(W)}`, 16);
  S.dimH(pA.xc - D.pw / 2, pA.xc + D.pw / 2, 0, `${fmt(D.pw)}`, 16);
  S.dimV(0, L, W, `${fmt(L)}`, 26);
  S.dimV(Z(pA.zBase), Z(pA.zTip), W, `${fmt(D.pl)}`, 8);
  if (D.hasTray) S.dimH(-D.x.tray1, -D.x.div1, 0, `${fmt(p.trayW)}`, 16); // tray of the left half
  return S.svg('Top view — open board',
    `Bar ${fmt(D.barWidth)} mm. Point pitch ${fmt(D.pw)} mm, cut-outs ${fmt(D.pointBase)} × ${fmt(D.pl)} mm, gap between tips ${fmt(p.centerGap)} mm.`
    + `${D.hasTray ? ` Bear-off trays ${fmt(p.trayW)} mm${D.tray.rack ? `, ${p.rackSlots} × ${p.rackPer} per player, compartments ${fmt(D.tray.rack.Lc)} mm` : ''}, cube & dice bay ${fmt(p.bayLen)} mm in the middle.` : ''} Brass dots = hinges at ${D.hinge.z.map((z) => fmt(z)).join(' / ')} mm.`);
}

/**
 * 1:1 cutting template for the ground felt of one half (cut two): one piece the size of the bottom panel,
 * glued on edge to edge before the glue-up. Units are mm, so it prints at true size and laser-cutter software imports it at scale.
 * The triangles are also the inlay pieces.
 */
export function feltTemplate(D) {
  const P = D.panel, X = P.w, Z = P.l;
  const hb = D.pointBase / 2;
  const f = (v) => +v.toFixed(3);
  const tris = D.points.filter((q) => q.tray === 'A').map((pt) => {
    const pts = [[pt.xc - hb, pt.zBase], [pt.xc + hb, pt.zBase], [pt.xc, pt.zTip]].map(([x, z]) => `${f(x - P.x0)},${f(z - P.z0)}`);
    return `  <polygon points="${pts.join(' ')}"/>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Backgammon ground felt, one half (cut 2) = bottom panel size, ${fmt(X)} × ${fmt(Z)} mm, 12 cut-outs ${fmt(D.pointBase)} × ${fmt(D.pl)} mm.
     Glue onto the bottom panel edge to edge. Left edge = hinge wall (bar side). -->
<svg xmlns="http://www.w3.org/2000/svg" width="${f(X)}mm" height="${f(Z)}mm" viewBox="0 0 ${f(X)} ${f(Z)}">
<g fill="none" stroke="#ff0000" stroke-width="0.1">
  <rect x="0" y="0" width="${f(X)}" height="${f(Z)}"/>
${tris.join('\n')}
</g>
</svg>
`;
}

/**
 * Inside face of a wall (or the divider) with its routed groove and slots, for laying out the router
 * cuts. `groove` = [u0, u1] or null, `slots` = [[u0, u1]] running from `v0` to the top.
 */
function faceDrawing({ len, h, t, groove, gu, zone, slots, v0, title, note, baselines }) {
  const stopped = groove && groove[0] > 1e-9;
  const S = new Sheet({ x0: 0, x1: len, y0: 0, y1: h, width: 460, pad: [34, 58, stopped ? 52 : 34, 58] });
  S.rect(0, 0, len, h, 'd-wood');
  if (baselines) { S.line(t, 0, t, h, 'd-scribe'); S.line(len - t, 0, len - t, h, 'd-scribe'); }
  if (groove) {
    S.rect(groove[0], gu, groove[1], zone, 'd-cut');
    S.dimV(0, gu, 0, fmt(gu), -12);
    S.dimV(gu, zone, 0, fmt(zone - gu), -34);
    if (stopped) S.dimH(0, groove[0], 0, fmt(groove[0]), 16);
  }
  slots.forEach(([a, b], i) => {
    S.rect(a, v0, b, h, 'd-cut');
    S.text((a + b) / 2, h, fmt(a), { cls: 'd-dt', dy: i % 2 ? -18 : -6 });
  });
  if (slots.length) S.dimV(v0, h, len, fmt(h - v0), 12);
  S.dimH(0, len, 0, fmt(len), stopped ? 32 : 16);
  return S.svg(title, note);
}

/** Router layout of the bottom groove and the divider slots: inside faces of the walls and the divider. */
export function slotDrawings(D) {
  const { t, h, p } = D, J = D.joint, Sl = D.slots;
  const base = { t, h, gu: J.gu, zone: J.zone, v0: Sl.v0 };
  const face = (id) => {
    const w = D.walls.find((q) => q.id === id), pin = w.joint === 'pin';
    return { ...base, len: w.len, baselines: true, groove: pin ? [J.stop, w.len - J.stop] : [0, w.len], slots: Sl.walls[id], pin };
  };
  const grooveNote = (pin) => `Groove ${fmt(J.gw)} × ${fmt(J.gd)} deep, ${fmt(J.gu)} mm above the bottom edge, `
    + (pin ? `stopped ${fmt(J.stop)} mm before each end (its round end stays inside the half-pin). ` : 'through (it runs out in the half-pin sockets). ');
  const out = [];
  const end = face('far');
  out.push(faceDrawing({
    ...end, title: `Inside face — end wall (${end.pin ? 'pins' : 'tails'}), hinge-wall end on the left`,
    note: grooveNote(end.pin) + (D.hasTray ? `Divider slot ${fmt(p.dividerT)} × ${fmt(Sl.depth)} deep, from the rim down to ${fmt(Sl.v0)} mm. ` : '')
      + 'Both end walls of a half are the same, measured from the hinge-wall end. Red dashed = dovetail baselines.',
  }));
  const front = face('front');
  out.push(faceDrawing({
    ...front, title: `Inside face — front wall (${front.pin ? 'pins' : 'tails'}), far end on the left`,
    note: grooveNote(front.pin) + (Sl.walls.front.length ? `Cross-divider slots ${fmt(p.crossT)} × ${fmt(Sl.depth)} deep, from the rim down to ${fmt(Sl.v0)} mm; numbers = slot start from the far end. ` : '')
      + 'The hinge wall is grooved the same way, without slots.',
  }));
  if (D.hasTray && Sl.divider.length) {
    const off = t - Sl.depth;
    out.push(faceDrawing({
      len: D.innerZ + 2 * Sl.depth, h: D.playDepth, t, groove: null, slots: Sl.divider.map(([a, b]) => [a - off, b - off]), v0: 0,
      title: 'Tray divider — tray side',
      note: `${fmt(p.dividerT)} mm thick; cross-divider slots ${fmt(p.crossT)} × ${fmt(Sl.divDepth)} deep, full height; numbers = slot start from its end. `
        + `Its ends go ${fmt(Sl.depth)} mm into the end walls' slots.`,
    }));
  }
  return out.join('');
}

// ---------------------------------------------------------------- router templates

const rectVW = (v0, v1, w0, w1) => [[v0, w0], [v1, w0], [v1, w1], [v0, w1]];

/** Slot edges that guide the bushing, measured along the outside face (w = 0) from the wall's bottom edge. */
function guideEdges(D, tp) {
  const R = D.rt, out = [];
  for (const s of tp.slots) {
    if (tp.name === 'pin') { out.push(s.cl(0) - R.Rb / R.ca, s.cr(0) + R.Rb / R.ca); continue; }
    const vs = s.C.map((q) => q[0]);
    if (s.guide.includes(0)) out.push(Math.min(...vs) - R.Rb);
    if (s.guide.includes(1)) out.push(Math.max(...vs) + R.Rb);
  }
  return out.sort((a, b) => a - b);
}

/** Top view of one station of a router template, over the wall's end as it looks once routed. */
export function routerDrawing(D, which) {
  const R = D.rt, tp = R[which], p = D.p, { t, h, dt } = D;
  const tail = which === 'tail', T = p.tplT;
  const v0 = Math.min(tp.S.v0, -T) - 3, v1 = tp.S.v1 + 3, w0 = tp.S.w0 - 2, w1 = Math.max(tp.S.w1, t + T) + 2;
  const nEdges = guideEdges(D, tp).length;
  const S = new Sheet({ x0: v0, x1: v1, y0: -w1, y1: -w0, width: 460, pad: [32 + 14 * nEdges, 64, 34, 64] });
  const P = (pts, cls) => S.path(pts.map(([v, w]) => [v, -w]), cls);

  if (tail) {
    P(rectVW(0, h, 0, t), 'd-cut');
    for (const [a, b] of dt.tails) P(rectVW(a, b, 0, t), 'd-endgrain');
  } else {
    P(rectVW(0, h, 0, t), 'd-endgrain');
    for (const [a, b] of dt.tails) P([[a, 0], [b, 0], [b - dt.taper, t], [a + dt.taper, t]], 'd-cut');
  }
  P(rectVW(v0 + 1, v1 - 1, t, t + T), 'd-jig');            // fence (under the plate)
  P(rectVW(-T, 0, t - R.stopD, t), 'd-jig');                // stop
  for (const s of tp.slots) P(roundedHull(s.C, R.Rb), 'd-slot');

  // bushing and bit at the far end of the first slot, against its guiding edge
  const s0 = tp.slots[0];
  const c = tail ? s0.C[1] : s0.C[0];
  S.circle(c[0], -c[1], R.Rb, 'd-bush');
  S.circle(c[0], -c[1], tail ? R.Rt : R.rs, 'd-bit');

  // guiding edges measured from the stop (= the wall's bottom edge), at the outside face
  const off = -((0 - tp.S.w0) * S.s + 10);
  guideEdges(D, tp).forEach((e, i) => S.dimH(0, e, 0, fmt(e), off - 14 * i));
  S.dimV(0, -t, v1 - 2, `t ${fmt(t)}`, 10);
  S.text(h / 2, -w1, 'inside face → fence, router comes in from here', { cls: 'd-cap', dy: 22 });
  S.leader(-T / 2, -(t - R.stopD / 2), -18, 26, 'stop');
  S.leader(v0 + 3, -(t + T / 2), -6, 22, 'fence');

  const fp = tp.fingers.length ? ` Fingers ${tp.fingers.map((x) => fmt(x)).join(' / ')} mm.` : '';
  const title = tail
    ? `Tail template — Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}° dovetail bit, bushing Ø${fmt(p.bushDia)} (station L)`
    : `Pin template — Ø${fmt(p.sbDia)} straight bit, bushing Ø${fmt(p.bushDia)} (station L)`;
  const note = tail
    ? `Straight slots; the bit's ${fmt(p.dbAngle)}° makes the slope. Slot edges sit (bushing − bit) / 2 = ${fmt(R.offDt, 2)} mm outside the flanks at the baseline. `
      + `Pushes from the air in front of the inside face to 1 mm past the outside face. Dimensions: guiding slot edges from the stop (= the wall's bottom edge).${fp}`
    : `Slanted slots, ${fmt(p.dbAngle)}° like the tails. Slot edges sit (bushing − bit) / 2 = ${fmt((R.Rb - R.rs), 2)} mm outside the flanks`
      + `${p.dtFit ? `, plus the fit allowance ${fmt(p.dtFit, 2)} mm` : ''}. Dimensions: slot edges where they cross the outside face, from the stop.${fp}`;
  return S.svg(title, `${note} Bit tip ${fmt(R.setting)} mm below the router base. Plate ${fmt(tp.W, 0)} × ${fmt(tp.Dp, 0)} mm; station R is the mirror image.`);
}

/**
 * 1:1 laser file (mm) for one router template: plate with both stations, fence, two stops.
 * Red = cut (kerf-compensated), blue = engrave. Assembly: the fence's tabs go into the plate,
 * pressed against the slots' edges nearer the wall; the stops' tabs into the fence likewise.
 */
export function routerTemplateSVG(D, which) {
  const R = D.rt, tp = R[which], p = D.p, { t, h } = D;
  const T = p.tplT, k2 = p.laserKerf / 2, { g, yFence } = tp.sheet;
  const n3 = (x) => +x.toFixed(3);
  const path = (pts, dx = 0, dy = 0) => `  <path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n3(x + dx)},${n3(y + dy)}`).join('')}Z"/>`;
  const rectXY = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const text = (x, y, s, size = 3.2, anchor = 'start') =>
    `  <text x="${n3(x)}" y="${n3(y)}" font-size="${size}" text-anchor="${anchor}">${esc(s)}</text>`;
  const cut = [], eng = [];
  const tail = which === 'tail';

  // Plate: outline, bushing slots (both stations), tab slots for the fence.
  cut.push(path(offsetPoly(rectXY(0, 0, tp.W, tp.Dp), k2), g, g));
  tp.at.forEach((at) => {
    for (const s of tp.slots) cut.push(path(roundedHull(s.C.map(([v, w]) => at(v, w)), R.Rb - k2), g, g));
    eng.push(path([at(0, 0), at(h, 0), at(h, t), at(0, t)], g, g));                         // the wall's end
    eng.push(path([at(-T, t - R.stopD), at(0, t - R.stopD), at(0, t), at(-T, t)], g, g));   // the stop below
  });
  const yRef = tp.Yo + t;   // fence face = the wall's inside face
  for (const x of tp.tabs) cut.push(path(offsetPoly(rectXY(x - 0.15, yRef, x + tp.tabW + 0.15, yRef + T + 0.3), -k2), g, g));

  const head = tail
    ? `TAIL TEMPLATE  ·  dovetail bit Ø${fmt(p.dbDia)} × ${fmt(p.dbAngle)}°  ·  guide bushing Ø${fmt(p.bushDia)}`
    : `PIN TEMPLATE  ·  straight bit Ø${fmt(p.sbDia)}  ·  guide bushing Ø${fmt(p.bushDia)}${p.dtFit ? `  ·  fit ${p.dtFit > 0 ? '+' : ''}${fmt(p.dtFit, 2)}` : ''}`;
  eng.push(text(g + 8, g + 10, head, 4.2));
  eng.push(text(g + 8, g + 16, `Bit tip ${fmt(R.setting)} mm below the router base (template ${fmt(T)} + wall ${fmt(t)} + ${fmt(p.dtProud)} proud)`));
  eng.push(text(g + 8, g + 21, 'Wall end-up: inside face against the fence, outside face against a support board'));
  if (tail) eng.push(text(g + 8, g + 26, 'Dovetail bit cannot plunge: start in the air on the fence side, push through, pull back'));
  const yLbl = g + tp.Dp - 18;
  eng.push(text(g + tp.XL + h / 2, yLbl, 'L', 9, 'middle'), text(g + tp.XL + h / 2, yLbl + 6, 'bottom edge left', 3.2, 'middle'));
  eng.push(text(g + tp.XR - h / 2, yLbl, 'R', 9, 'middle'), text(g + tp.XR - h / 2, yLbl + 6, 'bottom edge right', 3.2, 'middle'));

  // Fence, seen from the operator: tabs up into the plate, a notch where the bit passes each station,
  // slots for the two stops below the notches.
  const ft = -(T - 0.3);
  const feats = [...tp.tabs.map((x) => [x, x + tp.tabW, ft]), ...tp.notches.map(([a, b]) => [a, b, tp.zNotch])].sort((a, b) => a[0] - b[0]);
  const fence = [[0, 0]];
  for (const [a, b, z] of feats) fence.push([a, 0], [a, z], [b, z], [b, 0]);
  fence.push([tp.W, 0], [tp.W, tp.Hf], [0, tp.Hf]);
  cut.push(path(offsetPoly(fence, k2), g, yFence));
  const zt = [tp.zs0 + 4, tp.zs0 + tp.stopH - 4];
  cut.push(path(offsetPoly(rectXY(tp.XL - T - 0.3, zt[0], tp.XL, zt[1]), -k2), g, yFence));
  cut.push(path(offsetPoly(rectXY(tp.XR, zt[0], tp.XR + T + 0.3, zt[1]), -k2), g, yFence));
  eng.push(text(g + tp.W / 2, yFence + tp.Hf - 4, `${tail ? 'TAIL' : 'PIN'} TEMPLATE · FENCE`, 3.2, 'middle'));

  // Stops: body against the wall's bottom edge, tab through the fence.
  const sd = R.stopD, tl = T - 0.3, sh = tp.stopH;
  const stop = [[0, 0], [sd, 0], [sd, 4], [sd + tl, 4], [sd + tl, sh - 4], [sd, sh - 4], [sd, sh], [0, sh]];
  const yStop = yFence + tp.Hf + g;
  for (let i = 0; i < 2; i++) cut.push(path(offsetPoly(stop, k2), g + i * (sd + T + g), yStop));

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Backgammon board, ${tail ? 'tail' : 'pin'} router template, 1:1, mm. Red: cut (kerf ${fmt(p.laserKerf, 2)} mm compensated), blue: engrave.
     Fence tabs into the plate, pressed towards the wall side; stop tabs into the fence, pressed towards the wall's edge. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${n3(tp.sheet.w)}mm" height="${n3(tp.sheet.h)}mm" viewBox="0 0 ${n3(tp.sheet.w)} ${n3(tp.sheet.h)}">
<g fill="none" stroke="#ff0000" stroke-width="0.1">
${cut.join('\n')}
</g>
<g fill="none" stroke="#0000ff" stroke-width="0.1">
${eng.filter((e) => e.includes('<path')).join('\n')}
</g>
<g fill="#0000ff" font-family="Arial, Helvetica, sans-serif">
${eng.filter((e) => e.includes('<text')).join('\n')}
</g>
</svg>
`;
}
