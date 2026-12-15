// How a piece is cut out of its background. Kept apart from the cutting itself (OpenCV, a big download) so the settings can hold it.

type tBackground = 'original' | 'transparent' | 'white';

interface iCropParams {
    background: tBackground;
    /** Padding around the cut piece, in percent of its size */
    padding: number;
    /** Edge softness of the cut, in pixels of the working size */
    feather: number;
    /** GrabCut rounds: more is cleaner and slower */
    iterations: number;
    /** The border of the picture that is taken to be background, in percent */
    margin: number;
    /** The longest side the cut is worked out at: smaller is faster on a phone */
    size: number;
    /** Removes specks and fills holes of the cut, in pixels of the working size */
    tidy: number;
}

const DEFAULT_CROP: iCropParams = {
    background: 'white',
    feather: 2,
    iterations: 4,
    margin: 6,
    padding: 4,
    size: 480,
    tidy: 3,
};

const LIMITS: Record<Exclude<keyof iCropParams, 'background'>, [number, number]> = {
    feather: [0, 12],
    iterations: [1, 10],
    margin: [1, 30],
    padding: [0, 20],
    size: [240, 960],
    tidy: [0, 12],
};

const number = (value: unknown, key: keyof typeof LIMITS): number => {
    const [low, high] = LIMITS[key];
    return Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value as number))) : DEFAULT_CROP[key];
};

const sanitizeCrop = (value: unknown): iCropParams => {
    const stored = (typeof value === 'object' && value ? value : {}) as Partial<iCropParams>;
    return {
        background: stored.background === 'original' || stored.background === 'transparent' || stored.background === 'white' ? stored.background : DEFAULT_CROP.background,
        feather: number(stored.feather, 'feather'),
        iterations: number(stored.iterations, 'iterations'),
        margin: number(stored.margin, 'margin'),
        padding: number(stored.padding, 'padding'),
        size: number(stored.size, 'size'),
        tidy: number(stored.tidy, 'tidy'),
    };
};

export type { iCropParams, tBackground };
export { DEFAULT_CROP, LIMITS, sanitizeCrop };
