/*
Copyright 2019 Iguazio Systems Ltd.

Licensed under the Apache License, Version 2.0 (the "License") with
an addition restriction as set forth herein. You may not use this
file except in compliance with the License. You may obtain a copy of
the License at http://www.apache.org/licenses/LICENSE-2.0.

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
implied. See the License for the specific language governing
permissions and limitations under the License.

In addition, you may not use the software for any purposes that are
illegal under applicable law, and the grant of the foregoing license
under the Apache 2.0 license is conditioned upon your compliance with
such restriction.
*/
import DeleteIcon from 'igz-controls/images/delete.svg?react'
import EditIcon from 'igz-controls/images/edit.svg?react'

import {
  NO_VALUE,
  REQUEST_STATUS,
  TRUSTED_ISSUERS_TEXTS as TEXTS
} from './trustedIssuers.constants'

const pluralizeFunctions = count => `${count} function${count === 1 ? '' : 's'}`

// A caller who is not an Owner or an Admin of the project gets the issuers' names only
export const isNamesOnlyIssuer = issuer => !issuer?.issuer_url

export const getUsedByLabel = count => (count > 0 ? pluralizeFunctions(count) : NO_VALUE)

export const getUsedByTooltip = count =>
  `Used by ${pluralizeFunctions(count)}. Remove it from those functions first.`

// Delete waits for the number of the functions that use the issuer. A count that could not be read doesn't block it:
// the backend refuses to delete an issuer that is in use
const getDeleteHint = usage => {
  if (!usage || usage.status === REQUEST_STATUS.LOADING) return TEXTS.USED_BY_CHECKING

  return usage.count > 0 ? getUsedByTooltip(usage.count) : undefined
}

// A names-only issuer has nothing to edit: the caller may not manage it (see isNamesOnlyIssuer)
export const getIssuerRowActions = (issuer, usage, { onEdit, onDelete }) => {
  if (isNamesOnlyIssuer(issuer)) return []

  const deleteHint = getDeleteHint(usage)

  return [
    {
      label: TEXTS.EDIT_ACTION,
      icon: EditIcon,
      onClick: () => onEdit(issuer)
    },
    {
      label: TEXTS.DELETE_ACTION,
      icon: DeleteIcon,
      disabled: Boolean(deleteHint),
      tooltip: deleteHint,
      onClick: () => onDelete(issuer)
    }
  ]
}
