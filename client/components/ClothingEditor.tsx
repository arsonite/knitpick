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
import { TeaButton, TeaInput, TeaModal, TeaSelect, TeaTextarea, useConfirm } from '@teatype/components';
import { scopedName } from '@teatype/sync';

// Components
import { Thumb } from '@/components/Thumb';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';

// Utility
import { analyzePicture } from '@/tools/analyze';
import { colorName, dominantColor } from '@/tools/color';
import { makePictures } from '@/tools/files';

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
export const ClothingEditor = ({ clothing, data, settings, onClose }: iClothingEditorProps) => {
    const confirm = useConfirm();
    const file = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);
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
    const away = Boolean(draft.archived);

    const types = data.categoryList;
    const recent = recentTypes()
        .map((id) => data.categoryById.get(id))
        .filter((category): category is NonNullable<typeof category> => Boolean(category))
        .slice(0, 3);

    const pickImage = async (files: FileList | null) => {
        const picture = files?.[0];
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
                : { color: (await dominantColor(image).catch(() => '')) || undefined, embedding: undefined, error: undefined, category: undefined, tags: [] as string[] };
            // What was typed while the picture was looked at stays
            setDraft((current) => ({
                ...current,
                category: current.category || found.category?.id || '',
                color: found.color ?? current.color,
                embedding: found.embedding ?? '',
                name: current.name || found.category?.name || '',
                tags: [...new Set([...(current.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean), ...found.tags])].join(', '),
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
        <TeaModal
            isOpen
            title={draft.id ? 'Piece' : 'New piece'}
            footer={
                <div className='modal-actions'>
                    {draft.id && (
                        <TeaButton theme='danger' onClick={() => void remove()}>
                            Delete
                        </TeaButton>
                    )}
                    {draft.id && <TeaButton onClick={archive}>{away ? 'Unarchive' : 'Archive'}</TeaButton>}
                    <span className='grow' />
                    <TeaButton onClick={onClose}>Cancel</TeaButton>
                    <TeaButton theme='filled' disabled={!draft.name.trim() || away || busy} onClick={save}>
                        Save
                    </TeaButton>
                </div>
            }
            onClose={onClose}
        >
            <fieldset className='form editor__body' disabled={away}>
                {away && <p className='editor__archived'>Archived: kept for what was logged with it, and not suggested. Unarchive it to change it.</p>}
                <div className='form__picture'>
                    <Thumb image={draft.thumbnail} name={draft.name} size='large' />
                    <div className='form__picture-actions'>
                        <TeaButton size='small' disabled={busy} onClick={() => camera.current?.click()}>
                            Take a photo
                        </TeaButton>
                        <TeaButton size='small' disabled={busy} onClick={() => file.current?.click()}>
                            Choose a picture
                        </TeaButton>
                        {draft.image && (
                            <TeaButton size='small' disabled={busy} onClick={() => setDraft({ ...draft, embedding: '', image: '', thumbnail: '' })}>
                                Remove
                            </TeaButton>
                        )}
                    </div>
                    {[camera, file].map((reference, index) => (
                        <input
                            key={index}
                            ref={reference}
                            hidden
                            type='file'
                            accept='image/*'
                            capture={index === 0 ? 'environment' : undefined}
                            onChange={(event) => {
                                void pickImage(event.target.files);
                                event.target.value = '';
                            }}
                        />
                    ))}
                </div>
                {status && <p className='muted form__hint'>{status}</p>}

                <TeaInput label='Name' value={draft.name} autoFocus onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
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
                    <TeaSelect
                        label='Type'
                        value={draft.category ?? ''}
                        options={[{ label: 'No type', value: '' }, ...types.map((category) => ({ label: category.name, value: category.id }))]}
                        onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                    />
                    <TeaSelect
                        label='State'
                        value={draft.worn_state ?? ''}
                        options={[{ label: 'No state', value: '' }, ...data.stateList.map((state) => ({ label: state.name, value: state.id }))]}
                        onChange={(event) => setDraft({ ...draft, worn_state: event.target.value || undefined })}
                    />
                </div>
                <div className='form__group'>
                    <span className='form__label'>Color{draft.color ? ` · ${colorName(draft.color)}` : ''}</span>
                    <div className='accent-picker'>
                        <input type='color' value={draft.color || '#808080'} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
                        {draft.color && (
                            <TeaButton size='small' onClick={() => setDraft({ ...draft, color: '' })}>
                                No color
                            </TeaButton>
                        )}
                    </div>
                </div>
                <div className='form form--row'>
                    <TeaInput label='Brand' value={draft.brand ?? ''} onChange={(event) => setDraft({ ...draft, brand: event.target.value })} />
                    <TeaInput label='Material' value={draft.material ?? ''} onChange={(event) => setDraft({ ...draft, material: event.target.value })} />
                    <TeaInput label='Size' value={draft.size ?? ''} onChange={(event) => setDraft({ ...draft, size: event.target.value })} />
                    <TeaInput
                        label='Price'
                        type='number'
                        inputMode='decimal'
                        min={0}
                        step='0.01'
                        value={draft.price || ''}
                        onChange={(event) => setDraft({ ...draft, price: Math.max(0, parseFloat(event.target.value) || 0) })}
                    />
                </div>
                <TeaInput label='Tags' placeholder='Comma separated, e.g. striped, summer' value={draft.tags ?? ''} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} />
                <TeaTextarea label='Notes' rows={2} value={draft.notes ?? ''} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </fieldset>
        </TeaModal>
    );
};
