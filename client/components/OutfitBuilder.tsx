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
import { usePointerDrag } from '@teatype/hooks/usePointerDrag';

// Components
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { Input, Textarea } from '@/ui/Field';

// Hooks
import type { iOutfitPiece, tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { SLOTS, SLOT_LABEL, slotOfCategory } from '@/tools/slots';

// Types
import type { iClothing, iOutfit, tSlot } from '@/types';

interface iOutfitBuilderProps {
    data: tKnitpick;
    /** The outfit to change, null to make a new one */
    outfit: iOutfit | null;
    /** Pieces to start a new outfit with, e.g. from a suggestion */
    start?: iOutfitPiece[];
    onClose: () => void;
}

/** The slot a piece is worn in */
const slotOf = (clothing: iClothing, data: tKnitpick): tSlot => slotOfCategory(clothing.category ? data.categoryById.get(clothing.category) : undefined);

/** An outfit is dressed here: a piece is dragged from the tray into a layer, or tapped to go where it belongs */
export const OutfitBuilder = ({ data, outfit, start = [], onClose }: iOutfitBuilderProps) => {
    const [name, setName] = useState(outfit?.name ?? '');
    const [notes, setNotes] = useState(outfit?.notes ?? '');
    const [pieces, setPieces] = useState<iOutfitPiece[]>(() => (outfit ? (data.piecesOf.get(outfit.id) ?? []).map(({ clothing, slot }) => ({ clothing, slot })) : start));
    const [query, setQuery] = useState('');
    const [slotFilter, setSlotFilter] = useState<tSlot | ''>('');

    const put = (clothing: string, slot: tSlot) =>
        setPieces((list) => {
            const info = SLOTS.find((item) => item.id === slot);
            // A layer takes one piece, the accessories as many as there are; a piece is only in one place
            const others = list.filter((piece) => piece.clothing !== clothing && (info?.many || piece.slot !== slot));
            return [...others, { clothing, slot }];
        });

    const { drag, start: startDrag } = usePointerDrag<string>({
        onDrop: (id, target) => put(id, target.replace('slot:', '') as tSlot),
    });

    const inOutfit = new Set(pieces.map((piece) => piece.clothing));
    const tray = useMemo(() => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        return data.clothes.rows
            .filter((clothing) => !clothing.archived)
            .filter((clothing) => !slotFilter || slotOf(clothing, data) === slotFilter)
            .filter((clothing) => words.every((word) => [clothing.name, clothing.color, clothing.tags, clothing.brand].join(' ').toLowerCase().includes(word)));
    }, [data, query, slotFilter]);
    const dragged = drag ? data.clothingById.get(drag.item) : undefined;

    const ordered = SLOTS.flatMap((slot) => pieces.filter((piece) => piece.slot === slot.id));
    const save = () => {
        const label = name.trim() || 'Outfit';
        if (outfit) {
            data.updateOutfit(outfit.id, { name: label, notes }, ordered);
        } else {
            data.addOutfit({ archived: false, embedding: '', image: '', name: label, notes, thumbnail: '' }, ordered);
        }
        data.success(outfit ? 'Outfit saved' : 'Outfit created');
        onClose();
    };

    const missing = SLOTS.filter((slot) => slot.required && !pieces.some((piece) => piece.slot === slot.id)).map((slot) => slot.label.toLowerCase());

    return (
        <div className='page'>
            <header className='page__head'>
                <button className='back' onClick={onClose}>
                    <Icon name='chevron-left' /> Outfits
                </button>
                <span className='grow' />
                <Button onClick={onClose}>Cancel</Button>
                <Button theme='filled' disabled={!pieces.length} onClick={save}>
                    Save outfit
                </Button>
            </header>

            <div className='builder'>
                <section className='builder__layers'>
                    <Input label='Name' placeholder='e.g. Monday at the office' value={name} onChange={(event) => setName(event.target.value)} />
                    {SLOTS.map((slot) => {
                        const here = pieces.filter((piece) => piece.slot === slot.id);
                        return (
                            <div key={slot.id} data-drop={`slot:${slot.id}`} className={`layer ${drag?.target === `slot:${slot.id}` ? 'layer--over' : ''}`}>
                                <span className='layer__label'>
                                    {slot.label}
                                    {slot.required && <span className='muted'> · needed</span>}
                                </span>
                                <div className='layer__pieces'>
                                    {here.map((piece) => {
                                        const clothing = data.clothingById.get(piece.clothing);
                                        return (
                                            <button key={piece.clothing} className='layer__piece' title='Take out' onClick={() => setPieces((list) => list.filter((other) => other.clothing !== piece.clothing))}>
                                                <Thumb image={clothing?.thumbnail} name={clothing?.name} />
                                                <span>{clothing?.name}</span>
                                                <Icon name='close' size={14} />
                                            </button>
                                        );
                                    })}
                                    {!here.length && <span className='muted layer__empty'>Tap a piece below</span>}
                                </div>
                            </div>
                        );
                    })}
                    {missing.length > 0 && pieces.length > 0 && <p className='muted form__hint'>Without {missing.join(', ')} it is not a full outfit, but it can be saved.</p>}
                    <Textarea label='Notes' rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
                </section>

                <section className='builder__tray'>
                    <input className='search' type='search' placeholder='Search the wardrobe' value={query} onChange={(event) => setQuery(event.target.value)} />
                    <div className='chips'>
                        <button className={`chip ${slotFilter === '' ? 'chip--on' : ''}`} onClick={() => setSlotFilter('')}>
                            All
                        </button>
                        {SLOTS.map((slot) => (
                            <button key={slot.id} className={`chip ${slotFilter === slot.id ? 'chip--on' : ''}`} onClick={() => setSlotFilter(slot.id)}>
                                {SLOT_LABEL[slot.id]}
                            </button>
                        ))}
                    </div>
                    <div className='tray'>
                        {tray.map((clothing) => (
                            <div key={clothing.id} className={`tray__piece ${inOutfit.has(clothing.id) ? 'tray__piece--in' : ''}`}>
                                <button className='tray__tap' onClick={() => put(clothing.id, slotOf(clothing, data))}>
                                    <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                    <span>{clothing.name}</span>
                                </button>
                                <span className='tray__grip' title='Drag into a layer' style={{ touchAction: 'none' }} onPointerDown={startDrag(clothing.id)}>
                                    ⠿
                                </span>
                            </div>
                        ))}
                        {!tray.length && <div className='muted'>{data.clothes.rows.length ? 'Nothing matches.' : 'Add pieces to the wardrobe first.'}</div>}
                    </div>
                </section>
            </div>

            {drag && dragged && (
                <div className='ghost' style={{ left: drag.x, top: drag.y }}>
                    <Thumb image={dragged.thumbnail} name={dragged.name} />
                </div>
            )}
        </div>
    );
};
