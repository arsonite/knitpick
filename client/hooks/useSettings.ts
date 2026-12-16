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

// React imports
import { useCallback, useEffect, useState } from 'react';

// TeaType
import { accentVars, sanitizeAccent } from '@teatype/toolkit/accent';
import { scopedName } from '@teatype/sync';

// Utility
import { DEFAULT_WEIGHTS } from '@/tools/suggest';
import { DEFAULT_CROP, sanitizeCrop } from '@/tools/cropParams';
import type { tAssist } from '@/tools/isolate';
import type { iCropParams } from '@/tools/cropParams';
import type { iWeights } from '@/tools/suggest';
import type { iPlace } from '@/tools/weather';

const STORAGE_KEY = 'knitpick-settings';
const DEFAULT_ACCENT = '#bf5af2';

interface iSettings {
    accentColor: string;
    /** Wearing a piece moves it one care state on (clean, worn once, laundry) */
    advanceState: boolean;
    /** A picture of a piece is looked at by CLIP (type, look) as soon as it is taken */
    analyze: boolean;
    /** What cuts the piece out before CLIP looks at it: the small model, OpenCV, or nothing (the whole picture is looked at) */
    assist: tAssist;
    /** The back camera and the front camera each remembers its lens (the ultra wide, say) */
    cameraBackId: string;
    cameraFrontId: string;
    /** Which camera the camera starts with, the last one used */
    cameraFacing: 'environment' | 'user';
    /** The exact camera of the device, empty when only the side is known */
    cameraId: string;
    /** How a piece is cut out of its background */
    crop: iCropParams;
    /** Sizes below XS and above XXL are offered in the size list */
    extraSizes: boolean;
    fahrenheit: boolean;
    lightMode: boolean;
    /** Where the weather is from, none: no weather and the suggestions ignore it */
    place: iPlace | null;
    weights: iWeights;
}

const DEFAULTS: iSettings = {
    accentColor: DEFAULT_ACCENT,
    advanceState: true,
    analyze: true,
    assist: 'fast',
    cameraBackId: '',
    cameraFacing: 'environment',
    cameraFrontId: '',
    cameraId: '',
    crop: DEFAULT_CROP,
    extraSizes: false,
    fahrenheit: false,
    lightMode: false,
    place: null,
    weights: DEFAULT_WEIGHTS,
};
const weight = (value: unknown, fallback: number): number => (Number.isFinite(value) ? Math.min(3, Math.max(0, value as number)) : fallback);

const sanitizePlace = (value: unknown): iPlace | null => {
    const place = value as Partial<iPlace> | null;
    return place && Number.isFinite(place.latitude) && Number.isFinite(place.longitude) && typeof place.name === 'string' ? (place as iPlace) : null;
};

const sanitize = (stored: Partial<iSettings>): iSettings => ({
    accentColor: sanitizeAccent(stored.accentColor, DEFAULT_ACCENT),
    advanceState: stored.advanceState ?? DEFAULTS.advanceState,
    analyze: stored.analyze ?? DEFAULTS.analyze,
    assist: ['fast', 'off', 'opencv', 'precise'].includes(stored.assist as string) ? (stored.assist as iSettings['assist']) : 'fast',
    cameraBackId: typeof stored.cameraBackId === 'string' ? stored.cameraBackId : '',
    cameraFacing: stored.cameraFacing === 'user' ? 'user' : 'environment',
    cameraFrontId: typeof stored.cameraFrontId === 'string' ? stored.cameraFrontId : '',
    cameraId: typeof stored.cameraId === 'string' ? stored.cameraId : '',
    crop: sanitizeCrop(stored.crop),
    extraSizes: stored.extraSizes ?? DEFAULTS.extraSizes,
    fahrenheit: stored.fahrenheit ?? DEFAULTS.fahrenheit,
    lightMode: stored.lightMode ?? DEFAULTS.lightMode,
    place: sanitizePlace(stored.place),
    weights: {
        color: weight(stored.weights?.color, DEFAULT_WEIGHTS.color),
        outfits: weight(stored.weights?.outfits, DEFAULT_WEIGHTS.outfits),
        rotation: weight(stored.weights?.rotation, DEFAULT_WEIGHTS.rotation),
        weather: weight(stored.weights?.weather, DEFAULT_WEIGHTS.weather),
    },
});

const read = (): iSettings => {
    try {
        return sanitize(JSON.parse(localStorage.getItem(scopedName(STORAGE_KEY)) ?? '{}'));
    } catch {
        return DEFAULTS;
    }
};

/** The settings of this device (not synced: a phone and a laptop may want different ones) and the look they set on the page */
const useSettings = () => {
    const [settings, setSettings] = useState<iSettings>(read);

    useEffect(() => {
        localStorage.setItem(scopedName(STORAGE_KEY), JSON.stringify(settings));
        // On the body, so the toast and the modals that are portaled there get it too
        document.body.classList.toggle('light-mode', settings.lightMode);
        Object.entries(accentVars(settings.accentColor, settings.lightMode)).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
    }, [settings]);

    const change = useCallback(<K extends keyof iSettings>(key: K, value: iSettings[K]) => setSettings((previous) => ({ ...previous, [key]: value })), []);

    /** Takes settings from a file, false if it is not an object of settings */
    const apply = useCallback((source: unknown): boolean => {
        if (typeof source !== 'object' || source === null || !Object.keys(DEFAULTS).some((key) => key in source)) {
            return false;
        }
        setSettings(sanitize(source));
        return true;
    }, []);

    return { apply, change, settings };
};

export type { iSettings };
export type tSettingsChange = <K extends keyof iSettings>(key: K, value: iSettings[K]) => void;
export { DEFAULT_ACCENT, useSettings };
