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
import { render, screen } from '@testing-library/react'

import NoData from './NoData'

describe('NoData', () => {
  it('shows the default message', () => {
    render(<NoData />)

    expect(screen.getByTestId('no-data')).toHaveTextContent('No data to show')
    expect(screen.getByText('No data to show').className).toContain('text-lg')
    expect(screen.queryByTestId('no-data-description')).not.toBeInTheDocument()
  })

  it('shows the description and the children under the message', () => {
    render(
      <NoData message="No trusted issuers yet" description="Add your identity provider.">
        <button type="button">Add issuer</button>
      </NoData>
    )

    expect(screen.getByText('No trusted issuers yet').className).toContain('text-xl')
    expect(screen.getByTestId('no-data-description')).toHaveTextContent(
      'Add your identity provider.'
    )
    expect(screen.getByRole('button', { name: 'Add issuer' })).toBeInTheDocument()
  })
})
