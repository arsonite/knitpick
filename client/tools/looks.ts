// The questions that are put to CLIP about a piece of clothing. Each group is answered on its own (the scores of a group add up
// to 1), so "denim" competes with the other materials and not with "striped". `template` is put around the label.

interface iGroup {
    /** The label is not worth a tag or a field (most pictures are "plain") */
    boring?: string[];
    labels: string[];
    /** How sure CLIP has to be, 0 to 1. Groups with many labels need less. */
    sure: number;
    template: string;
}

type tGroupName = 'color' | 'fit' | 'material' | 'pattern' | 'season' | 'style';

const GROUPS: Record<tGroupName, iGroup> = {
    color: {
        labels: ['black', 'white', 'gray', 'beige', 'brown', 'navy blue', 'blue', 'light blue', 'green', 'olive green', 'yellow', 'orange', 'red', 'burgundy', 'pink', 'purple'],
        sure: 0.4,
        template: 'a photo of a {label} piece of clothing',
    },
    fit: {
        labels: ['oversized', 'slim fit', 'loose fit', 'cropped', 'regular fit'],
        boring: ['regular fit'],
        sure: 0.45,
        template: 'a photo of {label} clothing',
    },
    material: {
        labels: ['cotton', 'denim', 'wool', 'leather', 'knit', 'silk', 'linen', 'polyester', 'fleece', 'corduroy', 'velvet', 'satin', 'down'],
        sure: 0.3,
        template: 'a close photo of {label} fabric clothing',
    },
    pattern: {
        labels: ['plain', 'striped', 'plaid', 'floral', 'polka dot', 'camouflage', 'graphic print', 'logo print', 'checkered'],
        boring: ['plain'],
        sure: 0.3,
        template: 'a photo of {label} clothing',
    },
    season: {
        labels: ['summer', 'winter', 'spring or autumn'],
        sure: 0.5,
        template: 'a photo of clothing for {label}',
    },
    style: {
        labels: ['casual', 'formal', 'sporty', 'streetwear', 'vintage', 'business', 'elegant', 'outdoor'],
        sure: 0.35,
        template: 'a photo of {label} clothing',
    },
};

/** What fits a season is a tag people search for */
const SEASON_TAGS: Record<string, string> = { summer: 'summer', 'spring or autumn': 'mid-season', winter: 'winter' };

export type { iGroup, tGroupName };
export { GROUPS, SEASON_TAGS };
