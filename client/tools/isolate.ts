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

// The piece alone: what the color and CLIP look at, so a beige carpet or a wooden floor does not tell them the piece is orange

// Utility
import { colorOfPixels } from '@/tools/color';
import { findWork } from '@/tools/crop';
import { DEFAULT_CROP } from '@/tools/cropParams';
import type { iCropParams } from '@/tools/cropParams';
import { fileUrl } from '@/tools/files';
import { findPiece, shapeOf } from '@/tools/segment';

/** What finds the piece before CLIP looks at it: a small model (fast or precise), OpenCV (GrabCut), or nothing (the whole picture) */
type tAssist = 'fast' | 'off' | 'opencv' | 'precise';

const ASSISTS: { label: string; value: tAssist }[] = [
    { label: 'Off', value: 'off' },
    { label: 'AI fast', value: 'fast' },
    { label: 'AI precise', value: 'precise' },
    { label: 'OpenCV', value: 'opencv' },
];

interface iPiece {
    /** The main color of the piece, from its own pixels */
    color: string;
    /** The piece on white, cropped to a square around it: it is what CLIP gets to see (it cuts its input to a square) */
    flat: string;
}

interface iShape {
    alpha: ArrayLike<number>;
    box: { height: number; width: number; x: number; y: number };
    height: number;
    width: number;
}

const canvasOf = (width: number, height: number): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
};

const CUTOFF = 50;
const FEATHER = 2;
const SWATCH = 64;
const FLAT = 448;

const find = async (picture: Blob, mode: tAssist, crop: iCropParams, report?: (percent: number) => void): Promise<iShape | null> => {
    if (mode === 'opencv') {
        const { box, height, mask, width } = await findWork(picture, { ...crop, method: 'classic' });
        return { alpha: mask, box, height, width };
    }
    const found = await findPiece(picture, mode === 'precise' ? 'precise' : 'fast', report);
    const shape = shapeOf(found, CUTOFF, FEATHER, true);
    return shape ? { alpha: shape.alpha, box: shape.box, height: found.height, width: found.width } : null;
};

/** null if no piece was found (or the model could not be loaded): the picture is then looked at as a whole */
const isolate = async (image: string, mode: tAssist = 'fast', crop: iCropParams = DEFAULT_CROP, report?: (percent: number) => void): Promise<iPiece | null> => {
    if (mode === 'off') {
        return null;
    }
    const response = await fetch(fileUrl(image));
    if (!response.ok) {
        return null;
    }
    const picture = await response.blob();
    const shape = await find(picture, mode, crop, report);
    if (!shape) {
        return null;
    }
    const { alpha, box, height, width } = shape;

    const bitmap = await createImageBitmap(picture);
    const cut = canvasOf(width, height);
    const context = cut.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const pixels = context.getImageData(0, 0, width, height);
    for (let index = 0; index < alpha.length; index += 1) {
        pixels.data[index * 4 + 3] = alpha[index];
    }
    context.putImageData(pixels, 0, 0);

    const swatch = canvasOf(SWATCH, SWATCH);
    const swatchContext = swatch.getContext('2d', { willReadFrequently: true })!;
    swatchContext.drawImage(cut, box.x, box.y, box.width, box.height, 0, 0, SWATCH, SWATCH);
    const color = colorOfPixels(swatchContext.getImageData(0, 0, SWATCH, SWATCH).data);

    // The whole piece in a square, with some air around it
    const side = Math.round(Math.max(box.width, box.height) * 1.08);
    const flat = canvasOf(FLAT, FLAT);
    const flatContext = flat.getContext('2d')!;
    flatContext.fillStyle = '#fff';
    flatContext.fillRect(0, 0, FLAT, FLAT);
    const scale = FLAT / side;
    flatContext.drawImage(cut, box.x, box.y, box.width, box.height, ((side - box.width) / 2) * scale, ((side - box.height) / 2) * scale, box.width * scale, box.height * scale);
    return { color, flat: flat.toDataURL('image/jpeg', 0.9) };
};

export type { iPiece, tAssist };
export { ASSISTS, isolate };
