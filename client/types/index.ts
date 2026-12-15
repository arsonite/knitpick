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

import type { iRow } from '@teatype/sync';

type tSlot = 'accessory' | 'base' | 'bottom' | 'head' | 'mid' | 'outer' | 'shoes' | 'socks';

interface iCategory extends iRow {
    group?: string; // Types are grouped by it, e.g. "tops"
    icon?: string; // An emoji, empty to pick one from the name
    name: string;
    position?: number;
    slot?: tSlot | ''; // The layer it is worn as in an outfit
    warmth?: number; // 0 to 5, matched to the weather by the suggestions
}

interface iWornState extends iRow {
    clean?: boolean; // Ready to wear, can be suggested
    name: string;
    position?: number;
}

interface iClothing extends iRow {
    archived?: boolean;
    brand?: string;
    category?: string;
    color?: string; // #rrggbb
    embedding?: string; // CLIP vector, see tools/vector
    image?: string; // Path (rawfiles/image/...) or, until synced, a data URL
    material?: string;
    name: string;
    notes?: string;
    price?: number;
    size?: string;
    tags?: string; // Comma separated
    thumbnail?: string;
    worn_state?: string;
}

interface iClothingPhoto extends iRow {
    clothing: string;
    embedding?: string;
    image?: string;
    thumbnail?: string;
}

interface iOutfit extends iRow {
    archived?: boolean;
    embedding?: string;
    image?: string;
    name: string;
    notes?: string;
    thumbnail?: string;
}

interface iOutfitSlot extends iRow {
    clothing: string;
    outfit: string;
    position?: number;
    slot: tSlot;
}

interface iWearLog extends iRow {
    date: string; // YYYY-MM-DD
    notes?: string;
    outfit?: string;
    photo?: string;
    weather?: string;
}

interface iWearItem extends iRow {
    clothing: string;
    log: string;
}

interface iBrand extends iRow {
    name: string;
}

interface iTag extends iRow {
    name: string;
}

interface iMaterial extends iRow {
    group?: string;
    icon?: string; // An emoji, empty for the one of the usual material
    name: string;
}

export type { iBrand, iCategory, iClothing, iClothingPhoto, iMaterial, iOutfit, iOutfitSlot, iRow, iTag, iWearItem, iWearLog, iWornState, tSlot };
