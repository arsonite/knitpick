// How a piece is cut out of its background. Kept apart from the cutting itself (a model and OpenCV, big downloads) so the settings can hold it.

type tBackground = 'original' | 'transparent' | 'white';
/** fast and precise: a model finds the piece (a small one, a big and slower one). classic: GrabCut of OpenCV, from the colors alone. */
type tMethod = 'classic' | 'fast' | 'precise';

interface iCropParams {
    background: tBackground;
    /** The models: how sure they have to be that a pixel is the piece, in percent: higher cuts closer */
    cutoff: number;
    method: tMethod;
    /** Padding around the cut piece, in percent of its size */
    padding: number;
    /** Edge softness of the cut, in pixels of the working size */
    feather: number;
    /** GrabCut rounds: more is cleaner and slower */
    iterations: number;
    /** The border of the picture that is taken to be background, in percent */
    margin: number;
    /** The models: only the biggest piece near the middle stays, the others in the picture are cut away */
    solo: boolean;
    /** The longest side the cut is worked out at: smaller is faster on a phone */
    size: number;
    /** Removes specks and fills holes of the cut, in pixels of the working size */
    tidy: number;
}

const DEFAULT_CROP: iCropParams = {
    background: 'white',
    cutoff: 50,
    feather: 2,
    iterations: 4,
    margin: 6,
    method: 'fast',
    padding: 4,
    size: 480,
    solo: true,
    tidy: 3,
};

const LIMITS: Record<'cutoff' | 'feather' | 'iterations' | 'margin' | 'padding' | 'size' | 'tidy', [number, number]> = {
    cutoff: [15, 85],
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
        cutoff: number(stored.cutoff, 'cutoff'),
        feather: number(stored.feather, 'feather'),
        iterations: number(stored.iterations, 'iterations'),
        margin: number(stored.margin, 'margin'),
        method: stored.method === 'classic' || stored.method === 'fast' || stored.method === 'precise' ? stored.method : DEFAULT_CROP.method,
        padding: number(stored.padding, 'padding'),
        size: number(stored.size, 'size'),
        solo: typeof stored.solo === 'boolean' ? stored.solo : DEFAULT_CROP.solo,
        tidy: number(stored.tidy, 'tidy'),
    };
};

export type { iCropParams, tBackground, tMethod };
export { DEFAULT_CROP, LIMITS, sanitizeCrop };
