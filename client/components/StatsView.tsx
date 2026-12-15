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

// Components
import { Thumb } from '@/components/Thumb';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { ago } from '@/tools/dates';

interface iBarsProps {
    rows: { label: string; value: number; hint?: string }[];
}

const Bars = ({ rows }: iBarsProps) => {
    const top = Math.max(1, ...rows.map((row) => row.value));
    return (
        <div className='bars'>
            {rows.map((row) => (
                <div key={row.label} className='bars__row'>
                    <span className='bars__label'>{row.label}</span>
                    <span className='bars__track'>
                        <span className='bars__fill' style={{ width: `${(row.value / top) * 100}%` }} />
                    </span>
                    <span className='bars__value'>{row.hint ?? row.value}</span>
                </div>
            ))}
        </div>
    );
};

const money = (value: number): string =>
    value.toLocaleString(undefined, { currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: value < 100 ? 2 : 0, style: 'currency' });

/** How the wardrobe is used: what is worn most, what costs what per wear and what was never worn */
export const StatsView = ({ data }: { data: tKnitpick }) => {
    const { stats } = data;
    const worn = stats.usage.filter((entry) => entry.wears > 0);
    const priced = worn.filter((entry) => entry.costPerWear !== null).sort((a, b) => (b.costPerWear as number) - (a.costPerWear as number));
    const days = new Set(data.logs.rows.map((log) => log.date)).size;

    if (!data.clothes.rows.length) {
        return (
            <div className='page'>
                <header className='page__head'>
                    <h1>Statistics</h1>
                </header>
                <div className='empty'>Add pieces and log what you wear to see numbers here.</div>
            </div>
        );
    }

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Statistics</h1>
            </header>

            <div className='summary'>
                <div>
                    <strong>{stats.usage.length}</strong>
                    <span className='muted'>pieces</span>
                </div>
                <div>
                    <strong>{stats.wears}</strong>
                    <span className='muted'>wears</span>
                </div>
                <div>
                    <strong>{days}</strong>
                    <span className='muted'>days logged</span>
                </div>
                <div>
                    <strong>{stats.value ? money(stats.value) : '–'}</strong>
                    <span className='muted'>worth</span>
                </div>
            </div>

            {worn.length > 0 && (
                <section className='block'>
                    <h2>Most worn</h2>
                    <Bars rows={worn.slice(0, 10).map((entry) => ({ hint: `${entry.wears}× · ${ago(entry.last)}`, label: entry.clothing.name, value: entry.wears }))} />
                </section>
            )}

            {stats.byCategory.some((entry) => entry.wears > 0) && (
                <section className='block'>
                    <h2>By type</h2>
                    <Bars rows={stats.byCategory.filter((entry) => entry.wears > 0).map((entry) => ({ label: entry.name, value: entry.wears }))} />
                </section>
            )}

            {stats.byMonth.length > 1 && (
                <section className='block'>
                    <h2>By month</h2>
                    <Bars rows={stats.byMonth.map((entry) => ({ label: entry.month, value: entry.wears }))} />
                </section>
            )}

            {priced.length > 0 && (
                <section className='block'>
                    <h2>Cost per wear</h2>
                    <p className='muted'>The price divided by the wears. It falls with every wear.</p>
                    <Bars rows={priced.slice(0, 10).map((entry) => ({ hint: money(entry.costPerWear as number), label: entry.clothing.name, value: entry.costPerWear as number }))} />
                </section>
            )}

            {stats.never.length > 0 && (
                <section className='block'>
                    <h2>Never worn · {stats.never.length}</h2>
                    <div className='cards cards--small'>
                        {stats.never.map((entry) => (
                            <div key={entry.clothing.id} className='card card--static'>
                                <Thumb image={entry.clothing.thumbnail} name={entry.clothing.name} size='fill' />
                                <strong className='card__name'>{entry.clothing.name}</strong>
                                {entry.clothing.price ? <span className='muted'>{money(entry.clothing.price)}</span> : null}
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};
