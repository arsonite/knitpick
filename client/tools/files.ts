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
import { fileUrl as urlOf, shrink } from '@teatype/toolkit/image';
import type { tImageType } from '@teatype/toolkit/image';

// API
import { ROOT } from '@/api';

// Types
import type { iClothing, iClothingPhoto, iOutfit, iRow, iWearLog } from '@/types';

type tTables = Record<string, iRow[]>;

interface iPictures {
    /** Small, for the lists. Only this is loaded for a grid. */
    thumbnail: string;
    /** For the detail view and for the analysis of the picture */
    image: string;
}

const THUMBNAIL = 320;
const IMAGE = 1280;

/** The two sizes of a picture as data URLs. The server turns them into raw files when the row is synced. PNG keeps what is transparent. */
const makePictures = async (file: Blob, type: tImageType = 'image/jpeg'): Promise<iPictures> => ({
    thumbnail: await shrink(file, { maxSize: THUMBNAIL, quality: 0.8, type }),
    image: await shrink(file, { maxSize: IMAGE, quality: 0.82, type }),
});

/**
 * Where a picture is loaded from: the path the server keeps in the row (rawfiles/<attribute>/<hash>.<ext>), or the data URL it
 * still is on this device. The files never change (their name is their hash), so the browser and the service worker keep them.
 */
const fileUrl = (image: string): string => urlOf(ROOT, image);

const toDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

const embed = async (path: string | undefined): Promise<string | undefined> => {
    if (!path?.startsWith('rawfiles/')) {
        return path;
    }
    try {
        const response = await fetch(fileUrl(path));
        return response.ok ? await toDataUrl(await response.blob()) : path;
    } catch {
        return path; // Offline: the path stays, it works again on this server
    }
};

/** The tables with the pictures inside the rows again, for files that are meant to be restored somewhere else */
const embedImages = async (tables: tTables): Promise<tTables> => {
    const clothes = await Promise.all(
        (tables.clothes as iClothing[]).map(async (piece) => ({ ...piece, image: await embed(piece.image), thumbnail: await embed(piece.thumbnail) })),
    );
    const outfits = await Promise.all(
        (tables.outfits as iOutfit[]).map(async (outfit) => ({ ...outfit, image: await embed(outfit.image), thumbnail: await embed(outfit.thumbnail) })),
    );
    const logs = await Promise.all((tables.logs as iWearLog[]).map(async (log) => ({ ...log, photo: await embed(log.photo) })));
    const photos = await Promise.all(
        ((tables.clothingPhotos ?? []) as iClothingPhoto[]).map(async (photo) => ({ ...photo, image: await embed(photo.image), thumbnail: await embed(photo.thumbnail) })),
    );
    return { ...tables, clothes, clothingPhotos: photos, logs, outfits };
};

export type { iPictures, tTables };
export { embedImages, fileUrl, makePictures, toDataUrl };
