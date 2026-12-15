// Pinching on the picture of the camera zooms, a double tap goes back to no zoom. The handlers are for the element that covers the picture.

// React imports
import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';

const DOUBLE_TAP = 300;
const TAP_MOVE = 12;

const usePinchZoom = (zoom: number, setZoom: (value: number) => void, reset: () => void) => {
    const surface = useRef<HTMLDivElement>(null);
    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const pinch = useRef<{ distance: number; zoom: number } | null>(null);
    const lastTap = useRef(0);
    const start = useRef({ x: 0, y: 0 });
    const moved = useRef(false);
    const latest = useRef(zoom);
    latest.current = zoom;

    // Safari zooms the page with its own gesture, the picture is what is zoomed here
    useEffect(() => {
        const element = surface.current;
        const stop = (event: Event) => event.preventDefault();
        element?.addEventListener('gesturestart', stop);
        element?.addEventListener('gesturechange', stop);
        return () => {
            element?.removeEventListener('gesturestart', stop);
            element?.removeEventListener('gesturechange', stop);
        };
    }, []);

    const distance = () => {
        const [first, second] = [...pointers.current.values()];
        return Math.hypot(first.x - second.x, first.y - second.y);
    };

    const onPointerDown = useCallback((event: PointerEvent) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.current.size === 1) {
            start.current = { x: event.clientX, y: event.clientY };
            moved.current = false;
        } else if (pointers.current.size === 2) {
            pinch.current = { distance: distance(), zoom: latest.current };
            moved.current = true;
        }
    }, []);

    const onPointerMove = useCallback(
        (event: PointerEvent) => {
            if (!pointers.current.has(event.pointerId)) {
                return;
            }
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size === 1 && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > TAP_MOVE) {
                moved.current = true;
            }
            if (pointers.current.size === 2 && pinch.current && pinch.current.distance > 0) {
                setZoom((pinch.current.zoom * distance()) / pinch.current.distance);
            }
        },
        [setZoom],
    );

    const onPointerUp = useCallback(
        (event: PointerEvent) => {
            const known = pointers.current.delete(event.pointerId);
            if (pointers.current.size < 2) {
                pinch.current = null;
            }
            if (!known || event.type === 'pointercancel' || moved.current || pointers.current.size) {
                return;
            }
            const now = Date.now();
            if (now - lastTap.current < DOUBLE_TAP) {
                lastTap.current = 0;
                reset();
            } else {
                lastTap.current = now;
            }
        },
        [reset],
    );

    return { onPointerCancel: onPointerUp, onPointerDown, onPointerMove, onPointerUp, ref: surface };
};

export { usePinchZoom };
