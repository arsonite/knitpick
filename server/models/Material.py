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

# A material, e.g. "Merino wool". The client adds the usual ones on first start, the user adds their own. The pieces carry the name.
class Material(HSDBModel):
    rev   = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    group = HSDBAttribute(str, description='Free text the materials are grouped by, e.g. "Plant"')
    icon  = HSDBAttribute(str, description='An emoji, empty to use the one of the usual material')
    name  = HSDBAttribute(str, required=True)
