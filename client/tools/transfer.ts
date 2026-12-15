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

// Backup, export and import of the tables. Files carry the rows as they are in the app, with their ids.

// Utility
import { COLLECTIONS } from '@/sync';
import type { tTables } from '@/tools/files';

// Types
import type { iCategory, iClothing, iRow, iWornState } from '@/types';

type tExportKind = 'clothes' | 'log' | 'outfits';

const BACKUP_TYPE = 'knitpick-backup';
const EXPORT_TYPE = 'knitpick-export';
const NAMES = COLLECTIONS.map(({ name }) => name);
// Files from before a table existed do not have it
const OPTIONAL = ['brands', 'clothingPhotos', 'materials', 'tags'];

// A kind of export carries the rows its rows point to
const KINDS: Record<tExportKind, string[]> = {
    clothes: ['categories', 'wornStates', 'clothes', 'clothingPhotos'],
    log: ['categories', 'wornStates', 'clothes', 'clothingPhotos', 'outfits', 'outfitSlots', 'logs', 'wearItems'],
    outfits: ['categories', 'wornStates', 'clothes', 'outfits', 'outfitSlots'],
};

// What a row of a table cannot do without, the app does not cope with a row that lacks it
const REQUIRED: Record<string, string> = { categories: 'name', clothes: 'name', logs: 'date', outfits: 'name', wornStates: 'name' };

const relationsOf = (name: string) => COLLECTIONS.find((collection) => collection.name === name)?.relations ?? {};

const fileOf = (type: string, tables: tTables, extra: object = {}): string => JSON.stringify({ type, version: 1, exportedAt: Date.now(), ...extra, tables }, null, 2);

const backupFile = (tables: tTables, settings: object): string => fileOf(BACKUP_TYPE, tables, { settings });

const exportFile = (kind: tExportKind, tables: tTables): string => fileOf(EXPORT_TYPE, Object.fromEntries(KINDS[kind].map((name) => [name, tables[name] ?? []])));

const field = (row: iRow, name: string) => (row as unknown as Record<string, string | undefined>)[name];

/** Rows that point to a row that is not there are dropped, and so are the rows that pointed to those */
const withValidReferences = (tables: tTables): tTables => {
    let current = tables;
    for (;;) {
        const ids = Object.fromEntries(NAMES.map((name) => [name, new Set(current[name].map(({ id }) => id))]));
        const next = Object.fromEntries(
            NAMES.map((name) => {
                const relations = Object.entries(relationsOf(name));
                return [name, current[name].filter((row) => relations.every(([relation, target]) => !field(row, relation) || ids[target].has(field(row, relation) as string)))];
            }),
        );
        if (NAMES.every((name) => next[name].length === current[name].length)) {
            return current;
        }
        current = next;
    }
};

/** The tables of a file of one of the `types`, rows without an id or a required field left out. null if it is not such a file. */
const parseTables = (json: string, types: string[], complete = false): tTables | null => {
    try {
        const data = JSON.parse(json);
        if (!types.includes(data?.type) || typeof data.tables !== 'object' || data.tables === null) {
            return null;
        }
        if (complete && NAMES.some((name) => !OPTIONAL.includes(name) && !Array.isArray(data.tables[name]))) {
            return null;
        }
        return withValidReferences(
            Object.fromEntries(
                NAMES.map((name) => {
                    const rows: unknown[] = Array.isArray(data.tables[name]) ? data.tables[name] : [];
                    const required = REQUIRED[name];
                    const valid = rows.filter((row): row is iRow => {
                        const item = row as Record<string, unknown> | null;
                        return typeof item?.id === 'string' && item.id !== '' && (!required || typeof item[required] === 'string');
                    });
                    return [name, valid];
                }),
            ),
        );
    } catch {
        return null;
    }
};

const norm = (name: string) => name.trim().toLowerCase();
/** Tables whose rows are the same when the name is */
const BY_NAME = ['brands', 'categories', 'materials', 'tags', 'wornStates'] as const;

/**
 * What an import adds to `existing`: rows whose id is not there yet. A type or a care state with the name of one that is there is
 * not added twice, the rows of the file that use it use the existing one.
 */
const planImport = (existing: tTables, file: tTables): { added: tTables; count: number } => {
    const known = Object.fromEntries(NAMES.map((name) => [name, new Set(existing[name].map(({ id }) => id))]));
    const same = new Map<string, string>();
    for (const name of BY_NAME) {
        const byName = new Map((existing[name] as { id: string; name: string }[]).map((row) => [norm(row.name), row.id]));
        for (const row of file[name] as { id: string; name: string }[]) {
            const match = known[name].has(row.id) ? row.id : byName.get(norm(row.name));
            if (match && match !== row.id) {
                same.set(row.id, match);
            }
        }
    }

    const candidates = Object.fromEntries(
        NAMES.map((name) => {
            const relations = Object.keys(relationsOf(name));
            const rows = file[name]
                .filter((row) => !known[name].has(row.id) && !((BY_NAME as readonly string[]).includes(name) && same.has(row.id)))
                .map((row) => {
                    const copy = { ...row } as unknown as Record<string, unknown>;
                    relations.forEach((relation) => same.has(copy[relation] as string) && (copy[relation] = same.get(copy[relation] as string)));
                    return copy as unknown as iRow;
                });
            return [name, rows];
        }),
    );
    const valid = withValidReferences(Object.fromEntries(NAMES.map((name) => [name, [...existing[name], ...candidates[name]]])));
    const added = Object.fromEntries(
        NAMES.map((name) => {
            const ids = new Set(valid[name].map(({ id }) => id));
            return [name, candidates[name].filter(({ id }) => ids.has(id))];
        }),
    );
    return { added, count: NAMES.reduce((sum, name) => sum + added[name].length, 0) };
};

const cell = (value: string | number): string => (/[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value));

/** Every piece as one line, to look at in a spreadsheet. The wears come from the log. */
const clothesCsv = (tables: tTables, wears: Map<string, number>): string => {
    const categories = new Map((tables.categories as iCategory[]).map((row) => [row.id, row.name]));
    const states = new Map((tables.wornStates as iWornState[]).map((row) => [row.id, row.name]));
    const header = ['name', 'type', 'brand', 'color', 'material', 'size', 'price', 'state', 'tags', 'wears', 'archived'];
    const rows = (tables.clothes as iClothing[]).map((piece) => [
        piece.name,
        categories.get(piece.category ?? '') ?? '',
        piece.brand ?? '',
        piece.color ?? '',
        piece.material ?? '',
        piece.size ?? '',
        piece.price ?? '',
        states.get(piece.worn_state ?? '') ?? '',
        piece.tags ?? '',
        wears.get(piece.id) ?? 0,
        piece.archived ? 'yes' : '',
    ]);
    return [header, ...rows].map((row) => row.map(cell).join(',')).join('\n');
};

export type { tExportKind };
export { BACKUP_TYPE, EXPORT_TYPE, backupFile, clothesCsv, exportFile, parseTables, planImport };
