/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// The models that find the piece in a picture run here, away from the page: they would freeze it for a moment otherwise

import { AutoModel, env, RawImage, Tensor } from '@huggingface/transformers';

import { localRuntime } from '@/tools/runtime';

interface iSpec {
    dtype: 'fp32' | 'q8';
    id: string;
    /** The name of the input of the model */
    input: string;
    mean: number[];
    /** The size the model was made for: it takes no other */
    size: number;
    std: number[];
}

const SPECS = {
    // About 5 MB, a fraction of a second: for looking at every picture
    fast: { dtype: 'fp32', id: 'BritishWerewolf/U-2-Netp', input: 'input.1', mean: [0.485, 0.456, 0.406], size: 320, std: [0.229, 0.224, 0.225] },
    // About 44 MB, several seconds on a phone: for the edge of a cut-out
    precise: { dtype: 'q8', id: 'briaai/RMBG-1.4', input: 'input', mean: [0.5, 0.5, 0.5], size: 1024, std: [1, 1, 1] },
} satisfies Record<string, iSpec>;

type tKind = keyof typeof SPECS;

interface iRequest {
    height: number;
    id: number;
    kind: tKind;
    /** Missing: the model is only loaded, not asked */
    pixels?: Uint8ClampedArray;
    width: number;
}

interface iScope {
    onmessage: ((event: MessageEvent<iRequest>) => void) | null;
    postMessage: (message: unknown, transfer?: Transferable[]) => void;
}

const scope = self as unknown as iScope;

env.allowLocalModels = false;
localRuntime(env as never);

type tModel = Awaited<ReturnType<typeof AutoModel.from_pretrained>>;

const loading = new Map<tKind, Promise<tModel>>();
const files = new Map<string, { loaded: number; total: number }>();

const load = (kind: tKind): Promise<tModel> => {
    if (!loading.has(kind)) {
        const progress_callback = (event: { file?: string; loaded?: number; status: string; total?: number }) => {
            if (event.status !== 'progress' || !event.file || !event.total) {
                return;
            }
            files.set(event.file, { loaded: event.loaded ?? 0, total: event.total });
            const all = [...files.values()];
            scope.postMessage({ percent: Math.round((all.reduce((sum, file) => sum + file.loaded, 0) / all.reduce((sum, file) => sum + file.total, 0)) * 100) });
        };
        const spec = SPECS[kind];
        loading.set(
            kind,
            AutoModel.from_pretrained(spec.id, { config: { model_type: 'custom' } as never, dtype: spec.dtype, progress_callback }).catch((error) => {
                loading.delete(kind);
                throw error;
            }),
        );
    }
    return loading.get(kind) as Promise<tModel>;
};

/** What the model expects: the picture at its size, as red, green and blue planes, normalized */
const toTensor = async (kind: tKind, pixels: Uint8ClampedArray, width: number, height: number): Promise<Tensor> => {
    const { mean, size, std } = SPECS[kind];
    const image = await new RawImage(pixels, width, height, 4).rgb().resize(size, size);
    const plane = size * size;
    const values = new Float32Array(plane * 3);
    for (let index = 0; index < plane; index += 1) {
        for (let channel = 0; channel < 3; channel += 1) {
            values[channel * plane + index] = (image.data[index * 3 + channel] / 255 - mean[channel]) / std[channel];
        }
    }
    return new Tensor('float32', values, [1, 3, size, size]);
};

/** The answer as 0 to 255 per pixel, whatever the model gives (a probability or an already scaled mask) */
const toMask = (output: Record<string, Tensor>, size: number): Uint8Array => {
    const tensor = Object.values(output)[0];
    const raw = tensor.data as ArrayLike<number>;
    const plane = size * size;
    const start = raw.length - plane;
    let low = Infinity;
    let high = -Infinity;
    for (let index = start; index < raw.length; index += 1) {
        low = Math.min(low, raw[index]);
        high = Math.max(high, raw[index]);
    }
    const mask = new Uint8Array(plane);
    const range = high - low || 1;
    // Probabilities stay as they are, other ranges are spread over 0 to 255
    const probability = tensor.type === 'float32' && low >= 0 && high <= 1;
    for (let index = 0; index < plane; index += 1) {
        const value = raw[start + index];
        mask[index] = Math.round((probability ? value : (value - low) / range) * 255);
    }
    return mask;
};

scope.onmessage = async (event) => {
    const { height, id, kind, pixels, width } = event.data;
    try {
        const model = await load(kind);
        if (!pixels) {
            scope.postMessage({ id });
            return;
        }
        const { input, size } = SPECS[kind];
        const output = (await model({ [input]: await toTensor(kind, pixels, width, height) })) as Record<string, Tensor>;
        const small = new RawImage(toMask(output, size), size, size, 1);
        const mask = await small.resize(width, height);
        const data = new Uint8Array(mask.data);
        scope.postMessage({ id, mask: data }, [data.buffer]);
    } catch (error) {
        scope.postMessage({ error: (error as Error)?.message ?? 'The piece could not be found', id });
    }
};
