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
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

import projectsApi from '../../../../../api/projects-api'
import { createStoreWrapper } from '../trustedIssuersTest.utils'
import { useStoreTrustedIssuer } from './useStoreTrustedIssuer.hook'

vi.mock('../../../../../api/projects-api', () => ({ default: { storeTrustedIssuer: vi.fn() } }))

const storeTrustedIssuer = vi.mocked(projectsApi.storeTrustedIssuer)
const dispatch = vi.fn()
const issuer = { name: 'okta', issuer_url: 'https://okta.example.com' }

const renderUseStoreTrustedIssuer = (isEditMode = false) =>
  renderHook(() => useStoreTrustedIssuer('default', isEditMode), {
    wrapper: createStoreWrapper(dispatch)
  })

describe('useStoreTrustedIssuer', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('stores the issuer, reports the success and resolves as saved', async () => {
    storeTrustedIssuer.mockResolvedValue({ status: 201, data: '' })

    const { result } = renderUseStoreTrustedIssuer(true)

    await expect(result.current(issuer)).resolves.toEqual({ isSaved: true, error: '' })

    expect(storeTrustedIssuer).toHaveBeenCalledWith('default', issuer, {
      signal: expect.any(AbortSignal)
    })
    expect(dispatch.mock.calls.at(-1)[0].payload).toMatchObject({
      message: 'Issuer edited successfully'
    })
  })

  it("resolves to the backend's message of a rejected save, without a notification", async () => {
    storeTrustedIssuer.mockRejectedValue({
      response: { status: 400, data: { detail: 'Live issuer check failed' } }
    })

    const { result } = renderUseStoreTrustedIssuer()

    await expect(result.current(issuer)).resolves.toEqual({
      isSaved: false,
      error: 'Live issuer check failed'
    })
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('aborts a save in progress on unmount, and reports nothing of it', async () => {
    let resolveStore
    let storeSignal
    storeTrustedIssuer.mockImplementation((project, body, { signal }) => {
      storeSignal = signal

      return new Promise(resolve => {
        resolveStore = resolve
      })
    })

    const { result, unmount } = renderUseStoreTrustedIssuer()
    const saving = result.current(issuer)

    unmount()
    await act(async () => resolveStore({ status: 201 }))

    expect(storeSignal.aborted).toBe(true)
    await expect(saving).resolves.toEqual({ isSaved: false, error: '' })
    expect(dispatch).not.toHaveBeenCalled()
  })
})
