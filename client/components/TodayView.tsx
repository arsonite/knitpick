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
import { useMemo, useState } from 'react';

// TeaType
import { TeaButton, TeaSlider } from '@teatype/components';
import { navigate } from '@teatype/hooks/useRoute';

// Components
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';
import { useWeather } from '@/hooks/useWeather';

// Utility
import { daysBetween, today } from '@/tools/dates';
import { suggest } from '@/tools/suggest';
import type { iSuggestion, iWeights } from '@/tools/suggest';
import { degrees, locate, weatherLine } from '@/tools/weather';

interface iTodayViewProps {
    data: tKnitpick;
    settings: iSettings;
    onChange: <K extends keyof iSettings>(key: K, value: iSettings[K]) => void;
}

const WEIGHTS: { key: keyof iWeights; label: string }[] = [
    { key: 'weather', label: 'Weather' },
    { key: 'rotation', label: 'Not worn for a while' },
    { key: 'color', label: 'Colors that go together' },
    { key: 'outfits', label: 'Saved outfits' },
];

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** The weather and what to wear in it, from the pieces that are clean */
export const TodayView = ({ data, onChange, settings }: iTodayViewProps) => {
    const { error, loading, refresh, weather } = useWeather(settings.place);
    const [shuffle, setShuffle] = useState(0);
    const [tuning, setTuning] = useState(false);

    const suggestions = useMemo(
        () =>
            suggest({
                categories: data.categories.rows,
                clothes: data.clothes.rows,
                daysBetween,
                lastWorn: data.usage.last,
                outfitSlots: data.outfitSlots.rows,
                outfits: data.outfits.rows,
                today: today(),
                weather,
                weights: settings.weights,
                wornStates: data.wornStates.rows,
            }),
        // The shuffle counter is the point: it asks for other combinations
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [data.categories.rows, data.clothes.rows, data.usage.last, data.outfitSlots.rows, data.outfits.rows, data.wornStates.rows, settings.weights, shuffle, weather],
    );

    const laundry = data.clothes.rows.filter((clothing) => !clothing.archived && clothing.worn_state && data.stateById.get(clothing.worn_state)?.clean === false);

    const wear = (item: iSuggestion) => {
        data.logWear(
            {
                clothes: item.pieces.map((piece) => piece.clothing.id),
                date: today(),
                outfit: item.outfit?.id,
                weather: weather ? weatherLine(weather, settings.fahrenheit) : '',
            },
            settings.advanceState,
        );
        data.success('Logged for today');
    };

    const saveAsOutfit = (item: iSuggestion) => navigate(['outfits'], { edit: 'new', with: item.pieces.map((piece) => piece.clothing.id).join(',') });

    const useHere = () => {
        locate().then((place) => onChange('place', place), data.onError);
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Today</h1>
                <span className='grow' />
                <TeaButton onClick={() => setTuning(!tuning)}>{tuning ? 'Done' : 'Tune'}</TeaButton>
                <TeaButton theme='filled' onClick={() => setShuffle((count) => count + 1)}>
                    <Icon name='shuffle' /> Shuffle
                </TeaButton>
            </header>

            <section className='weather'>
                {weather ? (
                    <>
                        <strong className='weather__now'>{degrees(weather.temperature, settings.fahrenheit)}</strong>
                        <span>
                            {weather.summary} · feels like {degrees(weather.feels, settings.fahrenheit)}
                            <br />
                            <span className='muted'>
                                {degrees(weather.min, settings.fahrenheit)} to {degrees(weather.max, settings.fahrenheit)} · {weather.rain}% rain · {Math.round(weather.wind)} km/h
                                {settings.place ? ` · ${settings.place.name}` : ''}
                            </span>
                        </span>
                        <span className='grow' />
                        <TeaButton size='small' disabled={loading} onClick={() => void refresh()}>
                            Refresh
                        </TeaButton>
                    </>
                ) : (
                    <>
                        <span className='muted'>
                            {settings.place ? (loading ? 'Loading the weather …' : error || 'No weather.') : 'Tell where you are and the suggestions take the weather into account.'}
                        </span>
                        <span className='grow' />
                        {!settings.place && (
                            <TeaButton size='small' onClick={useHere}>
                                Use my location
                            </TeaButton>
                        )}
                        {!settings.place && (
                            <TeaButton size='small' onClick={() => navigate(['settings'], { from: 'today' })}>
                                Set a city
                            </TeaButton>
                        )}
                    </>
                )}
            </section>

            {tuning && (
                <section className='block tuning'>
                    {WEIGHTS.map(({ key, label }) => (
                        <TeaSlider
                            key={key}
                            label={label}
                            min={0}
                            max={3}
                            step={0.5}
                            value={settings.weights[key]}
                            formatValue={(value) => (value === 0 ? 'off' : `×${value}`)}
                            onChange={(value) => onChange('weights', { ...settings.weights, [key]: value })}
                        />
                    ))}
                </section>
            )}

            {!suggestions.length ? (
                <div className='empty'>
                    <h2>Nothing to suggest yet</h2>
                    <p>It needs at least one clean base layer, bottom and pair of shoes, each with a type. {laundry.length ? `${laundry.length} piece${laundry.length === 1 ? ' is' : 's are'} in the laundry.` : ''}</p>
                </div>
            ) : (
                <div className='suggestions'>
                    {suggestions.map((item, index) => (
                        <article key={`${index}:${item.pieces.map((piece) => piece.clothing.id).join('-')}`} className='suggestion'>
                            <div className='suggestion__head'>
                                <strong>{item.outfit?.name ?? 'Suggestion'}</strong>
                                <span className='badge badge--done'>{percent(item.score)}</span>
                            </div>
                            <div className='suggestion__pieces'>
                                {item.pieces.map((piece) => (
                                    <span key={piece.clothing.id} className='suggestion__piece'>
                                        <Thumb image={piece.clothing.thumbnail} name={piece.clothing.name} size='fill' />
                                        <span>{piece.clothing.name}</span>
                                    </span>
                                ))}
                            </div>
                            <div className='chips'>
                                {WEIGHTS.filter(({ key }) => settings.weights[key] > 0 && (key !== 'weather' || weather) && (key !== 'outfits' || item.outfit)).map(({ key, label }) => (
                                    <span key={key} className='chip chip--static'>
                                        {label} {percent(item.parts[key])}
                                    </span>
                                ))}
                            </div>
                            <div className='suggestion__actions'>
                                {!item.outfit && (
                                    <TeaButton size='small' onClick={() => saveAsOutfit(item)}>
                                        Save as outfit
                                    </TeaButton>
                                )}
                                <span className='grow' />
                                <TeaButton size='small' theme='filled' onClick={() => wear(item)}>
                                    Wear this
                                </TeaButton>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {laundry.length > 0 && (
                <section className='block'>
                    <div className='block__head'>
                        <h2>In the laundry · {laundry.length}</h2>
                        <TeaButton
                            size='small'
                            onClick={() => {
                                data.wash(laundry.map((clothing) => clothing.id));
                                data.success('Washed');
                            }}
                        >
                            All washed
                        </TeaButton>
                    </div>
                    <div className='pick pick--small'>
                        {laundry.map((clothing) => (
                            <button key={clothing.id} className='pick__piece' title='Washed' onClick={() => data.wash([clothing.id])}>
                                <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                <span>{clothing.name}</span>
                            </button>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};
