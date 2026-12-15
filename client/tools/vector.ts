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

// Vectors of the CLIP model. They are kept in the rows as base64 of 8 bit numbers: 512 numbers take 700 characters instead of 5000,
// and the comparison of two pictures does not need more precision.

const SCALE = 127;

/** The vector with length 1 */
const normalize = (vector: ArrayLike<number>): Float32Array => {
    const result = Float32Array.from(vector);
    const length = Math.hypot(...result) || 1;
    return result.map((value) => value / length);
};

const encode = (vector: ArrayLike<number>): string => {
    const bytes = new Int8Array(Array.from(normalize(vector), (value) => Math.round(value * SCALE)));
    let binary = '';
    bytes.forEach((byte) => (binary += String.fromCharCode(byte & 0xff)));
    return btoa(binary);
};

const decode = (text: string | undefined): Float32Array | null => {
    if (!text) {
        return null;
    }
    try {
        const binary = atob(text);
        const vector = new Float32Array(binary.length);
        for (let index = 0; index < binary.length; index++) {
            vector[index] = ((binary.charCodeAt(index) << 24) >> 24) / SCALE;
        }
        return normalize(vector);
    } catch {
        return null;
    }
};

/** 1 for the same direction, 0 for nothing in common */
const cosine = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
    let sum = 0;
    const length = Math.min(a.length, b.length);
    for (let index = 0; index < length; index++) {
        sum += a[index] * b[index];
    }
    return sum;
};

/** The vector of `count` pictures with one more picture added: their average stays the picture of the piece */
const blend = (average: string | undefined, added: string | undefined, count: number): string | undefined => {
    const next = decode(added);
    const base = decode(average);
    if (!next) {
        return average;
    }
    if (!base) {
        return added;
    }
    return encode(Float32Array.from(base, (value, index) => (value * count + (next[index] ?? 0)) / (count + 1)));
};

export { blend, cosine, decode, encode, normalize };
