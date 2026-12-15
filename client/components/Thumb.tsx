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

// Utility
import { fileUrl } from '@/tools/files';

// Types
import type { iClothing } from '@/types';

interface iThumbProps {
    /** Path of the picture or a data URL, the initials of the name while there is none */
    image?: string;
    name?: string;
    size?: 'large' | 'fill';
}

/** The pieces of an outfit as one picture, the first four */
export const Mosaic = ({ clothes }: { clothes: (iClothing | undefined)[] }) => (
    <span className='mosaic'>
        {clothes
            .filter((clothing): clothing is iClothing => Boolean(clothing))
            .slice(0, 4)
            .map((clothing) => (
                <Thumb key={clothing.id} image={clothing.thumbnail} name={clothing.name} size='fill' />
            ))}
    </span>
);

/** Only the small picture is loaded here, and only when it is about to be seen: the big one is fetched where it is shown big */
export const Thumb = ({ image, name, size }: iThumbProps) => (
    <span className={`thumb ${size ? `thumb--${size}` : ''} ${image ? 'thumb--picture' : ''}`}>
        {image ? <img src={fileUrl(image)} alt={name ?? ''} loading='lazy' decoding='async' /> : <span>{(name ?? '?').slice(0, 2).toUpperCase()}</span>}
    </span>
);
