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
import { isEqual } from 'lodash-es'

const OPTIONAL_TEXT_FIELDS = ['jwks_url', 'identity_claim']

const trimText = value => (typeof value === 'string' ? value.trim() : '')

export const getIssuerFormInitialValues = issuer => ({
  name: issuer?.name ?? '',
  issuer_url: issuer?.issuer_url ?? '',
  audiences: issuer?.audiences ?? [],
  identity_claim: issuer?.identity_claim ?? '',
  jwks_url: issuer?.jwks_url ?? ''
})

// The store call creates an issuer or replaces the one with the same name, so the body is always the whole issuer:
// an empty optional field is left out, which clears it
export const buildIssuerBody = values => {
  const body = {
    name: trimText(values.name),
    issuer_url: trimText(values.issuer_url)
  }

  if (values.audiences?.length) {
    body.audiences = values.audiences
  }

  OPTIONAL_TEXT_FIELDS.forEach(field => {
    const value = trimText(values[field])

    if (value) {
      body[field] = value
    }
  })

  return body
}

export const hasIssuerChanges = (initialValues, values) =>
  !isEqual(buildIssuerBody(initialValues), buildIssuerBody(values))
