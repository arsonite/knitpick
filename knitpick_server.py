#!/usr/bin/env python3

# Copyright (C) 2024-2026 Burak Günaydin
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, version 3 of the License.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.

# Third-party imports
from teatype.io import env, path
from teatype.logging import log
from teatype.db.hsdb.tenancy import signed_header_owner
from teatype.modulo.hsdb import hsdb

# Local imports
from server.credentials import credential_store, install
from server.models import Brand, Category, Clothing, ClothingPhoto, Material, Outfit, OutfitSlot, Tag, WearItem, WearLog, WornState

# Settings of .env next to this file (a value in it wins over the process environment)
env.load(path.join(path.caller_parent(), '.env'))

DB_NAME = 'knitpick'
MODELS = [
    Brand,
    Category,
    Clothing,
    ClothingPhoto,
    Material,
    Outfit,
    OutfitSlot,
    Tag,
    WearItem,
    WearLog,
    WornState]
PORT = int(env.get('KNITPICK_PORT', 8768)) # The vite dev server proxies /hsdb to this port (vite.config.ts)
# Who is asking: every request carries an identity assertion that homepie's auth server signed and nginx forwarded. Without a
# valid one the server answers 401, and a user only ever reaches the entries of their own id (see teatype.db.hsdb.tenancy)
ASSERTION_KEY_FILE = env.get('HOMEPIE_ASSERTION_KEY_FILE', '/var/lib/homepie/secrets/assertion.key')
# Browser origins that may call the server directly, the browser normally goes through the vite proxy (same origin)
CORS_ORIGINS = env.get('KNITPICK_CORS_ORIGINS', r'https?://(localhost|127\.0\.0\.1)(:\d+)?')
DATA_PATH = env.get('KNITPICK_DATA_PATH')

if __name__ == '__main__':
    # Pending files of migrations/ are applied here, before the models are loaded
    db = hsdb.init(DB_NAME, models=MODELS, port=PORT, cors_origins=CORS_ORIGINS, tenancy=signed_header_owner(ASSERTION_KEY_FILE), root_path=DATA_PATH)
    if not db.server:
        raise SystemExit(f'"{DB_NAME}" is already hosted by another process')

    # API keys of the user and what is done with them (reverse image search), not part of the models: those are served to the browser
    install(db, credential_store(DB_NAME, DATA_PATH))

    log(f'Counts: { db.server.counts() }')
    db.server.join() # Blocks until Ctrl+C, the server lives in this process
