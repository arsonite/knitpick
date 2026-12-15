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

// Types
import type { iCategory, iWornState, tSlot } from '@/types';

interface iSlotInfo {
    id: tSlot;
    label: string;
    /** Several pieces can be worn on it */
    many?: boolean;
    /** An outfit is not complete without it */
    required?: boolean;
}

/** The layers of an outfit, from the head down */
const SLOTS: iSlotInfo[] = [
    { id: 'head', label: 'Head' },
    { id: 'accessory', label: 'Accessories', many: true },
    { id: 'outer', label: 'Outer layer' },
    { id: 'mid', label: 'Mid layer' },
    { id: 'base', label: 'Base layer', required: true },
    { id: 'bottom', label: 'Bottoms', required: true },
    { id: 'socks', label: 'Socks' },
    { id: 'shoes', label: 'Shoes', required: true },
];

const SLOT_LABEL = Object.fromEntries(SLOTS.map((slot) => [slot.id, slot.label])) as Record<tSlot, string>;

type tSeedCategory = Omit<iCategory, 'id' | 'position'>;

/** The usual types, added on a first start. The warmth is what the suggestions match to the weather. */
const CATEGORIES: tSeedCategory[] = [
    { group: 'Tops', name: 'T-shirt', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Shirt', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Polo', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Tank top', slot: 'base', warmth: 0 },
    { group: 'Tops', name: 'Long sleeve', slot: 'base', warmth: 2 },
    { group: 'Tops', name: 'Sweater', slot: 'mid', warmth: 3 },
    { group: 'Tops', name: 'Hoodie', slot: 'mid', warmth: 3 },
    { group: 'Tops', name: 'Cardigan', slot: 'mid', warmth: 2 },
    { group: 'Tops', name: 'Vest', slot: 'mid', warmth: 2 },
    { group: 'Outerwear', name: 'Jacket', slot: 'outer', warmth: 3 },
    { group: 'Outerwear', name: 'Rain jacket', slot: 'outer', warmth: 2 },
    { group: 'Outerwear', name: 'Coat', slot: 'outer', warmth: 5 },
    { group: 'Bottoms', name: 'Jeans', slot: 'bottom', warmth: 3 },
    { group: 'Bottoms', name: 'Trousers', slot: 'bottom', warmth: 3 },
    { group: 'Bottoms', name: 'Chinos', slot: 'bottom', warmth: 2 },
    { group: 'Bottoms', name: 'Shorts', slot: 'bottom', warmth: 1 },
    { group: 'Bottoms', name: 'Skirt', slot: 'bottom', warmth: 1 },
    { group: 'Bottoms', name: 'Sweatpants', slot: 'bottom', warmth: 3 },
    { group: 'Socks', name: 'Socks', slot: 'socks', warmth: 1 },
    { group: 'Socks', name: 'Wool socks', slot: 'socks', warmth: 3 },
    { group: 'Shoes', name: 'Sneakers', slot: 'shoes', warmth: 2 },
    { group: 'Shoes', name: 'Boots', slot: 'shoes', warmth: 4 },
    { group: 'Shoes', name: 'Dress shoes', slot: 'shoes', warmth: 2 },
    { group: 'Shoes', name: 'Sandals', slot: 'shoes', warmth: 0 },
    { group: 'Head', name: 'Cap', slot: 'head', warmth: 0 },
    { group: 'Head', name: 'Beanie', slot: 'head', warmth: 2 },
    { group: 'Accessories', name: 'Scarf', slot: 'accessory', warmth: 2 },
    { group: 'Accessories', name: 'Gloves', slot: 'accessory', warmth: 2 },
    { group: 'Accessories', name: 'Belt', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Watch', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Bag', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Sunglasses', slot: 'accessory', warmth: 0 },

    { group: 'Tops', name: 'Blouse', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Crop top', slot: 'base', warmth: 0 },
    { group: 'Tops', name: 'Henley', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Bodysuit', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Tunic', slot: 'base', warmth: 1 },
    { group: 'Tops', name: 'Turtleneck', slot: 'mid', warmth: 3 },
    { group: 'Tops', name: 'Sweatshirt', slot: 'mid', warmth: 3 },
    { group: 'Tops', name: 'Fleece', slot: 'mid', warmth: 3 },
    { group: 'Dresses', name: 'Dress', slot: 'base', warmth: 1 },
    { group: 'Dresses', name: 'Jumpsuit', slot: 'base', warmth: 1 },
    { group: 'Dresses', name: 'Romper', slot: 'base', warmth: 0 },
    { group: 'Dresses', name: 'Suit', slot: 'base', warmth: 2 },
    { group: 'Outerwear', name: 'Blazer', slot: 'outer', warmth: 2 },
    { group: 'Outerwear', name: 'Bomber jacket', slot: 'outer', warmth: 3 },
    { group: 'Outerwear', name: 'Denim jacket', slot: 'outer', warmth: 2 },
    { group: 'Outerwear', name: 'Leather jacket', slot: 'outer', warmth: 3 },
    { group: 'Outerwear', name: 'Windbreaker', slot: 'outer', warmth: 1 },
    { group: 'Outerwear', name: 'Puffer jacket', slot: 'outer', warmth: 4 },
    { group: 'Outerwear', name: 'Trench coat', slot: 'outer', warmth: 2 },
    { group: 'Outerwear', name: 'Parka', slot: 'outer', warmth: 5 },
    { group: 'Bottoms', name: 'Leggings', slot: 'bottom', warmth: 2 },
    { group: 'Bottoms', name: 'Joggers', slot: 'bottom', warmth: 3 },
    { group: 'Bottoms', name: 'Cargo pants', slot: 'bottom', warmth: 3 },
    { group: 'Bottoms', name: 'Dress pants', slot: 'bottom', warmth: 3 },
    { group: 'Bottoms', name: 'Denim shorts', slot: 'bottom', warmth: 1 },
    { group: 'Socks', name: 'Tights', slot: 'socks', warmth: 2 },
    { group: 'Shoes', name: 'Running shoes', slot: 'shoes', warmth: 2 },
    { group: 'Shoes', name: 'Loafers', slot: 'shoes', warmth: 2 },
    { group: 'Shoes', name: 'Heels', slot: 'shoes', warmth: 1 },
    { group: 'Shoes', name: 'Flats', slot: 'shoes', warmth: 1 },
    { group: 'Shoes', name: 'Ankle boots', slot: 'shoes', warmth: 3 },
    { group: 'Shoes', name: 'Slippers', slot: 'shoes', warmth: 3 },
    { group: 'Shoes', name: 'Flip-flops', slot: 'shoes', warmth: 0 },
    { group: 'Head', name: 'Hat', slot: 'head', warmth: 1 },
    { group: 'Head', name: 'Bucket hat', slot: 'head', warmth: 0 },
    { group: 'Head', name: 'Beret', slot: 'head', warmth: 1 },
    { group: 'Head', name: 'Headband', slot: 'head', warmth: 1 },
    { group: 'Accessories', name: 'Tie', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Backpack', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Wallet', slot: 'accessory', warmth: 0 },
    { group: 'Accessories', name: 'Umbrella', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Ring', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Necklace', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Pendant', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Bracelet', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Earrings', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Anklet', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Brooch', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Cufflinks', slot: 'accessory', warmth: 0 },
    { group: 'Jewelry', name: 'Hair clip', slot: 'accessory', warmth: 0 },
];

/** How a piece goes through its care: wearing it moves it one step on, washing it puts it back to the first */
const WORN_STATES: Omit<iWornState, 'id' | 'position'>[] = [
    { clean: true, name: 'Clean' },
    { clean: true, name: 'Worn once' },
    { clean: false, name: 'Laundry' },
];

/** The slot a piece is worn in: the one of its type, the base layer when it has no type */
const slotOfCategory = (category: iCategory | undefined): tSlot => category?.slot || 'base';

export type { iSlotInfo };
export { CATEGORIES, SLOT_LABEL, SLOTS, WORN_STATES, slotOfCategory };
