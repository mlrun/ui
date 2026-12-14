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
import PropTypes from 'prop-types'
import { RotateCw } from 'lucide-react'
import { Button, Loader } from 'nextGenComponents'

import { ISSUER_USAGE } from '../trustedIssuers.propTypes'
import { REQUEST_STATUS, TRUSTED_ISSUERS_TEXTS as TEXTS } from '../trustedIssuers.constants'
import { getUsedByLabel } from '../trustedIssuers.util'

// The "Used by" cell: a loader while the number of the functions is read, the number, or a button that reads it again
const UsedByCell = ({ onRetry, usage }) => {
  if (!usage || usage.status === REQUEST_STATUS.LOADING) {
    return (
      <span className="inline-flex items-center" data-testid="issuer-used-by-loader">
        <Loader mode="inline" size="sm" variant="secondary" />
      </span>
    )
  }

  if (usage.status === REQUEST_STATUS.ERROR) {
    return (
      <Button
        type="button"
        variant="rounded"
        size="icon"
        className="size-6 min-w-0 text-igz-secondary"
        aria-label={TEXTS.USED_BY_ERROR}
        tooltip={TEXTS.USED_BY_ERROR}
        data-testid="issuer-used-by-retry"
        onClick={event => {
          event.stopPropagation()
          onRetry()
        }}
      >
        <RotateCw aria-hidden="true" />
      </Button>
    )
  }

  return <span data-testid="issuer-used-by">{getUsedByLabel(usage.count)}</span>
}

UsedByCell.propTypes = {
  onRetry: PropTypes.func.isRequired,
  usage: ISSUER_USAGE
}

export default UsedByCell
