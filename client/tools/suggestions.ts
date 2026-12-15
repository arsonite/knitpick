// What the brand and material fields offer: what is already in the wardrobe first (most used first), then common ones

import { GROUPS } from '@/tools/looks';

const BRANDS = [
    'Adidas', 'Arc\'teryx', 'Asics', 'Bershka', 'C&A', 'Calvin Klein', 'Carhartt', 'Champion', 'Columbia', 'Converse', 'COS', 'Dr. Martens', 'Esprit',
    'Fjällräven', 'Gap', 'Gucci', 'H&M', 'Hugo Boss', 'Jack & Jones', 'Lacoste', 'Levi\'s', 'Mango', 'Massimo Dutti', 'New Balance', 'Nike', 'Patagonia',
    'Primark', 'Puma', 'Ralph Lauren', 'Reebok', 'Stüssy', 'The North Face', 'Tommy Hilfiger', 'Under Armour', 'Uniqlo', 'Vans', 'Weekday', 'Zara',
];

const MATERIALS = [
    ...GROUPS.material.labels,
    'acrylic', 'canvas', 'cashmere', 'elastane', 'lace', 'merino wool', 'modal', 'nylon', 'organic cotton', 'recycled polyester', 'rubber', 'suede', 'tweed',
    'viscose',
];

/** The values that are used, the most used first. In a list of comma separated values (the material) each one counts on its own. */
const usedValues = (values: (string | undefined)[], separated = false): string[] => {
    const counts = new Map<string, { count: number; text: string }>();
    for (const value of values) {
        for (const part of separated ? (value ?? '').split(',') : [value ?? '']) {
            const text = part.trim();
            if (text) {
                const entry = counts.get(text.toLowerCase()) ?? { count: 0, text };
                entry.count++;
                counts.set(text.toLowerCase(), entry);
            }
        }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).map((entry) => entry.text);
};

const brandOptions = (values: (string | undefined)[]): string[] => [...usedValues(values), ...BRANDS];
const materialOptions = (values: (string | undefined)[]): string[] => [...usedValues(values, true), ...MATERIALS];

export { brandOptions, materialOptions };
