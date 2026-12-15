// A bottom sheet: it rises from the thumb, closes by a tap beside it, Escape or by pulling it down. On a wide screen it is a dialog.

// React imports
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Components
import { Icon } from '@/components/Icon';
import { Button } from '@/ui/Button';

interface iSheetProps {
    children: ReactNode;
    footer?: ReactNode;
    /** Covers the whole screen (the editor), otherwise it is as high as its content */
    full?: boolean;
    title?: string;
    onClose: () => void;
}

const CLOSE_DISTANCE = 110;

/** Escape only closes the layer that is on top: sheets and the camera lie over each other in the order they were opened */
export const isTopLayer = (element: Element | null): boolean => {
    const layers = document.querySelectorAll('.sheet-layer, .camera');
    return layers[layers.length - 1] === element;
};

export const Sheet = ({ children, footer, full, onClose, title }: iSheetProps) => {
    const layer = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const start = useRef<number | null>(null);

    useEffect(() => {
        const close = (event: KeyboardEvent) => event.key === 'Escape' && isTopLayer(layer.current) && onClose();
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [onClose]);

    const move = (event: PointerEvent) => {
        if (start.current !== null && panel.current) {
            panel.current.style.transform = `translateY(${Math.max(0, event.clientY - start.current)}px)`;
        }
    };
    const release = (event: PointerEvent) => {
        if (start.current === null || !panel.current) {
            return;
        }
        const distance = event.clientY - start.current;
        start.current = null;
        panel.current.style.transition = '';
        panel.current.style.transform = '';
        if (distance > CLOSE_DISTANCE) {
            onClose();
        }
    };

    return createPortal(
        <div ref={layer} className='sheet-layer' onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
            <div ref={panel} className={`sheet ${full ? 'sheet--full' : ''}`} role='dialog' aria-modal='true' aria-label={title}>
                <div
                    className='sheet__grip'
                    onPointerDown={(event) => {
                        start.current = event.clientY;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        if (panel.current) {
                            panel.current.style.transition = 'none';
                        }
                    }}
                    onPointerMove={move}
                    onPointerUp={release}
                    onPointerCancel={release}
                >
                    <span />
                </div>
                {title && (
                    <header className='sheet__head'>
                        <h2>{title}</h2>
                        <Button variant='borderless' iconOnly aria-label='Close' onClick={onClose}>
                            <Icon name='close' size={20} />
                        </Button>
                    </header>
                )}
                <div className='sheet__body'>{children}</div>
                {footer && <footer className='sheet__foot'>{footer}</footer>}
            </div>
        </div>,
        document.body,
    );
};

interface iConfirmOptions {
    cancelText?: string;
    confirmText?: string;
    message: string;
    title: string;
    variant?: 'danger' | 'default';
}

type tConfirm = (options: iConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<tConfirm>(() => Promise.resolve(false));

/** `await confirm({ title, message })`, resolves true when the user agrees */
export const useConfirm = (): tConfirm => useContext(ConfirmContext);

export const ConfirmProvider = ({ children }: { children: ReactNode }) => {
    const [pending, setPending] = useState<{ options: iConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

    const confirm = useCallback<tConfirm>((options) => new Promise((resolve) => setPending({ options, resolve })), []);
    const answer = (ok: boolean) => {
        pending?.resolve(ok);
        setPending(null);
    };

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {pending && (
                <Sheet
                    title={pending.options.title}
                    onClose={() => answer(false)}
                    footer={
                        <>
                            <Button size='fill' onClick={() => answer(false)}>
                                {pending.options.cancelText ?? 'Cancel'}
                            </Button>
                            <Button size='fill' theme={pending.options.variant === 'danger' ? 'danger' : 'filled'} onClick={() => answer(true)}>
                                {pending.options.confirmText ?? 'OK'}
                            </Button>
                        </>
                    }
                >
                    <p className='sheet__text'>{pending.options.message}</p>
                </Sheet>
            )}
        </ConfirmContext.Provider>
    );
};
