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

// API
import { HSDBBaseAPI } from '@teatype/api';

// The server (knitpick_server.py) serves the HSDB unit under /hsdb/<Model>. The vite dev server proxies
// <base>/hsdb to it, so the browser only needs its own origin
const BASE = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '');

HSDBBaseAPI.configure({
    baseUrl: BASE,

    host: window.location.hostname,
    port: Number(import.meta.env.VITE_HSDB_PORT ?? 8768),
    endpoint: 'hsdb',
    timeout: 8000,
});

/** The url of the HSDB api, the raw files are served below it */
const ROOT = `${BASE}/hsdb`;

class BrandAPI extends HSDBBaseAPI {
    static resource = 'Brand';
}

class CategoryAPI extends HSDBBaseAPI {
    static resource = 'Category';
}

class ClothingAPI extends HSDBBaseAPI {
    static resource = 'Clothing';
}

class ClothingPhotoAPI extends HSDBBaseAPI {
    static resource = 'ClothingPhoto';
}

class MaterialAPI extends HSDBBaseAPI {
    static resource = 'Material';
}

class OutfitAPI extends HSDBBaseAPI {
    static resource = 'Outfit';
}

class OutfitSlotAPI extends HSDBBaseAPI {
    static resource = 'OutfitSlot';
}

class TagAPI extends HSDBBaseAPI {
    static resource = 'Tag';
}

class WearItemAPI extends HSDBBaseAPI {
    static resource = 'WearItem';
}

class WearLogAPI extends HSDBBaseAPI {
    static resource = 'WearLog';
}

class WornStateAPI extends HSDBBaseAPI {
    static resource = 'WornState';
}

export { BrandAPI, CategoryAPI, ClothingAPI, ClothingPhotoAPI, MaterialAPI, OutfitAPI, OutfitSlotAPI, ROOT, TagAPI, WearItemAPI, WearLogAPI, WornStateAPI };
