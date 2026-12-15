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
from teatype.db.hsdb.core import HSDBAttribute, HSDBModel

# A type of clothing, e.g. "Hoodie". The client adds the usual ones on first start, the user adds their own.
class Category(HSDBModel):
    rev      = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    group    = HSDBAttribute(str, description='Free text the types are grouped by, e.g. "tops"')
    icon     = HSDBAttribute(str, description='An emoji, empty to pick one from the name')
    name     = HSDBAttribute(str, required=True)
    position = HSDBAttribute(int, description='Order in the lists')
    slot     = HSDBAttribute(str, description='The layer of an outfit it is worn as: head, base, mid, outer, bottom, socks, shoes or accessory')
    warmth   = HSDBAttribute(int, description='How warm it is to wear, 0 (sandals) to 5 (winter coat), what the outfit suggestions match to the weather')
