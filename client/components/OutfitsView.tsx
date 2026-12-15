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
import { useMemo } from 'react';

// TeaType
import { useFlag, useParam } from '@teatype/hooks/useRoute';

// Components
import { Icon } from '@/components/Icon';
import { OutfitBuilder } from '@/components/OutfitBuilder';
import { Mosaic } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { useConfirm } from '@/ui/Sheet';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';

// Utility
import { slotOfCategory } from '@/tools/slots';
import { today } from '@/tools/dates';

interface iOutfitsViewProps {
    data: tKnitpick;
    settings: iSettings;
}

/**
 * The saved outfits. The one that is open (?edit=<id> or ?edit=new) and the pieces a new one starts with (?with=<ids>) are in the
 * address, so the suggestions can send a combination here and a reload keeps the place.
 */
export const OutfitsView = ({ data, settings }: iOutfitsViewProps) => {
    const confirm = useConfirm();
    const [edit, setEdit] = useParam('edit');
    const [seed] = useParam('with');
    const [showArchived, setShowArchived] = useFlag('archived');

    const outfits = data.outfits.rows;
    const active = useMemo(() => outfits.filter((outfit) => !outfit.archived), [outfits]);
    const archived = outfits.filter((outfit) => outfit.archived);
    const editing = edit && edit !== 'new' ? data.outfitById.get(edit) : undefined;

    const start = useMemo(
        () =>
            seed
                .split(',')
                .map((id) => data.clothingById.get(id))
                .filter((clothing): clothing is NonNullable<typeof clothing> => Boolean(clothing))
                .map((clothing) => ({ clothing: clothing.id, slot: slotOfCategory(clothing.category ? data.categoryById.get(clothing.category) : undefined) })),
        [data.categoryById, data.clothingById, seed],
    );

    if (edit === 'new' || editing) {
        return <OutfitBuilder key={editing?.id ?? 'new'} data={data} outfit={editing ?? null} start={start} onClose={() => setEdit('')} />;
    }

    const wear = (id: string) => {
        const clothes = (data.piecesOf.get(id) ?? []).map((piece) => piece.clothing);
        data.logWear({ clothes, date: today(), outfit: id }, settings.advanceState);
        data.success('Logged for today');
    };

    const remove = async (id: string, name: string) => {
        const worn = data.logs.rows.some((log) => log.outfit === id);
        const ok = await confirm({
            title: worn ? 'Put away outfit' : 'Delete outfit',
            message: worn ? `${name} was worn, so it is put away and stays in the log. The pieces are not touched.` : `Delete ${name}? The pieces are not touched.`,
            confirmText: worn ? 'Put away' : 'Delete',
            variant: 'danger',
        });
        if (ok) {
            data.removeOutfit(id);
            data.success(worn ? 'Outfit put away' : 'Outfit deleted');
        }
    };

    const card = (id: string) => {
        const outfit = data.outfitById.get(id);
        if (!outfit) {
            return null;
        }
        const pieces = (data.piecesOf.get(id) ?? []).map((piece) => data.clothingById.get(piece.clothing));
        const wears = data.logs.rows.filter((log) => log.outfit === id).length;
        return (
            <div key={id} className={`card card--outfit ${outfit.archived ? 'card--archived' : ''}`}>
                <button className='card__open' onClick={() => setEdit(id)}>
                    <Mosaic clothes={pieces} />
                    <strong className='card__name'>{outfit.name}</strong>
                    <span className='muted card__counts'>
                        {pieces.length} piece{pieces.length === 1 ? '' : 's'}
                        {wears ? ` · worn ${wears}×` : ''}
                    </span>
                </button>
                <div className='card__actions'>
                    {outfit.archived ? (
                        <Button size='small' onClick={() => data.outfits.patch(id, { archived: false })}>
                            Restore
                        </Button>
                    ) : (
                        <>
                            <Button size='small' onClick={() => wear(id)}>
                                Wear today
                            </Button>
                            <Button size='small' variant='borderless' iconOnly aria-label='Delete or put away' onClick={() => void remove(id, outfit.name)}>
                                <Icon name='trash' />
                            </Button>
                        </>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Outfits</h1>
                <span className='grow' />
                <Button theme='filled' icon={<Icon name='plus' />} onClick={() => setEdit('new')}>
                    New outfit
                </Button>
            </header>
            {!outfits.length ? (
                <div className='empty'>
                    <h2>No outfits yet</h2>
                    <p>Dress an outfit by dragging pieces into their layers, or save one of today&apos;s suggestions.</p>
                </div>
            ) : (
                <>
                    <div className='cards cards--outfits'>{active.map((outfit) => card(outfit.id))}</div>
                    {archived.length > 0 && (
                        <>
                            <button className='list__toggle' onClick={() => setShowArchived(!showArchived)}>
                                {showArchived ? 'Hide' : 'Show'} {archived.length} put away
                            </button>
                            {showArchived && <div className='cards cards--outfits'>{archived.map((outfit) => card(outfit.id))}</div>}
                        </>
                    )}
                </>
            )}
        </div>
    );
};
