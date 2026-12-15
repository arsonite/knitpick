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
import { useRef, useState } from 'react';

// TeaType
import { scopedName } from '@teatype/sync';

// Components
import { CameraSheet } from '@/components/CameraSheet';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { Input, Select, Textarea } from '@/ui/Field';
import { Sheet, useConfirm } from '@/ui/Sheet';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';

// Utility
import { analyzePicture, mergeTags } from '@/tools/analyze';
import { colorName, dominantColor } from '@/tools/color';
import { makePictures } from '@/tools/files';
import { sizeOptions } from '@/tools/sizes';

// Types
import type { iClothing } from '@/types';

type tDraft = Omit<iClothing, 'id'> & { id: string };

interface iClothingEditorProps {
    data: tKnitpick;
    /** The piece to change, null to make a new one */
    clothing: iClothing | null;
    settings: iSettings;
    onClose: () => void;
}

const RECENT_KEY = 'knitpick-recent-types';

/** The types used last, newest first: the ones to offer first when adding */
const recentTypes = (): string[] => {
    try {
        return JSON.parse(localStorage.getItem(scopedName(RECENT_KEY)) ?? '[]');
    } catch {
        return [];
    }
};

const rememberType = (id: string | undefined) => {
    if (id) {
        localStorage.setItem(scopedName(RECENT_KEY), JSON.stringify([id, ...recentTypes().filter((other) => other !== id)].slice(0, 6)));
    }
};

/** A piece is made or changed here: a picture, which is looked at on the device, and what is known about it */
export const ClothingEditor = ({ clothing, data, onClose, settings }: iClothingEditorProps) => {
    const confirm = useConfirm();
    const file = useRef<HTMLInputElement>(null);
    const [draft, setDraft] = useState<tDraft>(() => ({
        category: '',
        color: '',
        id: '',
        name: '',
        worn_state: data.stateList[0]?.id,
        ...clothing,
    }));
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const [shooting, setShooting] = useState(false);
    const away = Boolean(draft.archived);

    const types = data.categoryList;
    const recent = recentTypes()
        .map((id) => data.categoryById.get(id))
        .filter((category): category is NonNullable<typeof category> => Boolean(category))
        .slice(0, 3);

    const pickImage = async (picture: Blob | null | undefined) => {
        if (!picture) {
            return;
        }
        setBusy(true);
        try {
            setStatus('Preparing the picture …');
            const { image, thumbnail } = await makePictures(picture);
            setDraft((current) => ({ ...current, embedding: '', image, thumbnail }));
            setStatus(settings.analyze ? 'Looking at it …' : '');
            const found = settings.analyze
                ? await analyzePicture(image, types, (percent) => setStatus(`Loading the model for the first time: ${percent}%`))
                : { color: (await dominantColor(image).catch(() => '')) || undefined, embedding: undefined, error: undefined, category: undefined, material: undefined, tags: [] as string[] };
            // What was typed while the picture was looked at stays
            setDraft((current) => ({
                ...current,
                category: current.category || found.category?.id || '',
                color: found.color ?? current.color,
                embedding: found.embedding ?? '',
                material: current.material || found.material || '',
                name: current.name || found.category?.name || '',
                tags: mergeTags(current.tags, found.tags),
            }));
            setStatus(found.error ? `The look could not be analyzed (${found.error}). Color and picture are saved.` : '');
        } catch (error) {
            data.onError(error);
            setStatus('');
        } finally {
            setBusy(false);
        }
    };

    const save = () => {
        const { id, ...row } = { ...draft, name: draft.name.trim() };
        if (id) {
            data.clothes.patch(id, row);
        } else {
            data.addClothing(row);
        }
        rememberType(draft.category);
        onClose();
    };

    const remove = async () => {
        const wears = data.usage.counts.get(draft.id) ?? 0;
        const ok = await confirm({
            title: 'Delete piece',
            message: `Delete ${draft.name}? ${wears ? `It is taken out of ${wears} logged day${wears === 1 ? '' : 's'} and of the outfits it is in. Archiving keeps them.` : 'It is taken out of the outfits it is in.'}`,
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) {
            data.removeClothing([draft.id]);
            onClose();
        }
    };

    const archive = () => {
        data.archiveClothing([draft.id], !away);
        onClose();
    };

    return (
        <Sheet
            full
            title={draft.id ? 'Piece' : 'New piece'}
            onClose={onClose}
            footer={
                <>
                    {draft.id && (
                        <Button theme='danger' onClick={() => void remove()}>
                            Delete
                        </Button>
                    )}
                    {draft.id && <Button onClick={archive}>{away ? 'Unarchive' : 'Archive'}</Button>}
                    <span className='grow' />
                    <Button theme='filled' disabled={!draft.name.trim() || away || busy} onClick={save}>
                        Save
                    </Button>
                </>
            }
        >
            <fieldset className='form editor__body' disabled={away}>
                {away && <p className='editor__archived'>Archived: kept for what was logged with it, and not suggested. Unarchive it to change it.</p>}
                <div className='form__picture'>
                    <Thumb image={draft.thumbnail} name={draft.name} size='large' />
                    <div className='form__picture-actions'>
                        <Button size='small' icon={<Icon name='camera' />} disabled={busy} onClick={() => setShooting(true)}>
                            Camera
                        </Button>
                        <Button size='small' icon={<Icon name='image' />} disabled={busy} onClick={() => file.current?.click()}>
                            Photos
                        </Button>
                        {draft.image && (
                            <Button size='small' disabled={busy} onClick={() => setDraft({ ...draft, embedding: '', image: '', thumbnail: '' })}>
                                Remove
                            </Button>
                        )}
                    </div>
                    <input
                        ref={file}
                        hidden
                        type='file'
                        accept='image/*'
                        onChange={(event) => {
                            void pickImage(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                </div>
                {status && <p className='muted form__hint'>{status}</p>}

                <Input label='Name' value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                {!draft.category && !draft.id && recent.length > 0 && (
                    <div className='chips'>
                        {recent.map((category) => (
                            <button key={category.id} type='button' className='chip' onClick={() => setDraft({ ...draft, category: category.id })}>
                                {category.name}
                            </button>
                        ))}
                    </div>
                )}
                <div className='form form--row'>
                    <Select
                        label='Type'
                        value={draft.category ?? ''}
                        options={[{ label: 'No type', value: '' }, ...types.map((category) => ({ label: category.name, value: category.id }))]}
                        onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                    />
                    <Select
                        label='State'
                        value={draft.worn_state ?? ''}
                        options={[{ label: 'No state', value: '' }, ...data.stateList.map((state) => ({ label: state.name, value: state.id }))]}
                        onChange={(event) => setDraft({ ...draft, worn_state: event.target.value || undefined })}
                    />
                </div>
                <div className='form form--row'>
                    <Select
                        label='Size'
                        value={draft.size ?? ''}
                        options={[{ label: 'No size', value: '' }, ...sizeOptions(settings.extraSizes, draft.size).map((size) => ({ label: size, value: size }))]}
                        onChange={(event) => setDraft({ ...draft, size: event.target.value || undefined })}
                    />
                    <Input label='Material' value={draft.material ?? ''} onChange={(event) => setDraft({ ...draft, material: event.target.value })} />
                </div>
                <div className='form__group'>
                    <span className='form__label'>Color{draft.color ? ` · ${colorName(draft.color)}` : ''}</span>
                    <div className='accent-picker'>
                        <input type='color' value={draft.color || '#808080'} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
                        {draft.color && (
                            <Button size='small' onClick={() => setDraft({ ...draft, color: '' })}>
                                No color
                            </Button>
                        )}
                    </div>
                </div>
                <div className='form form--row'>
                    <Input label='Brand' value={draft.brand ?? ''} onChange={(event) => setDraft({ ...draft, brand: event.target.value })} />
                    <Input
                        label='Price'
                        type='number'
                        inputMode='decimal'
                        min={0}
                        step='0.01'
                        value={draft.price || ''}
                        onChange={(event) => setDraft({ ...draft, price: Math.max(0, parseFloat(event.target.value) || 0) })}
                    />
                </div>
                <Input label='Tags' placeholder='Comma separated, e.g. striped, summer' value={draft.tags ?? ''} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} />
                <Textarea label='Notes' rows={2} value={draft.notes ?? ''} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </fieldset>
            {shooting && (
                <CameraSheet
                    data={data}
                    settings={settings}
                    onClose={() => setShooting(false)}
                    onShot={(picture) => void pickImage(picture)}
                />
            )}
        </Sheet>
    );
};
