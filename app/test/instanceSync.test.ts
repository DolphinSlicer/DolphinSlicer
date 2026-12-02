// The object panel's changes to an object's other instances: they follow a scale, mirror or turn
// (keeping their own turn about Z and their place), not a move or a turn about Z only.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { BoxGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { geometries } from '../src/state/actions';
import { mirror, scaleBy3, setPosition, setRotation } from '../src/state/manipulate';
import { get, type SceneObject, set } from '../src/state/store';

// A 20 × 10 × 10 box at (50, 50); its second instance turned 90° about Z at (150, 100).
const first = new Matrix4().makeTranslation(50, 50, 5);
const second = new Matrix4().makeRotationZ(Math.PI / 2).setPosition(150, 100, 5);

beforeEach(() => {
  const g = new BoxGeometry(20, 10, 10);
  g.computeBoundingBox();
  geometries.set('o1', g);
  set({
    objects: [
      {
        id: 'o1',
        index: 0,
        name: 'box',
        triangles: 12,
        parts: 1,
        modifiers: 0,
        hasConfig: false,
        instances: [first.toArray(), second.toArray()],
        painted: false,
      } as SceneObject,
    ],
  });
});

const inst = (k: number) => new Matrix4().fromArray(get().objects[0]!.instances[k]!);
const parts = (m: Matrix4) => {
  const p = new Vector3(),
    q = new Quaternion(),
    s = new Vector3();
  m.decompose(p, q, s);
  return { p, q, s };
};
/** The box's extent and center in the world under the instance. */
const box = (k: number) => {
  const b = geometries.get('o1')!.boundingBox!.clone().applyMatrix4(inst(k));
  return { size: b.getSize(new Vector3()), center: b.getCenter(new Vector3()), minZ: b.min.z };
};

describe('other instances', () => {
  it('scale with the first, along their own axes, in their place on the bed', () => {
    scaleBy3('o1', [2, 1, 3]);
    expect(
      box(0)
        .size.toArray()
        .map((x) => +x.toFixed(4)),
    ).toEqual([40, 10, 30]);
    // Turned 90°: its own X is the world's Y.
    expect(
      box(1)
        .size.toArray()
        .map((x) => +x.toFixed(4)),
    ).toEqual([10, 40, 30]);
    expect(box(1).center.x).toBeCloseTo(150);
    expect(box(1).center.y).toBeCloseTo(100);
    expect(box(1).minZ).toBeCloseTo(0);
  });

  it('are mirrored with it', () => {
    mirror('o1', 'object', 0);
    expect(inst(1).determinant()).toBeLessThan(0);
  });

  it('turn with it about X and Y but keep their own turn about Z', () => {
    setRotation('o1', [90, null, null]);
    // The first: its Y now along the world's Z; the second the same, also turned 90° about Z.
    expect(
      box(0)
        .size.toArray()
        .map((x) => +x.toFixed(4)),
    ).toEqual([20, 10, 10]);
    const expected = new Matrix4().makeRotationZ(Math.PI / 2).multiply(new Matrix4().makeRotationX(Math.PI / 2));
    expect(parts(inst(1)).q.angleTo(new Quaternion().setFromRotationMatrix(expected))).toBeCloseTo(0);
    expect(box(1).center.x).toBeCloseTo(150);
  });

  it('stay as they are on a turn about Z only or a move', () => {
    const before = get().objects[0]!.instances[1];
    setRotation('o1', [null, null, 45]);
    setPosition('o1', 'world', 0, 80);
    expect(get().objects[0]!.instances[1]).toBe(before);
    expect(box(0).center.x).toBeCloseTo(80);
  });
});
