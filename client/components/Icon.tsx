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
    camera: <path d='M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 10.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z' />,
    check: <path d='M5 12.5l4.5 4.5L19 7.5' />,
    'chevron-down': <path d='M6 9l6 6 6-6' />,
    'chevron-left': <path d='M15 5l-7 7 7 7' />,
    'chevron-right': <path d='M9 5l7 7-7 7' />,
    close: <path d='M6 6l12 12M18 6L6 18' />,
    hanger: <path d='M12 7.5a2.2 2.2 0 1 0-2.2-2.2M12 7.5v2.2L3.2 16a1.3 1.3 0 0 0 .8 2.3h16a1.3 1.3 0 0 0 .8-2.3L12 9.7' />,
    plus: <path d='M12 5v14M5 12h14' />,
    search: <path d='M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21' />,
    shuffle: <path d='M3 7h3c4 0 5 10 9 10h6M3 17h3c1.6 0 2.7-1.4 3.7-3M21 7h-6c-1.6 0-2.7 1.4-3.7 3M18 4l3 3-3 3M18 14l3 3-3 3' />,
    sparkle: <path d='M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z' />,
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
