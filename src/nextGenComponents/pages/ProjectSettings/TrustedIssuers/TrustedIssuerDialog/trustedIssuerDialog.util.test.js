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
import { describe, expect, it } from 'vitest'

import {
  buildIssuerBody,
  getIssuerFormInitialValues,
  hasIssuerChanges
} from './trustedIssuerDialog.util'

const fullIssuer = {
  name: 'bank',
  issuer_url: 'https://login.bank.com',
  audiences: ['api'],
  identity_claim: 'email',
  jwks_url: 'https://login.bank.com/keys'
}

describe('getIssuerFormInitialValues', () => {
  it('turns the unset fields of the API (null) into empty values', () => {
    expect(
      getIssuerFormInitialValues({ name: 'a', issuer_url: 'https://a', audiences: null })
    ).toEqual({
      name: 'a',
      issuer_url: 'https://a',
      audiences: [],
      identity_claim: '',
      jwks_url: ''
    })
  })

  it('is empty to add an issuer', () => {
    expect(getIssuerFormInitialValues(null)).toEqual({
      name: '',
      issuer_url: '',
      audiences: [],
      identity_claim: '',
      jwks_url: ''
    })
  })
})

describe('buildIssuerBody', () => {
  it('trims values and leaves out the empty optional fields', () => {
    expect(
      buildIssuerBody({
        name: ' bank ',
        issuer_url: 'https://login.bank.com ',
        audiences: [],
        identity_claim: '  ',
        jwks_url: ''
      })
    ).toEqual({ name: 'bank', issuer_url: 'https://login.bank.com' })
  })

  it('always has the whole issuer, as the store call replaces it', () => {
    const initialValues = getIssuerFormInitialValues(fullIssuer)

    expect(buildIssuerBody({ ...initialValues, audiences: ['api', 'loans'] })).toEqual({
      ...fullIssuer,
      audiences: ['api', 'loans']
    })
  })

  it('clears a removed value by leaving it out', () => {
    const initialValues = getIssuerFormInitialValues(fullIssuer)

    expect(
      buildIssuerBody({ ...initialValues, audiences: [], identity_claim: '', jwks_url: '' })
    ).toEqual({ name: 'bank', issuer_url: 'https://login.bank.com' })
  })
})

describe('hasIssuerChanges', () => {
  const initialValues = getIssuerFormInitialValues(fullIssuer)

  it('finds no change in the initial values, nor in values that are only padded', () => {
    expect(hasIssuerChanges(initialValues, { ...initialValues })).toBe(false)
    expect(hasIssuerChanges(initialValues, { ...initialValues, identity_claim: ' email ' })).toBe(
      false
    )
  })

  it('finds a changed, added or removed value', () => {
    expect(hasIssuerChanges(initialValues, { ...initialValues, identity_claim: 'sub' })).toBe(true)
    expect(hasIssuerChanges(initialValues, { ...initialValues, audiences: ['api', 'x'] })).toBe(
      true
    )
    expect(hasIssuerChanges(initialValues, { ...initialValues, jwks_url: '' })).toBe(true)
  })
})
