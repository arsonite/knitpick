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

// The keys of the services the user connects (Settings > Integrations) are kept by the server, per user. Only whether a key is set
// comes back to the browser, never the key.

// API
import { ROOT } from '@/api';

type tProvider = 'google' | 'openai';

interface iSearchResult {
    entities: { description: string; score: number }[];
    guesses: string[];
    pages: { title: string; url: string }[];
    similar: string[];
}

const URL = `${ROOT}/knitpick`;

const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${URL}${path}`, { credentials: 'same-origin', ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
    if (!response.ok) {
        let detail = '';
        try {
            const body = await response.json();
            detail = typeof body?.detail === 'string' ? body.detail : '';
        } catch {
            // Not json: the status says enough
        }
        throw new Error(detail || `The server answered ${response.status}`);
    }
    return response.status === 204 ? (undefined as T) : response.json();
};

const getCredentials = (): Promise<Record<tProvider, boolean>> => request('/credentials');

const setCredential = (provider: tProvider, key: string): Promise<void> => request(`/credentials/${provider}`, { body: JSON.stringify({ key }), method: 'PUT' });

const removeCredential = (provider: tProvider): Promise<void> => request(`/credentials/${provider}`, { method: 'DELETE' });

/** Pages that show the same or a similar picture, found with the Google key of the user. `image` is a data URL. */
const reverseSearch = (image: string): Promise<iSearchResult> => request('/reverse-search', { body: JSON.stringify({ image }), method: 'POST' });

export type { iSearchResult, tProvider };
export { getCredentials, removeCredential, reverseSearch, setCredential };
