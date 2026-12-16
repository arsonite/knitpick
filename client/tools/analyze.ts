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

// What the device finds out about a picture of a piece: its color and, with CLIP, its type, material, pattern, style, season,
// fit and its vector

// Utility
import { classify, embedImage } from '@/tools/clip';
import type { iScore } from '@/tools/clip';
import { colorName, dominantColor } from '@/tools/color';
import { isolate } from '@/tools/isolate';
import type { tAssist } from '@/tools/isolate';
import type { iCropParams } from '@/tools/cropParams';
import { GROUPS, SEASON_TAGS } from '@/tools/looks';
import type { tGroupName } from '@/tools/looks';
import { encode } from '@/tools/vector';

// Types
import type { iCategory } from '@/types';

interface iAnalysis {
    /** The type CLIP thinks it is, only when it is fairly sure */
    category?: iCategory;
    color?: string;
    /** The best answer of each group that CLIP is sure about, for showing what was found */
    found: { group: tGroupName | 'type'; label: string; score: number }[];
    /** Set when CLIP could not run (offline on a first use, no memory), the color may still be there */
    error?: string;
    embedding?: string;
    material?: string;
    /** Only set when a size label is probably in the picture and CLIP reads it with confidence, otherwise it stays empty */
    size?: string;
    /** The looks that fit, e.g. striped, casual, winter */
    tags: string[];
}

const SURE_TYPE = 0.35;
const MAX_TAGS = 6;
const SURE_SIZE = 0.6;
const SURE_LABEL = 0.75;
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const answerOf = (scores: iScore[], group: tGroupName): iScore | undefined => {
    const best = scores[0];
    return best && best.score >= GROUPS[group].sure && !GROUPS[group].boring?.includes(best.label) ? best : undefined;
};

/** A size is only read when the picture looks like a close-up of a label, and then only when one size stands out */
const readSize = async (vector: Float32Array): Promise<string | undefined> => {
    const kind = await classify(vector, ['a close-up of a clothing size label with text', 'a photo of a piece of clothing, laid out or worn'], '{label}');
    if (kind[0].label.startsWith('a photo') || kind[0].score < SURE_LABEL) {
        return undefined;
    }
    const sizes = await classify(vector, SIZES, 'a clothing label that says size {label}');
    return sizes[0].score >= SURE_SIZE ? sizes[0].label : undefined;
};

interface iAssist {
    /** How the piece is cut out for CLIP: with OpenCV the crop settings count */
    crop?: iCropParams;
    mode: tAssist;
}

const analyzePicture = async (image: string, categories: iCategory[], report?: (percent: number) => void, assist: iAssist = { mode: 'fast' }): Promise<iAnalysis> => {
    const result: iAnalysis = { found: [], tags: [] };
    // The piece alone, so its backdrop is not mistaken for its color or its look
    const piece = await isolate(image, assist.mode, assist.crop, report).catch(() => null);
    try {
        result.color = piece?.color || (await dominantColor(image)) || undefined;
    } catch {
        // The color is a convenience, the rest does not depend on it
    }
    try {
        const vector = await embedImage(piece?.flat ?? image, report);
        result.embedding = encode(vector);

        const types = await classify(vector, categories.map((category) => category.name.toLowerCase()), 'a photo of a {label}, a piece of clothing');
        if (types[0] && types[0].score >= SURE_TYPE) {
            result.category = categories.find((category) => category.name.toLowerCase() === types[0].label);
            result.found.push({ group: 'type', label: types[0].label, score: types[0].score });
        }

        // The color of the pixels of the piece is more exact than what CLIP says, which a warm backdrop turns orange
        const names = (Object.keys(GROUPS) as tGroupName[]).filter((group) => group !== 'color' || !piece);
        const scores = await Promise.all(names.map((group) => classify(vector, GROUPS[group].labels, GROUPS[group].template)));
        const answers = Object.fromEntries(names.map((group, index) => [group, answerOf(scores[index], group)])) as Partial<Record<tGroupName, iScore | undefined>>;
        names.forEach((group) => answers[group] && result.found.push({ group, label: answers[group].label, score: answers[group].score }));
        const hue = piece && result.color ? colorName(result.color) : answers.color?.label;
        if (piece && hue) {
            result.found.push({ group: 'color', label: hue, score: 1 });
        }

        result.material = answers.material?.label;
        result.size = await readSize(vector);
        result.tags = [
            answers.pattern?.label,
            answers.style?.label,
            answers.season && SEASON_TAGS[answers.season.label],
            answers.fit?.label,
            hue,
        ]
            .filter((tag): tag is string => Boolean(tag))
            .slice(0, MAX_TAGS);
    } catch (error) {
        result.error = (error as Error)?.message ?? 'The picture could not be analyzed';
    }
    return result;
};

/** The tags of a piece with new ones added, none twice */
const mergeTags = (current: string | undefined, added: string[]): string =>
    [...new Set([...(current ?? '').split(',').map((tag) => tag.trim()).filter(Boolean), ...added])].join(', ');

interface iFacts {
    category?: string;
    color?: string;
    material?: string;
    tags?: string;
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Dark grey striped T-shirt" for the name of a piece. Nothing without a type: a color alone says too little. */
const nameOf = ({ category, color, tags }: iFacts): string | undefined => {
    if (!category) {
        return undefined;
    }
    const pattern = (tags ?? '').split(',').map((tag) => tag.trim()).find((tag) => GROUPS.pattern.labels.includes(tag) && !GROUPS.pattern.boring?.includes(tag));
    const words = [color && colorName(color), pattern, category.toLowerCase()].filter(Boolean).join(' ');
    return upper(words);
};

/** A sentence for the notes from what is known, to be searched and read. null if there is nothing to say yet. */
const describePiece = ({ category, color, material, tags }: iFacts): string | null => {
    const list = (tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean);
    const season = list.filter((tag) => Object.values(SEASON_TAGS).includes(tag));
    const style = list.filter((tag) => GROUPS.style.labels.includes(tag));
    const fit = list.filter((tag) => GROUPS.fit.labels.includes(tag));
    const pattern = list.filter((tag) => GROUPS.pattern.labels.includes(tag));
    const core = [color && colorName(color), ...pattern, material, category?.toLowerCase()].filter(Boolean).join(' ');
    if (!core) {
        return null;
    }
    const extras = [...style, ...fit].join(', ');
    const seasons = season.length ? `, for ${season.join(' and ')}` : '';
    return `${upper(core)}${extras ? ` (${extras})` : ''}${seasons}.`;
};

export type { iAnalysis, iFacts };
export { analyzePicture, describePiece, mergeTags, nameOf };
