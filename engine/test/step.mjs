// The STEP module (engine/step): OrcaSlicer's own STEP tests (tests/libslic3r/test_step.cpp) on
// its test files, and the 3MF the app makes of a STEP file opens in the engine as one object
// with a part per solid.
//   node engine/test/step.mjs
// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEngine, ORCA } from './run-engine.mjs';

const here = import.meta.dirname;
const work = resolve(here, '../../.work');
const data = resolve(work, 'orca-src/tests/data');
const { default: createStepModule } = await import(resolve(process.env.STEP_DIST ?? resolve(work, 'build-step/dist'), 'step.mjs'));
const S = await createStepModule({ print: () => {}, printErr: () => {} });

/** step_read on a file: the parts, or the error. */
function read(path, split = false) {
  S.FS.writeFile('/in.step', readFileSync(path));
  const p = S.ccall('step_read', 'number', ['string', 'number', 'number', 'number'], ['/in.step', 0.003, 0.5, split ? 1 : 0]);
  if (!p) return { error: S.UTF8ToString(S._step_error()) };
  const buf = S.HEAPU8.slice(p, p + S._step_size()).buffer;
  const dv = new DataView(buf);
  let o = 0;
  const u32 = () => ((o += 4), dv.getUint32(o - 4, true));
  const parts = [];
  for (let n = u32(); n > 0; n--) {
    const len = u32();
    const name = new TextDecoder().decode(new Uint8Array(buf, o, len));
    o += len;
    const nv = u32(), nt = u32();
    const vertices = new Float32Array(buf.slice(o, o + nv * 12));
    o += nv * 12;
    const indices = new Uint32Array(buf.slice(o, o + nt * 12));
    o += nt * 12;
    parts.push({ name, vertices, indices });
  }
  return { parts };
}

/** Edges used by one triangle only (its_num_open_edges). */
function openEdges(idx) {
  const count = new Map();
  for (let i = 0; i < idx.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = idx[i + k], b = idx[i + ((k + 1) % 3)];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  return [...count.values()].filter((c) => c === 1).length;
}

// Part names with multi-byte UTF-8 survive import.
{
  const r = read(resolve(data, 'utf8_part_names.step'));
  assert.deepEqual(r.parts.map((p) => p.name), ['pièce', 'Gehäuse', 'bracket']);
}
// A security classification assignment does not crash import: a tetrahedron.
{
  const r = read(resolve(data, 'security_classification.step'));
  assert.equal(r.parts.length, 1);
  assert.equal(r.parts[0].indices.length / 3, 4);
}
// A cone with a slightly tilted seam imports as a closed mesh.
{
  const r = read(resolve(data, 'cone_tilted_seam_pcurve.step'));
  assert.equal(r.parts.length, 1);
  assert.equal(openEdges(r.parts[0].indices), 0);
}
// A surface model imports whether or not compounds are split.
for (const split of [false, true]) {
  const r = read(resolve(data, 'surface_model_geometric_set.step'), split);
  assert.equal(r.parts.length, 1, `split ${split}`);
  assert.ok(r.parts[0].indices.length > 0);
}
// Not a STEP file.
assert.equal(read(resolve(here, 'step.mjs')).error, 'load');

// In the engine, through the app's 3MF.
{
  const { partsTo3mf } = await import(resolve(here, '../../app/src/step/to3mf.ts'));
  const bytes = partsTo3mf('parts.step', read(resolve(data, 'utf8_part_names.step')).parts);
  const M = await loadEngine(process.env.ENGINE_DIST ?? resolve(work, 'build-engine-st/dist'), 'st');
  const e = M._orca_create();
  M.FS.mkdirTree('/in');
  M.FS.writeFile('/in/parts.step.3mf', new Uint8Array(bytes));
  assert.equal(M.ccall('orca_load_model', 'number', ['number', 'string', 'string'], [e, '/in/parts.step.3mf', '3mf']), ORCA.OK);
  const info = JSON.parse(M.UTF8ToString(M._orca_model_info(e)));
  assert.equal(info.objects.length, 1);
  assert.equal(info.objects[0].name, 'parts.step');
  assert.equal(info.objects[0].parts, 3);
}
console.log('step: ok');
