// How a pile of laundry is best split for the machine. The rules are the usual household ones (whites, lights, darks, colors apart,
// delicates and denim on their own), they are suggestions and the care label of a piece always wins.

// Utility
import { toHsl } from '@/tools/color';

// Types
import type { iCategory, iClothing } from '@/types';

type tLoadId = 'colors' | 'darks' | 'delicates' | 'denim' | 'hand' | 'lights' | 'whites';

interface iLoad {
    id: tLoadId;
    items: iClothing[];
    /** Rough weight of the load in kg, to see when it is one load and when two */
    kilos: number;
    /** The program and temperature to start with */
    program: string;
    tips: string[];
    title: string;
}

const INFO: Record<tLoadId, Pick<iLoad, 'program' | 'tips' | 'title'>> = {
    whites: { program: 'Cotton, 40–60 °C', tips: ['Only whites together, one colored sock turns the load grey', 'Hotter water keeps white cotton white'], title: 'Whites' },
    lights: { program: 'Easy care, 30–40 °C', tips: ['Light grey, beige and pastels', 'Keep strong colors out of it'], title: 'Lights' },
    colors: { program: 'Colors, 30 °C', tips: ['Turn them inside out', 'New reds and blues can bleed: wash them alone the first time'], title: 'Colors' },
    darks: { program: 'Darks, 30 °C', tips: ['Turn them inside out to keep the color', 'Use a detergent for dark clothes'], title: 'Darks' },
    denim: { program: 'Jeans, 30 °C', tips: ['Inside out, zips and buttons closed', 'Not with towels, they leave lint on dark denim'], title: 'Denim' },
    delicates: { program: 'Wool or delicate, 30 °C, low spin', tips: ['In a mesh bag, with a mild detergent', 'Dry flat, no tumble dryer'], title: 'Delicates' },
    hand: { program: 'By hand, or as the label says', tips: ['Jackets, shoes, caps and accessories are mostly not for the machine', 'Spot clean or hand wash cold'], title: 'Check the label' },
};

const ORDER: tLoadId[] = ['whites', 'lights', 'colors', 'darks', 'denim', 'delicates', 'hand'];

const DELICATE = /wool|merino|cashmere|silk|lace|viscose|satin|velvet|angora|mohair/;
const DENIM = /denim|jeans/;
// What is washed by hand or by the label, by where it is worn
const NOT_MACHINE = new Set(['accessory', 'head', 'outer', 'shoes']);
// Rough weights of a dry piece in kg, to say how much of a load there is
const KILOS: Record<string, number> = { accessory: 0.15, base: 0.2, bottom: 0.5, head: 0.1, mid: 0.5, outer: 1, shoes: 0.8, socks: 0.05 };

/** Where a color goes: very light to the whites, light to the lights, dark to the darks, the rest is colored */
const byColor = (color: string | undefined): tLoadId => {
    if (!color) {
        return 'colors';
    }
    const { l, s } = toHsl(color);
    if (l > 0.85 && s < 0.3) {
        return 'whites';
    }
    if (l < 0.3 || (s < 0.18 && l < 0.55)) {
        return 'darks';
    }
    if (l > 0.68 || (s < 0.18 && l > 0.55)) {
        return 'lights';
    }
    return 'colors';
};

const loadOf = (clothing: iClothing, category: iCategory | undefined): tLoadId => {
    const text = [clothing.name, clothing.material, clothing.tags, category?.name].join(' ').toLowerCase();
    if (NOT_MACHINE.has(category?.slot ?? '') && !/scarf|glove|beanie|sock/.test(text)) {
        return 'hand';
    }
    if (DENIM.test(text)) {
        return 'denim';
    }
    if (DELICATE.test(text)) {
        return 'delicates';
    }
    return byColor(clothing.color);
};

/** The pieces split into the loads to wash, the ones with something in them only */
const planLoads = (clothes: iClothing[], categories: Map<string, iCategory>): iLoad[] => {
    const groups = new Map<tLoadId, iClothing[]>();
    for (const clothing of clothes) {
        const id = loadOf(clothing, clothing.category ? categories.get(clothing.category) : undefined);
        groups.set(id, [...(groups.get(id) ?? []), clothing]);
    }
    return ORDER.filter((id) => groups.has(id)).map((id) => {
        const items = groups.get(id) as iClothing[];
        const kilos = items.reduce((sum, clothing) => sum + (KILOS[categories.get(clothing.category ?? '')?.slot ?? 'base'] ?? 0.2) * (id === 'denim' ? 1.4 : 1), 0);
        return { id, items, kilos, ...INFO[id] };
    });
};

export type { iLoad, tLoadId };
export { planLoads };
