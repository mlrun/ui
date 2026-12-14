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
import { createStoreWrapper, testIssuers } from '../trustedIssuersTest.utils'
import { useDeleteTrustedIssuer } from './useDeleteTrustedIssuer.hook'

vi.mock('../../../../../api/projects-api', () => ({ default: { deleteTrustedIssuer: vi.fn() } }))

const deleteTrustedIssuer = vi.mocked(projectsApi.deleteTrustedIssuer)
const dispatch = vi.fn()
const onDeleted = vi.fn()
const onDeleteFailed = vi.fn()
const [issuer] = testIssuers

const renderUseDelete = () =>
  renderHook(() => useDeleteTrustedIssuer('default', { onDeleted, onDeleteFailed }), {
    wrapper: createStoreWrapper(dispatch)
  })

const getNotifications = () => dispatch.mock.calls.map(([action]) => action.payload.message)

describe('useDeleteTrustedIssuer', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('asks for a confirmation, then deletes, notifies and reports the end', async () => {
    deleteTrustedIssuer.mockResolvedValue({ status: 204 })

    const { result } = renderUseDelete()

    act(() => result.current.requestDelete(issuer))

    expect(result.current).toMatchObject({ issuerToDelete: issuer, isConfirmOpen: true })

    await act(async () => result.current.confirmDelete())

    expect(deleteTrustedIssuer).toHaveBeenCalledWith('default', 'partner-acme', {
      signal: expect.any(AbortSignal)
    })
    expect(getNotifications()).toEqual(['Issuer deleted successfully'])
    expect(onDeleted).toHaveBeenCalledTimes(1)
    expect(onDeleteFailed).not.toHaveBeenCalled()
    // the issuer stays while the confirmation fades out
    expect(result.current).toMatchObject({ isConfirmOpen: false, issuerToDelete: issuer })
  })

  it("shows the backend's message of a refused delete, reports the refused issuer and the end", async () => {
    deleteTrustedIssuer.mockRejectedValue({
      response: {
        status: 409,
        data: { detail: "MLRunConflictError('Trusted issuer is used by 2 functions')" }
      }
    })

    const { result } = renderUseDelete()

    act(() => result.current.requestDelete(issuer))
    await act(async () => result.current.confirmDelete())

    expect(getNotifications()).toEqual([
      "MLRunConflictError('Trusted issuer is used by 2 functions')"
    ])
    expect(onDeleteFailed).toHaveBeenCalledWith(issuer)
    expect(onDeleted).toHaveBeenCalledTimes(1)
    expect(result.current.isConfirmOpen).toBe(false)
  })

  it("can't be cancelled or confirmed again while the delete is in progress", () => {
    deleteTrustedIssuer.mockReturnValue(new Promise(() => {}))

    const { result } = renderUseDelete()

    act(() => result.current.requestDelete(issuer))
    act(() => result.current.confirmDelete())
    act(() => result.current.cancelDelete())
    act(() => result.current.confirmDelete())

    expect(result.current).toMatchObject({ isConfirmOpen: true, isDeleting: true })
    expect(deleteTrustedIssuer).toHaveBeenCalledTimes(1)
  })

  it('cancels the confirmation without deleting', () => {
    const { result } = renderUseDelete()

    act(() => result.current.requestDelete(issuer))
    act(() => result.current.cancelDelete())

    expect(result.current.isConfirmOpen).toBe(false)
    expect(deleteTrustedIssuer).not.toHaveBeenCalled()
  })

  it('aborts a delete in progress on unmount, and reports nothing of it', async () => {
    let rejectDelete
    let signal
    deleteTrustedIssuer.mockImplementation((project, name, config) => {
      signal = config.signal

      return new Promise((_, reject) => {
        rejectDelete = reject
      })
    })

    const { result, unmount } = renderUseDelete()

    act(() => result.current.requestDelete(issuer))
    act(() => result.current.confirmDelete())
    unmount()
    await act(async () => rejectDelete({ name: 'CanceledError' }))

    expect(signal.aborted).toBe(true)
    expect(dispatch).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
