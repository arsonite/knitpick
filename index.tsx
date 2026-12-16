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

import React from 'react';
import ReactDOM from 'react-dom/client';

// Components
import { KnitpickApp } from './client/KnitpickApp';

// Utility
import { loadIdentity } from '@teatype/sync';
import { lockGestures, pinViewport } from '@teatype/toolkit/gestures';

// Style
import '@teatype/style/globstyle.scss';
import '@teatype/style/globvars.scss';
import '@/style/index.scss';

// A phone page is an app: no zoom, no swipe back
lockGestures();
// Safari shifts the page up after the keyboard, which hides the top and leaves a white strip at the bottom
pinViewport();
// The downloaded models are in the cache of the browser: asked to be kept, so a full phone does not clear them
void navigator.storage?.persist?.();

// The local copy of the data belongs to the logged in user, so who that is must be known before anything reads it
void loadIdentity().then(() => {
    ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
        <React.StrictMode>
            <KnitpickApp />
        </React.StrictMode>,
    );
});

// Lets the browser start the app without a connection. In the dev server too (that is what runs behind homepie): the worker is
// network first, so an online start always gets the newest files
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`));
}
