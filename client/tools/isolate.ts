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
import { fileUrl } from '@/tools/files';
import { findPiece, shapeOf } from '@/tools/segment';

interface iPiece {
    /** The main color of the piece, from its own pixels */
    color: string;
    /** The piece on white, cropped to a square around it: it is what CLIP gets to see (it cuts its input to a square) */
    flat: string;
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

/** null if no piece was found (or the model could not be loaded): the picture is then looked at as a whole */
const isolate = async (image: string, report?: (percent: number) => void): Promise<iPiece | null> => {
    const response = await fetch(fileUrl(image));
    if (!response.ok) {
        return null;
    }
    const picture = await response.blob();
    const found = await findPiece(picture, 'fast', report);
    const shape = shapeOf(found, CUTOFF, FEATHER, true);
    if (!shape) {
        return null;
    }
    const { height, width } = found;

    const bitmap = await createImageBitmap(picture);
    const cut = canvasOf(width, height);
    const context = cut.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const pixels = context.getImageData(0, 0, width, height);
    for (let index = 0; index < shape.alpha.length; index += 1) {
        pixels.data[index * 4 + 3] = shape.alpha[index];
    }
    context.putImageData(pixels, 0, 0);

    const { box } = shape;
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

export type { iPiece };
export { isolate };
