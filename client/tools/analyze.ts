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

// What the device finds out about a picture of a piece: its color and, with CLIP, its type, its look and its vector

// Utility
import { classify, embedImage, STYLES } from '@/tools/clip';
import { dominantColor } from '@/tools/color';
import { encode } from '@/tools/vector';

// Types
import type { iCategory } from '@/types';

interface iAnalysis {
    /** The type CLIP thinks it is, only when it is fairly sure */
    category?: iCategory;
    color?: string;
    /** Set when CLIP could not run (offline on a first use, no memory), the color may still be there */
    error?: string;
    embedding?: string;
    /** The looks that fit, e.g. striped */
    tags: string[];
}

const SURE = 0.35;
const LOOK = 0.2;

const analyzePicture = async (image: string, categories: iCategory[], report?: (percent: number) => void): Promise<iAnalysis> => {
    const result: iAnalysis = { tags: [] };
    try {
        result.color = (await dominantColor(image)) || undefined;
    } catch {
        // The color is a convenience, the rest does not depend on it
    }
    try {
        const vector = await embedImage(image, report);
        result.embedding = encode(vector);
        const types = await classify(vector, categories.map((category) => category.name.toLowerCase()), 'a photo of a {label}, a piece of clothing');
        if (types[0] && types[0].score >= SURE) {
            result.category = categories.find((category) => category.name.toLowerCase() === types[0].label);
        }
        const looks = await classify(vector, STYLES, 'a photo of {label} clothing');
        result.tags = looks.filter((look) => look.score >= LOOK).slice(0, 2).map((look) => look.label);
    } catch (error) {
        result.error = (error as Error)?.message ?? 'The picture could not be analyzed';
    }
    return result;
};

export type { iAnalysis };
export { analyzePicture };
