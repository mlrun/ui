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
import { act, renderHook, waitFor } from '@testing-library/react'

import projectsApi from '../../../../../api/projects-api'
import { createStoreWrapper, testIssuers } from '../trustedIssuersTest.utils'
import { useTrustedIssuers } from './useTrustedIssuers.hook'

vi.mock('../../../../../api/projects-api', () => ({ default: { getTrustedIssuers: vi.fn() } }))

const getTrustedIssuers = vi.mocked(projectsApi.getTrustedIssuers)
const dispatch = vi.fn()

const renderUseTrustedIssuers = (projectName = 'default') =>
  renderHook(({ project }) => useTrustedIssuers(project), {
    initialProps: { project: projectName },
    wrapper: createStoreWrapper(dispatch)
  })

const getNotification = () => dispatch.mock.calls.at(-1)?.[0].payload

describe('useTrustedIssuers', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    getTrustedIssuers.mockResolvedValue({ data: testIssuers })
  })

  it('fetches the issuers of the project, loading until they arrive', async () => {
    const { result } = renderUseTrustedIssuers()

    expect(result.current.isLoading).toBe(true)

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.issuers).toEqual(testIssuers)
    expect(result.current.error).toBe('')
    expect(getTrustedIssuers).toHaveBeenCalledWith(
      'default',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
  })

  it('keeps the issuers while they are fetched again', async () => {
    const { result } = renderUseTrustedIssuers()

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    getTrustedIssuers.mockReturnValue(new Promise(() => {}))
    act(() => {
      result.current.refetch()
    })

    expect(result.current.isLoading).toBe(true)
    expect(result.current.issuers).toEqual(testIssuers)
  })

  it('aborts the fetch in progress when it is fetched again and on unmount', async () => {
    const signals = []
    getTrustedIssuers.mockImplementation((project, { signal }) => {
      signals.push(signal)

      return new Promise(() => {})
    })

    const { result, unmount } = renderUseTrustedIssuers()

    act(() => {
      result.current.refetch()
    })
    unmount()

    expect(signals).toHaveLength(2)
    expect(signals.every(signal => signal.aborted)).toBe(true)
  })

  it('shows a failed fetch with a retry, and drops the issuers it no longer knows', async () => {
    getTrustedIssuers.mockRejectedValueOnce({ response: { status: 500 }, message: '' })

    const { result } = renderUseTrustedIssuers()

    await waitFor(() => expect(result.current.error).toBe('Failed to fetch trusted issuers'))

    expect(result.current.issuers).toEqual([])
    expect(getNotification()).toMatchObject({ message: 'Failed to fetch trusted issuers' })

    await act(async () => getNotification().retry())

    expect(result.current.issuers).toEqual(testIssuers)
  })

  it('says "Permission denied" for a 403, without a retry', async () => {
    getTrustedIssuers.mockRejectedValue({ response: { status: 403 } })

    const { result } = renderUseTrustedIssuers()

    await waitFor(() => expect(result.current.error).toBe('Permission denied'))

    expect(getNotification().retry).toBeUndefined()
  })

  it('shows nothing of an aborted fetch', async () => {
    let rejectFetch
    getTrustedIssuers.mockReturnValue(
      new Promise((_, reject) => {
        rejectFetch = reject
      })
    )

    const { unmount } = renderUseTrustedIssuers()

    unmount()
    await act(async () => rejectFetch({ name: 'CanceledError' }))

    expect(dispatch).not.toHaveBeenCalled()
  })
})
