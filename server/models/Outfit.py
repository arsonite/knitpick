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
from teatype.db.hsdb.core import HSDBAttribute, HSDBModel, HSDBRawFile
from teatype.db.hsdb.core.HSDBRawFileType import image_jpeg, image_png, image_webp

# A combination of pieces, its parts are the OutfitSlots. The picture is a photo of it worn, used to file new photos under it.
class Outfit(HSDBModel):
    rev       = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    archived  = HSDBAttribute(bool, description='Put away: kept for what was worn, not offered anymore')
    embedding = HSDBAttribute(str, description='CLIP vector of the picture (JSON list), made on the device to recognise it on a photo')
    image     = HSDBRawFile(image_jpeg, image_png, image_webp, description='Photo of the outfit worn')
    name      = HSDBAttribute(str, required=True)
    notes     = HSDBAttribute(str)
    thumbnail = HSDBRawFile(image_jpeg, image_png, image_webp, description='Small photo for the lists')
