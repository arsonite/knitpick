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
import { useParam } from '@teatype/hooks/useRoute';

// Components
import { Cropper } from '@/components/Cropper';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';
import { Input, Select, Textarea } from '@/ui/Field';
import { Sheet, useConfirm } from '@/ui/Sheet';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings, tSettingsChange } from '@/hooks/useSettings';
import type { iWearLog } from '@/types';
import { useWeather } from '@/hooks/useWeather';

// Utility
import { formatDay, today } from '@/tools/dates';
import { fileUrl, makePictures } from '@/tools/files';
import { weatherLine } from '@/tools/weather';

interface iWearViewProps {
    data: tKnitpick;
    onChange: tSettingsChange;
    settings: iSettings;
}

interface iEditorProps extends iWearViewProps {
    /** An entry that is changed, a new one when there is none */
    log?: iWearLog;
    onClose: () => void;
}

const WearEditor = ({ data, log, onChange, onClose, settings }: iEditorProps) => {
    const { weather } = useWeather(settings.place);
    const file = useRef<HTMLInputElement>(null);
    const [date, setDate] = useState(log?.date ?? today());
    const [outfit, setOutfit] = useState(log?.outfit ?? '');
    const [picked, setPicked] = useState<string[]>(() => (log ? data.wearItems.rows.filter((item) => item.log === log.id).map((item) => item.clothing) : []));
    const [notes, setNotes] = useState(log?.notes ?? '');
    const [photo, setPhoto] = useState(log?.photo ?? '');
    const [cropping, setCropping] = useState(false);
    const [query, setQuery] = useState('');

    const pieces = useMemo(() => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        return data.clothes.rows
            .filter((clothing) => !clothing.archived)
            .filter((clothing) => words.every((word) => [clothing.name, clothing.color, clothing.tags].join(' ').toLowerCase().includes(word)));
    }, [data.clothes.rows, query]);

    const chooseOutfit = (id: string) => {
        setOutfit(id);
        if (id) {
            setPicked((data.piecesOf.get(id) ?? []).map((piece) => piece.clothing));
        }
    };

    const toggle = (id: string) => {
        setOutfit(''); // Changed by hand: it is not that outfit any more
        setPicked((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));
    };

    const save = () => {
        // The weather of now is only a fit for today
        const wear = { clothes: picked, date, notes, outfit: outfit || undefined, photo, weather: date === today() && weather ? weatherLine(weather, settings.fahrenheit) : '' };
        if (log) {
            data.editWear(log.id, { ...wear, weather: log.weather || wear.weather }, settings.advanceState && date === today());
        } else {
            data.logWear(wear, settings.advanceState && date === today());
        }
        data.success('Logged');
        onClose();
    };

    return (
        <Sheet
            full
            title={log ? 'Change the entry' : 'Log what you wore'}
            onClose={onClose}
            footer={
                <>
                    <span className='grow' />
                    <Button theme='filled' disabled={!picked.length} onClick={save}>
                        Save
                    </Button>
                </>
            }
        >
            <div className='form'>
                <div className='form form--row'>
                    <Input label='Day' type='date' max={today()} value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
                    <Select
                        label='Outfit'
                        value={outfit}
                        options={[{ label: 'Pieces picked by hand', value: '' }, ...data.outfits.rows.filter((item) => !item.archived).map((item) => ({ label: item.name, value: item.id }))]}
                        onChange={(event) => chooseOutfit(event.target.value)}
                    />
                </div>
                <div className='form__group'>
                    <span className='form__label'>Pieces · {picked.length}</span>
                    <input className='search' type='search' placeholder='Search' value={query} onChange={(event) => setQuery(event.target.value)} />
                    <div className='pick'>
                        {pieces.map((clothing) => (
                            <button key={clothing.id} className={`pick__piece ${picked.includes(clothing.id) ? 'pick__piece--on' : ''}`} onClick={() => toggle(clothing.id)}>
                                <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                <span>{clothing.name}</span>
                            </button>
                        ))}
                    </div>
                </div>
                <div className='form__picture'>
                    <Thumb image={photo} name='Photo' size='large' />
                    <div className='form__picture-actions'>
                        <Button size='small' onClick={() => file.current?.click()}>
                            {photo ? 'Change photo' : 'Add a photo'}
                        </Button>
                        {photo && (
                            <Button size='small' icon={<Icon name='scan' />} onClick={() => setCropping(true)}>
                                Crop
                            </Button>
                        )}
                        {photo && (
                            <Button size='small' onClick={() => setPhoto('')}>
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
                            const picture = event.target.files?.[0];
                            event.target.value = '';
                            if (picture) {
                                makePictures(picture).then(({ image }) => setPhoto(image), data.onError);
                            }
                        }}
                    />
                </div>
                <Textarea label='Notes' rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            {cropping && (
                <Cropper
                    params={settings.crop}
                    source={photo}
                    onApply={(result) => {
                        makePictures(result.blob, result.transparent ? 'image/png' : 'image/jpeg').then(({ image }) => {
                            setPhoto(image);
                            setCropping(false);
                        }, data.onError);
                    }}
                    onClose={() => setCropping(false)}
                    onDefault={(params) => onChange('crop', params)}
                />
            )}
        </Sheet>
    );
};

/** What was worn on which day, newest first */
export const WearView = ({ data, onChange, settings }: iWearViewProps) => {
    const confirm = useConfirm();
    const [adding, setAdding] = useState(false);
    const [open, setOpen] = useState<string | null>(null);
    // ?edit=<id>: a picture of the outfit taken with the camera is saved at once, its pieces are added here
    const [editId, setEditId] = useParam('edit');
    const editing = editId ? data.logs.rows.find((log) => log.id === editId) : undefined;

    const days = useMemo(() => {
        const byDay = new Map<string, iWearLog[]>();
        for (const log of [...data.logs.rows].sort((a, b) => b.date.localeCompare(a.date))) {
            byDay.set(log.date, [...(byDay.get(log.date) ?? []), log]);
        }
        return [...byDay];
    }, [data.logs.rows]);

    const itemsOf = useMemo(() => {
        const result = new Map<string, string[]>();
        data.wearItems.rows.forEach((item) => result.set(item.log, [...(result.get(item.log) ?? []), item.clothing]));
        return result;
    }, [data.wearItems.rows]);

    const remove = async (id: string) => {
        const ok = await confirm({ title: 'Delete entry', message: 'The wears of this entry are not counted any more. The state of the pieces stays as it is.', confirmText: 'Delete', variant: 'danger' });
        if (ok) {
            data.removeLog(id);
            data.success('Entry deleted');
        }
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Log</h1>
                <span className='grow' />
                <Button theme='filled' icon={<Icon name='plus' />} onClick={() => setAdding(true)}>
                    Log a day
                </Button>
            </header>

            {!days.length && (
                <div className='empty'>
                    <h2>Nothing logged yet</h2>
                    <p>Log what you wear to see the wears, the cost per wear and what is never worn, and for the suggestions to rotate your pieces.</p>
                </div>
            )}

            {days.map(([day, logs]) => (
                <section key={day} className='day'>
                    <h2 className='day__title'>{formatDay(day)}</h2>
                    {logs.map((log) => {
                        const clothes = (itemsOf.get(log.id) ?? []).map((id) => data.clothingById.get(id));
                        const outfit = log.outfit ? data.outfitById.get(log.outfit) : undefined;
                        return (
                            <div key={log.id} className='entry'>
                                <button className='entry__head' onClick={() => setOpen(open === log.id ? null : log.id)}>
                                    <span className='entry__strip'>
                                        {!clothes.length && log.photo && <Thumb image={log.photo} name='Outfit' />}
                                        {clothes.slice(0, 6).map((clothing, index) => (
                                            <Thumb key={clothing?.id ?? index} image={clothing?.thumbnail} name={clothing?.name} />
                                        ))}
                                    </span>
                                    <span className='entry__text'>
                                        <strong>{outfit?.name ?? (clothes.length ? `${clothes.length} piece${clothes.length === 1 ? '' : 's'}` : log.photo ? 'Outfit photo' : 'No pieces')}</strong>
                                        {!clothes.length && log.photo && <span className='muted'>Open it to add the pieces</span>}
                                        {log.weather && <span className='muted'>{log.weather}</span>}
                                    </span>
                                </button>
                                {open === log.id && (
                                    <div className='entry__body'>
                                        <ul>
                                            {clothes.map((clothing, index) => (
                                                <li key={clothing?.id ?? index}>{clothing?.name ?? 'Deleted piece'}</li>
                                            ))}
                                        </ul>
                                        {log.notes && <p>{log.notes}</p>}
                                        {log.photo && <img className='entry__photo' src={fileUrl(log.photo)} alt='Outfit' loading='lazy' />}
                                        <div className='entry__actions'>
                                            <Button size='small' onClick={() => setEditId(log.id)}>
                                                Change
                                            </Button>
                                            <Button size='small' theme='danger' onClick={() => void remove(log.id)}>
                                                Delete
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </section>
            ))}

            {adding && <WearEditor data={data} settings={settings} onChange={onChange} onClose={() => setAdding(false)} />}
            {editing && <WearEditor key={editing.id} data={data} log={editing} settings={settings} onChange={onChange} onClose={() => setEditId('')} />}
        </div>
    );
};
