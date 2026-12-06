// The STEP module's parts (engine/step/step_module.cpp) as a plain 3MF: one object named after the
// STEP file with a part per solid, which the engine opens like any other 3MF.
// SPDX-License-Identifier: AGPL-3.0-or-later

export interface StepPart {
  name: string;
  vertices: Float32Array;
  indices: Uint32Array;
}

/** Read step_read's output: u32 nparts, then per part u32 namelen, name, u32 nverts, u32 ntris, f32 xyz, u32 idx. */
export function readParts(buf: ArrayBuffer): StepPart[] {
  const dv = new DataView(buf);
  const utf8 = new TextDecoder();
  let p = 0;
  const u32 = () => {
    const v = dv.getUint32(p, true);
    p += 4;
    return v;
  };
  const parts: StepPart[] = [];
  for (let n = u32(); n > 0; n--) {
    const len = u32();
    const name = utf8.decode(new Uint8Array(buf, p, len));
    p += len;
    const nv = u32();
    const nt = u32();
    // Copied out: the offsets need not be aligned.
    const vertices = new Float32Array(buf.slice(p, p + nv * 12));
    p += nv * 12;
    const indices = new Uint32Array(buf.slice(p, p + nt * 12));
    p += nt * 12;
    parts.push({ name, vertices, indices });
  }
  return parts;
}

const xml = (s: string) => s.replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

/** The model file: each part a mesh object, and one object made of them all. */
function model(name: string, parts: StepPart[]): Uint8Array[] {
  const enc = new TextEncoder();
  const out: Uint8Array[] = [];
  let text = '';
  const emit = (s: string) => {
    text += s;
    if (text.length > 1 << 20) {
      out.push(enc.encode(text));
      text = '';
    }
  };
  emit(
    '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<resources>\n',
  );
  parts.forEach((part, k) => {
    emit(`<object id="${k + 1}" name="${xml(part.name)}" type="model"><mesh><vertices>\n`);
    // A float32 written as its shortest decimal reads back as the same float.
    const v = part.vertices;
    for (let i = 0; i < v.length; i += 3) emit(`<vertex x="${v[i]}" y="${v[i + 1]}" z="${v[i + 2]}"/>\n`);
    emit('</vertices><triangles>\n');
    const t = part.indices;
    for (let i = 0; i < t.length; i += 3) emit(`<triangle v1="${t[i]}" v2="${t[i + 1]}" v3="${t[i + 2]}"/>\n`);
    emit('</triangles></mesh></object>\n');
  });
  const id = parts.length + 1;
  emit(`<object id="${id}" name="${xml(name)}" type="model"><components>`);
  parts.forEach((_, k) => emit(`<component objectid="${k + 1}"/>`));
  emit(`</components></object>\n</resources>\n<build><item objectid="${id}"/></build>\n</model>\n`);
  out.push(enc.encode(text));
  return out;
}

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n';
const RELS =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n';

/** A 3MF of the parts, the object named `name`. */
export function partsTo3mf(name: string, parts: StepPart[]): ArrayBuffer {
  const enc = new TextEncoder();
  return zip([
    ['[Content_Types].xml', [enc.encode(CONTENT_TYPES)]],
    ['_rels/.rels', [enc.encode(RELS)]],
    ['3D/3dmodel.model', model(name, parts)],
  ]);
}

let crcTable: Uint32Array | undefined;
function crc32(chunks: Uint8Array[]): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of chunks) for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip archive of stored (uncompressed) entries. */
export function zip(entries: [string, Uint8Array[]][]): ArrayBuffer {
  const enc = new TextEncoder();
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, chunks] of entries) {
    const n = enc.encode(name);
    const size = chunks.reduce((s, c) => s + c.length, 0);
    const crc = crc32(chunks);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x800, true); // UTF-8 names
    h.setUint32(14, crc, true);
    h.setUint32(18, size, true);
    h.setUint32(22, size, true);
    h.setUint16(26, n.length, true);
    local.push(new Uint8Array(h.buffer), n, ...chunks);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x800, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, size, true);
    c.setUint32(24, size, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), n);
    offset += 30 + n.length + size;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, entries.length, true);
  e.setUint16(10, entries.length, true);
  e.setUint32(12, cdSize, true);
  e.setUint32(16, offset, true);
  const all = [...local, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let p = 0;
  for (const c of all) {
    out.set(c, p);
    p += c.length;
  }
  return out.buffer;
}
