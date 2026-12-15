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

# Standard imports
import json
import os
import threading
import urllib.error
import urllib.request

# Third-party imports
from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool
from teatype.db.hsdb.RawFileStructure import database_path

# API keys of the user for services the server calls on their behalf. They are kept as PLAIN TEXT, in a file only the server
# user can read, and are never part of an HSDB model: the models are served to the browser, the keys are not. The browser can
# set a key and ask whether one is set, but never read it back.
PROVIDERS = ('google', 'openai') # google: Cloud Vision (reverse image search), openai: reserved for the outfit chat, not used yet
VISION_URL = 'https://vision.googleapis.com/v1/images:annotate'
ENDPOINT = '/hsdb/knitpick'

class CredentialStore:
    def __init__(self, directory:str):
        self._file = os.path.join(directory, 'credentials.json')
        self._lock = threading.Lock()

    def _read(self) -> dict:
        try:
            with open(self._file, encoding='utf-8') as handle:
                return json.load(handle)
        except (OSError, ValueError):
            return {}

    def _write(self, data:dict) -> None:
        os.makedirs(os.path.dirname(self._file), exist_ok=True)
        temporary = f'{self._file}.tmp'
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(descriptor, 'w', encoding='utf-8') as handle:
            json.dump(data, handle, indent=2)
        os.replace(temporary, self._file)

    def get(self, owner:str, provider:str) -> str|None:
        return self._read().get(owner or '', {}).get(provider) or None

    def providers(self, owner:str) -> dict:
        saved = self._read().get(owner or '', {})
        return {provider: bool(saved.get(provider)) for provider in PROVIDERS}

    def set(self, owner:str, provider:str, key:str|None) -> None:
        with self._lock:
            data = self._read()
            saved = data.setdefault(owner or '', {})
            if key:
                saved[provider] = key
            else:
                saved.pop(provider, None)
            self._write(data)

def _vision(key:str, image:str) -> dict:
    """
    Google Cloud Vision web detection: pages and images on the web that show the same or a similar picture.
    Google has no other public reverse image search, this one is billed to the key of the user (the first 1000 a month are free).
    """
    content = image.split(',', 1)[1] if image.startswith('data:') else image
    body = json.dumps({'requests': [{'image': {'content': content}, 'features': [{'type': 'WEB_DETECTION', 'maxResults': 12}]}]}).encode()
    request = urllib.request.Request(f'{VISION_URL}?key={key}', data=body, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        try:
            message = json.load(error).get('error', {}).get('message', '')
        except ValueError:
            message = ''
        raise HTTPException(502, f'Google Vision answered {error.code}: {message}'.strip(': '))
    except (urllib.error.URLError, TimeoutError) as error:
        raise HTTPException(502, f'Google Vision cannot be reached: {error}')
    answer = (result.get('responses') or [{}])[0]
    if answer.get('error'):
        raise HTTPException(502, f"Google Vision: {answer['error'].get('message', 'error')}")
    web = answer.get('webDetection', {})
    return {
        'entities': [entity['description'] for entity in web.get('webEntities', []) if entity.get('description')],
        'guesses': [label['label'] for label in web.get('bestGuessLabels', []) if label.get('label')],
        'pages': [{'title': page.get('pageTitle', ''), 'url': page['url']} for page in web.get('pagesWithMatchingImages', []) if page.get('url')],
        'similar': [image['url'] for image in web.get('visuallySimilarImages', []) if image.get('url')],
    }

def install(db, store:CredentialStore) -> None:
    """
    Adds the endpoints to the HSDB server of `db`. They go in front of the generic /hsdb/{model}/{id} routes, which would
    otherwise answer for them (a path with two parts is taken for a model and an id).
    """
    server = db.server

    def owner(request:Request) -> str:
        return server._owner(request) or ''

    def check(provider:str) -> None:
        if provider not in PROVIDERS:
            raise HTTPException(404, f'Unknown provider "{provider}"')

    async def status(request:Request):
        return store.providers(owner(request))

    async def save(provider:str, request:Request):
        check(provider)
        user = owner(request)
        body = await request.json()
        key = str(body.get('key', '')).strip() if isinstance(body, dict) else ''
        if not key:
            raise HTTPException(400, 'The key is empty, use DELETE to remove one')
        store.set(user, provider, key)
        return store.providers(user)

    async def forget(provider:str, request:Request):
        check(provider)
        user = owner(request)
        store.set(user, provider, None)
        return store.providers(user)

    async def reverse_search(request:Request):
        user = owner(request)
        body = await request.json()
        image = body.get('image') if isinstance(body, dict) else None
        if not image or not isinstance(image, str):
            raise HTTPException(400, 'Send {"image": <data URL or base64>}')
        key = store.get(user, 'google')
        if not key:
            raise HTTPException(409, 'No Google key is set, add it in the settings')
        return await run_in_threadpool(_vision, key, image)

    before = len(server.app.router.routes)
    server.add_route(f'{ENDPOINT}/credentials', status, methods=['GET'])
    server.add_route(f'{ENDPOINT}/credentials/{{provider}}', save, methods=['PUT'])
    server.add_route(f'{ENDPOINT}/credentials/{{provider}}', forget, methods=['DELETE'])
    server.add_route(f'{ENDPOINT}/reverse-search', reverse_search, methods=['POST'])
    routes = server.app.router.routes
    added = routes[before:]
    del routes[before:]
    routes[0:0] = added

def credential_store(name:str, root_path:str=None) -> CredentialStore:
    return CredentialStore(database_path(name, root_path))
