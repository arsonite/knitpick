// Tags, brands and materials are written on the pieces. The library is what they have in common: each one that is used shows up once, wherever it was typed first.

import type { iClothing } from '@/types';

type tLibraryField = 'brand' | 'material' | 'tags';

interface iEntry {
    count: number;
    name: string;
}

interface iChange {
    id: string;
    value: string;
}

const parts = (field: tLibraryField, value: string | undefined): string[] =>
    (field === 'brand' ? [value ?? ''] : (value ?? '').split(',')).map((part) => part.trim()).filter(Boolean);

const join = (field: tLibraryField, list: string[]): string => (field === 'brand' ? (list[0] ?? '') : list.join(', '));

/** Each distinct value once (upper and lower case are one), with the number of pieces that have it. The `known` ones are listed too, when no piece has them. */
const entriesOf = (clothes: iClothing[], field: tLibraryField, known: string[] = []): iEntry[] => {
    const entries = new Map<string, iEntry>();
    for (const name of known) {
        if (name.trim() && !entries.has(name.trim().toLowerCase())) {
            entries.set(name.trim().toLowerCase(), { count: 0, name: name.trim() });
        }
    }
    for (const clothing of clothes) {
        for (const name of new Set(parts(field, clothing[field]).map((part) => part.toLowerCase()))) {
            const entry = entries.get(name) ?? { count: 0, name: parts(field, clothing[field]).find((part) => part.toLowerCase() === name) ?? name };
            entry.count++;
            entries.set(name, entry);
        }
    }
    return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/** What the pieces need written to rename a value, or to remove it (an empty `to`). Renaming to one that exists merges them. */
const rewrite = (clothes: iClothing[], field: tLibraryField, from: string, to: string): iChange[] => {
    const key = from.trim().toLowerCase();
    const target = to.trim();
    const changes: iChange[] = [];
    for (const clothing of clothes) {
        const list = parts(field, clothing[field]);
        if (!list.some((part) => part.toLowerCase() === key)) {
            continue;
        }
        const seen = new Set<string>();
        const next = list
            .map((part) => (part.toLowerCase() === key ? target : part))
            .filter((part) => {
                const same = seen.has(part.toLowerCase());
                seen.add(part.toLowerCase());
                return part && !same;
            });
        const value = join(field, next);
        if (value !== (clothing[field] ?? '')) {
            changes.push({ id: clothing.id, value });
        }
    }
    return changes;
};

/** A piece's brand, material and tags written the way they already are in the library, so "wool" and "Wool" stay one */
const tidy = (clothes: iClothing[], row: Omit<iClothing, 'id'>, known: Partial<Record<tLibraryField, string[]>> = {}): Omit<iClothing, 'id'> => {
    const next = { ...row };
    for (const field of ['brand', 'material', 'tags'] as const) {
        const names = new Map(entriesOf(clothes, field, known[field]).map((entry) => [entry.name.toLowerCase(), entry.name]));
        const seen = new Set<string>();
        const list = parts(field, row[field])
            .map((part) => names.get(part.toLowerCase()) ?? part)
            .filter((part) => !seen.has(part.toLowerCase()) && seen.add(part.toLowerCase()));
        next[field] = join(field, list);
    }
    return next;
};

export { entriesOf, rewrite, tidy };
export type { iEntry, tLibraryField };
