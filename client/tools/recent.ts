// The types used last, newest first: offered first when adding a piece, in the editor and in the camera

// TeaType
import { scopedName } from '@teatype/sync';

const RECENT_KEY = 'knitpick-recent-types';
const KEPT = 6;

const recentTypes = (): string[] => {
    try {
        return JSON.parse(localStorage.getItem(scopedName(RECENT_KEY)) ?? '[]');
    } catch {
        return [];
    }
};

const rememberType = (id: string | undefined) => {
    if (id) {
        localStorage.setItem(scopedName(RECENT_KEY), JSON.stringify([id, ...recentTypes().filter((other) => other !== id)].slice(0, KEPT)));
    }
};

export { recentTypes, rememberType };
