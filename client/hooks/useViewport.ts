// On iOS the keyboard shrinks the visual viewport but not the layout one: what is fixed to the bottom (a sheet) stays under the keyboard
// and the page is scrolled away from the field. --vv-height and --vv-top follow the visual viewport, and a focused field is brought
// into view once the keyboard is up.

// React imports
import { useEffect } from 'react';

const FIELDS = 'input, textarea, select, [contenteditable="true"]';

export const useViewport = () => {
    useEffect(() => {
        const viewport = window.visualViewport;
        const root = document.documentElement;
        let timer = 0;

        // Only while the keyboard is up: otherwise the plain full height is right, and the visual viewport of a home screen app can be short
        const sync = () => {
            const height = viewport?.height ?? window.innerHeight;
            if (viewport && window.innerHeight - height > 120) {
                root.style.setProperty('--vv-height', `${height}px`);
                root.style.setProperty('--vv-top', `${viewport.offsetTop}px`);
            } else {
                root.style.removeProperty('--vv-height');
                root.style.removeProperty('--vv-top');
            }
        };

        const reveal = () => {
            const field = document.activeElement;
            if (field instanceof HTMLElement && field.matches(FIELDS) && !field.matches('[type="checkbox"], [type="radio"], [type="range"], [type="color"]')) {
                field.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        };

        // The keyboard takes a moment to come up, and the viewport changes while it does
        const focused = (event: FocusEvent) => {
            if (event.target instanceof HTMLElement && event.target.matches(FIELDS)) {
                window.clearTimeout(timer);
                timer = window.setTimeout(reveal, 350);
            }
        };

        sync();
        viewport?.addEventListener('resize', sync);
        viewport?.addEventListener('scroll', sync);
        viewport?.addEventListener('resize', reveal);
        document.addEventListener('focusin', focused);
        return () => {
            window.clearTimeout(timer);
            viewport?.removeEventListener('resize', sync);
            viewport?.removeEventListener('scroll', sync);
            viewport?.removeEventListener('resize', reveal);
            document.removeEventListener('focusin', focused);
        };
    }, []);
};
