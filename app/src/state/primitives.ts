// Desktop's Add primitive: a cube, cylinder, sphere, cone, disc or torus as a new object, its
// size a tenth of the bed (the support blockers' sizes). Its mesh as the engine's (generic_shape),
// made here as an STL file and imported like any other.
// SPDX-License-Identifier: AGPL-3.0-or-later
import type { SupportShape } from '../engine/types';
import { tr } from '../i18n/i18n';
import { importFiles } from './actions';
import { get } from './store';
import { defaultSize, SHAPE_NAMES } from './supportVolumes';

interface Mesh {
  v: number[];
  f: number[];
}

/** Facets of a circle of this radius within 0.002 mm of it, 16 to 720 of them (primitive_angle_step). */
function steps(radius: number): number {
  const step = Math.min(Math.max(2 * Math.acos(1 - Math.min(1, 0.002 / radius)), (2 * Math.PI) / 720), (2 * Math.PI) / 16);
  return Math.ceil((2 * Math.PI) / step - 1e-9);
}

function cube(x: number, y: number, z: number): Mesh {
  return {
    v: [x, y, 0, x, 0, 0, 0, 0, 0, 0, y, 0, x, y, z, 0, y, z, 0, 0, z, x, 0, z],
    f: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 1, 1, 7, 6, 1, 6, 2, 2, 6, 5, 2, 5, 3, 4, 0, 3, 4, 3, 5],
  };
}

/** A cylinder, or a cone (`top` 0), standing on z 0 around the Z axis. */
function cylinder(r: number, h: number, top = r): Mesh {
  const n = steps(r);
  const v = [0, 0, 0, 0, 0, h];
  const f: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n;
    v.push(r * Math.cos(a), r * Math.sin(a), 0);
    if (top > 0) v.push(top * Math.cos(a), top * Math.sin(a), h);
  }
  const per = top > 0 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const b0 = 2 + k * per,
      b1 = 2 + ((k + 1) % n) * per;
    f.push(0, b1, b0);
    if (top > 0) f.push(1, b0 + 1, b1 + 1, b0, b1, b1 + 1, b0, b1 + 1, b0 + 1);
    else f.push(b0, b1, 1);
  }
  return { v, f };
}

function sphere(r: number): Mesh {
  const sectors = steps(r),
    stacks = Math.ceil(sectors / 2);
  const v = [0, 0, r];
  for (let i = 1; i < stacks; i++) {
    const p = (Math.PI * i) / stacks,
      z = r * Math.cos(p),
      xy = r * Math.sin(p);
    for (let k = 0; k < sectors; k++) {
      const a = (2 * Math.PI * k) / sectors;
      v.push(xy * Math.cos(a), xy * Math.sin(a), z);
    }
  }
  v.push(0, 0, -r);
  const south = v.length / 3 - 1;
  const at = (i: number, k: number) => 1 + (i - 1) * sectors + (k % sectors);
  const f: number[] = [];
  for (let k = 0; k < sectors; k++) {
    f.push(0, at(1, k), at(1, k + 1));
    for (let i = 1; i < stacks - 1; i++) {
      const u0 = at(i, k),
        u1 = at(i, k + 1),
        l0 = at(i + 1, k),
        l1 = at(i + 1, k + 1);
      f.push(l0, l1, u1, l0, u1, u0);
    }
    f.push(south, at(stacks - 1, k + 1), at(stacks - 1, k));
  }
  return { v, f };
}

/** Around the Z axis: `r` to the tube's center, `tube` its radius. */
function torus(r: number, tube: number): Mesh {
  const major = steps(r + tube),
    minor = steps(tube);
  const v: number[] = [];
  for (let i = 0; i < major; i++) {
    const a = (2 * Math.PI * i) / major;
    for (let j = 0; j < minor; j++) {
      const b = (2 * Math.PI * j) / minor;
      const d = r + tube * Math.cos(b);
      v.push(d * Math.cos(a), d * Math.sin(a), tube * Math.sin(b));
    }
  }
  const f: number[] = [];
  for (let i = 0; i < major; i++)
    for (let j = 0; j < minor; j++) {
      const i1 = (i + 1) % major,
        j1 = (j + 1) % minor;
      const v0 = i * minor + j,
        v1 = i1 * minor + j,
        v2 = i1 * minor + j1,
        v3 = i * minor + j1;
      f.push(v0, v1, v2, v0, v2, v3);
    }
  return { v, f };
}

/** The shape's mesh, `size` as the support volumes' (see defaultSize). */
export function primitiveMesh(shape: SupportShape, size: number[]): Mesh {
  const [a = 1, b = 1, c = 1] = size;
  switch (shape) {
    case 'cube':
      return cube(a, b, c);
    case 'sphere':
      return sphere(a / 2);
    case 'cone':
      return cylinder(a / 2, b, 0);
    case 'torus':
      return torus(a / 2 + b / 2, b / 2);
    default:
      return cylinder(a / 2, b);
  }
}

/** A mesh as a binary STL file. */
export function stl({ v, f }: Mesh): ArrayBuffer {
  const n = f.length / 3;
  const buf = new ArrayBuffer(84 + 50 * n);
  const dv = new DataView(buf);
  dv.setUint32(80, n, true);
  for (let t = 0; t < n; t++) {
    const p = [0, 1, 2].map((k) => [v[f[t * 3 + k]! * 3]!, v[f[t * 3 + k]! * 3 + 1]!, v[f[t * 3 + k]! * 3 + 2]!]);
    const [p0, p1, p2] = p as [number[], number[], number[]];
    const e1 = [p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!],
      e2 = [p2[0]! - p0[0]!, p2[1]! - p0[1]!, p2[2]! - p0[2]!];
    const nx = e1[1]! * e2[2]! - e1[2]! * e2[1]!,
      ny = e1[2]! * e2[0]! - e1[0]! * e2[2]!,
      nz = e1[0]! * e2[1]! - e1[1]! * e2[0]!;
    const len = Math.hypot(nx, ny, nz) || 1;
    const o = 84 + 50 * t;
    [nx / len, ny / len, nz / len, ...p0, ...p1, ...p2].forEach((x, k) => dv.setFloat32(o + 4 * k, x, true));
  }
  return buf;
}

/** Add the shape to the plate as a new object, named as the shape. */
export function addPrimitive(shape: SupportShape) {
  const bed = get().presets.bed;
  const side = 0.1 * (bed ? Math.max(bed.max[0] - bed.min[0], bed.max[1] - bed.min[1]) : 250);
  const bytes = stl(primitiveMesh(shape, defaultSize(shape, side)));
  const name = tr(SHAPE_NAMES[shape]);
  return importFiles([{ name: `${name}.stl`, bytes: Promise.resolve(bytes), objectName: name }]);
}
