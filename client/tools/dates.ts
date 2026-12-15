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

const pad = (value: number) => String(value).padStart(2, '0');

/** A day as YYYY-MM-DD, by the clock of this device */
const dayOf = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const today = (): string => dayOf(new Date());

const parseDay = (day: string): Date => {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(year, month - 1, date);
};

const addDays = (day: string, count: number): string => {
    const date = parseDay(day);
    date.setDate(date.getDate() + count);
    return dayOf(date);
};

/** Whole days from a to b, negative if b is earlier */
const daysBetween = (a: string, b: string): number => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);

const formatDay = (day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', weekday: 'short' }): string =>
    parseDay(day).toLocaleDateString(undefined, options);

/** "today", "yesterday", "3 days ago" */
const ago = (day: string): string => {
    const days = daysBetween(day, today());
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

export { addDays, ago, dayOf, daysBetween, formatDay, parseDay, today };
