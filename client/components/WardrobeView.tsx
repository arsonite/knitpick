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
import { useFlag, useParam } from '@teatype/hooks/useRoute';

// Components
import { ClothingEditor } from '@/components/ClothingEditor';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { Select, Segmented } from '@/ui/Field';
import { useConfirm } from '@/ui/Sheet';
import { TypePicker } from '@/components/TypePicker';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings, tSettingsChange } from '@/hooks/useSettings';

// Utility
import { recentTypes } from '@/tools/recent';

// Types
import type { iClothing } from '@/types';

interface iWardrobeViewProps {
    data: tKnitpick;
    onChange: tSettingsChange;
    settings: iSettings;
}

const matches = (clothing: iClothing, query: string, type: string, state: string): boolean => {
    if (type === '-' ? clothing.category : type && clothing.category !== type) {
        return false;
    }
    if (state === '-' ? clothing.worn_state : state && clothing.worn_state !== state) {
        return false;
    }
    const text = [clothing.name, clothing.brand, clothing.material, clothing.tags, clothing.color].join(' ').toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((word) => text.includes(word));
};

/** All pieces as pictures: search, filter by type and state, and the care of what is worn */
export const WardrobeView = ({ data, onChange, settings }: iWardrobeViewProps) => {
    const confirm = useConfirm();
    const [query, setQuery] = useParam('q');
    const [type, setType] = useParam('type');
    const [state, setState] = useParam('state');
    const [inVault, setInVault] = useFlag('vault');
    const [editing, setEditing] = useState<iClothing | 'new' | null>(null);
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);

    const visible = useMemo(() => data.clothes.rows.filter((clothing) => matches(clothing, query, type, state)), [data.clothes.rows, query, state, type]);
    const active = visible.filter((clothing) => !clothing.archived);
    const vaulted = visible.filter((clothing) => clothing.archived);
    const shown = inVault ? vaulted : active;
    const chosen = data.clothes.rows.filter((clothing) => selected.includes(clothing.id));
    const recent = recentTypes()
        .map((id) => data.categoryById.get(id))
        .filter((category): category is NonNullable<typeof category> => Boolean(category))
        .slice(0, 3);

    const stopSelecting = () => {
        setSelecting(false);
        setSelected([]);
    };

    const toggle = (id: string) => setSelected((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));

    const open = (clothing: iClothing) => (selecting ? toggle(clothing.id) : setEditing(clothing));

    const removeMany = async () => {
        const ok = await confirm({
            title: `Delete ${chosen.length} piece${chosen.length === 1 ? '' : 's'}`,
            message: 'They are taken out of the outfits and of the log. Put them in the vault instead to keep the history.',
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) {
            data.removeClothing(selected);
            stopSelecting();
        }
    };

    const bulk = (action: () => void, message: string) => {
        action();
        data.success(message);
        stopSelecting();
    };

    const count = (list: unknown[]) => `${list.length} piece${list.length === 1 ? '' : 's'}`;

    const card = (clothing: iClothing) => {
        const wears = data.usage.counts.get(clothing.id) ?? 0;
        const care = clothing.worn_state ? data.stateById.get(clothing.worn_state) : undefined;
        return (
            <button key={clothing.id} className={`card card--piece ${selected.includes(clothing.id) ? 'card--selected' : ''}`} onClick={() => open(clothing)}>
                {selecting && <span className={`card__check ${selected.includes(clothing.id) ? 'card__check--on' : ''}`}>{selected.includes(clothing.id) && <Icon name='check' size={14} />}</span>}
                <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                <strong className='card__name'>{clothing.name}</strong>
                <span className='muted card__counts'>
                    {clothing.color && <i className='dot' style={{ background: clothing.color }} />}
                    {[(clothing.category && data.categoryById.get(clothing.category)?.name) || '', wears ? `${wears}×` : 'never worn'].filter(Boolean).join(' · ')}
                </span>
                {care && <span className={`badge ${care.clean === false ? 'badge--skipped' : ''}`}>{care.name}</span>}
            </button>
        );
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Wardrobe</h1>
                <span className='grow' />
                <Button onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>{selecting ? 'Done' : 'Select'}</Button>
                <Button theme='filled' iconOnly aria-label='Add piece' onClick={() => setEditing('new')}>
                    <Icon name='plus' size={20} />
                </Button>
            </header>

            <div className='filters'>
                <input className='search' type='search' placeholder='Search' aria-label='Search' value={query} onChange={(event) => setQuery(event.target.value)} />
                <TypePicker compact any='All types' label='Type' categories={data.categoryList} recent={recent} value={type} onChange={setType} />
                <Select
                    aria-label='State'
                    value={state}
                    options={[{ label: 'Any state', value: '' }, ...data.stateList.map((item) => ({ label: item.name, value: item.id })), { label: 'No state', value: '-' }]}
                    onChange={(event) => setState(event.target.value)}
                />
            </div>

            {data.clothes.rows.length > 0 && (
                <Segmented
                    label='Show'
                    value={inVault ? 'vault' : 'wardrobe'}
                    options={[
                        { label: `Wardrobe · ${active.length}`, value: 'wardrobe' },
                        { label: `Vault · ${vaulted.length}`, value: 'vault' },
                    ]}
                    onChange={(value) => {
                        setInVault(value === 'vault');
                        stopSelecting();
                    }}
                />
            )}

            {selecting && (
                <div className='bulkbar'>
                    <strong>{selected.length} selected</strong>
                    <Button size='small' onClick={() => setSelected(shown.map((clothing) => clothing.id))}>
                        All shown
                    </Button>
                    <Button size='small' disabled={!selected.length} onClick={() => setSelected([])}>
                        None
                    </Button>
                    <span className='grow' />
                    {inVault ? (
                        <Button size='small' disabled={!selected.length} onClick={() => bulk(() => data.archiveClothing(selected, false), `${count(selected)} taken out of the vault`)}>
                            Take out
                        </Button>
                    ) : (
                        <>
                            <Button size='small' disabled={!selected.length} onClick={() => bulk(() => data.wash(selected), `${count(selected)} washed`)}>
                                Washed
                            </Button>
                            <Button size='small' disabled={!selected.length} onClick={() => bulk(() => data.launder(selected), `${count(selected)} in the laundry`)}>
                                Laundry
                            </Button>
                            <Button size='small' disabled={!selected.length} onClick={() => bulk(() => data.archiveClothing(selected, true), `${count(selected)} in the vault`)}>
                                Vault
                            </Button>
                        </>
                    )}
                    <Button size='small' theme='danger' disabled={!selected.length} onClick={() => void removeMany()}>
                        Delete
                    </Button>
                </div>
            )}

            {!data.clothes.rows.length ? (
                <div className='empty'>
                    <h2>Your wardrobe is empty</h2>
                    <p>Tap the camera below and photograph a piece. The type, color, material and look are filled in for you.</p>
                    <div className='empty__actions'>
                        {!data.categories.rows.length && <Button onClick={data.seed}>Add the usual types</Button>}
                        <Button theme='filled' onClick={() => setEditing('new')}>
                            Add a piece by hand
                        </Button>
                    </div>
                </div>
            ) : (
                <>
                    {!shown.length && <div className='empty'>{inVault && !vaulted.length ? 'The vault is empty. Pieces you put away for a season are kept here, with their history.' : 'Nothing matches.'}</div>}
                    <div className='cards cards--pieces'>{shown.map(card)}</div>
                </>
            )}

            {editing && <ClothingEditor key={editing === 'new' ? 'new' : editing.id} clothing={editing === 'new' ? null : editing} data={data} settings={settings} onChange={onChange} onClose={() => setEditing(null)} />}
        </div>
    );
};
