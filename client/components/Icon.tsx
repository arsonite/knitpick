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

// Drawn as SVG: the text symbols (✓ ✕) turn into colour emoji on iOS
const PATHS = {
    'arrow-left': <path d='M19 12H5M11 6l-6 6 6 6' />,
    aperture: <path d='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3l3.5 6.5M20.2 7.5H9M20.2 16.5L14.5 8M12 21l-3.5-6.5M3.8 16.5H15M3.8 7.5L9.5 16' />,
    camera: <path d='M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 10.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z' />,
    check: <path d='M5 12.5l4.5 4.5L19 7.5' />,
    'chevron-down': <path d='M6 9l6 6 6-6' />,
    'chevron-left': <path d='M15 5l-7 7 7 7' />,
    'chevron-right': <path d='M9 5l7 7-7 7' />,
    calendar: <path d='M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' />,
    close: <path d='M6 6l12 12M18 6L6 18' />,
    dots: <path d='M12 6h.01M12 12h.01M12 18h.01' strokeWidth={3.2} />,
    flip: <path d='M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5' />,
    hanger: <path d='M12 7.5a2.2 2.2 0 1 0-2.2-2.2M12 7.5v2.2L3.2 16a1.3 1.3 0 0 0 .8 2.3h16a1.3 1.3 0 0 0 .8-2.3L12 9.7' />,
    image: <path d='M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01' />,
    layers: <path d='M12 3l9 5-9 5-9-5zM3 13l9 5 9-5' />,
    more: <path d='M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z' />,
    plus: <path d='M12 5v14M5 12h14' />,
    scan: <path d='M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16' />,
    search: <path d='M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21' />,
    settings: <path d='M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' />,
    shirt: <path d='M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3a4 4 0 0 1-8 0z' />,
    shuffle: <path d='M3 7h3c4 0 5 10 9 10h6M3 17h3c1.6 0 2.7-1.4 3.7-3M21 7h-6c-1.6 0-2.7 1.4-3.7 3M18 4l3 3-3 3M18 14l3 3-3 3' />,
    sparkle: <path d='M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z' />,
    stats: <path d='M5 20V11M12 20V4M19 20v-7' />,
    sun: <path d='M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' />,
    trash: <path d='M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6' />,
    wash: <path d='M4 4h16v16H4zM4 8h16M7 6h.01M10 6h.01M12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' />,
} as const;

type tIconName = keyof typeof PATHS;

interface iIconProps {
    className?: string;
    name: tIconName;
    size?: number | string;
}

export const Icon = ({ className, name, size = '1em' }: iIconProps) => (
    <svg
        aria-hidden='true'
        className={`icon ${className ?? ''}`}
        width={size}
        height={size}
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinecap='round'
        strokeLinejoin='round'
    >
        {PATHS[name]}
    </svg>
);

export type { tIconName };
