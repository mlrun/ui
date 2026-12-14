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
import { describe, expect, it, vi } from 'vitest'

import {
  getIssuerRowActions,
  getUsedByLabel,
  getUsedByTooltip,
  isNamesOnlyIssuer
} from './trustedIssuers.util'

const issuer = { name: 'okta', issuer_url: 'https://okta.example.com' }

const getDeleteAction = usage =>
  getIssuerRowActions(issuer, usage, { onEdit: vi.fn(), onDelete: vi.fn() }).find(
    action => action.label === 'Delete'
  )

describe('isNamesOnlyIssuer', () => {
  it('is true for what a caller without the permission gets: the name only', () => {
    expect(isNamesOnlyIssuer({ name: 'a', issuer_url: null, audiences: null })).toBe(true)
    expect(isNamesOnlyIssuer({ name: 'a' })).toBe(true)
  })

  it('is false for a full issuer, also when its optional fields are unset', () => {
    expect(isNamesOnlyIssuer({ name: 'a', issuer_url: 'https://x', audiences: null })).toBe(false)
  })
})

describe('getUsedByLabel and getUsedByTooltip', () => {
  it('uses the singular for one function and the plural for several', () => {
    expect(getUsedByLabel(1)).toBe('1 function')
    expect(getUsedByLabel(3)).toBe('3 functions')
    expect(getUsedByTooltip(1)).toBe('Used by 1 function. Remove it from those functions first.')
    expect(getUsedByTooltip(3)).toBe('Used by 3 functions. Remove it from those functions first.')
  })

  it('shows a dash for an unused issuer', () => {
    expect(getUsedByLabel(0)).toBe('–')
  })
})

describe('getIssuerRowActions', () => {
  it('has no actions for a names-only issuer', () => {
    expect(
      getIssuerRowActions({ name: 'okta', issuer_url: null }, undefined, {
        onEdit: vi.fn(),
        onDelete: vi.fn()
      })
    ).toEqual([])
  })

  it('calls back with the issuer', () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const [edit, remove] = getIssuerRowActions(
      issuer,
      { status: 'loaded', count: 0 },
      { onEdit, onDelete }
    )

    edit.onClick()
    remove.onClick()

    expect(onEdit).toHaveBeenCalledWith(issuer)
    expect(onDelete).toHaveBeenCalledWith(issuer)
  })

  it('blocks Delete while the number of the functions is read, with the reason', () => {
    for (const usage of [undefined, { status: 'loading', count: null }]) {
      expect(getDeleteAction(usage)).toMatchObject({
        disabled: true,
        tooltip: 'Checking whether functions use this issuer…'
      })
    }
  })

  it('blocks Delete of an issuer that functions use', () => {
    expect(getDeleteAction({ status: 'loaded', count: 2 })).toMatchObject({
      disabled: true,
      tooltip: 'Used by 2 functions. Remove it from those functions first.'
    })
  })

  it('frees Delete for an unused issuer and for a count that could not be read', () => {
    for (const usage of [
      { status: 'loaded', count: 0 },
      { status: 'error', count: null }
    ]) {
      expect(getDeleteAction(usage)).toMatchObject({ disabled: false, tooltip: undefined })
    }
  })
})
