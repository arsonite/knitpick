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
from teatype.db.hsdb.core import HSDBAttribute, HSDBModel, HSDBRawFile, HSDBRelation
from teatype.db.hsdb.core.HSDBRawFileType import image_jpeg, image_png, image_webp

# Local imports
from .Clothing import Clothing

# One more picture of a piece (the enrich mode): the first picture stays on the Clothing itself, so a list only ever loads that.
# The files are kept like the ones of the Clothing, under rawfiles/<attribute>/.
class ClothingPhoto(HSDBModel):
    rev       = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    clothing  = HSDBRelation.ManyToOne(Clothing, required=True)
    embedding = HSDBAttribute(str, description='CLIP vector of this picture, made on the device')
    image     = HSDBRawFile(image_jpeg, image_png, image_webp, description='The picture')
    thumbnail = HSDBRawFile(image_jpeg, image_png, image_webp, description='Small picture for the strip of the piece')
