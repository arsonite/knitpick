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
import { analyzePicture, mergeTags } from '@/tools/analyze';
import type { iAnalysis } from '@/tools/analyze';
import { warmUp } from '@/tools/clip';
import { dominantColor } from '@/tools/color';
import { today } from '@/tools/dates';
import { makePictures } from '@/tools/files';
import { weatherLine } from '@/tools/weather';

// Types
import type { iClothing } from '@/types';

interface iCameraSheetProps {
    data: tKnitpick;
    settings: iSettings;
    /** What the pictures are for, the piece when there is none */
    mode?: tCameraMode;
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

const MODE_LABEL: Record<tCameraMode, string> = { log: 'Outfit', piece: 'Piece', scan: 'Scan' };

export const CameraSheet = ({ data, mode = 'piece', onChoose, onClose, onEdit, onLog, onMode, onScan, onShot, settings }: iCameraSheetProps) => {
    const camera = useCamera(settings.cameraId, settings.cameraFacing, onChoose);
    const { weather } = useWeather(settings.place);
    const root = useRef<HTMLDivElement>(null);
    const gallery = useRef<HTMLInputElement>(null);
    const native = useRef<HTMLInputElement>(null);
    // The analyses go one after the other: two at once would only slow each other down on a phone
    const chain = useRef<Promise<void>>(Promise.resolve());
    const [shots, setShots] = useState<iShot[]>([]);
    const [flash, setFlash] = useState(0);
    const [model, setModel] = useState<number | null>(null);
    const saving = !onShot && settings.analyze && mode !== 'log';
    const modes: tCameraMode[] = onShot ? [] : ['piece', 'log', 'scan'];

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

    const update = useCallback((id: string, change: Partial<iShot>) => setShots((list) => list.map((shot) => (shot.id === id ? { ...shot, ...change } : shot))), []);

    /** Fills in what CLIP found, but only what was not filled in by hand in the meantime */
    const analyse = useCallback(
        async (id: string, image: string) => {
            update(id, { status: 'analyzing' });
            try {
                const found = await analyzePicture(image, data.categoryList);
                const row = data.clothes.current().find((clothing) => clothing.id === id);
                if (row) {
                    data.clothes.patch(id, {
                        category: row.category || found.category?.id || row.category,
                        color: found.color ?? row.color,
                        embedding: found.embedding ?? row.embedding,
                        material: row.material || found.material || row.material,
                        name: row.name === PLACEHOLDER && found.category ? found.category.name : row.name,
                        tags: mergeTags(row.tags, found.tags),
                    });
                }
                update(id, { found: found.found, status: found.error ? 'failed' : 'done' });
            } catch (error) {
                onError(error);
                update(id, { status: 'failed' });
            }
        },
        [data, onError, update],
    );

    const saveLog = useCallback(
        async (picture: Blob) => {
            const { image } = await makePictures(picture);
            const log = data.logWear({ clothes: [], date: today(), photo: image, weather: weather ? weatherLine(weather, settings.fahrenheit) : '' }, false);
            setShots((list) => [{ found: [], id: log.id, kind: 'log' as const, status: 'plain' as const }, ...list]);
        },
        [data, settings.fahrenheit, weather],
    );

    const save = useCallback(
        async (picture: Blob) => {
            const { image, thumbnail } = await makePictures(picture);
            const color = (await dominantColor(image).catch(() => '')) || undefined;
            const piece = data.addClothing({ color, image, name: PLACEHOLDER, thumbnail, worn_state: data.stateList[0]?.id });
            setShots((list) => [{ found: [], id: piece.id, kind: 'piece' as const, status: settings.analyze ? ('queued' as const) : ('plain' as const) }, ...list]);
            if (settings.analyze) {
                chain.current = chain.current.then(() => analyse(piece.id, image));
            }
        },
        [analyse, data, settings.analyze],
    );

    const take = useCallback(
        async (picture: Blob | null) => {
            if (!picture) {
                return;
            }
            if (onShot) {
                onShot(picture);
                onClose();
                return;
            }
            if (mode === 'scan' && onScan) {
                onScan(picture);
                return;
            }
            try {
                await (mode === 'log' ? saveLog(picture) : save(picture));
            } catch (error) {
                onError(error);
            }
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

    const unavailable = camera.state === 'denied' || camera.state === 'missing';

    return createPortal(
        <div ref={root} className='camera' role='dialog' aria-modal='true' aria-label='Camera'>
            <video ref={camera.video} className={`camera__video ${camera.mirrored ? 'camera__video--mirrored' : ''}`} playsInline muted autoPlay />
            {flash > 0 && <div key={flash} className='camera__flash' />}

            <header className='camera__top'>
                <Button className='camera__round' iconOnly aria-label='Close the camera' onClick={onClose}>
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
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <div className='camera__controls'>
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
                    <Button className='camera__done' theme='filled' disabled={!shots.length} onClick={onClose}>
                        Done{shots.length ? ` · ${shots.length}` : ''}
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
