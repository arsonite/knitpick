// The sizes of a piece. XS to XXL are always offered, the ones around them only when the setting is on.

const CORE = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const SMALL = ['XXXS', 'XXS'];
const BIG = ['3XL', '4XL', '5XL'];

/**
 * The sizes to choose from. A size that is already on a piece stays in the list even if it is not a standard one (a number, "one
 * size", an older free text), so opening a piece never loses it.
 */
const sizeOptions = (extra: boolean, current?: string): string[] => {
    const list = extra ? [...SMALL, ...CORE, ...BIG] : [...CORE];
    return current && !list.includes(current) ? [...list, current] : list;
};

export { sizeOptions };
