// The camera of the device in a <video>: starts by itself, goes through all the cameras of the device, and takes a still of what is shown

// React imports
import { useCallback, useEffect, useRef, useState } from 'react';

type tFacing = 'environment' | 'user';
type tState = 'denied' | 'missing' | 'ready' | 'starting';

interface iLens {
    front: boolean;
    id: string;
    label: string;
}

interface iChoice {
    facing: tFacing;
    id: string;
}

/** The lens each side of the device was last used with */
interface iSaved {
    back: string;
    front: string;
}

// 4:3 is the whole sensor of a phone, a 16:9 or square format is a crop of it, which is what looks zoomed in
const SIZE = { height: { ideal: 1440 }, width: { ideal: 1920 } };
const DIGITAL_MAX = 5;

const describe = (error: unknown): tState => {
    const name = (error as DOMException)?.name;
    return name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing';
};

const isFront = (label: string): boolean => /front|user|facetime|desk view/i.test(label);

/** The usual back camera first, then wider and longer ones, the front camera last */
const rank = (lens: iLens): number => {
    if (lens.front) {
        return 5;
    }
    if (/ultra/i.test(lens.label)) {
        return 1;
    }
    if (/tele/i.test(lens.label)) {
        return 2;
    }
    if (/dual|triple/i.test(lens.label)) {
        return 3;
    }
    return 0;
};

const lensesOf = (devices: MediaDeviceInfo[]): iLens[] =>
    devices
        .filter((device) => device.kind === 'videoinput')
        .map((device, index) => ({
            front: isFront(device.label),
            id: device.deviceId,
            // Without the permission there are no names
            label: device.label.replace(/\s*camera$/i, '').replace(/^back\s*/i, 'Back · ').replace(/^front\s*/i, 'Front · ').replace(/ · $/, '') || `Camera ${index + 1}`,
        }))
        .sort((a, b) => rank(a) - rank(b));

const useCamera = (preferredId: string, initial: tFacing, saved: iSaved, onChoose?: (choice: iChoice) => void) => {
    const video = useRef<HTMLVideoElement>(null);
    const stream = useRef<MediaStream | null>(null);
    const current = useRef<Partial<iChoice>>({ facing: initial, id: preferredId || undefined });
    const remembered = useRef(saved);
    remembered.current = saved;
    const [state, setState] = useState<tState>('starting');
    const [lenses, setLenses] = useState<iLens[]>([]);
    const [active, setActive] = useState('');
    const [mirrored, setMirrored] = useState(initial === 'user');
    const [zoom, setZoomLevel] = useState(1);
    const range = useRef({ hardware: false, max: DIGITAL_MAX, min: 1 });
    const zoomRef = useRef(1);
    zoomRef.current = zoom;

    const stop = useCallback(() => {
        stream.current?.getTracks().forEach((track) => track.stop());
        stream.current = null;
    }, []);

    const open = useCallback(async (target: Partial<iChoice>): Promise<MediaStream> => {
        const facing = target.facing ?? 'environment';
        if (target.id) {
            try {
                return await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...SIZE, deviceId: { exact: target.id } } });
            } catch (error) {
                // The camera is gone (the id of a saved one): the facing is the next best thing
                if ((error as DOMException)?.name !== 'OverconstrainedError' && (error as DOMException)?.name !== 'NotFoundError') {
                    throw error;
                }
            }
        }
        return navigator.mediaDevices.getUserMedia({ audio: false, video: { ...SIZE, facingMode: { ideal: facing } } });
    }, []);

    const start = useCallback(
        async (target: Partial<iChoice>) => {
            stop();
            setState('starting');
            if (!navigator.mediaDevices?.getUserMedia) {
                setState('missing');
                return;
            }
            try {
                const next = await open(target);
                stream.current = next;
                if (video.current) {
                    video.current.srcObject = next;
                    await video.current.play().catch(() => undefined);
                }
                // The names and the full list are only there after the permission is given
                const list = lensesOf(await navigator.mediaDevices.enumerateDevices());
                const track = next.getVideoTracks()[0];
                const settings = track?.getSettings();
                // Hardware zoom (Android): the range of the lens. iOS Safari has none, the picture is zoomed in the page then.
                const capability = (track?.getCapabilities?.() as { zoom?: { max: number; min: number } } | undefined)?.zoom;
                range.current = capability ? { hardware: true, max: Math.min(capability.max, 10), min: capability.min } : { hardware: false, max: DIGITAL_MAX, min: 1 };
                setZoomLevel(Math.min(range.current.max, Math.max(range.current.min, 1)));
                const used = list.find((lens) => lens.id === settings?.deviceId);
                const front = settings?.facingMode ? settings.facingMode === 'user' : Boolean(used?.front);
                current.current = { facing: front ? 'user' : 'environment', id: settings?.deviceId };
                setLenses(list);
                setActive(settings?.deviceId ?? '');
                setMirrored(front);
                setState('ready');
            } catch (error) {
                setState(describe(error));
            }
        },
        [open, stop],
    );

    useEffect(() => {
        void start(current.current);
        // When the page comes back from the background iOS has stopped the camera
        const resume = () => {
            if (document.visibilityState === 'visible' && !stream.current?.active) {
                void start(current.current);
            }
        };
        document.addEventListener('visibilitychange', resume);
        return () => {
            document.removeEventListener('visibilitychange', resume);
            stop();
        };
        // Only when it is opened, switching starts it by itself
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const choose = useCallback(
        async (facing: tFacing, lens?: iLens) => {
            onChoose?.({ facing, id: lens?.id ?? '' });
            await start({ facing, id: lens?.id });
        },
        [onChoose, start],
    );

    /** The other side of the device: the front cameras when it is on a back one, and the other way round. Each side comes back to the lens it had. */
    const flip = useCallback(async () => {
        const facing: tFacing = current.current.facing === 'user' ? 'environment' : 'user';
        const group = lenses.filter((lens) => lens.front === (facing === 'user'));
        const remember = facing === 'user' ? remembered.current.front : remembered.current.back;
        await choose(facing, group.find((lens) => lens.id === remember) ?? group[0]);
    }, [choose, lenses]);

    /** The next lens on the same side (the wide, the ultra wide, the tele of the back cameras), around */
    const next = useCallback(async () => {
        const facing = current.current.facing ?? 'environment';
        const group = lenses.filter((lens) => lens.front === (facing === 'user'));
        if (group.length > 1) {
            await choose(facing, group[(Math.max(0, group.findIndex((lens) => lens.id === active)) + 1) % group.length]);
        }
    }, [active, choose, lenses]);

    const retry = useCallback(() => start(current.current), [start]);

    /** The zoom: the lens does it when it can (Android), otherwise the picture is cropped to the middle */
    const setZoom = useCallback((value: number) => {
        const { max, min } = range.current;
        const next = Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
        setZoomLevel(next);
        if (range.current.hardware) {
            void stream.current
                ?.getVideoTracks()[0]
                ?.applyConstraints({ advanced: [{ zoom: next } as MediaTrackConstraintSet] })
                .catch(() => undefined);
        }
    }, []);

    const resetZoom = useCallback(() => setZoom(1), [setZoom]);

    /** The picture as it is now, not mirrored (a shirt with text reads right). A zoom the lens does not do is cropped here. */
    const capture = useCallback(
        (): Promise<Blob | null> =>
            new Promise((resolve) => {
                const source = video.current;
                if (!source || !source.videoWidth) {
                    resolve(null);
                    return;
                }
                const factor = range.current.hardware ? 1 : Math.max(1, zoomRef.current);
                const width = Math.round(source.videoWidth / factor);
                const height = Math.round(source.videoHeight / factor);
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                canvas.getContext('2d')?.drawImage(source, Math.round((source.videoWidth - width) / 2), Math.round((source.videoHeight - height) / 2), width, height, 0, 0, width, height);
                canvas.toBlob(resolve, 'image/jpeg', 0.92);
            }),
        [],
    );

    const lens = lenses.find((item) => item.id === active) ?? null;
    const group = lenses.filter((item) => item.front === mirrored);

    return { capture, flip, lens, lenses: group, mirrored, next, position: group.findIndex((item) => item.id === active) + 1, resetZoom, retry, setZoom, state, video, zoom, scaled: !range.current.hardware && zoom !== 1 };
};

export type { iChoice, iSaved, tFacing };
export { useCamera };
