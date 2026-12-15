// The camera, one tap away: the picture is saved the moment it is taken, and the camera stays open for the next one. What it is saved
// as depends on the mode: a piece (CLIP looks at it in the background), an outfit of the day, or a scan that goes to the scan page.
// With `onShot` it only hands the picture over (the scan page, the picture of a piece).

// React imports
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Components
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';
import type { tCameraMode } from '@/components/Dock';
import { Button } from '@/ui/Button';
import { isTopLayer } from '@/ui/Sheet';

// Hooks
import { useCamera } from '@/hooks/useCamera';
import type { iChoice } from '@/hooks/useCamera';
import type { tKnitpick } from '@/hooks/useKnitpick';
import type { iSettings } from '@/hooks/useSettings';
import { useWeather } from '@/hooks/useWeather';

// Utility
import { analyzePicture, describePiece, mergeTags, nameOf } from '@/tools/analyze';
import type { iAnalysis } from '@/tools/analyze';
import { warmUp } from '@/tools/clip';
import { dominantColor } from '@/tools/color';
import { today } from '@/tools/dates';
import { makePictures } from '@/tools/files';
import { blend } from '@/tools/vector';
import { weatherLine } from '@/tools/weather';

// Types
import type { iClothing } from '@/types';

interface iCameraSheetProps {
    data: tKnitpick;
    settings: iSettings;
    /** What the pictures are for, the piece when there is none */
    mode?: tCameraMode;
    /** Every picture is one more picture of this piece, there is no mode to switch */
    enrich?: iClothing;
    /** Only takes the picture and hands it over, nothing is saved */
    onShot?: (picture: Blob) => void;
    onClose: () => void;
    /** A saved piece was tapped */
    onEdit?: (piece: iClothing) => void;
    /** An outfit of the day was tapped, to add its pieces */
    onLog?: (id: string) => void;
    onMode?: (mode: tCameraMode) => void;
    /** The picture of a scan: the scan page takes it from here */
    onScan?: (picture: Blob) => void;
    onChoose?: (choice: iChoice) => void;
}

type tStatus = 'analyzing' | 'done' | 'failed' | 'plain' | 'queued';

interface iShot {
    found: iAnalysis['found'];
    id: string;
    kind: 'log' | 'piece';
    /** The pictures of a piece taken here, the first one included */
    photos: number;
    status: tStatus;
}

const PLACEHOLDER = 'New piece';

const CAPTION: Record<tStatus, string> = {
    analyzing: 'Looking at it …',
    done: '',
    failed: 'Saved, the look could not be analyzed',
    plain: 'Saved',
    queued: 'Waiting …',
};

const MODE_LABEL: Record<tCameraMode, string> = { clothing: 'New clothing', log: 'Outfit', pieces: 'Pieces', scan: 'Scan' };
const MODE_LIST: tCameraMode[] = ['clothing', 'pieces', 'log', 'scan'];

export const CameraSheet = ({ data, enrich, mode: chosen = 'clothing', onChoose, onClose, onEdit, onLog, onMode, onScan, onShot, settings }: iCameraSheetProps) => {
    const mode: tCameraMode = enrich ? 'clothing' : chosen;
    const camera = useCamera(settings.cameraId, settings.cameraFacing, onChoose);
    const { weather } = useWeather(settings.place);
    const root = useRef<HTMLDivElement>(null);
    const gallery = useRef<HTMLInputElement>(null);
    const native = useRef<HTMLInputElement>(null);
    // The analyses go one after the other: two at once would only slow each other down on a phone
    const chain = useRef<Promise<void>>(Promise.resolve());
    // The pictures are saved one after the other too: the first one of a piece makes it, the next ones go to it
    const queue = useRef<Promise<void>>(Promise.resolve());
    const [shots, setShots] = useState<iShot[]>([]);
    // The piece the next picture of the "New clothing" mode goes to
    const [active, setActive] = useState<string | null>(enrich?.id ?? null);
    const activeId = useRef<string | null>(enrich?.id ?? null);
    // What was written by the analysis itself: it may be replaced by a better one, what someone typed is never touched
    const written = useRef(new Map<string, { name?: string; notes?: string }>());
    const [flash, setFlash] = useState(0);
    const [model, setModel] = useState<number | null>(null);
    const [leaving, setLeaving] = useState(false);
    const saving = !onShot && settings.analyze && mode !== 'log';
    const modes: tCameraMode[] = onShot || enrich ? [] : MODE_LIST;
    const target = active ? data.clothes.rows.find((clothing) => clothing.id === active) : undefined;

    const { onError } = data;

    useEffect(() => {
        if (saving) {
            warmUp((percent) => setModel(percent < 100 ? percent : null))
                .then(() => setModel(null))
                .catch(() => setModel(null));
        }
    }, [saving]);

    useEffect(() => {
        const close = (event: KeyboardEvent) => event.key === 'Escape' && isTopLayer(root.current) && onClose();
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [onClose]);

    const update = useCallback((id: string, change: Partial<iShot> | ((shot: iShot) => Partial<iShot>)) => setShots((list) => list.map((shot) => (shot.id === id ? { ...shot, ...(typeof change === 'function' ? change(shot) : change) } : shot))), []);

    const follow = useCallback((id: string | null) => {
        activeId.current = id;
        setActive(id);
    }, []);

    /** Adds what CLIP found to the piece. Only what is empty is filled, and the name and the notes written before by the analysis are improved. */
    const merge = useCallback(
        (id: string, found: iAnalysis, first: boolean) => {
            const row = data.clothes.current().find((clothing) => clothing.id === id);
            if (!row) {
                return;
            }
            const made = written.current.get(id) ?? {};
            const category = row.category || found.category?.id || '';
            const facts = {
                category: data.categoryById.get(category)?.name,
                color: first ? (found.color ?? row.color) : row.color || found.color,
                material: row.material || found.material || '',
                tags: mergeTags(row.tags, found.tags),
            };
            const name = !row.name || row.name === PLACEHOLDER || row.name === made.name ? nameOf(facts) : undefined;
            const notes = !row.notes || row.notes === made.notes ? describePiece(facts) : null;
            written.current.set(id, { name: name ?? made.name, notes: notes ?? made.notes });
            const photos = data.clothingPhotos.current().filter((photo) => photo.clothing === id && photo.embedding).length;
            data.clothes.patch(id, {
                category,
                color: facts.color,
                embedding: first ? (found.embedding ?? row.embedding) : blend(row.embedding, found.embedding, photos),
                material: facts.material,
                name: name ?? row.name,
                notes: notes ?? row.notes,
                size: row.size || found.size || '',
                tags: facts.tags,
            });
        },
        [data],
    );

    const analyse = useCallback(
        async (id: string, image: string, photo?: string) => {
            update(id, { status: 'analyzing' });
            try {
                const found = await analyzePicture(image, data.categoryList);
                if (photo) {
                    data.clothingPhotos.patch(photo, { embedding: found.embedding ?? '' });
                }
                merge(id, found, !photo);
                update(id, (shot) => ({ found: [...shot.found, ...found.found.filter((entry) => !shot.found.some((other) => other.label === entry.label))], status: found.error ? 'failed' : 'done' }));
            } catch (error) {
                onError(error);
                update(id, { status: 'failed' });
            }
        },
        [data, merge, onError, update],
    );

    const saveLog = useCallback(
        async (picture: Blob) => {
            const { image } = await makePictures(picture);
            const log = data.logWear({ clothes: [], date: today(), photo: image, weather: weather ? weatherLine(weather, settings.fahrenheit) : '' }, false);
            setShots((list) => [{ found: [], id: log.id, kind: 'log' as const, photos: 1, status: 'plain' as const }, ...list]);
        },
        [data, settings.fahrenheit, weather],
    );

    /** One more picture of a piece */
    const addPhoto = useCallback(
        async (id: string, picture: Blob) => {
            const { image, thumbnail } = await makePictures(picture);
            const photo = data.clothingPhotos.add({ clothing: id, embedding: '', image, thumbnail });
            setShots((list) =>
                list.some((shot) => shot.id === id)
                    ? list.map((shot) => (shot.id === id ? { ...shot, photos: shot.photos + 1, status: settings.analyze ? ('queued' as const) : shot.status } : shot))
                    : [{ found: [], id, kind: 'piece' as const, photos: 1, status: settings.analyze ? ('queued' as const) : ('plain' as const) }, ...list],
            );
            if (settings.analyze) {
                chain.current = chain.current.then(() => analyse(id, image, photo.id));
            }
        },
        [analyse, data, settings.analyze],
    );

    const save = useCallback(
        async (picture: Blob, keep: boolean) => {
            if (keep && activeId.current) {
                await addPhoto(activeId.current, picture);
                return;
            }
            const { image, thumbnail } = await makePictures(picture);
            const color = (await dominantColor(image).catch(() => '')) || undefined;
            const piece = data.addClothing({ color, image, name: PLACEHOLDER, thumbnail, worn_state: data.stateList[0]?.id });
            if (keep) {
                follow(piece.id);
            }
            setShots((list) => [{ found: [], id: piece.id, kind: 'piece' as const, photos: 1, status: settings.analyze ? ('queued' as const) : ('plain' as const) }, ...list]);
            if (settings.analyze) {
                chain.current = chain.current.then(() => analyse(piece.id, image));
            }
        },
        [addPhoto, analyse, data, follow, settings.analyze],
    );

    const take = useCallback(
        (picture: Blob | null) => {
            if (!picture) {
                return Promise.resolve();
            }
            if (onShot) {
                onShot(picture);
                onClose();
                return Promise.resolve();
            }
            if (mode === 'scan' && onScan) {
                onScan(picture);
                return Promise.resolve();
            }
            queue.current = queue.current.then(async () => {
                try {
                    await (mode === 'log' ? saveLog(picture) : save(picture, mode === 'clothing'));
                } catch (error) {
                    onError(error);
                }
            });
            return queue.current;
        },
        [mode, onClose, onError, onScan, onShot, save, saveLog],
    );

    const shoot = async () => {
        navigator.vibrate?.(12);
        setFlash((count) => count + 1);
        await take(await camera.capture());
    };

    const pick = (files: FileList | null) => {
        // The scan looks at one picture
        Array.from(files ?? [])
            .slice(0, mode === 'scan' ? 1 : undefined)
            .forEach((picture) => void take(picture));
    };

    /** Closing waits for what is still being looked at, when it is about a piece that is open somewhere else */
    const finish = async () => {
        if (enrich) {
            setLeaving(true);
            await queue.current;
            await chain.current;
        }
        onClose();
    };

    const unavailable = camera.state === 'denied' || camera.state === 'missing';
    const count = shots.find((shot) => shot.id === active)?.photos ?? 0;

    return createPortal(
        <div ref={root} className='camera' role='dialog' aria-modal='true' aria-label='Camera'>
            <video ref={camera.video} className={`camera__video ${camera.mirrored ? 'camera__video--mirrored' : ''}`} playsInline muted autoPlay />
            {flash > 0 && <div key={flash} className='camera__flash' />}

            <header className='camera__top'>
                <Button className='camera__round' iconOnly aria-label='Close the camera' disabled={leaving} onClick={() => void finish()}>
                    <Icon name='close' size={22} />
                </Button>
                {model !== null && <span className='camera__pill'>Loading the model for the first time {model}%</span>}
                <Button className='camera__round' iconOnly aria-label='Next camera' disabled={camera.state !== 'ready' || camera.lenses.length < 2} onClick={() => void camera.next()}>
                    <Icon name='flip' size={22} />
                </Button>
            </header>

            {unavailable && (
                <div className='camera__fallback'>
                    <Icon name='camera' size={40} />
                    <p>{camera.state === 'denied' ? 'The camera is blocked for this page. Allow it in the settings of the browser, or use the camera app of the phone.' : 'No camera found here.'}</p>
                    <div className='camera__fallback-actions'>
                        {camera.state === 'denied' && <Button onClick={() => void camera.retry()}>Try again</Button>}
                        <Button theme='filled' onClick={() => native.current?.click()}>
                            Use the camera app
                        </Button>
                    </div>
                </div>
            )}
            {camera.state === 'starting' && <div className='camera__hint'>Starting the camera …</div>}

            {shots.length > 0 && (
                <ul className='camera__shots' aria-label='Saved pictures'>
                    {shots.map((shot) => {
                        if (shot.kind === 'log') {
                            const log = data.logs.rows.find((row) => row.id === shot.id);
                            return (
                                log && (
                                    <li key={shot.id}>
                                        <button type='button' className='camera__shot' onClick={() => onLog?.(log.id)}>
                                            <Thumb image={log.photo} name='Outfit' size='fill' />
                                            <span className='camera__shot-text'>
                                                <b>Outfit of the day</b>
                                                <small>Logged · tap to add the pieces</small>
                                            </span>
                                        </button>
                                    </li>
                                )
                            );
                        }
                        const piece = data.clothes.rows.find((clothing) => clothing.id === shot.id);
                        if (!piece) {
                            return null;
                        }
                        return (
                            <li key={shot.id}>
                                <button type='button' className={`camera__shot camera__shot--${shot.status}`} onClick={() => onEdit?.(piece)}>
                                    <Thumb image={piece.thumbnail} name={piece.name} size='fill' />
                                    <span className='camera__shot-text'>
                                        <b>{piece.name}</b>
                                        <small>{CAPTION[shot.status] || shot.found.map((entry) => entry.label).join(' · ') || 'Tap to add details'}</small>
                                        {shot.photos > 1 && <small>{shot.photos} pictures</small>}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <div className='camera__controls'>
                {mode === 'clothing' && !onShot && (target || enrich) && (
                    <div className='camera__target'>
                        <span>
                            {enrich ? 'More pictures of' : 'Pictures of'} {target?.name ?? enrich?.name}
                            {count > 0 ? ` · ${count}` : ''}
                        </span>
                        {!enrich && (
                            <button type='button' onClick={() => follow(null)}>
                                Next clothing
                            </button>
                        )}
                    </div>
                )}
                {camera.lens && camera.lenses.length > 1 && (
                    <button type='button' className='camera__lens' aria-label='Next camera' onClick={() => void camera.next()}>
                        {camera.lens.label}
                        <small>
                            {camera.position}/{camera.lenses.length}
                        </small>
                    </button>
                )}
                {modes.length > 0 && (
                    <div className='camera__modes' role='radiogroup' aria-label='Take pictures for'>
                        {modes.map((item) => (
                            <button key={item} type='button' role='radio' aria-checked={item === mode} className={`camera__mode ${item === mode ? 'is-on' : ''}`} onClick={() => onMode?.(item)}>
                                {MODE_LABEL[item]}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <footer className='camera__bar'>
                <Button className='camera__round' iconOnly aria-label='Choose from the photos' onClick={() => gallery.current?.click()}>
                    <Icon name='image' size={22} />
                </Button>
                <button type='button' className='camera__shutter' aria-label='Take a picture' disabled={camera.state !== 'ready'} onClick={() => void shoot()}>
                    <span />
                </button>
                {onShot ? (
                    <span />
                ) : (
                    <Button className='camera__done' theme='filled' disabled={(!shots.length && !enrich) || leaving} onClick={() => void finish()}>
                        {leaving ? 'Finishing …' : `Done${shots.length ? ` · ${shots.length}` : ''}`}
                    </Button>
                )}
            </footer>

            <input
                ref={gallery}
                hidden
                type='file'
                accept='image/*'
                multiple={!onShot}
                onChange={(event) => {
                    pick(event.target.files);
                    event.target.value = '';
                }}
            />
            <input
                ref={native}
                hidden
                type='file'
                accept='image/*'
                capture='environment'
                onChange={(event) => {
                    pick(event.target.files);
                    event.target.value = '';
                }}
            />
        </div>,
        document.body,
    );
};
