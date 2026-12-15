// Cuts a piece out of its background on the device, the same way the model of the look runs here and not on a server. A model
// finds the piece (segment.ts): a small fast one, or a bigger and slower one. Or classic: GrabCut of OpenCV. OpenCV is a big file (about 10 MB): it lives
// in a worker (crop.worker.ts) that is only started when a picture is cropped that way for the first time.

import type { iCropParams } from '@/tools/cropParams';
import { findPiece, shapeOf } from '@/tools/segment';
import type { iBox, tKind } from '@/tools/segment';

interface iCut {
    box: { height: number; width: number; x: number; y: number };
    mask: Uint8ClampedArray;
}

type tAnswer = Partial<iCut> & { error?: string; id?: number; warm?: boolean };

let worker: Worker | null = null;
let counter = 0;

const start = (): Worker => {
    worker ??= new Worker(new URL('./crop.worker.ts', import.meta.url), { type: 'module' });
    return worker;
};

/** One answer of the worker, the one with this id (or the first if it is just waking up) */
const ask = (message: Record<string, unknown>, transfer: Transferable[] = []): Promise<tAnswer> =>
    new Promise((resolve, reject) => {
        const thread = start();
        const id = ++counter;
        const done = (event: MessageEvent<tAnswer>) => {
            if (event.data.id !== id && !('warm' in message && event.data.warm)) {
                return;
            }
            thread.removeEventListener('message', done);
            thread.removeEventListener('error', failed);
            resolve(event.data);
        };
        const failed = () => {
            thread.removeEventListener('message', done);
            thread.removeEventListener('error', failed);
            worker = null;
            reject(new Error('The cut-out could not be started'));
        };
        thread.addEventListener('message', done);
        thread.addEventListener('error', failed);
        thread.postMessage({ ...message, id }, transfer);
    });

/** Starts the download and the setup of OpenCV, so the first crop does not wait for it */
const warmUpCrop = (): Promise<unknown> => ask({ warm: true });

interface iCropResult {
    blob: Blob;
    height: number;
    transparent: boolean;
    width: number;
}

const decode = async (source: Blob): Promise<ImageBitmap> => createImageBitmap(source);

const canvasOf = (width: number, height: number): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> =>
    new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture cannot be saved'))), type, quality));

interface iWork {
    box: iBox;
    height: number;
    mask: ArrayLike<number>;
    scale: number;
    width: number;
}

/** GrabCut on a smaller copy of the picture */
const classic = async (bitmap: ImageBitmap, params: iCropParams): Promise<iWork> => {
    const scale = Math.min(1, params.size / Math.max(bitmap.width, bitmap.height));
    const small = canvasOf(Math.max(8, Math.round(bitmap.width * scale)), Math.max(8, Math.round(bitmap.height * scale)));
    small.getContext('2d')?.drawImage(bitmap, 0, 0, small.width, small.height);
    const sample = small.getContext('2d')!.getImageData(0, 0, small.width, small.height);

    const answer = await ask(
        { feather: params.feather, height: small.height, iterations: params.iterations, margin: params.margin, pixels: sample.data, tidy: params.tidy, width: small.width },
        [sample.data.buffer],
    );
    if (answer.error || !answer.mask || !answer.box) {
        throw new Error(answer.error ?? 'The picture could not be cut out');
    }
    return { box: answer.box, height: small.height, mask: answer.mask, scale, width: small.width };
};

/** The model finds the piece: it is better with a cluttered background and does not need rounds or a margin */
const smart = async (picture: Blob, params: iCropParams, kind: tKind, report?: (percent: number) => void): Promise<iWork> => {
    const found = await findPiece(picture, kind, report);
    const shape = shapeOf(found, params.cutoff, params.feather, params.solo);
    if (!shape) {
        throw new Error('Nothing that looks like a piece was found. Try a lower cut-off.');
    }
    const bitmap = await decode(picture);
    const scale = found.width / bitmap.width;
    bitmap.close();
    return { box: shape.box, height: found.height, mask: shape.alpha, scale, width: found.width };
};

/** Where the piece is, found by the method of the parameters: the slow part of a cut, which does not change with the background */
const findWork = async (picture: Blob, params: iCropParams, report?: (percent: number) => void): Promise<iWork> => {
    if (params.method === 'classic') {
        const bitmap = await decode(picture);
        try {
            return await classic(bitmap, params);
        } finally {
            bitmap.close();
        }
    }
    return smart(picture, params, params.method, report);
};

const WORKING = 640;

/** The shape of a picture that is cut out already (a PNG with a transparent background), null if it has none */
const alphaWork = async (picture: Blob): Promise<iWork | null> => {
    const bitmap = await decode(picture);
    try {
        const scale = Math.min(1, WORKING / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(8, Math.round(bitmap.width * scale));
        const height = Math.max(8, Math.round(bitmap.height * scale));
        const canvas = canvasOf(width, height);
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(bitmap, 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);
        const mask = new Uint8Array(width * height);
        let clear = 0;
        let left = width;
        let top = height;
        let right = -1;
        let bottom = -1;
        for (let index = 0; index < mask.length; index += 1) {
            const alpha = data[index * 4 + 3];
            mask[index] = alpha;
            clear += alpha < 250 ? 1 : 0;
            if (alpha > 40) {
                const x = index % width;
                const y = (index - x) / width;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
        if (clear < mask.length * 0.01 || right < 0) {
            return null;
        }
        return { box: { height: bottom - top + 1, width: right - left + 1, x: left, y: top }, height, mask, scale, width };
    } finally {
        bitmap.close();
    }
};

/** The picture with the piece cut out of it: the mask was made on a smaller copy and is scaled up to the picture */
const compose = async (picture: Blob, work: iWork, params: iCropParams): Promise<iCropResult> => {
    const bitmap = await decode(picture);
    try {
        const { box, height, mask, scale, width } = work;

        // The mask on a canvas, scaled up to the picture
        const maskCanvas = canvasOf(width, height);
        const maskPixels = new ImageData(width, height);
        for (let index = 0; index < mask.length; index += 1) {
            maskPixels.data[index * 4 + 3] = mask[index];
        }
        maskCanvas.getContext('2d')?.putImageData(maskPixels, 0, 0);

        const full = canvasOf(bitmap.width, bitmap.height);
        const context = full.getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        const pixels = context.getImageData(0, 0, full.width, full.height);

        const alpha = canvasOf(full.width, full.height);
        const alphaContext = alpha.getContext('2d')!;
        alphaContext.imageSmoothingQuality = 'high';
        alphaContext.drawImage(maskCanvas, 0, 0, full.width, full.height);
        const cover = alphaContext.getImageData(0, 0, full.width, full.height).data;

        const transparent = params.background === 'transparent';
        for (let index = 0; index < pixels.data.length; index += 4) {
            if (transparent) {
                pixels.data[index + 3] = cover[index + 3];
                continue;
            }
            // A JPEG has no alpha: what is clear in the source (a piece cut out before) would turn black, so it is blended onto white
            const visible = (params.background === 'original' ? pixels.data[index + 3] : Math.min(cover[index + 3], pixels.data[index + 3])) / 255;
            for (let channel = 0; channel < 3; channel += 1) {
                pixels.data[index + channel] = Math.round(pixels.data[index + channel] * visible + 255 * (1 - visible));
            }
            pixels.data[index + 3] = 255;
        }
        context.putImageData(pixels, 0, 0);

        // The box of the piece with some air around it
        const pad = Math.round(((Math.max(box.width, box.height) / scale) * params.padding) / 100);
        const left = Math.max(0, Math.floor(box.x / scale) - pad);
        const top = Math.max(0, Math.floor(box.y / scale) - pad);
        const right = Math.min(full.width, Math.ceil((box.x + box.width) / scale) + pad);
        const bottom = Math.min(full.height, Math.ceil((box.y + box.height) / scale) + pad);
        const result = canvasOf(right - left, bottom - top);
        result.getContext('2d')?.drawImage(full, left, top, result.width, result.height, 0, 0, result.width, result.height);

        return {
            blob: transparent ? await toBlob(result, 'image/png') : await toBlob(result, 'image/jpeg', 0.92),
            height: result.height,
            transparent,
            width: result.width,
        };
    } finally {
        bitmap.close();
    }
};

export type { iCropResult, iWork };
export { alphaWork, compose, findWork, warmUpCrop };
