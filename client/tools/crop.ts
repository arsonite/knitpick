// Cuts a piece out of its background on the device with OpenCV (GrabCut), the same way the model of the look runs here and not on a server.
// OpenCV is a big file (about 10 MB): it lives in a worker (crop.worker.ts) that is only started when a picture is cropped for the first time.

import type { iCropParams } from '@/tools/cropParams';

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

/** The picture with the piece cut out: the mask comes from GrabCut on a smaller copy and is scaled up to the picture */
const cutOut = async (picture: Blob, params: iCropParams): Promise<iCropResult> => {
    const bitmap = await decode(picture);
    try {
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
        const { box, mask } = answer;

        // The mask on a canvas, scaled up to the picture
        const maskCanvas = canvasOf(small.width, small.height);
        const maskPixels = new ImageData(small.width, small.height);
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
        if (params.background !== 'original') {
            for (let index = 0; index < pixels.data.length; index += 4) {
                const visible = cover[index + 3] / 255;
                if (transparent) {
                    pixels.data[index + 3] = cover[index + 3];
                } else {
                    for (let channel = 0; channel < 3; channel += 1) {
                        pixels.data[index + channel] = Math.round(pixels.data[index + channel] * visible + 255 * (1 - visible));
                    }
                }
            }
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

export type { iCropResult };
export { cutOut, warmUpCrop };
