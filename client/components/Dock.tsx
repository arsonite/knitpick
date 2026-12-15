// The navigation: a floating bar at the bottom, in reach of the thumb. The camera is the one big button in the middle, "More"
// unfolds the rest of the app upwards.

// React imports
import { useEffect, useRef, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';
import type { tIconName } from '@/components/Icon';
import { SyncStatus } from '@/ui/SyncStatus';

type tView = 'laundry' | 'log' | 'outfits' | 'scan' | 'stats' | 'today' | 'wardrobe';
type tTarget = tView | 'settings';

interface iItem {
    icon: tIconName;
    id: tTarget;
    label: string;
}

type tCameraMode = 'clothing' | 'log' | 'pieces' | 'scan';

interface iDockProps {
    /** The page that is open */
    current: tTarget;
    sync: { status: 'idle' | 'offline' | 'syncing'; unsavedCount: number };
    onCamera: (mode?: tCameraMode) => void;
    onGo: (target: tTarget) => void;
}

/** What the camera takes a picture for, chosen by holding its button */
const MODES: { description: string; icon: tIconName; id: tCameraMode; label: string }[] = [
    { description: 'One piece, as many pictures of it as you like', icon: 'plus', id: 'clothing', label: 'New clothing' },
    { description: 'Every picture is a new piece', icon: 'layers', id: 'pieces', label: 'Pieces' },
    { description: 'Photo of what you wear today', icon: 'sun', id: 'log', label: 'Outfit of the day' },
    { description: 'See what you own that fits', icon: 'scan', id: 'scan', label: 'Scan a piece in a shop' },
];

const HOLD = 420; // ms until a press is a hold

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
    { icon: 'wash', id: 'laundry', label: 'Laundry' },
    { icon: 'settings', id: 'settings', label: 'Settings' },
];

export const Dock = ({ current, onCamera, onGo, sync }: iDockProps) => {
    const [open, setOpen] = useState(false);
    const [modes, setModes] = useState(false);
    const hold = useRef<number>(0);
    const held = useRef(false);
    const inMore = MORE.some((item) => item.id === current);

    useEffect(() => {
        if (!open && !modes) {
            return;
        }
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
                setModes(false);
            }
        };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [modes, open]);

    const go = (target: tTarget) => {
        setOpen(false);
        onGo(target);
    };

    const press = () => {
        held.current = false;
        window.clearTimeout(hold.current);
        hold.current = window.setTimeout(() => {
            held.current = true;
            navigator.vibrate?.(18);
            setOpen(false);
            setModes(true);
        }, HOLD);
    };

    const release = () => window.clearTimeout(hold.current);

    const shoot = (mode: tCameraMode) => {
        setModes(false);
        onCamera(mode);
    };

    const button = (item: iItem) => (
        <button key={item.id} type='button' className={`dock__item ${current === item.id ? 'is-on' : ''}`} aria-current={current === item.id ? 'page' : undefined} onClick={() => go(item.id)}>
            <Icon name={item.icon} size={24} />
            <span>{item.label}</span>
        </button>
    );

    return (
        <>
            {(open || modes) && (
                <div
                    className='dock__scrim'
                    onPointerDown={() => {
                        setOpen(false);
                        setModes(false);
                    }}
                />
            )}
            <nav className={`dock ${open ? 'is-open' : ''} ${modes ? 'is-modes' : ''}`} aria-label='Main'>
                <div className='dock__panel' inert={!open}>
                    <div className='dock__grid'>{MORE.map(button)}</div>
                    <SyncStatus status={sync.status} unsavedCount={sync.unsavedCount} />
                </div>
                <div className='dock__modes' role='menu' aria-label='Take a picture for' inert={!modes}>
                    {MODES.map((mode) => (
                        <button key={mode.id} type='button' role='menuitem' className='dock__mode' onClick={() => shoot(mode.id)}>
                            <Icon name={mode.icon} size={22} />
                            <span>
                                <b>{mode.label}</b>
                                <small>{mode.description}</small>
                            </span>
                        </button>
                    ))}
                </div>
                <div className='dock__bar'>
                    {MAIN.left.map(button)}
                    <button
                        type='button'
                        className='dock__camera'
                        aria-label='Camera, hold for more'
                        aria-haspopup='menu'
                        onContextMenu={(event) => event.preventDefault()}
                        onPointerCancel={release}
                        onPointerDown={press}
                        onPointerLeave={release}
                        onPointerUp={release}
                        onClick={() => {
                            // The release that ends a hold is not a tap
                            if (held.current) {
                                held.current = false;
                                return;
                            }
                            setOpen(false);
                            setModes(false);
                            onCamera();
                        }}
                    >
                        <Icon name='camera' size={28} />
                    </button>
                    {MAIN.right.map(button)}
                    <button
                        type='button'
                        className={`dock__item ${open || inMore ? 'is-on' : ''}`}
                        aria-expanded={open}
                        onClick={() => {
                            setModes(false);
                            setOpen((value) => !value);
                        }}
                    >
                        <Icon name={open ? 'close' : 'more'} size={24} />
                        <span>More</span>
                    </button>
                </div>
            </nav>
        </>
    );
};

export type { tCameraMode, tTarget, tView };
