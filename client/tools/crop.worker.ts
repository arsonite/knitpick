// The part of the crop that needs OpenCV (GrabCut). It runs in its own thread: the library is big and GrabCut takes a moment, the page must stay usable.

import cv from '@techstark/opencv-js';

interface iRequest {
    feather: number;
    height: number;
    id: number;
    iterations: number;
    margin: number;
    /** RGBA */
    pixels: Uint8ClampedArray;
    tidy: number;
    width: number;
}

interface iScope {
    onmessage: ((event: MessageEvent<iRequest | { warm: true }>) => void) | null;
    postMessage: (message: unknown, transfer?: Transferable[]) => void;
}

// The library is not awaited: it has a `then` that resolves with itself, forever
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lib = cv as any;
const scope = self as unknown as iScope;

const ready = async () => {
    while (!lib.Mat) {
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
};

const run = (request: iRequest) => {
    const { feather, height, iterations, margin, pixels, tidy, width } = request;
    const rgba = lib.matFromImageData({ data: pixels, height, width });
    const rgb = new lib.Mat();
    const mask = new lib.Mat();
    const background = new lib.Mat();
    const foreground = new lib.Mat();
    const keep = new lib.Mat();
    const contours = new lib.MatVector();
    const hierarchy = new lib.Mat();
    const garbage: { delete: () => void }[] = [rgba, rgb, mask, background, foreground, keep, contours, hierarchy];

    try {
        lib.cvtColor(rgba, rgb, lib.COLOR_RGBA2RGB);
        const marginX = Math.max(1, Math.round((width * margin) / 100));
        const marginY = Math.max(1, Math.round((height * margin) / 100));
        lib.grabCut(rgb, mask, new lib.Rect(marginX, marginY, width - marginX * 2, height - marginY * 2), background, foreground, iterations, lib.GC_INIT_WITH_RECT);

        // What GrabCut thinks is the piece (sure or probable), as a plain black and white mask
        keep.create(mask.rows, mask.cols, lib.CV_8UC1);
        for (let index = 0; index < mask.data.length; index += 1) {
            keep.data[index] = mask.data[index] === lib.GC_FGD || mask.data[index] === lib.GC_PR_FGD ? 255 : 0;
        }

        if (tidy > 0) {
            const size = tidy * 2 + 1;
            const kernel = lib.getStructuringElement(lib.MORPH_ELLIPSE, new lib.Size(size, size));
            garbage.push(kernel);
            lib.morphologyEx(keep, keep, lib.MORPH_OPEN, kernel);
            lib.morphologyEx(keep, keep, lib.MORPH_CLOSE, kernel);
        }

        // Only the biggest shape stays: specks of the background are not part of the piece
        lib.findContours(keep, contours, hierarchy, lib.RETR_EXTERNAL, lib.CHAIN_APPROX_SIMPLE);
        let biggest = -1;
        let area = 0;
        for (let index = 0; index < contours.size(); index += 1) {
            const size = lib.contourArea(contours.get(index));
            if (size > area) {
                area = size;
                biggest = index;
            }
        }
        if (biggest < 0 || area < width * height * 0.01) {
            throw new Error('Nothing that looks like a piece was found. Try a smaller margin or more rounds.');
        }

        const shape = lib.Mat.zeros(keep.rows, keep.cols, lib.CV_8UC1);
        const only = new lib.MatVector();
        garbage.push(shape, only);
        only.push_back(contours.get(biggest));
        lib.drawContours(shape, only, 0, new lib.Scalar(255), lib.FILLED);
        const box = lib.boundingRect(contours.get(biggest));

        if (feather > 0) {
            const size = feather * 2 + 1;
            lib.GaussianBlur(shape, shape, new lib.Size(size, size), 0);
        }

        return { box: { height: box.height, width: box.width, x: box.x, y: box.y }, mask: new Uint8ClampedArray(shape.data) };
    } finally {
        garbage.forEach((item) => item.delete());
    }
};

scope.onmessage = async (event) => {
    const request = event.data;
    await ready();
    if ('warm' in request) {
        scope.postMessage({ warm: true });
        return;
    }
    try {
        const { box, mask } = run(request);
        scope.postMessage({ box, id: request.id, mask }, [mask.buffer]);
    } catch (error) {
        scope.postMessage({ error: error instanceof Error ? error.message : 'The picture could not be cut out', id: request.id });
    }
};
