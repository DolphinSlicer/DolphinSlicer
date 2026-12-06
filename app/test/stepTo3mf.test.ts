import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { partsTo3mf, readParts } from '../src/step/to3mf';

/** step_read's output for the given parts. */
function partsBinary(parts: { name: string; v: number[]; t: number[] }[]): ArrayBuffer {
  const chunks: Uint8Array[] = [new Uint8Array(new Uint32Array([parts.length]).buffer)];
  for (const p of parts) {
    const name = new TextEncoder().encode(p.name);
    chunks.push(new Uint8Array(new Uint32Array([name.length]).buffer), name);
    chunks.push(new Uint8Array(new Uint32Array([p.v.length / 3, p.t.length / 3]).buffer));
    chunks.push(new Uint8Array(new Float32Array(p.v).buffer), new Uint8Array(new Uint32Array(p.t).buffer));
  }
  return new Blob(chunks as BlobPart[]).arrayBuffer() as unknown as ArrayBuffer;
}

/** The entries of a stored zip, checked against their CRCs. */
function unzip(buf: ArrayBuffer): Map<string, string> {
  const dv = new DataView(buf);
  const out = new Map<string, string>();
  let p = 0;
  while (dv.getUint32(p, true) === 0x04034b50) {
    const crc = dv.getUint32(p + 14, true);
    const size = dv.getUint32(p + 18, true);
    const n = dv.getUint16(p + 26, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 30, n));
    const data = new Uint8Array(buf, p + 30 + n, size);
    expect(crc32(data)).toBe(crc);
    out.set(name, new TextDecoder().decode(data));
    p += 30 + n + size;
  }
  expect(dv.getUint32(buf.byteLength - 22, true)).toBe(0x06054b50);
  expect(dv.getUint16(buf.byteLength - 22 + 10, true)).toBe(out.size);
  return out;
}

describe('STEP parts as a 3MF', () => {
  const tri = { v: [0, 0, 0, 1.1, 0, 0, 0, 2.7, 0.3], t: [0, 1, 2] };

  it('reads the module output, unaligned parts included', async () => {
    const parts = readParts(
      await partsBinary([
        { name: 'Bolt', ...tri },
        { name: 'Mutter <ä>', ...tri },
      ]),
    );
    expect(parts.map((p) => p.name)).toEqual(['Bolt', 'Mutter <ä>']);
    expect([...parts[1]!.vertices]).toEqual([...new Float32Array(tri.v)]);
    expect([...parts[1]!.indices]).toEqual(tri.t);
  });

  it('writes one object named after the file, made of a part per solid', async () => {
    const parts = readParts(
      await partsBinary([
        { name: 'Bolt', ...tri },
        { name: 'A & "B"', ...tri },
      ]),
    );
    const files = unzip(partsTo3mf('bracket.step', parts));
    expect([...files.keys()]).toEqual(['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model']);
    const model = files.get('3D/3dmodel.model')!;
    expect(model).toContain('<object id="2" name="A &amp; &quot;B&quot;" type="model">');
    expect(model).toContain(
      '<object id="3" name="bracket.step" type="model"><components><component objectid="1"/><component objectid="2"/></components>',
    );
    expect(model).toContain('<build><item objectid="3"/></build>');
    // Each float is written so it reads back as the same float.
    const xs = [...model.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)].slice(0, 3).flatMap((m) => m.slice(1).map(Number));
    expect(xs.map(Math.fround)).toEqual([...new Float32Array(tri.v)]);
  });
});
