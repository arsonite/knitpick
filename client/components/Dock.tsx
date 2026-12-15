// The navigation: a floating bar at the bottom, in reach of the thumb. The camera is the one big button in the middle, "More"
// unfolds the rest of the app upwards.

// React imports
import { useEffect, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';
import type { tIconName } from '@/components/Icon';
import { SyncStatus } from '@/ui/SyncStatus';

type tView = 'log' | 'outfits' | 'scan' | 'stats' | 'today' | 'wardrobe';
type tTarget = tView | 'settings';

interface iItem {
    icon: tIconName;
    id: tTarget;
    label: string;
}

interface iDockProps {
    /** The page that is open */
    current: tTarget;
    sync: { status: 'idle' | 'offline' | 'syncing'; unsavedCount: number };
    onCamera: () => void;
    onGo: (target: tTarget) => void;
}

const MAIN: { left: iItem[]; right: iItem[] } = {
    left: [
        { icon: 'sun', id: 'today', label: 'Today' },
        { icon: 'shirt', id: 'wardrobe', label: 'Wardrobe' },
    ],
    right: [{ icon: 'layers', id: 'outfits', label: 'Outfits' }],
};

const MORE: iItem[] = [
    { icon: 'calendar', id: 'log', label: 'Log' },
    { icon: 'stats', id: 'stats', label: 'Stats' },
    { icon: 'scan', id: 'scan', label: 'Scan' },
    { icon: 'settings', id: 'settings', label: 'Settings' },
];

export const Dock = ({ current, onCamera, onGo, sync }: iDockProps) => {
    const [open, setOpen] = useState(false);
    const inMore = MORE.some((item) => item.id === current);

    useEffect(() => {
        if (!open) {
            return;
        }
        const close = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [open]);

    const go = (target: tTarget) => {
        setOpen(false);
        onGo(target);
    };

    const button = (item: iItem) => (
        <button key={item.id} type='button' className={`dock__item ${current === item.id ? 'is-on' : ''}`} aria-current={current === item.id ? 'page' : undefined} onClick={() => go(item.id)}>
            <Icon name={item.icon} size={24} />
            <span>{item.label}</span>
        </button>
    );

    return (
        <>
            {open && <div className='dock__scrim' onPointerDown={() => setOpen(false)} />}
            <nav className={`dock ${open ? 'is-open' : ''}`} aria-label='Main'>
                <div className='dock__panel' inert={!open}>
                    <div className='dock__grid'>{MORE.map(button)}</div>
                    <SyncStatus status={sync.status} unsavedCount={sync.unsavedCount} />
                </div>
                <div className='dock__bar'>
                    {MAIN.left.map(button)}
                    <button
                        type='button'
                        className='dock__camera'
                        aria-label='Camera'
                        onClick={() => {
                            setOpen(false);
                            onCamera();
                        }}
                    >
                        <Icon name='camera' size={28} />
                    </button>
                    {MAIN.right.map(button)}
                    <button type='button' className={`dock__item ${open || inMore ? 'is-on' : ''}`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
                        <Icon name={open ? 'close' : 'more'} size={24} />
                        <span>More</span>
                    </button>
                </div>
            </nav>
        </>
    );
};

export type { tTarget, tView };
