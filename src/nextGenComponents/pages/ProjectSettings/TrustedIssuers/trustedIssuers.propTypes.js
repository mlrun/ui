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

import { REQUEST_STATUS } from './trustedIssuers.constants'

// A trusted issuer as the MLRun API returns it (/projects/{project}/trusted-issuers). A caller without the
// trusted-issuers permission gets the name only; the unset optional fields are null
export const TRUSTED_ISSUER = PropTypes.shape({
  name: PropTypes.string.isRequired,
  issuer_url: PropTypes.string,
  jwks_url: PropTypes.string,
  audiences: PropTypes.arrayOf(PropTypes.string),
  identity_claim: PropTypes.string
})

// The number of the functions that use an issuer, read from the Nuclio dashboard
export const ISSUER_USAGE = PropTypes.shape({
  status: PropTypes.oneOf(Object.values(REQUEST_STATUS)).isRequired,
  count: PropTypes.number
})
