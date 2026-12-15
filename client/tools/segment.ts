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

// Finds the piece in a picture with a small model (RMBG 1.4, about 44 MB, on the device): the same mask cuts the piece out and
// lets color and CLIP look at the piece alone, and not at the carpet, the bed or the wall behind it.

type tProgress = (percent: number) => void;
type tKind = 'fast' | 'precise';

/** The longest side of the picture the model looks at, bigger pictures are scaled down for it */
const WORKING = 640;

interface iBox {
    height: number;
    width: number;
    x: number;
    y: number;
}

/** 0 to 255 for each pixel of a picture of this size: how sure the model is that the pixel belongs to the piece */
interface iMask {
    data: Uint8Array;
    height: number;
    width: number;
}

interface iShape {
    /** The mask after the cut-off and the feather, and with only the piece itself left if asked */
    alpha: Uint8Array;
    box: iBox;
}

type tAnswer = { error?: string; id?: number; mask?: Uint8Array; percent?: number };

let worker: Worker | null = null;
let counter = 0;

const start = (): Worker => {
    worker ??= new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' });
    return worker;
};

const canvasOf = (width: number, height: number): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
};

/** The pixels of a picture at the working size, and the size */
const sample = async (picture: Blob): Promise<{ height: number; pixels: Uint8ClampedArray; width: number }> => {
    const bitmap = await createImageBitmap(picture);
    try {
        const scale = Math.min(1, WORKING / Math.max(bitmap.width, bitmap.height));
        const canvas = canvasOf(Math.max(8, Math.round(bitmap.width * scale)), Math.max(8, Math.round(bitmap.height * scale)));
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return { height: canvas.height, pixels: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width };
    } finally {
        bitmap.close();
    }
};

/** Asks the worker: without `pixels` the model is only loaded. `report` gets the percentage of the download. */
const ask = (kind: tKind, size: { height: number; width: number }, pixels?: Uint8ClampedArray, report?: tProgress): Promise<Uint8Array | undefined> =>
    new Promise((resolve, reject) => {
        const thread = start();
        const id = ++counter;
        const done = (event: MessageEvent<tAnswer>) => {
            if (event.data.percent !== undefined) {
                report?.(event.data.percent);
                return;
            }
            if (event.data.id !== id) {
                return;
            }
            clean();
            if (event.data.error || (pixels && !event.data.mask)) {
                reject(new Error(event.data.error ?? 'The piece could not be found'));
            } else {
                resolve(event.data.mask);
            }
        };
        const failed = () => {
            clean();
            worker = null;
            reject(new Error('The model could not be started'));
        };
        const clean = () => {
            thread.removeEventListener('message', done);
            thread.removeEventListener('error', failed);
        };
        thread.addEventListener('message', done);
        thread.addEventListener('error', failed);
        thread.postMessage({ ...size, id, kind, pixels }, pixels ? [pixels.buffer] : []);
    });

/** Asks the model where the piece is: the fast one, or the precise one that is bigger and slower. The first time it is downloaded, `report` gets the percentage. */
const findPiece = async (picture: Blob, kind: tKind = 'fast', report?: tProgress): Promise<iMask> => {
    const { height, pixels, width } = await sample(picture);
    const data = await ask(kind, { height, width }, pixels, report);
    return { data: data as Uint8Array, height, width };
};

/** Downloads and starts a model without asking it anything */
const warmUpSegmenter = async (kind: tKind, report?: tProgress): Promise<void> => {
    await ask(kind, { height: 0, width: 0 }, undefined, report);
};

/** The biggest shape near the middle gets to stay: the label of each pixel, 0 for none, and the label to keep */
const biggestShape = (sure: Uint8Array, width: number, height: number): { keep: number; labels: Int32Array } => {
    const labels = new Int32Array(width * height);
    const stack = new Int32Array(width * height);
    let next = 0;
    let keep = 0;
    let best = 0;
    for (let origin = 0; origin < sure.length; origin += 1) {
        if (!sure[origin] || labels[origin]) {
            continue;
        }
        next += 1;
        let size = 0;
        let sumX = 0;
        let sumY = 0;
        let top = 0;
        stack[top++] = origin;
        labels[origin] = next;
        while (top) {
            const at = stack[--top];
            const x = at % width;
            const y = (at - x) / width;
            size += 1;
            sumX += x;
            sumY += y;
            if (x > 0 && sure[at - 1] && !labels[at - 1]) {
                labels[at - 1] = next;
                stack[top++] = at - 1;
            }
            if (x < width - 1 && sure[at + 1] && !labels[at + 1]) {
                labels[at + 1] = next;
                stack[top++] = at + 1;
            }
            if (y > 0 && sure[at - width] && !labels[at - width]) {
                labels[at - width] = next;
                stack[top++] = at - width;
            }
            if (y < height - 1 && sure[at + width] && !labels[at + width]) {
                labels[at + width] = next;
                stack[top++] = at + width;
            }
        }
        // Big counts, but a piece in the middle counts more than one at the edge
        const away = Math.hypot(sumX / size / width - 0.5, sumY / size / height - 0.5);
        const score = size * (1 - Math.min(0.6, away));
        if (score > best) {
            best = score;
            keep = next;
        }
    }
    return { keep, labels };
};

/**
 * The mask turned into what is cut out: below `cutoff` (0 to 100) is background, `feather` softens the edge, and with `solo`
 * only the biggest shape stays (the other pieces in the picture, specks). null if there is nothing that looks like a piece.
 */
const shapeOf = (mask: iMask, cutoff: number, feather: number, solo: boolean): iShape | null => {
    const { data, height, width } = mask;
    const middle = (cutoff / 100) * 255;
    const band = 6 + feather * 5;
    const low = middle - band;
    const alpha = new Uint8Array(data.length);
    const sure = new Uint8Array(data.length);
    for (let index = 0; index < data.length; index += 1) {
        alpha[index] = Math.round(Math.min(1, Math.max(0, (data[index] - low) / (2 * band))) * 255);
        sure[index] = data[index] >= middle ? 1 : 0;
    }

    if (solo) {
        const { keep, labels } = biggestShape(sure, width, height);
        if (!keep) {
            return null;
        }
        // The soft edge around the shape stays too, a few pixels wide
        const near = new Uint8Array(data.length);
        const reach = 3;
        for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
                if (labels[y * width + x] !== keep) {
                    continue;
                }
                for (let dy = -reach; dy <= reach; dy += 1) {
                    const row = Math.min(height - 1, Math.max(0, y + dy)) * width;
                    for (let dx = -reach; dx <= reach; dx += 1) {
                        near[row + Math.min(width - 1, Math.max(0, x + dx))] = 1;
                    }
                }
            }
        }
        for (let index = 0; index < alpha.length; index += 1) {
            if (!near[index]) {
                alpha[index] = 0;
                sure[index] = 0;
            } else if (labels[index] !== keep) {
                sure[index] = 0;
            }
        }
    }

    let [left, top, right, bottom] = [width, height, -1, -1];
    let count = 0;
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (sure[y * width + x]) {
                count += 1;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
    }
    if (count < width * height * 0.01) {
        return null;
    }
    return { alpha, box: { height: bottom - top + 1, width: right - left + 1, x: left, y: top } };
};

export type { iBox, iMask, iShape, tKind };
export { findPiece, shapeOf, warmUpSegmenter };
