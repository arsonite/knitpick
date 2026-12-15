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
import { useMemo, useRef, useState } from 'react';

// TeaType
import { scopedName } from '@teatype/sync';

// Components
import { CameraSheet } from '@/components/CameraSheet';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { Input, Select, Textarea } from '@/ui/Field';
import { Sheet, useConfirm } from '@/ui/Sheet';
import { Suggest } from '@/ui/Suggest';
import { TypePicker } from '@/components/TypePicker';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';

// Utility
import { analyzePicture, describePiece, mergeTags, nameOf } from '@/tools/analyze';
import type { iAnalysis } from '@/tools/analyze';
import { colorName, dominantColor } from '@/tools/color';
import { makePictures } from '@/tools/files';
import { sizeOptions } from '@/tools/sizes';
import { brandOptions, materialOptions, tagOptions } from '@/tools/suggestions';
import { tidy } from '@/tools/library';
import { MATERIALS } from '@/tools/materials';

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
    const [enriching, setEnriching] = useState(false);
    const away = Boolean(draft.archived);
    const extra = data.clothingPhotos.rows.filter((photo) => photo.clothing === draft.id);

    const names = (rows: { name: string }[]) => rows.map((row) => row.name);
    const moreBrands = useMemo(() => brandOptions(data.clothes.rows.map((row) => row.brand), names(data.brands.rows)), [data.clothes.rows, data.brands.rows]);
    const moreMaterials = useMemo(() => materialOptions(data.clothes.rows.map((row) => row.material), names(data.materials.rows)), [data.clothes.rows, data.materials.rows]);
    const moreTags = useMemo(() => tagOptions(data.clothes.rows.map((row) => row.tags), names(data.tags.rows)), [data.clothes.rows, data.tags.rows]);
    const materialIcons = useMemo(() => {
        const result: Record<string, string> = Object.fromEntries(MATERIALS.map((material) => [material.name.toLowerCase(), material.icon ?? '']));
        data.materials.rows.forEach((material) => material.icon && (result[material.name.trim().toLowerCase()] = material.icon));
        return result;
    }, [data.materials.rows]);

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
            const found: iAnalysis = settings.analyze
                ? await analyzePicture(image, types, (percent) => setStatus(`Loading the model for the first time: ${percent}%`))
                : { color: (await dominantColor(image).catch(() => '')) || undefined, found: [], tags: [] };
            // What was typed while the picture was looked at stays
            setDraft((current) => {
                const category = current.category || found.category?.id || '';
                const facts = { category: data.categoryById.get(category)?.name, color: found.color ?? current.color, material: current.material || found.material || '', tags: mergeTags(current.tags, found.tags) };
                return {
                    ...current,
                    category,
                    color: facts.color,
                    embedding: found.embedding ?? '',
                    material: facts.material,
                    name: current.name || nameOf(facts) || '',
                    notes: current.notes || describePiece(facts) || '',
                    size: current.size || found.size || undefined,
                    tags: facts.tags,
                };
            });
            setStatus(found.error ? `The look could not be analyzed (${found.error}). Color and picture are saved.` : '');
        } catch (error) {
            data.onError(error);
            setStatus('');
        } finally {
            setBusy(false);
        }
    };

    const tidied = () => {
        const { id, ...row } = { ...draft, name: draft.name.trim() };
        const known = {
            brand: data.brands.rows.map((brand) => brand.name),
            material: data.materials.rows.map((material) => material.name),
            tags: data.tags.rows.map((tag) => tag.name),
        };
        return { id, row: tidy(data.clothes.rows.filter((clothing) => clothing.id !== id), row, known) };
    };

    const save = () => {
        const { id, row } = tidied();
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
            message: `Delete ${draft.name}? ${wears ? `It is taken out of ${wears} logged day${wears === 1 ? '' : 's'} and of the outfits it is in. Putting it in the vault keeps them.` : 'It is taken out of the outfits it is in.'}`,
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) {
            data.removeClothing([draft.id]);
            onClose();
        }
    };

    const vault = () => {
        data.archiveClothing([draft.id], !away);
        onClose();
    };

    /** The piece is saved as it is so the camera adds to what is shown here, then the editor takes over what the camera found */
    const more = () => {
        const { id, row } = tidied();
        data.clothes.patch(id, row);
        setEnriching(true);
    };

    const enriched = () => {
        const row = data.clothes.current().find((clothing) => clothing.id === draft.id);
        if (row) {
            setDraft((current) => ({ ...current, ...row }));
        }
        setEnriching(false);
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
                    {draft.id && <Button onClick={vault}>{away ? 'Take out' : 'Vault'}</Button>}
                    <span className='grow' />
                    <Button theme='filled' disabled={!draft.name.trim() || away || busy} onClick={save}>
                        Save
                    </Button>
                </>
            }
        >
            <fieldset className='form editor__body' disabled={away}>
                {away && <p className='editor__archived'>In the vault: put away, kept for what was logged with it, and not suggested. Take it out to change it.</p>}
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
                        {draft.id && draft.image && (
                            <Button size='small' disabled={busy || !draft.name.trim()} icon={<Icon name='plus' />} onClick={more}>
                                More pictures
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
                {extra.length > 0 && (
                    <div className='strip' aria-label='More pictures of this piece'>
                        {extra.map((photo) => (
                            <span key={photo.id} className='strip__photo'>
                                <Thumb image={photo.thumbnail} name={draft.name} size='fill' />
                                <button type='button' className='strip__remove' aria-label='Remove this picture' onClick={() => data.clothingPhotos.remove([photo.id])}>
                                    <Icon name='close' size={12} />
                                </button>
                            </span>
                        ))}
                    </div>
                )}
                {status && <p className='muted form__hint'>{status}</p>}

                <Input label='Name' value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                <div className='form form--row'>
                    <TypePicker
                        categories={types}
                        recent={recent}
                        value={draft.category ?? ''}
                        onAdd={(category) => data.categories.add({ ...category, position: types.length }).id}
                        onChange={(id) => setDraft({ ...draft, category: id })}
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
                    <Suggest multi icons={materialIcons} label='Material' options={moreMaterials} value={draft.material ?? ''} onValue={(material) => setDraft({ ...draft, material })} />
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
                    <Suggest label='Brand' options={moreBrands} value={draft.brand ?? ''} onValue={(brand) => setDraft({ ...draft, brand })} />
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
                <Suggest multi label='Tags' placeholder='Comma separated, e.g. striped, summer' options={moreTags} value={draft.tags ?? ''} onValue={(tags) => setDraft({ ...draft, tags })} />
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
            {enriching && <CameraSheet data={data} settings={settings} enrich={draft as iClothing} onClose={enriched} />}
        </Sheet>
    );
};
