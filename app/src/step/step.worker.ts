// Runs the STEP module (engine/step): a STEP file in, a 3MF of its parts out.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { partsTo3mf, readParts } from './to3mf';

interface StepModule {
  FS: { writeFile(path: string, data: Uint8Array): void; unlink(path: string): void };
  ccall(name: string, ret: 'number', types: string[], args: unknown[]): number;
  UTF8ToString(p: number): string;
  HEAPU8: Uint8Array;
  _step_size(): number;
  _step_error(): number;
}

export type StepRequest = { moduleUrl: string; name: string; bytes: ArrayBuffer };
export type StepResponse = { ok: true; bytes: ArrayBuffer } | { ok: false; error: string };

let M: Promise<StepModule> | undefined;

self.onmessage = async (ev: MessageEvent<StepRequest>) => {
  const { moduleUrl, name, bytes } = ev.data;
  try {
    M ??= import(/* @vite-ignore */ moduleUrl).then((m: { default: (o: object) => Promise<StepModule> }) =>
      m.default({ print: () => {}, printErr: (s: string) => console.debug('[step]', s) }),
    );
    const m = await M;
    m.FS.writeFile('/in.step', new Uint8Array(bytes));
    // OrcaSlicer's defaults for STEP import: linear deflection 0.003 mm, angle 0.5, compounds whole.
    const p = m.ccall('step_read', 'number', ['string', 'number', 'number', 'number'], ['/in.step', 0.003, 0.5, 0]);
    m.FS.unlink('/in.step');
    if (!p) throw new Error(m.UTF8ToString(m._step_error()));
    const parts = readParts(m.HEAPU8.slice(p, p + m._step_size()).buffer);
    const out = partsTo3mf(name, parts);
    (self as unknown as Worker).postMessage({ ok: true, bytes: out } satisfies StepResponse, [out]);
  } catch (e) {
    (self as unknown as Worker).postMessage({ ok: false, error: String((e as Error)?.message ?? e) } satisfies StepResponse);
  }
};
