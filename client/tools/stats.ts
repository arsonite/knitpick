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
import type { iCategory, iClothing, iWearItem, iWearLog } from '@/types';

interface iUsage {
    clothing: iClothing;
    /** Price per wear, null while there is no price or it was never worn */
    costPerWear: number | null;
    /** The day of the last wear */
    last: string;
    wears: number;
}

interface iStats {
    byCategory: { name: string; wears: number }[];
    byMonth: { month: string; wears: number }[];
    never: iUsage[];
    /** All pieces that are not archived, the most worn first */
    usage: iUsage[];
    value: number;
    wears: number;
}

/** The wears and the last day of each piece, from the log */
const usageOf = (logs: iWearLog[], items: iWearItem[]): { counts: Map<string, number>; last: Map<string, string> } => {
    const days = new Map(logs.map((log) => [log.id, log.date]));
    const counts = new Map<string, number>();
    const last = new Map<string, string>();
    for (const item of items) {
        const day = days.get(item.log);
        if (!day) {
            continue;
        }
        counts.set(item.clothing, (counts.get(item.clothing) ?? 0) + 1);
        if (day > (last.get(item.clothing) ?? '')) {
            last.set(item.clothing, day);
        }
    }
    return { counts, last };
};

const statsOf = (clothes: iClothing[], categories: iCategory[], logs: iWearLog[], items: iWearItem[]): iStats => {
    const { counts, last } = usageOf(logs, items);
    const names = new Map(categories.map((category) => [category.id, category.name]));
    const usage = clothes
        .filter((clothing) => !clothing.archived)
        .map((clothing): iUsage => {
            const wears = counts.get(clothing.id) ?? 0;
            return { clothing, costPerWear: clothing.price && wears ? clothing.price / wears : null, last: last.get(clothing.id) ?? '', wears };
        })
        .sort((a, b) => b.wears - a.wears || a.clothing.name.localeCompare(b.clothing.name));

    const types = new Map<string, number>();
    for (const { clothing, wears } of usage) {
        const name = (clothing.category && names.get(clothing.category)) || 'Other';
        types.set(name, (types.get(name) ?? 0) + wears);
    }

    const months = new Map<string, number>();
    const perLog = new Map<string, number>();
    items.forEach((item) => perLog.set(item.log, (perLog.get(item.log) ?? 0) + 1));
    for (const log of logs) {
        const month = log.date.slice(0, 7);
        months.set(month, (months.get(month) ?? 0) + (perLog.get(log.id) ?? 0));
    }

    return {
        byCategory: [...types].map(([name, wears]) => ({ name, wears })).sort((a, b) => b.wears - a.wears),
        byMonth: [...months].map(([month, wears]) => ({ month, wears })).sort((a, b) => a.month.localeCompare(b.month)),
        never: usage.filter((entry) => !entry.wears),
        usage,
        value: usage.reduce((sum, { clothing }) => sum + (clothing.price ?? 0), 0),
        wears: usage.reduce((sum, { wears }) => sum + wears, 0),
    };
};

export type { iStats, iUsage };
export { statsOf, usageOf };
