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
from .Category import Category
from .WornState import WornState

# One piece of the wardrobe. The picture is kept twice: a small thumbnail for the lists (only that is loaded for a grid) and
# the image for the detail view. HSDB keeps the files under rawfiles/<attribute>/ and only their path in the row.
class Clothing(HSDBModel):
    rev        = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    archived   = HSDBAttribute(bool, description='Put away: kept for what was worn with it, not offered for outfits')
    brand      = HSDBAttribute(str)
    category   = HSDBRelation.ManyToOne(Category)
    color      = HSDBAttribute(str, description='Main color as #rrggbb, found from the picture or picked')
    embedding  = HSDBAttribute(str, description='CLIP vector of the picture (JSON list), made on the device to find similar pieces')
    image      = HSDBRawFile(image_jpeg, image_png, image_webp, description='Picture for the detail view')
    material   = HSDBAttribute(str)
    name       = HSDBAttribute(str, required=True)
    notes      = HSDBAttribute(str)
    price      = HSDBAttribute(float, description='What it cost, 0 when unknown')
    size       = HSDBAttribute(str)
    tags       = HSDBAttribute(str, description='Comma separated, e.g. "casual,summer"')
    thumbnail  = HSDBRawFile(image_jpeg, image_png, image_webp, description='Small picture for the lists')
    worn_state = HSDBRelation.ManyToOne(WornState)
