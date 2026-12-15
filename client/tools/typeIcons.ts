// The small icons of the types. They are emoji picked by what the name says, so a type someone adds gets one too, and the slot
// is the fallback. A drawn icon set for every garment would be a lot of art to keep in line with the app.

// Types
import type { iCategory, tSlot } from '@/types';

interface iGuess {
    icon: string;
    slot: tSlot;
    warmth: number;
}

// The first match wins, so the specific names come before the general ones
const GUESSES: [RegExp, iGuess][] = [
    [/rain|wind|shell/, { icon: '🌧️', slot: 'outer', warmth: 2 }],
    [/coat|parka|puffer|down/, { icon: '🧥', slot: 'outer', warmth: 5 }],
    [/jacket|blazer|bomber|anorak/, { icon: '🧥', slot: 'outer', warmth: 3 }],
    [/vest|gilet/, { icon: '🦺', slot: 'mid', warmth: 2 }],
    [/hoodie|sweatshirt|pullover|fleece/, { icon: '🧥', slot: 'mid', warmth: 3 }],
    [/sweater|jumper|knit|cardigan|turtleneck/, { icon: '🧶', slot: 'mid', warmth: 3 }],
    [/tank|singlet|camisole/, { icon: '🎽', slot: 'base', warmth: 0 }],
    [/polo|t-?shirt|tee|long sleeve|top|blouse/, { icon: '👕', slot: 'base', warmth: 1 }],
    [/shirt/, { icon: '👔', slot: 'base', warmth: 1 }],
    [/dress|gown/, { icon: '👗', slot: 'base', warmth: 1 }],
    [/suit|tux/, { icon: '🤵', slot: 'base', warmth: 2 }],
    [/swim|bikini/, { icon: '🩱', slot: 'base', warmth: 0 }],
    [/underwear|boxer|brief/, { icon: '🩲', slot: 'base', warmth: 0 }],
    [/short/, { icon: '🩳', slot: 'bottom', warmth: 1 }],
    [/skirt/, { icon: '👗', slot: 'bottom', warmth: 1 }],
    [/jean|denim|trouser|pant|chino|legging|jogger|sweatpant|cargo/, { icon: '👖', slot: 'bottom', warmth: 3 }],
    [/sock|tights/, { icon: '🧦', slot: 'socks', warmth: 1 }],
    [/sneaker|trainer|running/, { icon: '👟', slot: 'shoes', warmth: 2 }],
    [/boot/, { icon: '🥾', slot: 'shoes', warmth: 4 }],
    [/sandal|slide|flip/, { icon: '👡', slot: 'shoes', warmth: 0 }],
    [/heel|pump/, { icon: '👠', slot: 'shoes', warmth: 1 }],
    [/shoe|loafer|oxford|derby/, { icon: '👞', slot: 'shoes', warmth: 2 }],
    [/beanie|bobble/, { icon: '🧶', slot: 'head', warmth: 2 }],
    [/cap|hat|bucket/, { icon: '🧢', slot: 'head', warmth: 0 }],
    [/scarf|shawl/, { icon: '🧣', slot: 'accessory', warmth: 2 }],
    [/glove|mitten/, { icon: '🧤', slot: 'accessory', warmth: 2 }],
    [/belt/, { icon: '🪢', slot: 'accessory', warmth: 0 }],
    [/watch/, { icon: '⌚', slot: 'accessory', warmth: 0 }],
    [/bag|backpack|purse/, { icon: '👜', slot: 'accessory', warmth: 0 }],
    [/sunglass|glasses/, { icon: '🕶️', slot: 'accessory', warmth: 0 }],
    [/tie|bow/, { icon: '👔', slot: 'accessory', warmth: 0 }],
    [/jewel|\brings?\b/, { icon: '💍', slot: 'accessory', warmth: 0 }],
    [/necklace|choker|chain/, { icon: '📿', slot: 'accessory', warmth: 0 }],
    [/pendant|charm/, { icon: '💎', slot: 'accessory', warmth: 0 }],
    [/bracelet|bangle|cuff\b/, { icon: '⛓️', slot: 'accessory', warmth: 0 }],
    [/earring|stud/, { icon: '✨', slot: 'accessory', warmth: 0 }],
    [/anklet/, { icon: '🔗', slot: 'accessory', warmth: 0 }],
    [/brooch|pin\b/, { icon: '📌', slot: 'accessory', warmth: 0 }],
    [/cufflink/, { icon: '🔗', slot: 'accessory', warmth: 0 }],
    [/hair|headband|scrunchie|clip/, { icon: '🎀', slot: 'accessory', warmth: 0 }],
    [/umbrella/, { icon: '☂️', slot: 'accessory', warmth: 0 }],
    [/wallet/, { icon: '👛', slot: 'accessory', warmth: 0 }],
    [/jumpsuit|romper|overall|playsuit/, { icon: '👗', slot: 'base', warmth: 1 }],
    [/bodysuit|leotard/, { icon: '🩱', slot: 'base', warmth: 1 }],
    [/slipper/, { icon: '🩴', slot: 'shoes', warmth: 3 }],
    [/beret|fedora|top hat/, { icon: '🎩', slot: 'head', warmth: 1 }],
];

const SLOT_ICON: Record<tSlot, string> = { accessory: '💍', base: '👕', bottom: '👖', head: '🧢', mid: '🧶', outer: '🧥', shoes: '👟', socks: '🧦' };

/** The group a new type of a slot goes to: the one of the types already there */
const SLOT_GROUP: Record<tSlot, string> = { accessory: 'Accessories', base: 'Tops', bottom: 'Bottoms', head: 'Head', mid: 'Tops', outer: 'Outerwear', shoes: 'Shoes', socks: 'Socks' };

const guessOf = (name: string): iGuess | undefined => GUESSES.find(([pattern]) => pattern.test(name.toLowerCase()))?.[1];

const typeIcon = (category: Pick<iCategory, 'icon' | 'name' | 'slot'> | undefined): string =>
    category ? category.icon || (guessOf(category.name)?.icon ?? SLOT_ICON[category.slot as tSlot] ?? '👕') : '👕';

/** What a type that someone typed in is most likely: its slot and warmth, from the name */
const guessType = (name: string): { group: string; slot: tSlot; warmth: number } => {
    const guess = guessOf(name) ?? { slot: 'base' as tSlot, warmth: 1 };
    return { group: SLOT_GROUP[guess.slot], slot: guess.slot, warmth: guess.warmth };
};

export { guessType, typeIcon };
