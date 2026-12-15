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

// Utility
import { fetchWeather } from '@/tools/weather';
import type { iPlace, iWeather } from '@/tools/weather';

/** The weather of the place of the settings, none while there is no place or the service cannot be reached */
const useWeather = (place: iPlace | null) => {
    const [weather, setWeather] = useState<iWeather | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const load = useCallback(
        async (force: boolean) => {
            if (!place) {
                setWeather(null);
                setError('');
                return;
            }
            setLoading(true);
            try {
                setWeather(await fetchWeather(place, force));
                setError('');
            } catch (failure) {
                setError((failure as Error).message || 'The weather cannot be loaded');
            } finally {
                setLoading(false);
            }
        },
        [place],
    );

    useEffect(() => {
        void load(false);
    }, [load]);

    return { error, loading, refresh: () => load(true), weather };
};

export { useWeather };
