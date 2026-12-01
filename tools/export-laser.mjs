#!/usr/bin/env node
// Export the laser files without the browser: router templates (tails, pins) and the felt template.
//
//   node tools/export-laser.mjs                                   default parameters
//   node tools/export-laser.mjs backgammon-params.json            parameters from the app's Save button
//   node tools/export-laser.mjs 'http://localhost:8765/#wallT=15' parameters from the app's Link button
//
// Options: --out DIR   where to write (default: laser/)
//          --force     write even if the checks report errors
import fs from 'node:fs';
import path from 'node:path';
import { defaults, sanitize, compute, checks, fmt } from '../src/model.js';
import { routerTemplateSVG, feltTemplate } from '../src/drawings.js';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, name === '--force' ? 1 : 2).at(1) ?? true; };
const force = flag('--force');
const outDir = flag('--out') || 'laser';
const src = args[0];

let input = {};
if (src && src.endsWith('.json')) input = JSON.parse(fs.readFileSync(src, 'utf8'));
else if (src) input = Object.fromEntries(new URLSearchParams(src.includes('#') ? src.slice(src.indexOf('#') + 1) : src));
const D = compute(sanitize({ ...defaults(), ...input }));

const issues = checks(D).filter((c) => c.level === 'error' || c.level === 'warn');
for (const c of issues) console.log(`${c.level.toUpperCase()}: ${c.title}${c.detail ? ` — ${c.detail}` : ''}`);
if (issues.some((c) => c.level === 'error') && !force) {
  console.error('\nNot written: fix the errors first (or pass --force).');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const write = (name, text) => { fs.writeFileSync(path.join(outDir, name), text); console.log(`wrote ${path.join(outDir, name)}`); };
write('backgammon-felt-template.svg', feltTemplate(D));
const R = D.rt;
if (R?.tail) {
  write('backgammon-router-template-tails.svg', routerTemplateSVG(D, 'tail'));
  write('backgammon-router-template-pins.svg', routerTemplateSVG(D, 'pin'));
  const { p } = D;
  console.log(`\nWall ${fmt(D.t)} × ${fmt(D.h)} mm, ${D.dt.n} tail${D.dt.n > 1 ? 's' : ''}, layout from the bottom edge: `
    + `${fmt(p.dtHalfBot)} | ${D.dt.tails.map(([a, b]) => fmt(b - a)).join(` | ${fmt(p.dtPin)} | `)} | ${fmt(p.dtHalfTop)} mm`);
  console.log(`Sheets (${fmt(p.tplT)} mm): tails ${fmt(R.tail.sheet.w, 0)} × ${fmt(R.tail.sheet.h, 0)} mm, pins ${fmt(R.pin.sheet.w, 0)} × ${fmt(R.pin.sheet.h, 0)} mm`);
  console.log(`Bit tip ${fmt(R.setting)} mm below the router base for both bits. Red = cut, blue = engrave.`);
} else if (D.p.dtMethod !== 'router') console.log('Dovetails are set to "by hand" — no router templates.');
