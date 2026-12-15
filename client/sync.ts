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

// TeaType
import { createLocalStore, defineCollection } from '@teatype/sync';

// API
import { BrandAPI, CategoryAPI, ClothingAPI, ClothingPhotoAPI, MaterialAPI, OutfitAPI, OutfitSlotAPI, TagAPI, WearItemAPI, WearLogAPI, WornStateAPI } from '@/api';

// Types
import type { iBrand, iCategory, iClothing, iClothingPhoto, iMaterial, iOutfit, iOutfitSlot, iTag, iWearItem, iWearLog, iWornState } from '@/types';

// What is on the device: one entry per table and the sync meta, all written together (see usePersist of @teatype/sync)
const localStore = createLocalStore('knitpick');

/** Bump when the rows change: an older meta would make unchanged-looking rows count as deleted on the server */
const META_VERSION = 3;

// A row points to rows of the collections before it, so this is also the order of saving
const categoryCollection = defineCollection<iCategory>(CategoryAPI, 'categories', { group: '', icon: '', name: '', position: 0, slot: '', warmth: 0 });
const brandCollection = defineCollection<iBrand>(BrandAPI, 'brands', { name: '' });
const tagCollection = defineCollection<iTag>(TagAPI, 'tags', { name: '' });
const materialCollection = defineCollection<iMaterial>(MaterialAPI, 'materials', { group: '', icon: '', name: '' });
const wornStateCollection = defineCollection<iWornState>(WornStateAPI, 'wornStates', { clean: true, name: '', position: 0 });
const clothingCollection = defineCollection<iClothing>(
    ClothingAPI,
    'clothes',
    { archived: false, brand: '', color: '', embedding: '', image: '', material: '', name: '', notes: '', price: 0, size: '', tags: '', thumbnail: '' },
    { category: 'categories', worn_state: 'wornStates' },
);
const clothingPhotoCollection = defineCollection<iClothingPhoto>(ClothingPhotoAPI, 'clothingPhotos', { embedding: '', image: '', thumbnail: '' }, { clothing: 'clothes' });
const outfitCollection = defineCollection<iOutfit>(OutfitAPI, 'outfits', { archived: false, embedding: '', image: '', name: '', notes: '', thumbnail: '' });
const outfitSlotCollection = defineCollection<iOutfitSlot>(OutfitSlotAPI, 'outfitSlots', { position: 0, slot: 'base' }, { clothing: 'clothes', outfit: 'outfits' });
const wearLogCollection = defineCollection<iWearLog>(WearLogAPI, 'logs', { date: '', notes: '', photo: '', weather: '' }, { outfit: 'outfits' });
const wearItemCollection = defineCollection<iWearItem>(WearItemAPI, 'wearItems', {}, { clothing: 'clothes', log: 'logs' });

const COLLECTIONS = [
    categoryCollection,
    brandCollection,
    tagCollection,
    materialCollection,
    wornStateCollection,
    clothingCollection,
    clothingPhotoCollection,
    outfitCollection,
    outfitSlotCollection,
    wearLogCollection,
    wearItemCollection,
];

export {
    COLLECTIONS,
    META_VERSION,
    brandCollection,
    categoryCollection,
    clothingCollection,
    clothingPhotoCollection,
    localStore,
    materialCollection,
    outfitCollection,
    outfitSlotCollection,
    tagCollection,
    wearItemCollection,
    wearLogCollection,
    wornStateCollection,
};
