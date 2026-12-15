// Cuts a piece out of its background on the device with OpenCV (GrabCut), the same way the model of the look runs here and not on a server.
// OpenCV is a big file (about 10 MB): it is only loaded when a picture is cropped for the first time.

import type { iCropParams } from '@/tools/cropParams';

// OpenCV has no useful types for what is used here
/* eslint-disable @typescript-eslint/no-explicit-any */
type tCv = any;

let loading: Promise<{ cv: tCv }> | null = null;

const load = (): Promise<{ cv: tCv }> => {
    loading ??= import('@techstark/opencv-js').then(
        (module) =>
            new Promise<{ cv: tCv }>((resolve) => {
                const cv: tCv = (module as { default?: tCv }).default ?? module;
                if (cv.Mat) {
                    resolve({ cv });
                } else {
                    cv.onRuntimeInitialized = () => resolve({ cv });
                }
            }),
    );
    loading.catch(() => (loading = null));
    return loading;
};

/** Starts the download and the setup of OpenCV, so the first crop does not wait for it */
const warmUpCrop = (): Promise<unknown> => load();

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
    const { cv } = await load();
    const bitmap = await decode(picture);
    const scale = Math.min(1, params.size / Math.max(bitmap.width, bitmap.height));
    const small = canvasOf(Math.max(8, Math.round(bitmap.width * scale)), Math.max(8, Math.round(bitmap.height * scale)));
    small.getContext('2d')?.drawImage(bitmap, 0, 0, small.width, small.height);

    const rgba = cv.matFromImageData(small.getContext('2d')!.getImageData(0, 0, small.width, small.height));
    const rgb = new cv.Mat();
    const mask = new cv.Mat();
    const background = new cv.Mat();
    const foreground = new cv.Mat();
    const keep = new cv.Mat();
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();
    const garbage: { delete: () => void }[] = [rgba, rgb, mask, background, foreground, keep, contours, hierarchy];

    try {
        cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);
        const marginX = Math.max(1, Math.round((small.width * params.margin) / 100));
        const marginY = Math.max(1, Math.round((small.height * params.margin) / 100));
        const rect = new cv.Rect(marginX, marginY, small.width - marginX * 2, small.height - marginY * 2);
        cv.grabCut(rgb, mask, rect, background, foreground, params.iterations, cv.GC_INIT_WITH_RECT);

        // What GrabCut thinks is the piece (sure or probable), as a plain black and white mask
        keep.create(mask.rows, mask.cols, cv.CV_8UC1);
        for (let index = 0; index < mask.data.length; index += 1) {
            keep.data[index] = mask.data[index] === cv.GC_FGD || mask.data[index] === cv.GC_PR_FGD ? 255 : 0;
        }

        if (params.tidy > 0) {
            const size = params.tidy * 2 + 1;
            const kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(size, size));
            garbage.push(kernel);
            cv.morphologyEx(keep, keep, cv.MORPH_OPEN, kernel);
            cv.morphologyEx(keep, keep, cv.MORPH_CLOSE, kernel);
        }

        // Only the biggest shape stays: specks of the background are not part of the piece
        cv.findContours(keep, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        let biggest = -1;
        let area = 0;
        for (let index = 0; index < contours.size(); index += 1) {
            const size = cv.contourArea(contours.get(index));
            if (size > area) {
                area = size;
                biggest = index;
            }
        }
        if (biggest < 0 || area < small.width * small.height * 0.01) {
            throw new Error('Nothing that looks like a piece was found. Try a smaller margin or more rounds.');
        }
        const shape = cv.Mat.zeros(keep.rows, keep.cols, cv.CV_8UC1);
        garbage.push(shape);
        const only = new cv.MatVector();
        garbage.push(only);
        only.push_back(contours.get(biggest));
        cv.drawContours(shape, only, 0, new cv.Scalar(255), cv.FILLED);
        const box = cv.boundingRect(contours.get(biggest));

        if (params.feather > 0) {
            const size = params.feather * 2 + 1;
            cv.GaussianBlur(shape, shape, new cv.Size(size, size), 0);
        }

        // The mask on a canvas, scaled up to the picture
        const maskCanvas = canvasOf(small.width, small.height);
        const maskPixels = new ImageData(small.width, small.height);
        for (let index = 0; index < shape.data.length; index += 1) {
            maskPixels.data[index * 4 + 3] = shape.data[index];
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
        garbage.forEach((item) => item.delete());
    }
};

export type { iCropResult };
export { cutOut, warmUpCrop };
