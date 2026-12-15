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

// 4:3 is the whole sensor of a phone, a 16:9 or square format is a crop of it, which is what looks zoomed in
const SIZE = { height: { ideal: 1440 }, width: { ideal: 1920 } };

const describe = (error: unknown): tState => {
    const name = (error as DOMException)?.name;
    return name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing';
};

const isFront = (label: string): boolean => /front|user|facetime/i.test(label);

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

const useCamera = (preferredId: string, initial: tFacing, onChoose?: (choice: iChoice) => void) => {
    const video = useRef<HTMLVideoElement>(null);
    const stream = useRef<MediaStream | null>(null);
    const current = useRef<Partial<iChoice>>({ facing: initial, id: preferredId || undefined });
    const [state, setState] = useState<tState>('starting');
    const [lenses, setLenses] = useState<iLens[]>([]);
    const [active, setActive] = useState('');
    const [mirrored, setMirrored] = useState(initial === 'user');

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
                const settings = next.getVideoTracks()[0]?.getSettings();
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

    /** The next camera of the device, around */
    const next = useCallback(async () => {
        if (lenses.length < 2) {
            return;
        }
        const target = lenses[(Math.max(0, lenses.findIndex((lens) => lens.id === active)) + 1) % lenses.length];
        const choice = { facing: target.front ? 'user' : 'environment', id: target.id } as iChoice;
        onChoose?.(choice);
        await start(choice);
    }, [active, lenses, onChoose, start]);

    const retry = useCallback(() => start(current.current), [start]);

    /** The picture as it is now, not mirrored (a shirt with text reads right) */
    const capture = useCallback(
        (): Promise<Blob | null> =>
            new Promise((resolve) => {
                const source = video.current;
                if (!source || !source.videoWidth) {
                    resolve(null);
                    return;
                }
                const canvas = document.createElement('canvas');
                canvas.width = source.videoWidth;
                canvas.height = source.videoHeight;
                canvas.getContext('2d')?.drawImage(source, 0, 0);
                canvas.toBlob(resolve, 'image/jpeg', 0.92);
            }),
        [],
    );

    const index = lenses.findIndex((lens) => lens.id === active);

    return { capture, lens: lenses[index] ?? null, lenses, mirrored, next, position: index + 1, retry, state, video };
};

export type { iChoice, tFacing };
export { useCamera };
