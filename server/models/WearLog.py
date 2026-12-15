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
from .Outfit import Outfit

# One day (or one time of a day) something was worn. What exactly was worn is in the WearItems, so the log stays right when the
# outfit is edited later.
class WearLog(HSDBModel):
    rev     = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    date    = HSDBAttribute(str, required=True, description='YYYY-MM-DD')
    notes   = HSDBAttribute(str)
    outfit  = HSDBRelation.ManyToOne(Outfit)
    photo   = HSDBRawFile(image_jpeg, image_png, image_webp, description='Photo taken when it was worn')
    weather = HSDBAttribute(str, description='What the weather was, e.g. "14° rain"')
