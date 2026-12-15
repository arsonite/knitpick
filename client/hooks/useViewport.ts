// On iOS the keyboard shrinks the visual viewport but not the layout one: what is fixed to the bottom (a sheet) stays under the keyboard
// and the page is scrolled away from the field. --vv-height and --vv-top follow the visual viewport while the keyboard is up (the page
// and the sheets are as high as what is visible), and the focused field is centred by scrolling the container that holds it: not with
// scrollIntoView, which scrolls the window as well and fights with what iOS does itself.

// React imports
import { useEffect } from 'react';

const FIELDS = 'input, textarea, select, [contenteditable="true"]';
const NO_KEYBOARD = '[type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"]';

const scrollerOf = (field: HTMLElement): HTMLElement | null => {
    let node = field.parentElement;
    while (node && node !== document.body) {
        if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 1) {
            return node;
        }
        node = node.parentElement;
    }
    return null;
};

export const useViewport = () => {
    useEffect(() => {
        const viewport = window.visualViewport;
        const root = document.documentElement;
        const timers: number[] = [];

        // Only while the keyboard is up: otherwise the plain full height is right, and the visual viewport of a home screen app can be short
        const sync = () => {
            const height = viewport?.height ?? window.innerHeight;
            const up = Boolean(viewport) && window.innerHeight - height > 120;
            root.classList.toggle('keyboard', up);
            if (viewport && up) {
                root.style.setProperty('--vv-height', `${height}px`);
                root.style.setProperty('--vv-top', `${viewport.offsetTop}px`);
            } else {
                root.style.removeProperty('--vv-height');
                root.style.removeProperty('--vv-top');
            }
        };

        const reveal = () => {
            const field = document.activeElement;
            if (!(field instanceof HTMLElement) || !field.matches(FIELDS) || field.matches(NO_KEYBOARD)) {
                return;
            }
            const holder = scrollerOf(field);
            if (!holder) {
                return;
            }
            const top = viewport?.offsetTop ?? 0;
            const bottom = top + (viewport?.height ?? window.innerHeight);
            const box = holder.getBoundingClientRect();
            const middle = (Math.max(box.top, top) + Math.min(box.bottom, bottom)) / 2;
            const rect = field.getBoundingClientRect();
            const delta = rect.top + rect.height / 2 - middle;
            if (Math.abs(delta) > 6) {
                holder.scrollTo({ behavior: 'auto', top: holder.scrollTop + delta });
            }
        };

        const clear = () => {
            timers.forEach((timer) => window.clearTimeout(timer));
            timers.length = 0;
        };

        // The keyboard takes a moment to come up, and the viewport changes while it does: the field is centred again as it settles
        const later = () => {
            clear();
            [60, 220, 450, 800].forEach((delay) => timers.push(window.setTimeout(reveal, delay)));
        };

        const focused = (event: FocusEvent) => {
            if (event.target instanceof HTMLElement && event.target.matches(FIELDS)) {
                later();
            }
        };

        const resized = () => {
            sync();
            later();
        };

        sync();
        viewport?.addEventListener('resize', resized);
        viewport?.addEventListener('scroll', sync);
        document.addEventListener('focusin', focused);
        return () => {
            clear();
            viewport?.removeEventListener('resize', resized);
            viewport?.removeEventListener('scroll', sync);
            document.removeEventListener('focusin', focused);
        };
    }, []);
};
