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

interface iHsl {
    h: number; // 0 to 360
    l: number; // 0 to 1
    s: number; // 0 to 1
}

const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0');

const toHex = (r: number, g: number, b: number): string => `#${hex(r)}${hex(g)}${hex(b)}`;

const toHsl = (color: string): iHsl => {
    const match = /^#?([0-9a-f]{6})$/i.exec(color.trim());
    if (!match) {
        return { h: 0, l: 0.5, s: 0 };
    }
    const value = parseInt(match[1], 16);
    const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((part) => part / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) {
        return { h: 0, l, s: 0 };
    }
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, l, s };
};

/** Black, white, grey and the like go with everything */
const isNeutral = ({ l, s }: iHsl): boolean => s < 0.18 || l < 0.12 || l > 0.9;

const NAMES: [string, number][] = [
    ['red', 15],
    ['orange', 40],
    ['yellow', 65],
    ['green', 160],
    ['teal', 195],
    ['blue', 255],
    ['purple', 295],
    ['pink', 340],
    ['red', 361],
];

const colorName = (color: string): string => {
    const hsl = toHsl(color);
    if (hsl.l < 0.12) {
        return 'black';
    }
    if (hsl.l > 0.9) {
        return 'white';
    }
    if (hsl.s < 0.18) {
        return hsl.l < 0.4 ? 'dark grey' : hsl.l > 0.7 ? 'light grey' : 'grey';
    }
    if (hsl.h >= 15 && hsl.h < 45 && hsl.l < 0.4) {
        return 'brown';
    }
    return NAMES.find(([, limit]) => hsl.h < limit)?.[0] ?? 'red';
};

/** How well two colors go together, 0 to 1: neutrals with anything, then the same, a neighbor or the opposite hue */
const harmony = (a: string, b: string): number => {
    const first = toHsl(a);
    const second = toHsl(b);
    if (isNeutral(first) || isNeutral(second)) {
        return isNeutral(first) && isNeutral(second) ? 0.9 : 0.85;
    }
    const gap = Math.abs(first.h - second.h);
    const distance = Math.min(gap, 360 - gap);
    if (distance < 20) {
        return 0.9; // Tone on tone
    }
    if (distance < 50) {
        return 0.8; // Neighbors
    }
    if (distance > 150) {
        return 0.75; // Opposites
    }
    return 0.3; // The rest tends to clash
};

const load = (source: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('The picture cannot be read'));
        image.src = source;
    });

interface iBucket {
    b: number;
    count: number;
    g: number;
    r: number;
    weight: number;
}

/**
 * The main color of some pixels (RGBA): they are sorted into hue buckets and the one that holds the most colorful pixels wins.
 * A white or grey backdrop is left out, unless the piece itself is that. Transparent pixels do not count.
 */
const colorOfPixels = (data: ArrayLike<number>): string => {
    const buckets = new Map<string, iBucket>();
    const plain: iBucket = { b: 0, count: 0, g: 0, r: 0, weight: 0 }; // Black, white, grey
    for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] < 128) {
            continue;
        }
        const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
        const hsl = toHsl(toHex(r, g, b));
        const neutral = isNeutral(hsl);
        let target = plain;
        if (!neutral) {
            const key = `${Math.floor(hsl.h / 20)}:${hsl.l < 0.35 ? 0 : hsl.l < 0.65 ? 1 : 2}`;
            target = buckets.get(key) ?? { b: 0, count: 0, g: 0, r: 0, weight: 0 };
            buckets.set(key, target);
        }
        target.r += r;
        target.g += g;
        target.b += b;
        target.count += 1;
        target.weight += neutral ? 1 : 1 + hsl.s;
    }
    const colored = [...buckets.values()].sort((a, b) => b.weight - a.weight)[0];
    // A piece that is mostly plain is that color, a few colored pixels (a logo) do not make it colorful
    const best = colored && colored.count > plain.count * 0.5 ? colored : plain.count ? plain : colored;
    return best?.count ? toHex(best.r / best.count, best.g / best.count, best.b / best.count) : '';
};

/** The main color of a picture whose piece is not cut out: the middle counts, the edges are the backdrop */
const dominantColor = async (source: string): Promise<string> => {
    const image = await load(source);
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
        return '';
    }
    const crop = Math.min(image.naturalWidth, image.naturalHeight) * 0.6;
    context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, size, size);
    return colorOfPixels(context.getImageData(0, 0, size, size).data);
};

export { colorName, colorOfPixels, dominantColor, harmony, isNeutral, toHsl };
