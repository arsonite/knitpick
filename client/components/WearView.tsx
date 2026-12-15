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
import { TeaButton, TeaInput, TeaModal, TeaSelect, TeaTextarea, useConfirm } from '@teatype/components';

// Components
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';
import type { iWearLog } from '@/types';
import { useWeather } from '@/hooks/useWeather';

// Utility
import { formatDay, today } from '@/tools/dates';
import { fileUrl, makePictures } from '@/tools/files';
import { weatherLine } from '@/tools/weather';

interface iWearViewProps {
    data: tKnitpick;
    settings: iSettings;
}

interface iEditorProps extends iWearViewProps {
    onClose: () => void;
}

const WearEditor = ({ data, onClose, settings }: iEditorProps) => {
    const { weather } = useWeather(settings.place);
    const file = useRef<HTMLInputElement>(null);
    const [date, setDate] = useState(today());
    const [outfit, setOutfit] = useState('');
    const [picked, setPicked] = useState<string[]>([]);
    const [notes, setNotes] = useState('');
    const [photo, setPhoto] = useState('');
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
        data.logWear(
            // The weather of now is only a fit for today
            { clothes: picked, date, notes, outfit: outfit || undefined, photo, weather: date === today() && weather ? weatherLine(weather, settings.fahrenheit) : '' },
            settings.advanceState && date === today(),
        );
        data.success('Logged');
        onClose();
    };

    return (
        <TeaModal
            isOpen
            title='Log what you wore'
            footer={
                <div className='modal-actions'>
                    <span className='grow' />
                    <TeaButton onClick={onClose}>Cancel</TeaButton>
                    <TeaButton theme='filled' disabled={!picked.length} onClick={save}>
                        Save
                    </TeaButton>
                </div>
            }
            onClose={onClose}
        >
            <div className='form'>
                <div className='form form--row'>
                    <TeaInput label='Day' type='date' max={today()} value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
                    <TeaSelect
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
                        <TeaButton size='small' onClick={() => file.current?.click()}>
                            {photo ? 'Change photo' : 'Add a photo'}
                        </TeaButton>
                        {photo && (
                            <TeaButton size='small' onClick={() => setPhoto('')}>
                                Remove
                            </TeaButton>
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
                <TeaTextarea label='Notes' rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
        </TeaModal>
    );
};

/** What was worn on which day, newest first */
export const WearView = ({ data, settings }: iWearViewProps) => {
    const confirm = useConfirm();
    const [adding, setAdding] = useState(false);
    const [open, setOpen] = useState<string | null>(null);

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
        }
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Log</h1>
                <span className='grow' />
                <TeaButton theme='filled' onClick={() => setAdding(true)}>
                    <Icon name='plus' /> Log a day
                </TeaButton>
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
                                        {clothes.slice(0, 6).map((clothing, index) => (
                                            <Thumb key={clothing?.id ?? index} image={clothing?.thumbnail} name={clothing?.name} />
                                        ))}
                                    </span>
                                    <span className='entry__text'>
                                        <strong>{outfit?.name ?? `${clothes.length} piece${clothes.length === 1 ? '' : 's'}`}</strong>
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
                                        <TeaButton size='small' theme='danger' onClick={() => void remove(log.id)}>
                                            Delete
                                        </TeaButton>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </section>
            ))}

            {adding && <WearEditor data={data} settings={settings} onClose={() => setAdding(false)} />}
        </div>
    );
};
