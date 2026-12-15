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

// React imports
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// TeaType
import type { iUseTeaToastReturn } from '@teatype/components/TeaToast';
import { scopedName, usePersist, useSync, useTable } from '@teatype/sync';
import type { iSyncReport, iTable } from '@teatype/sync';

// Utility
import {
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
} from '@/sync';
import { entriesOf, rewrite } from '@/tools/library';
import type { tLibraryField } from '@/tools/library';
import { MATERIALS } from '@/tools/materials';
import { CATEGORIES, WORN_STATES } from '@/tools/slots';
import { statsOf, usageOf } from '@/tools/stats';
import { BRANDS, TAGS } from '@/tools/templates';
import { planImport } from '@/tools/transfer';
import type { tTables } from '@/tools/files';

// Types
import type { iBrand, iCategory, iClothing, iClothingPhoto, iMaterial, iOutfit, iOutfitSlot, iRow, iTag, iWearItem, iWearLog, iWornState, tSlot } from '@/types';

/** What the device had saved: one list per table and the sync meta, nothing on a first start */
type tStored = Record<string, unknown>;

type tClothingData = Omit<iClothing, 'id'>;

/** A piece of an outfit in the order it is worn */
interface iOutfitPiece {
    clothing: string;
    slot: tSlot;
}

interface iWear {
    clothes: string[];
    date: string;
    notes?: string;
    outfit?: string;
    photo?: string;
    weather?: string;
}

const SEEDED_KEY = 'knitpick-seeded';
/** Raised when the usual types or materials grew: a device that was seeded before is topped up once */
const SEED_VERSION = '2';

const describe = (error: unknown): string => {
    const failure = error as { message?: string };
    return failure?.message ?? 'Unknown error';
};

const STORED_KEYS = [...COLLECTIONS.map((collection) => collection.name), 'sync'];

const listOf = <T,>(stored: tStored, name: string): T[] => (stored[name] as T[] | undefined) ?? [];

const byPosition = <T extends { position?: number }>(rows: T[]): T[] => [...rows].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

/**
 * Everything the app shows: the wardrobe, the outfits and the log, and the changes the views make. All of it is on the device
 * and changes are made there at once. The sync (auto mode of @teatype/sync) sends them to the server whenever it can be reached,
 * right away or hours later, and brings in what other devices did.
 */
const useKnitpick = ({ error: toastError, info, success }: iUseTeaToastReturn, stored: tStored) => {
    const onError = useCallback((error: unknown) => void toastError(describe(error)), [toastError]);

    const categories = useTable<iCategory>(listOf(stored, 'categories'));
    const brands = useTable<iBrand>(listOf(stored, 'brands'));
    const tags = useTable<iTag>(listOf(stored, 'tags'));
    const materials = useTable<iMaterial>(listOf(stored, 'materials'));
    const wornStates = useTable<iWornState>(listOf(stored, 'wornStates'));
    const clothes = useTable<iClothing>(listOf(stored, 'clothes'));
    const clothingPhotos = useTable<iClothingPhoto>(listOf(stored, 'clothingPhotos'));
    const outfits = useTable<iOutfit>(listOf(stored, 'outfits'));
    const outfitSlots = useTable<iOutfitSlot>(listOf(stored, 'outfitSlots'));
    const logs = useTable<iWearLog>(listOf(stored, 'logs'));
    const wearItems = useTable<iWearItem>(listOf(stored, 'wearItems'));
    // Each table under the name of its collection, the sync and the local store only deal with them as a whole
    const tables = { brands, categories, clothes, clothingPhotos, logs, materials, outfitSlots, outfits, tags, wearItems, wornStates };
    const views = Object.entries(tables) as unknown as [string, Pick<iTable<iRow>, 'current' | 'merge' | 'replace' | 'rows'>][];

    // Without a sync meta nothing was ever synced from here, the first sync decides what the tables hold
    const [settled, setSettled] = useState(Boolean(stored.sync));

    const onSync = useCallback(
        (report: iSyncReport, { recovered }: { recovered: boolean }) => {
            setSettled(true);
            if (recovered && report.ok) {
                success(report.pushed ? `Back online, ${report.pushed} change${report.pushed > 1 ? 's' : ''} synced` : 'Back online');
            }
        },
        [success],
    );

    const sync = useSync<Record<string, object[]>>({
        mode: 'auto',
        collections: COLLECTIONS,
        version: META_VERSION,
        storedMeta: stored.sync,
        tracked: [
            { collection: categoryCollection, items: categories.rows },
            { collection: brandCollection, items: brands.rows },
            { collection: tagCollection, items: tags.rows },
            { collection: materialCollection, items: materials.rows },
            { collection: wornStateCollection, items: wornStates.rows },
            { collection: clothingCollection, items: clothes.rows },
            { collection: clothingPhotoCollection, items: clothingPhotos.rows },
            { collection: outfitCollection, items: outfits.rows },
            { collection: outfitSlotCollection, items: outfitSlots.rows },
            { collection: wearLogCollection, items: logs.rows },
            { collection: wearItemCollection, items: wearItems.rows },
        ],
        read: () => {
            const items = Object.fromEntries(views.map(([name, table]) => [name, table.current()]));
            return { items, context: items };
        },
        apply: (results, snapshot) => {
            for (const [name, table] of views) {
                table.merge(snapshot[name] as iRow[], results[name].items as iRow[]);
            }
        },
        onSync,
    });

    // One transaction, so the sync meta never says more than the saved tables
    // Nothing is written while the device copy is being thrown away, or the page would save it again when it reloads
    const [wiping, setWiping] = useState(false);
    usePersist(localStore, { ...Object.fromEntries(views.map(([name, table]) => [name, table.rows])), sync: sync.meta }, !wiping);

    /** The rows of every table as they are now, also what is not on the server yet */
    const snapshot = (): tTables => Object.fromEntries(views.map(([name, table]) => [name, table.current()]));

    /** Replaces everything with the tables of a backup. The sync then makes the server match, rows that are not in it are deleted there. */
    const restoreTables = (file: tTables) => views.forEach(([name, table]) => table.replace(file[name]));

    /** Adds what the file has that is not here yet, returns how many rows were added */
    const importTables = (file: tTables): number => {
        const plan = planImport(snapshot(), file);
        views.forEach(([name, table]) => plan.added[name].length && table.replace([...table.current(), ...plan.added[name]]));
        return plan.count;
    };

    /** Deletes the device copy and reloads: the app starts like on a new device and fetches everything from the server */
    const resetLocal = useCallback(async () => {
        setWiping(true);
        await new Promise((resolve) => setTimeout(resolve, 100)); // Lets the render that stops the saving happen first
        await localStore.clear();
        window.location.reload();
    }, []);

    // A device that never synced waits for the server before it shows an empty app, one that cannot reach it does not wait
    const load = settled || sync.status === 'offline' ? 'ready' : 'loading';

    const categoryList = useMemo(() => byPosition(categories.rows), [categories.rows]);
    const stateList = useMemo(() => byPosition(wornStates.rows), [wornStates.rows]);
    const categoryById = useMemo(() => new Map(categories.rows.map((row) => [row.id, row])), [categories.rows]);
    const stateById = useMemo(() => new Map(wornStates.rows.map((row) => [row.id, row])), [wornStates.rows]);
    const clothingById = useMemo(() => new Map(clothes.rows.map((row) => [row.id, row])), [clothes.rows]);
    const outfitById = useMemo(() => new Map(outfits.rows.map((row) => [row.id, row])), [outfits.rows]);
    const usage = useMemo(() => usageOf(logs.rows, wearItems.rows), [logs.rows, wearItems.rows]);
    const stats = useMemo(() => statsOf(clothes.rows, categories.rows, logs.rows, wearItems.rows), [clothes.rows, categories.rows, logs.rows, wearItems.rows]);

    /** The pieces of each outfit, in the order they are worn */
    const piecesOf = useMemo(() => {
        const result = new Map<string, iOutfitSlot[]>();
        for (const slot of byPosition(outfitSlots.rows)) {
            result.set(slot.outfit, [...(result.get(slot.outfit) ?? []), slot]);
        }
        return result;
    }, [outfitSlots.rows]);

    // The usual types, materials and care states, once the server was asked: a device that starts empty may only be waiting for its data
    const seeding = useRef(false);
    const seed = useCallback(() => {
        const types = new Set(categories.current().map((category) => category.name.trim().toLowerCase()));
        const missingTypes = CATEGORIES.filter((category) => !types.has(category.name.toLowerCase()));
        if (missingTypes.length) {
            categories.addMany(missingTypes.map((category, index) => ({ ...category, position: categories.current().length + index })));
        }
        const usual = new Set(materials.current().map((material) => material.name.trim().toLowerCase()));
        const missingMaterials = MATERIALS.filter((material) => !usual.has(material.name.toLowerCase()));
        if (missingMaterials.length) {
            materials.addMany(missingMaterials);
        }
        if (!wornStates.current().length) {
            wornStates.addMany(WORN_STATES.map((state, position) => ({ ...state, position })));
        }
    }, [categories, materials, wornStates]);

    useEffect(() => {
        if (!settled || seeding.current || localStorage.getItem(scopedName(SEEDED_KEY)) === SEED_VERSION) {
            return;
        }
        seeding.current = true;
        localStorage.setItem(scopedName(SEEDED_KEY), SEED_VERSION);
        seed();
    }, [seed, settled]);

    /** Brings back the usual entries of a template that are not there (by name), and tells how many came back */
    const addUsual = useCallback(
        (kind: 'brands' | 'materials' | 'states' | 'tags' | 'types'): number => {
            const have = (names: string[]) => new Set(names.map((name) => name.trim().toLowerCase()));
            const lacking = <T extends { name: string }>(usual: T[], names: string[]) => {
                const known = have(names);
                return usual.filter((item) => !known.has(item.name.toLowerCase()));
            };
            switch (kind) {
                case 'types': {
                    const missing = lacking(CATEGORIES, categories.current().map((row) => row.name));
                    categories.addMany(missing.map((category, index) => ({ ...category, position: categories.current().length + index })));
                    return missing.length;
                }
                case 'states': {
                    const missing = lacking(WORN_STATES, wornStates.current().map((row) => row.name));
                    wornStates.addMany(missing.map((state, index) => ({ ...state, position: wornStates.current().length + index })));
                    return missing.length;
                }
                case 'materials': {
                    const missing = lacking(MATERIALS, materials.current().map((row) => row.name));
                    materials.addMany(missing);
                    return missing.length;
                }
                case 'tags': {
                    const missing = lacking(TAGS.map((name) => ({ name })), tags.current().map((row) => row.name));
                    tags.addMany(missing);
                    return missing.length;
                }
                default: {
                    const missing = lacking(BRANDS.map((name) => ({ name })), brands.current().map((row) => row.name));
                    brands.addMany(missing);
                    return missing.length;
                }
            }
        },
        [brands, categories, materials, tags, wornStates],
    );

    const named: Record<tLibraryField, iTable<iRow & { name: string }>> = {
        brand: brands as unknown as iTable<iRow & { name: string }>,
        material: materials as unknown as iTable<iRow & { name: string }>,
        tags: tags as unknown as iTable<iRow & { name: string }>,
    };

    // A brand, material or tag that a piece has becomes part of the library (and is offered from then on)
    useEffect(() => {
        if (!settled) {
            return;
        }
        for (const field of ['brand', 'material', 'tags'] as const) {
            const known = new Set(named[field].current().map((row) => row.name.trim().toLowerCase()));
            const missing = entriesOf(clothes.rows, field).filter((entry) => !known.has(entry.name.toLowerCase()));
            if (missing.length) {
                named[field].addMany(missing.map((entry) => ({ name: entry.name })));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clothes.rows, settled]);

    const addLibrary = useCallback((field: tLibraryField, name: string): boolean => {
        const text = name.trim();
        const table = named[field];
        if (!text || table.current().some((row) => row.name.trim().toLowerCase() === text.toLowerCase())) {
            return false;
        }
        table.add({ name: text });
        return true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [brands, materials, tags]);

    /** Changes the name on the pieces and in the library. A name that is there already takes the pieces in (merging the two). */
    const renameLibrary = useCallback((field: tLibraryField, from: string, to: string): number => {
        const key = from.trim().toLowerCase();
        const target = to.trim();
        const table = named[field];
        const changes = rewrite(clothes.current(), field, from, target);
        changes.forEach((change) => clothes.patch(change.id, { [field]: change.value }));
        const rows = table.current().filter((row) => row.name.trim().toLowerCase() === key);
        const taken = table.current().some((row) => row.name.trim().toLowerCase() === target.toLowerCase() && row.name.trim().toLowerCase() !== key);
        if (rows.length && !taken) {
            table.patch(rows[0].id, { name: target });
            table.remove(rows.slice(1).map((row) => row.id));
        } else {
            table.remove(rows.map((row) => row.id));
        }
        return changes.length;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [brands, clothes, materials, tags]);

    /** Takes the name off every piece and out of the library */
    const removeLibrary = useCallback((field: tLibraryField, name: string): number => {
        const key = name.trim().toLowerCase();
        const changes = rewrite(clothes.current(), field, name, '');
        changes.forEach((change) => clothes.patch(change.id, { [field]: change.value }));
        named[field].remove(named[field].current().filter((row) => row.name.trim().toLowerCase() === key).map((row) => row.id));
        return changes.length;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [brands, clothes, materials, tags]);

    const addClothing = useCallback((data: tClothingData) => clothes.add(data), [clothes]);

    /** Removes pieces for good, with their place in outfits and in the log. A log that is left with nothing is removed too. */
    const removeClothing = useCallback(
        (ids: string[]) => {
            const gone = new Set(ids);
            const affected = new Set(wearItems.current().filter((item) => gone.has(item.clothing)).map((item) => item.log));
            wearItems.remove(wearItems.current().filter((item) => gone.has(item.clothing)).map((item) => item.id));
            outfitSlots.remove(outfitSlots.current().filter((slot) => gone.has(slot.clothing)).map((slot) => slot.id));
            clothingPhotos.remove(clothingPhotos.current().filter((photo) => gone.has(photo.clothing)).map((photo) => photo.id));
            clothes.remove(ids);
            const empty = logs
                .current()
                .filter((log) => affected.has(log.id) && !log.photo && !wearItems.current().some((item) => item.log === log.id))
                .map((log) => log.id);
            logs.remove(empty);
        },
        [clothes, clothingPhotos, logs, outfitSlots, wearItems],
    );

    const archiveClothing = useCallback((ids: string[], archived: boolean) => ids.forEach((id) => clothes.patch(id, { archived })), [clothes]);

    /** Back to the first care state: washed */
    const wash = useCallback(
        (ids: string[]) => {
            const first = byPosition(wornStates.current())[0];
            if (first) {
                ids.forEach((id) => clothes.patch(id, { worn_state: first.id }));
            }
        },
        [clothes, wornStates],
    );

    /** To the laundry: the last care state that is not a clean one */
    const launder = useCallback(
        (ids: string[]) => {
            const dirty = byPosition(wornStates.current()).filter((state) => state.clean === false);
            const last = dirty[dirty.length - 1];
            if (last) {
                ids.forEach((id) => clothes.patch(id, { worn_state: last.id }));
            }
        },
        [clothes, wornStates],
    );

    /** Wearing moves a piece one state on, it stays on the last. Pieces without a state have none to move. */
    const advance = useCallback(
        (ids: string[]) => {
            const order = byPosition(wornStates.current()).map((state) => state.id);
            for (const clothing of clothes.current().filter((row) => ids.includes(row.id) && row.worn_state)) {
                const next = order[Math.min(order.length - 1, order.indexOf(clothing.worn_state as string) + 1)];
                if (next && next !== clothing.worn_state) {
                    clothes.patch(clothing.id, { worn_state: next });
                }
            }
        },
        [clothes, wornStates],
    );

    const logWear = useCallback(
        (wear: iWear, moveOn: boolean): iWearLog => {
            const log = logs.add({ date: wear.date, notes: wear.notes ?? '', outfit: wear.outfit, photo: wear.photo ?? '', weather: wear.weather ?? '' });
            wearItems.addMany([...new Set(wear.clothes)].map((clothing) => ({ clothing, log: log.id })));
            if (moveOn) {
                advance(wear.clothes);
            }
            return log;
        },
        [advance, logs, wearItems],
    );

    /** Changes what an entry of the log says: its pieces are replaced, only the new ones move a state on */
    const editWear = useCallback(
        (id: string, wear: iWear, moveOn: boolean) => {
            const before = wearItems.current().filter((item) => item.log === id);
            logs.patch(id, { date: wear.date, notes: wear.notes ?? '', outfit: wear.outfit ?? '', photo: wear.photo ?? '', weather: wear.weather ?? '' });
            wearItems.remove(before.map((item) => item.id));
            const added = [...new Set(wear.clothes)];
            wearItems.addMany(added.map((clothing) => ({ clothing, log: id })));
            if (moveOn) {
                advance(added.filter((clothing) => !before.some((item) => item.clothing === clothing)));
            }
        },
        [advance, logs, wearItems],
    );

    const removeLog = useCallback(
        (id: string) => {
            wearItems.remove(wearItems.current().filter((item) => item.log === id).map((item) => item.id));
            logs.remove([id]);
        },
        [logs, wearItems],
    );

    const setPieces = useCallback(
        (outfit: string, pieces: iOutfitPiece[]) => {
            outfitSlots.remove(outfitSlots.current().filter((slot) => slot.outfit === outfit).map((slot) => slot.id));
            outfitSlots.addMany(pieces.map((piece, position) => ({ ...piece, outfit, position })));
        },
        [outfitSlots],
    );

    const addOutfit = useCallback(
        (data: Omit<iOutfit, 'id'>, pieces: iOutfitPiece[]): iOutfit => {
            const outfit = outfits.add(data);
            setPieces(outfit.id, pieces);
            return outfit;
        },
        [outfits, setPieces],
    );

    const updateOutfit = useCallback(
        (id: string, data: Partial<iOutfit>, pieces: iOutfitPiece[]) => {
            outfits.patch(id, data);
            setPieces(id, pieces);
        },
        [outfits, setPieces],
    );

    /** An outfit that was worn stays for the log (put away), one that never was is deleted with its pieces */
    const removeOutfit = useCallback(
        (id: string) => {
            if (logs.current().some((log) => log.outfit === id)) {
                outfits.patch(id, { archived: true });
                return;
            }
            outfitSlots.remove(outfitSlots.current().filter((slot) => slot.outfit === id).map((slot) => slot.id));
            outfits.remove([id]);
        },
        [logs, outfitSlots, outfits],
    );

    return {
        addClothing,
        addLibrary,
        addOutfit,
        addUsual,
        advance,
        archiveClothing,
        brands,
        categories,
        categoryById,
        categoryList,
        clothes,
        clothingById,
        clothingPhotos,
        editWear,
        importTables,
        info,
        launder,
        load,
        logWear,
        logs,
        materials,
        onError,
        outfitById,
        outfitSlots,
        outfits,
        piecesOf,
        removeClothing,
        removeLibrary,
        removeLog,
        removeOutfit,
        renameLibrary,
        restoreTables,
        seed,
        snapshot,
        stateById,
        stateList,
        stats,
        success,
        sync: { resetLocal, save: sync.save, status: sync.status, unsavedCount: sync.unsavedCount },
        tags,
        updateOutfit,
        usage,
        wash,
        wearItems,
        wornStates,
    };
};

type tKnitpick = ReturnType<typeof useKnitpick>;

export type { iOutfitPiece, iWear, tKnitpick, tStored };
export { STORED_KEYS, useKnitpick };
