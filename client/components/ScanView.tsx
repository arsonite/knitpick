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
import { useEffect, useRef, useState } from 'react';

// Components
import { CameraSheet } from '@/components/CameraSheet';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';

// Utility
import { classify, embedImage } from '@/tools/clip';
import { colorName, dominantColor, harmony } from '@/tools/color';
import { isolate } from '@/tools/isolate';
import { getCredentials, reverseSearch } from '@/tools/credentials';
import type { iSearchResult } from '@/tools/credentials';
import { makePictures } from '@/tools/files';
import { SLOTS, slotOfCategory } from '@/tools/slots';
import { cosine, decode } from '@/tools/vector';

// Types
import type { iClothing, tSlot } from '@/types';

interface iScan {
    category?: string;
    color: string;
    image: string;
    /** Pieces to wear with it per slot, the ones whose color suits it best */
    pairs: { clothes: iClothing[]; slot: tSlot }[];
    /** What is in the wardrobe that looks most like it */
    similar: { clothing: iClothing; score: number }[];
}

const SIMILAR = 0.8; // Cosine of CLIP vectors: above it two pictures show about the same kind of thing

interface iScanViewProps {
    data: tKnitpick;
    settings: iSettings;
    /** A picture the camera took for a scan, looked at once */
    incoming?: Blob | null;
    onChange: <K extends keyof iSettings>(key: K, value: iSettings[K]) => void;
    onTaken?: () => void;
}

/** In a shop: a photo of a piece tells what you already own that looks like it and what you own to wear it with */
export const ScanView = ({ data, incoming, onChange, onTaken, settings }: iScanViewProps) => {
    const file = useRef<HTMLInputElement>(null);
    const [shooting, setShooting] = useState(false);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState('');
    const [scan, setScan] = useState<iScan | null>(null);
    const [search, setSearch] = useState<iSearchResult | null>(null);
    const [searchError, setSearchError] = useState('');

    const run = async (picture: Blob | null | undefined) => {
        if (!picture) {
            return;
        }
        setBusy(true);
        setScan(null);
        setSearch(null);
        setSearchError('');
        try {
            setStatus('Preparing the picture …');
            const { image } = await makePictures(picture);
            setStatus('Looking at it …');
            const piece = await isolate(image, settings.assist, settings.crop, (percent) => setStatus(`Loading the models for the first time: ${percent}%`)).catch(() => null);
            const color = piece?.color || (await dominantColor(image).catch(() => ''));
            const vector = await embedImage(piece?.flat ?? image, (percent) => setStatus(`Loading the model for the first time: ${percent}%`));

            const guesses = await classify(vector, data.categoryList.map((category) => category.name.toLowerCase()), 'a photo of a {label}, a piece of clothing');
            const category = guesses[0]?.score >= 0.3 ? data.categoryList.find((item) => item.name.toLowerCase() === guesses[0].label) : undefined;
            const slot = category ? slotOfCategory(category) : undefined;

            const similar = data.clothes.rows
                .filter((clothing) => !clothing.archived)
                .map((clothing) => {
                    const other = decode(clothing.embedding);
                    return other ? { clothing, score: cosine(vector, other) } : null;
                })
                .filter((entry): entry is { clothing: iClothing; score: number } => entry !== null)
                .sort((a, b) => b.score - a.score)
                .slice(0, 4);

            // What goes with it: the other layers, pieces that are ready to wear and whose color suits
            const pairs = SLOTS.filter((item) => item.id !== slot)
                .map((item) => ({
                    clothes: data.clothes.rows
                        .filter((clothing) => !clothing.archived && slotOfCategory(clothing.category ? data.categoryById.get(clothing.category) : undefined) === item.id)
                        .filter((clothing) => !clothing.worn_state || data.stateById.get(clothing.worn_state)?.clean !== false)
                        .map((clothing) => ({ clothing, fit: color && clothing.color ? harmony(color, clothing.color) : 0.5 }))
                        .sort((a, b) => b.fit - a.fit)
                        .slice(0, 3)
                        .map((entry) => entry.clothing),
                    slot: item.id,
                }))
                .filter((entry) => entry.clothes.length);

            setScan({ category: category?.name, color, image, pairs, similar });
            setStatus('');
        } catch (error) {
            data.onError(error);
            setStatus('');
        } finally {
            setBusy(false);
        }
    };

    // A picture taken with the camera in the scan mode: it is looked at as soon as the page is there
    useEffect(() => {
        if (incoming) {
            onTaken?.();
            void run(incoming);
        }
        // Only for a new picture
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incoming]);

    const lookUp = async () => {
        if (!scan) {
            return;
        }
        setSearchError('');
        try {
            const { google } = await getCredentials();
            if (!google) {
                setSearchError('Add a Google Cloud Vision key in Settings > Integrations to search the web for this piece.');
                return;
            }
            setStatus('Searching the web …');
            setSearch(await reverseSearch(scan.image));
        } catch (error) {
            setSearchError((error as Error).message);
        } finally {
            setStatus('');
        }
    };

    const alike = scan?.similar.filter((entry) => entry.score >= SIMILAR) ?? [];

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Scan</h1>
            </header>
            <p className='muted'>Photograph a piece in a shop. It is compared on this device to what you own, nothing of it is saved.</p>

            <div className='scan__actions'>
                <Button theme='filled' icon={<Icon name='camera' />} disabled={busy} onClick={() => setShooting(true)}>
                    Take a photo
                </Button>
                <Button icon={<Icon name='image' />} disabled={busy} onClick={() => file.current?.click()}>
                    Choose a picture
                </Button>
                <input
                    ref={file}
                    hidden
                    type='file'
                    accept='image/*'
                    onChange={(event) => {
                        void run(event.target.files?.[0]);
                        event.target.value = '';
                    }}
                />
            </div>
            {shooting && (
                <CameraSheet
                    data={data}
                    settings={settings}
                    onAssist={(assist) => onChange('assist', assist)}
                    onChoose={(choice) => {
                        onChange('cameraFacing', choice.facing);
                        onChange('cameraId', choice.id);
                    }}
                    onClose={() => setShooting(false)}
                    onShot={(picture) => void run(picture)}
                />
            )}
            {status && <p className='muted'>{status}</p>}

            {scan && (
                <>
                    <section className='block scan__result'>
                        <Thumb image={scan.image} name='Scan' size='large' />
                        <div>
                            <h2>{[scan.color ? colorName(scan.color) : '', scan.category?.toLowerCase()].filter(Boolean).join(' ') || 'A piece'}</h2>
                            {alike.length ? (
                                <p>
                                    You own {alike.length === 1 ? 'something' : 'things'} very close to it: <strong>{alike.map((entry) => entry.clothing.name).join(', ')}</strong>.
                                </p>
                            ) : (
                                <p className='muted'>{data.clothes.rows.some((clothing) => clothing.embedding) ? 'Nothing in the wardrobe looks much like it.' : 'Pieces added with a photo are compared. None has one yet.'}</p>
                            )}
                            <Button size='small' disabled={busy} onClick={() => void lookUp()}>
                                Search the web
                            </Button>
                        </div>
                    </section>

                    {scan.similar.length > 0 && (
                        <section className='block'>
                            <h2>Looks like</h2>
                            <div className='pick pick--small'>
                                {scan.similar.map(({ clothing, score }) => (
                                    <span key={clothing.id} className='pick__piece'>
                                        <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                        <span>
                                            {clothing.name} · {Math.round(score * 100)}%
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </section>
                    )}

                    {scan.pairs.length > 0 && (
                        <section className='block'>
                            <h2>Goes with</h2>
                            {scan.pairs.map(({ clothes, slot }) => (
                                <div key={slot} className='scan__pair'>
                                    <span className='muted'>{SLOTS.find((item) => item.id === slot)?.label}</span>
                                    <div className='pick pick--small'>
                                        {clothes.map((clothing) => (
                                            <span key={clothing.id} className='pick__piece'>
                                                <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                                <span>{clothing.name}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </section>
                    )}

                    {searchError && <p className='error'>{searchError}</p>}
                    {search && (
                        <section className='block'>
                            <h2>On the web</h2>
                            {search.guesses.length > 0 && <p>Best guess: {search.guesses.join(', ')}</p>}
                            {search.entities.length > 0 && <p className='muted'>{search.entities.map((entity) => entity.description).join(' · ')}</p>}
                            <ul className='links'>
                                {search.pages.map((page) => (
                                    <li key={page.url}>
                                        <a href={page.url} target='_blank' rel='noreferrer noopener'>
                                            {page.title || page.url}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                            {!search.pages.length && !search.guesses.length && <p className='muted'>Nothing found.</p>}
                        </section>
                    )}
                </>
            )}
        </div>
    );
};
