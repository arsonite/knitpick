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

// What to wear today: combinations of the clean pieces are made and scored by the weather, by what was not worn for a while,
// by the colors and by saved outfits. Everything runs on the device.

// Utility
import { harmony } from '@/tools/color';
import { SLOTS } from '@/tools/slots';

// Types
import type { iWeather } from '@/tools/weather';
import type { iCategory, iClothing, iOutfit, iOutfitSlot, iWornState, tSlot } from '@/types';

interface iWeights {
    color: number;
    outfits: number;
    rotation: number;
    weather: number;
}

const DEFAULT_WEIGHTS: iWeights = { color: 1, outfits: 1, rotation: 1, weather: 2 };

interface iPiece {
    clothing: iClothing;
    slot: tSlot;
    warmth: number;
}

interface iSuggestion {
    /** The outfit this is, if a saved one was suggested as it is */
    outfit?: iOutfit;
    pieces: iPiece[];
    score: number;
    /** 0 to 1 each, for the explanation */
    parts: Record<keyof iWeights, number>;
    warmth: number;
}

interface iInput {
    categories: iCategory[];
    clothes: iClothing[];
    /** Saved outfits and their pieces */
    outfits: iOutfit[];
    outfitSlots: iOutfitSlot[];
    /** The day each piece was last worn */
    lastWorn: Map<string, string>;
    /** Today, YYYY-MM-DD */
    today: string;
    daysBetween: (a: string, b: string) => number;
    weather: iWeather | null;
    weights: iWeights;
    wornStates: iWornState[];
}

/** The warmth the pieces of an outfit should add up to for this feeling of temperature (°C) */
const targetWarmth = (feels: number): number => Math.min(20, Math.max(1, 2 + (30 - feels) * 0.53));

const REQUIRED = SLOTS.filter((slot) => slot.required).map((slot) => slot.id);
const OPTIONAL: tSlot[] = ['mid', 'outer', 'head', 'socks'];
const SAMPLES = 400;

/** A piece can be worn if it is not archived and its care state is a clean one (or it has none) */
const ready = (clothing: iClothing, states: Map<string, iWornState>): boolean => !clothing.archived && (!clothing.worn_state || states.get(clothing.worn_state)?.clean !== false);

const rotation = (clothing: iClothing, input: iInput): number => {
    const last = input.lastWorn.get(clothing.id);
    return last ? Math.min(30, Math.max(0, input.daysBetween(last, input.today))) / 30 : 1;
};

const score = (pieces: iPiece[], input: iInput, saved: boolean): Omit<iSuggestion, 'outfit' | 'pieces'> => {
    const warmth = pieces.reduce((sum, piece) => sum + piece.warmth, 0);
    const { weather, weights } = input;

    let fit = 0.7; // No weather known: neither good nor bad
    if (weather) {
        fit = 1 - Math.min(1, Math.abs(warmth - targetWarmth(weather.feels)) / 6);
        if (weather.rain >= 50 && !pieces.some((piece) => piece.slot === 'outer')) {
            fit *= 0.6;
        }
    }

    const worn = pieces.reduce((sum, piece) => sum + rotation(piece.clothing, input), 0) / pieces.length;

    // The colors of the big pieces against each other, the accessories are left out
    const colored = pieces.filter((piece) => piece.slot !== 'accessory' && piece.clothing.color);
    const pairs: number[] = [];
    colored.forEach((a, index) => colored.slice(index + 1).forEach((b) => pairs.push(harmony(a.clothing.color as string, b.clothing.color as string))));
    const color = pairs.length ? pairs.reduce((sum, value) => sum + value, 0) / pairs.length : 0.7;

    const parts = { color, outfits: saved ? 1 : 0, rotation: worn, weather: fit };
    const total = (Object.keys(weights) as (keyof iWeights)[]).reduce((sum, key) => sum + weights[key], 0) || 1;
    const result = (Object.keys(weights) as (keyof iWeights)[]).reduce((sum, key) => sum + parts[key] * weights[key], 0) / total;
    return { parts, score: result, warmth };
};

const shuffle = <T>(list: T[], random: () => number): T[] => {
    const copy = [...list];
    for (let index = copy.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
};

const pick = <T>(list: T[], random: () => number): T => list[Math.floor(random() * list.length)];

/** How much alike two suggestions are: the share of pieces they have in common */
const overlap = (a: iSuggestion, b: iSuggestion): number => {
    const ids = new Set(a.pieces.map((piece) => piece.clothing.id));
    return b.pieces.filter((piece) => ids.has(piece.clothing.id)).length / Math.max(a.pieces.length, b.pieces.length);
};

/**
 * The best `count` outfits to wear. A slot that no clean piece fits is left empty; if there is no base, bottom or shoes at all
 * nothing is suggested, as it would not be an outfit. `random` is for the shuffle button and for tests.
 */
const suggest = (input: iInput, count = 5, random: () => number = Math.random): iSuggestion[] => {
    const states = new Map(input.wornStates.map((state) => [state.id, state]));
    const categories = new Map(input.categories.map((category) => [category.id, category]));
    const bySlot = new Map<tSlot, iPiece[]>();
    const all = new Map<string, iPiece>();
    for (const clothing of input.clothes) {
        const category = clothing.category ? categories.get(clothing.category) : undefined;
        if (!category?.slot || !ready(clothing, states)) {
            continue;
        }
        const piece: iPiece = { clothing, slot: category.slot, warmth: category.warmth ?? 0 };
        all.set(clothing.id, piece);
        bySlot.set(piece.slot, [...(bySlot.get(piece.slot) ?? []), piece]);
    }

    const candidates: iSuggestion[] = [];

    // Saved outfits whose pieces are all clean
    for (const outfit of input.outfits.filter((item) => !item.archived)) {
        const pieces = input.outfitSlots
            .filter((slot) => slot.outfit === outfit.id)
            .map((slot) => all.get(slot.clothing))
            .filter((piece): piece is iPiece => Boolean(piece));
        const total = input.outfitSlots.filter((slot) => slot.outfit === outfit.id).length;
        if (pieces.length && pieces.length === total) {
            candidates.push({ outfit, pieces, ...score(pieces, input, true) });
        }
    }

    if (REQUIRED.every((slot) => bySlot.get(slot)?.length)) {
        for (let index = 0; index < SAMPLES; index++) {
            const pieces = REQUIRED.map((slot) => pick(bySlot.get(slot) as iPiece[], random));
            for (const slot of OPTIONAL) {
                const options = bySlot.get(slot);
                // Layers are often left out, so each is only added about half of the time (outer more when it rains or is cold)
                const chance = slot === 'outer' && input.weather && (input.weather.feels < 12 || input.weather.rain >= 50) ? 0.85 : 0.45;
                if (options?.length && random() < chance) {
                    pieces.push(pick(options, random));
                }
            }
            candidates.push({ pieces, ...score(pieces, input, false) });
        }
    }

    const sorted = shuffle(candidates, random).sort((a, b) => b.score - a.score);
    const chosen: iSuggestion[] = [];
    for (const candidate of sorted) {
        // Several of the same pieces with one change are not a choice
        if (chosen.every((other) => overlap(candidate, other) < 0.75)) {
            chosen.push(candidate);
        }
        if (chosen.length === count) {
            break;
        }
    }
    return chosen.map((item) => ({ ...item, pieces: SLOTS.flatMap((slot) => item.pieces.filter((piece) => piece.slot === slot.id)) }));
};

export type { iInput, iPiece, iSuggestion, iWeights };
export { DEFAULT_WEIGHTS, suggest, targetWarmth };
