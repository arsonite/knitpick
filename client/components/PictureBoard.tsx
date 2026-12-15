/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// The pictures of a piece: the main one big, the actions on it and the other pictures as tiles under it

// Components
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/Thumb';

// Utility
import { fileUrl } from '@/tools/files';

interface iPictureBoardProps {
    busy?: boolean;
    /** The other pictures of the piece, smallest versions */
    extra?: { id: string; thumbnail: string }[];
    /** The main picture: a path of the server or a data URL, empty if there is none */
    image?: string;
    name?: string;
    /** Shown when the piece can take more pictures */
    onAdd?: () => void;
    onCamera?: () => void;
    onCrop: () => void;
    onPhotos: () => void;
    onRemove: () => void;
    onRemoveExtra?: (id: string) => void;
    /** 0 is the main picture */
    onView?: (index: number) => void;
}

export const PictureBoard = ({ busy, extra = [], image, name, onAdd, onCamera, onCrop, onPhotos, onRemove, onRemoveExtra, onView }: iPictureBoardProps) => (
    <div className='board'>
        {image ? (
            <div className='board__main'>
                <button type='button' className='picture-button board__open' aria-label='View the pictures' disabled={!onView} onClick={() => onView?.(0)}>
                    <img src={fileUrl(image)} alt={name ?? ''} decoding='async' />
                </button>
                <button type='button' className='board__x' aria-label='Remove the picture' disabled={busy} onClick={onRemove}>
                    <Icon name='close' size={16} />
                </button>
                <div className='board__actions'>
                    <button type='button' disabled={busy} onClick={onCrop}>
                        <Icon name='scan' size={16} />
                        Cut out
                    </button>
                    {onCamera && (
                        <button type='button' disabled={busy} onClick={onCamera}>
                            <Icon name='camera' size={16} />
                            Retake
                        </button>
                    )}
                    <button type='button' disabled={busy} onClick={onPhotos}>
                        <Icon name='image' size={16} />
                        Photos
                    </button>
                </div>
            </div>
        ) : (
            <div className='board__empty'>
                <Icon name='camera' size={34} />
                <span>Add a picture</span>
                <div className='board__choose'>
                    {onCamera && (
                        <button type='button' disabled={busy} onClick={onCamera}>
                            <Icon name='camera' size={18} />
                            Camera
                        </button>
                    )}
                    <button type='button' disabled={busy} onClick={onPhotos}>
                        <Icon name='image' size={18} />
                        Photos
                    </button>
                </div>
            </div>
        )}
        {image && (extra.length > 0 || onAdd) && (
            <div className='board__tiles' aria-label='More pictures of this piece'>
                {extra.map((photo, index) => (
                    <span key={photo.id} className='board__tile'>
                        <button type='button' className='picture-button' aria-label='View this picture' onClick={() => onView?.(index + 1)}>
                            <Thumb image={photo.thumbnail} name={name} size='fill' />
                        </button>
                        {onRemoveExtra && (
                            <button type='button' className='board__remove' aria-label='Remove this picture' onClick={() => onRemoveExtra(photo.id)}>
                                <Icon name='close' size={12} />
                            </button>
                        )}
                    </span>
                ))}
                {onAdd && (
                    <button type='button' className='board__tile board__add' aria-label='More pictures' disabled={busy} onClick={onAdd}>
                        <Icon name='plus' size={22} />
                        <span>More</span>
                    </button>
                )}
            </div>
        )}
    </div>
);
