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
import { fireEvent, render, screen } from '@testing-library/react'
import { TooltipProvider } from 'nextGenComponents'

import UsedByCell from './UsedByCell'

const renderCell = props =>
  render(
    <TooltipProvider>
      <UsedByCell onRetry={vi.fn()} {...props} />
    </TooltipProvider>
  )

describe('UsedByCell', () => {
  it('shows the loader of the library while the count is read, or before it is asked for', () => {
    for (const usage of [undefined, { status: 'loading', count: null }]) {
      const { unmount } = renderCell({ usage })

      expect(screen.getByTestId('issuer-used-by-loader')).toContainElement(
        screen.getByTestId('loader')
      )
      expect(screen.queryByTestId('issuer-used-by')).not.toBeInTheDocument()

      unmount()
    }
  })

  it('shows the count with its unit, and a dash for none', () => {
    const { unmount } = renderCell({ usage: { status: 'loaded', count: 1 } })

    expect(screen.getByTestId('issuer-used-by')).toHaveTextContent('1 function')

    unmount()
    renderCell({ usage: { status: 'loaded', count: 0 } })

    expect(screen.getByTestId('issuer-used-by')).toHaveTextContent('–')
  })

  it('shows a button that reads the count again when it could not be read', () => {
    const onRetry = vi.fn()

    renderCell({ usage: { status: 'error', count: null }, onRetry })
    fireEvent.click(screen.getByRole('button', { name: /Couldn't load the number of functions/ }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
