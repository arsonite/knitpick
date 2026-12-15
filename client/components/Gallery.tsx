// The pictures of a piece full screen: swiped through one by one, the main one (its small version is what the lists show) is changed here

// React imports
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Components
import { Icon } from '@/components/Icon';
import { Button } from '@/ui/Button';
import { isTopLayer } from '@/ui/Sheet';

// Utility
import { fileUrl } from '@/tools/files';

interface iPicture {
    /** Empty for the main picture of the piece */
    id: string;
    image: string;
}

interface iGalleryProps {
    /** Hides the actions that change the pictures */
    locked?: boolean;
    name: string;
    onClose: () => void;
    onCrop: (picture: iPicture) => void;
    onMakeMain: (picture: iPicture) => void;
    onRemove: (picture: iPicture) => void;
    pictures: iPicture[];
    start?: number;
}

export const Gallery = ({ locked, name, onClose, onCrop, onMakeMain, onRemove, pictures, start = 0 }: iGalleryProps) => {
    const root = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(Math.min(start, Math.max(0, pictures.length - 1)));
    const picture = pictures[Math.min(index, pictures.length - 1)];

    // The picture that was tapped is the first one in view
    useLayoutEffect(() => {
        if (track.current) {
            track.current.scrollLeft = index * track.current.clientWidth;
        }
        // Only when it is opened
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isTopLayer(root.current)) {
                onClose();
            }
        };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [onClose]);

    // The last one was removed: there is nothing to show
    useEffect(() => {
        if (!pictures.length) {
            onClose();
        }
    }, [onClose, pictures.length]);

    const go = (to: number) => track.current?.scrollTo({ behavior: 'smooth', left: to * track.current.clientWidth });

    if (!picture) {
        return null;
    }

    return createPortal(
        <div ref={root} className='gallery' role='dialog' aria-modal='true' aria-label={`Pictures of ${name}`}>
            <header className='gallery__top'>
                <Button className='camera__round' iconOnly aria-label='Close' onClick={onClose}>
                    <Icon name='close' size={22} />
                </Button>
                <span className='camera__pill'>
                    {Math.min(index, pictures.length - 1) + 1} / {pictures.length}
                    {picture.id === '' && pictures.length > 1 ? ' · main' : ''}
                </span>
                <span className='gallery__space' />
            </header>

            <div
                ref={track}
                className='gallery__track'
                onScroll={(event) => {
                    const width = event.currentTarget.clientWidth;
                    if (width) {
                        setIndex(Math.round(event.currentTarget.scrollLeft / width));
                    }
                }}
            >
                {pictures.map((item) => (
                    <div key={item.id || 'main'} className='gallery__page'>
                        <img src={fileUrl(item.image)} alt={name} decoding='async' />
                    </div>
                ))}
            </div>

            {pictures.length > 1 && (
                <>
                    <button type='button' className='gallery__arrow gallery__arrow--left' aria-label='Previous picture' disabled={index === 0} onClick={() => go(index - 1)}>
                        <Icon name='chevron-left' size={26} />
                    </button>
                    <button type='button' className='gallery__arrow gallery__arrow--right' aria-label='Next picture' disabled={index >= pictures.length - 1} onClick={() => go(index + 1)}>
                        <Icon name='chevron-right' size={26} />
                    </button>
                </>
            )}

            {!locked && (
                <footer className='gallery__bar'>
                    <Button
                        disabled={picture.id === ''}
                        icon={<Icon name='image' />}
                        onClick={() => {
                            onMakeMain(picture);
                            go(0);
                        }}
                    >
                        {picture.id === '' ? 'Main picture' : 'Make main'}
                    </Button>
                    <Button icon={<Icon name='scan' />} onClick={() => onCrop(picture)}>
                        Crop
                    </Button>
                    {picture.id !== '' && (
                        <Button theme='danger' icon={<Icon name='trash' />} onClick={() => onRemove(picture)}>
                            Remove
                        </Button>
                    )}
                </footer>
            )}
        </div>,
        document.body,
    );
};

export type { iPicture };
