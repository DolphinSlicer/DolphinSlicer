// Main-thread side of step.worker.ts. The STEP module is loaded only when a STEP file is opened,
// and its worker ends after each file (OpenCASCADE's memory goes with it).
// SPDX-License-Identifier: AGPL-3.0-or-later

import { engineManifest } from '../engine/engineClient';
import { SliceError } from '../engine/types';
import { N_ } from '../i18n/i18n';
import type { StepRequest, StepResponse } from './step.worker';

export const isStepFile = (name: string) => /\.(step|stp)$/i.test(name);

/** A STEP file as a 3MF: one object, named after the file, with a part per solid. */
export async function stepTo3mf(name: string, bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const step = (await engineManifest()).step;
  if (!step) throw new SliceError({ code: 'ENGINE_LOAD', message: 'No STEP module in this deployment' });
  const worker = new Worker(new URL('./step.worker.ts', import.meta.url), { type: 'module', name: 'step' });
  try {
    const r = await new Promise<StepResponse>((resolve, reject) => {
      worker.onmessage = (ev: MessageEvent<StepResponse>) => resolve(ev.data);
      worker.onerror = (ev) => reject(new SliceError({ code: 'INTERNAL', message: 'The STEP reader crashed', detail: ev.message }));
      worker.postMessage({ moduleUrl: new URL(step.module, document.baseURI).href, name, bytes } satisfies StepRequest, [bytes]);
    });
    if (r.ok) return r.bytes;
    // OrcaSlicer's messages for these (Model::read_from_step).
    if (r.error === 'oom') throw new SliceError({ code: 'OOM', message: 'Out of memory' });
    if (r.error === 'mesh')
      throw new SliceError({ code: 'INVALID_INPUT', message: N_('Meshing of a model file failed or no valid shape.') });
    throw new SliceError({
      code: 'INVALID_INPUT',
      message: N_('Loading of a model file failed.'),
      detail: r.error === 'not-utf8' ? 'Component name(s) inside STEP file not in UTF-8 format!' : r.error,
    });
  } finally {
    worker.terminate();
  }
}
