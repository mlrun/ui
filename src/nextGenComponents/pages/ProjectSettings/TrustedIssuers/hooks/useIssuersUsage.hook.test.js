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

import nuclioApi from '../../../../../api/nuclio'
import { useIssuersUsage } from './useIssuersUsage.hook'

vi.mock('../../../../../api/nuclio', () => ({
  default: { getTrustedIssuerFunctionsCount: vi.fn() }
}))

const getFunctionsCount = vi.mocked(nuclioApi.getTrustedIssuerFunctionsCount)

const renderUseIssuersUsage = (names, projectName = 'default') =>
  renderHook(({ project, issuerNames }) => useIssuersUsage(project, issuerNames), {
    initialProps: { project: projectName, issuerNames: names }
  })

// the requests the hook made, by issuer name: their signal and the functions that end them
const trackRequests = () => {
  const requests = {}

  getFunctionsCount.mockImplementation(
    (project, name, { signal }) =>
      new Promise((resolve, reject) => {
        requests[name] = [...(requests[name] ?? []), { signal, resolve, reject }]
      })
  )

  return requests
}

describe('useIssuersUsage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('reads the count of each issuer, each on its own', async () => {
    const requests = trackRequests()
    const { result } = renderUseIssuersUsage(['bank', 'acme'])

    expect(result.current.usageByName).toEqual({
      bank: { status: 'loading', count: null },
      acme: { status: 'loading', count: null }
    })
    expect(getFunctionsCount).toHaveBeenCalledWith('default', 'bank', {
      signal: expect.any(AbortSignal)
    })

    await act(async () => requests.bank[0].resolve({ data: { count: 3 } }))

    expect(result.current.usageByName.bank).toEqual({ status: 'loaded', count: 3 })
    expect(result.current.usageByName.acme.status).toBe('loading')
  })

  it('marks a failed request, and a response without a number, as an error', async () => {
    const requests = trackRequests()
    const { result } = renderUseIssuersUsage(['bank', 'acme'])

    await act(async () => {
      requests.bank[0].reject({ response: { status: 500 } })
      requests.acme[0].resolve({ data: {} })
    })

    expect(result.current.usageByName).toEqual({
      bank: { status: 'error', count: null },
      acme: { status: 'error', count: null }
    })
  })

  it('reads an issuer again on retry, aborting the request in progress and ignoring its late answer', async () => {
    const requests = trackRequests()
    const { result } = renderUseIssuersUsage(['bank'])

    act(() => result.current.retryUsage('bank'))

    expect(requests.bank[0].signal.aborted).toBe(true)

    await act(async () => requests.bank[1].resolve({ data: { count: 1 } }))
    await act(async () => requests.bank[0].resolve({ data: { count: 9 } }))

    expect(result.current.usageByName.bank).toEqual({ status: 'loaded', count: 1 })
  })

  it('drops a known count while it is read again', async () => {
    const requests = trackRequests()
    const { result } = renderUseIssuersUsage(['bank'])

    await act(async () => requests.bank[0].resolve({ data: { count: 0 } }))
    act(() => result.current.retryUsage('bank'))

    expect(result.current.usageByName.bank).toEqual({ status: 'loading', count: null })
  })

  it('reads only the new issuers when the list changes, and aborts the removed ones', async () => {
    const requests = trackRequests()
    const { rerender, result } = renderUseIssuersUsage(['bank', 'acme'])

    await act(async () => requests.bank[0].resolve({ data: { count: 3 } }))
    rerender({ project: 'default', issuerNames: ['bank', 'okta'] })

    expect(requests.acme[0].signal.aborted).toBe(true)
    expect(requests.bank).toHaveLength(1)
    expect(requests.okta).toHaveLength(1)
    expect(result.current.usageByName).toEqual({
      bank: { status: 'loaded', count: 3 },
      okta: { status: 'loading', count: null }
    })
  })

  it('aborts every request on unmount', async () => {
    const requests = trackRequests()
    const { unmount } = renderUseIssuersUsage(['bank', 'acme'])

    await waitFor(() => expect(Object.keys(requests)).toHaveLength(2))
    unmount()

    expect(requests.bank[0].signal.aborted && requests.acme[0].signal.aborted).toBe(true)
  })
})
