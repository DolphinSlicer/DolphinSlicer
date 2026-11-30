// Primitives: closed meshes facing out, of their size, and the STL file made of them.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import type { SupportShape } from '../src/engine/types';
import { primitiveMesh, stl } from '../src/state/primitives';

/** Every edge used once each way (closed, facing one way) and the enclosed volume. */
function check(shape: SupportShape, size: number[]) {
  const { v, f } = primitiveMesh(shape, size);
  const edges = new Map<string, number>();
  let volume = 0;
  for (let t = 0; t < f.length; t += 3) {
    const [a, b, c] = [f[t]!, f[t + 1]!, f[t + 2]!];
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const)
      edges.set(`${p},${q}`, (edges.get(`${p},${q}`) ?? 0) + 1);
    const [x1, y1, z1, x2, y2, z2, x3, y3, z3] = [a, b, c].flatMap((i) => [v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!]);
    volume += (x1! * (y2! * z3! - z2! * y3!) - y1! * (x2! * z3! - z2! * x3!) + z1! * (x2! * y3! - y2! * x3!)) / 6;
  }
  const open = [...edges.keys()].filter((e) => {
    const [p, q] = e.split(',');
    return edges.get(e) !== 1 || edges.get(`${q},${p}`) !== 1;
  });
  return { open: open.length, volume, triangles: f.length / 3 };
}

describe('primitive meshes', () => {
  const r = 12.5;
  const cases: [SupportShape, number[], number][] = [
    ['cube', [25, 20, 10], 25 * 20 * 10],
    ['cylinder', [25, 25], Math.PI * r * r * 25],
    ['disc', [25, 0.2], Math.PI * r * r * 0.2],
    ['cone', [25, 25], (Math.PI * r * r * 25) / 3],
    ['sphere', [25], (4 / 3) * Math.PI * r ** 3],
    ['torus', [18.75, 6.25], 2 * Math.PI ** 2 * (9.375 + 3.125) * 3.125 ** 2],
  ];
  for (const [shape, size, volume] of cases)
    it(`makes a closed ${shape}, facing out, of its size`, () => {
      const m = check(shape, size);
      expect(m.open).toBe(0);
      expect(m.volume / volume).toBeCloseTo(1, 2);
    });

  it('writes a binary STL', () => {
    const buf = stl(primitiveMesh('cube', [10, 10, 10]));
    expect(buf.byteLength).toBe(84 + 12 * 50);
    expect(new DataView(buf).getUint32(80, true)).toBe(12);
  });
});
