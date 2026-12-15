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
import { useCallback, useEffect, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';
import { Button } from '@/ui/Button';
import { Input, Select, Switch } from '@/ui/Field';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { getCredentials, removeCredential, setCredential } from '@/tools/credentials';
import type { tProvider } from '@/tools/credentials';
import { SLOTS } from '@/tools/slots';
import { locate, searchPlaces } from '@/tools/weather';
import type { iPlace } from '@/tools/weather';

interface iPlaceFieldProps {
    place: iPlace | null;
    onChange: (place: iPlace | null) => void;
    onError: (error: unknown) => void;
}

/** Where the weather is from: a city by name, or where this device is */
export const PlaceField = ({ onChange, onError, place }: iPlaceFieldProps) => {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<iPlace[]>([]);
    const [searched, setSearched] = useState(false);

    const search = async () => {
        try {
            setFound(await searchPlaces(query));
            setSearched(true);
        } catch (error) {
            onError(error);
        }
    };

    return (
        <div className='setting-block'>
            {place && (
                <p>
                    <strong>{place.name}</strong>{' '}
                    <button className='link' onClick={() => onChange(null)}>
                        Remove
                    </button>
                </p>
            )}
            <div className='setting-row'>
                <Input
                    aria-label='City'
                    placeholder='City'
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && void search()}
                />
                <Button disabled={!query.trim()} onClick={() => void search()}>
                    Search
                </Button>
                <Button onClick={() => locate().then(onChange, onError)}>Use my location</Button>
            </div>
            {found.map((item) => (
                <button
                    key={`${item.latitude},${item.longitude}`}
                    className='list__item'
                    onClick={() => {
                        onChange(item);
                        setFound([]);
                        setQuery('');
                    }}
                >
                    {item.name}
                </button>
            ))}
            {searched && !found.length && <p className='muted'>No city found.</p>}
        </div>
    );
};

interface iKeyFieldProps {
    provider: tProvider;
    /** What the key is for, shown while there is none */
    placeholder: string;
    onError: (error: unknown) => void;
    onSaved: (message: string) => void;
}

/** The key of a service. The server keeps it (as plain text for now) and only tells that there is one. */
export const KeyField = ({ onError, onSaved, placeholder, provider }: iKeyFieldProps) => {
    const [isSet, setIsSet] = useState<boolean | null>(null);
    const [key, setKey] = useState('');

    const load = useCallback(() => getCredentials().then((status) => setIsSet(Boolean(status[provider])), () => setIsSet(null)), [provider]);

    useEffect(() => {
        void load();
    }, [load]);

    const save = async () => {
        try {
            await setCredential(provider, key.trim());
            setKey('');
            await load();
            onSaved('Key saved');
        } catch (error) {
            onError(error);
        }
    };

    const forget = async () => {
        try {
            await removeCredential(provider);
            await load();
            onSaved('Key removed');
        } catch (error) {
            onError(error);
        }
    };

    return (
        <div className='setting-block'>
            <p className='muted'>{isSet === null ? 'The server cannot be reached.' : isSet ? 'A key is set.' : 'No key set.'}</p>
            <div className='setting-row'>
                <Input aria-label='Key' type='password' autoComplete='off' placeholder={placeholder} value={key} onChange={(event) => setKey(event.target.value)} />
                <Button theme='filled' disabled={!key.trim() || isSet === null} onClick={() => void save()}>
                    Save
                </Button>
                {isSet && (
                    <Button theme='danger' onClick={() => void forget()}>
                        Remove
                    </Button>
                )}
            </div>
        </div>
    );
};

/** The types of pieces (and the layer and warmth each has) and the care states, which are in the order a piece goes through */
export const TypesEditor = ({ data }: { data: tKnitpick }) => {
    const usedTypes = new Set(data.clothes.rows.map((clothing) => clothing.category));
    const usedStates = new Set(data.clothes.rows.map((clothing) => clothing.worn_state));

    const move = (index: number, by: -1 | 1) => {
        const list = [...data.stateList];
        const other = index + by;
        if (other < 0 || other >= list.length) {
            return;
        }
        [list[index], list[other]] = [list[other], list[index]];
        list.forEach((state, position) => state.position !== position && data.wornStates.patch(state.id, { position }));
    };

    return (
        <div className='setting-block'>
            <h3>Care states</h3>
            <p className='muted'>Wearing a piece moves it one state on. Only pieces in a clean state are suggested.</p>
            {data.stateList.map((state, index) => (
                <div key={state.id} className='setting-row'>
                    <Input aria-label='Name' clearable={false} value={state.name} onChange={(event) => data.wornStates.patch(state.id, { name: event.target.value })} />
                    <Switch label='Clean' checked={state.clean !== false} onChange={(clean) => data.wornStates.patch(state.id, { clean })} />
                    <button className='mini' disabled={index === 0} aria-label='Earlier' onClick={() => move(index, -1)}>
                        <Icon name='chevron-left' />
                    </button>
                    <button className='mini' disabled={index === data.stateList.length - 1} aria-label='Later' onClick={() => move(index, 1)}>
                        <Icon name='chevron-right' />
                    </button>
                    <button className='mini' disabled={usedStates.has(state.id)} aria-label={usedStates.has(state.id) ? 'In use' : 'Delete'} onClick={() => data.wornStates.remove([state.id])}>
                        <Icon name='trash' />
                    </button>
                </div>
            ))}
            <Button size='small' onClick={() => data.wornStates.add({ clean: true, name: 'New state', position: data.stateList.length })}>
                Add a state
            </Button>

            <h3>Types</h3>
            <p className='muted'>The layer is where the type goes in an outfit, the warmth (0 to 5) is matched to the weather.</p>
            {data.categoryList.map((category) => (
                <div key={category.id} className='setting-row'>
                    <Input aria-label='Name' clearable={false} value={category.name} onChange={(event) => data.categories.patch(category.id, { name: event.target.value })} />
                    <Select
                        aria-label='Layer'
                        value={category.slot ?? ''}
                        options={[{ label: 'No layer', value: '' }, ...SLOTS.map((slot) => ({ label: slot.label, value: slot.id }))]}
                        onChange={(event) => data.categories.patch(category.id, { slot: event.target.value as typeof category.slot })}
                    />
                    <Select
                        aria-label='Warmth'
                        value={String(category.warmth ?? 0)}
                        options={[0, 1, 2, 3, 4, 5].map((value) => ({ label: `Warmth ${value}`, value: String(value) }))}
                        onChange={(event) => data.categories.patch(category.id, { warmth: Number(event.target.value) })}
                    />
                    <button className='mini' disabled={usedTypes.has(category.id)} aria-label={usedTypes.has(category.id) ? 'In use' : 'Delete'} onClick={() => data.categories.remove([category.id])}>
                        <Icon name='trash' />
                    </button>
                </div>
            ))}
            <div className='setting-row'>
                <Button size='small' onClick={() => data.categories.add({ group: '', name: 'New type', position: data.categoryList.length, slot: 'base', warmth: 1 })}>
                    Add a type
                </Button>
                <Button size='small' onClick={data.seed}>
                    Add the usual types
                </Button>
            </div>
        </div>
    );
};

const readViewport = (): string => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
    const style = getComputedStyle(probe);
    const insets = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(' / ');
    probe.remove();
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    return [
        `window ${window.innerWidth} × ${window.innerHeight}`,
        `visual ${Math.round(window.visualViewport?.width ?? 0)} × ${Math.round(window.visualViewport?.height ?? 0)}`,
        `screen ${screen.width} × ${screen.height} @${window.devicePixelRatio}x`,
        `insets (top / right / bottom / left) ${insets}`,
        `home screen app: ${standalone ? 'yes' : 'no'}`,
    ].join('\n');
};

/** The numbers of the screen, for when a phone shows the page too small or too big */
export const ViewportInfo = () => {
    const [text, setText] = useState(readViewport);

    useEffect(() => {
        const update = () => setText(readViewport());
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    return <pre className='diagnostics'>{text}</pre>;
};
