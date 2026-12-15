// The camera of the device in a <video>: starts by itself, flips between the cameras, and takes a still of what is shown

// React imports
import { useCallback, useEffect, useRef, useState } from 'react';

type tFacing = 'environment' | 'user';
type tState = 'denied' | 'missing' | 'ready' | 'starting';

const LONG_SIDE = 1920;

const describe = (error: unknown): tState => {
    const name = (error as DOMException)?.name;
    return name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing';
};

const useCamera = (initial: tFacing, onFacing?: (facing: tFacing) => void) => {
    const video = useRef<HTMLVideoElement>(null);
    const stream = useRef<MediaStream | null>(null);
    const [facing, setFacing] = useState<tFacing>(initial);
    const [state, setState] = useState<tState>('starting');
    const [cameras, setCameras] = useState(0);
    // Devices without a facing mode (a laptop) are flipped by going through the list of cameras
    const deviceIndex = useRef(0);
    const byDevice = useRef(false);

    const stop = useCallback(() => {
        stream.current?.getTracks().forEach((track) => track.stop());
        stream.current = null;
    }, []);

    const start = useCallback(
        async (side: tFacing, deviceId?: string) => {
            stop();
            setState('starting');
            if (!navigator.mediaDevices?.getUserMedia) {
                setState('missing');
                return;
            }
            try {
                const next = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: deviceId
                        ? { deviceId: { exact: deviceId }, height: { ideal: LONG_SIDE }, width: { ideal: LONG_SIDE } }
                        : { facingMode: { ideal: side }, height: { ideal: LONG_SIDE }, width: { ideal: LONG_SIDE } },
                });
                stream.current = next;
                if (video.current) {
                    video.current.srcObject = next;
                    await video.current.play().catch(() => undefined);
                }
                byDevice.current = !next.getVideoTracks()[0]?.getSettings().facingMode;
                // The labels and the full list are only there after the permission is given
                const devices = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput');
                setCameras(devices.length);
                const used = next.getVideoTracks()[0]?.getSettings().deviceId;
                deviceIndex.current = Math.max(0, devices.findIndex((device) => device.deviceId === used));
                setState('ready');
            } catch (error) {
                setState(describe(error));
            }
        },
        [stop],
    );

    useEffect(() => {
        void start(initial);
        // When the page comes back from the background iOS has stopped the camera
        const resume = () => {
            if (document.visibilityState === 'visible' && !stream.current?.active) {
                void start(facing);
            }
        };
        document.addEventListener('visibilitychange', resume);
        return () => {
            document.removeEventListener('visibilitychange', resume);
            stop();
        };
        // Only when it is opened, a flip starts it by itself
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const flip = useCallback(async () => {
        if (byDevice.current) {
            const devices = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput');
            if (devices.length > 1) {
                deviceIndex.current = (deviceIndex.current + 1) % devices.length;
                await start(facing, devices[deviceIndex.current].deviceId);
            }
            return;
        }
        const next = facing === 'environment' ? 'user' : 'environment';
        setFacing(next);
        onFacing?.(next);
        await start(next);
    }, [facing, onFacing, start]);

    const retry = useCallback(() => start(facing), [facing, start]);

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

    return { cameras, capture, facing, flip, mirrored: facing === 'user', retry, state, video };
};

export type { tFacing };
export { useCamera };
