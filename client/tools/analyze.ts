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
import { dominantColor } from '@/tools/color';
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
    /** The looks that fit, e.g. striped, casual, winter */
    tags: string[];
}

const SURE_TYPE = 0.35;
const MAX_TAGS = 6;

const answerOf = (scores: iScore[], group: tGroupName): iScore | undefined => {
    const best = scores[0];
    return best && best.score >= GROUPS[group].sure && !GROUPS[group].boring?.includes(best.label) ? best : undefined;
};

const analyzePicture = async (image: string, categories: iCategory[], report?: (percent: number) => void): Promise<iAnalysis> => {
    const result: iAnalysis = { found: [], tags: [] };
    try {
        result.color = (await dominantColor(image)) || undefined;
    } catch {
        // The color is a convenience, the rest does not depend on it
    }
    try {
        const vector = await embedImage(image, report);
        result.embedding = encode(vector);

        const types = await classify(vector, categories.map((category) => category.name.toLowerCase()), 'a photo of a {label}, a piece of clothing');
        if (types[0] && types[0].score >= SURE_TYPE) {
            result.category = categories.find((category) => category.name.toLowerCase() === types[0].label);
            result.found.push({ group: 'type', label: types[0].label, score: types[0].score });
        }

        const names = Object.keys(GROUPS) as tGroupName[];
        const scores = await Promise.all(names.map((group) => classify(vector, GROUPS[group].labels, GROUPS[group].template)));
        const answers = Object.fromEntries(names.map((group, index) => [group, answerOf(scores[index], group)])) as Record<tGroupName, iScore | undefined>;
        names.forEach((group) => answers[group] && result.found.push({ group, label: answers[group].label, score: answers[group].score }));

        result.material = answers.material?.label;
        result.tags = [
            answers.pattern?.label,
            answers.style?.label,
            answers.season && SEASON_TAGS[answers.season.label],
            answers.fit?.label,
            answers.color?.label,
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

export type { iAnalysis };
export { analyzePicture, mergeTags };
