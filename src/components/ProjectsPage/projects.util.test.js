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

import { generateProjectActionsMenu, handleDeleteProjectError } from './projects.util'
import { showErrorNotification } from 'igz-controls/utils/notification.util'

vi.mock('igz-controls/utils/notification.util', async importOriginal => ({
  ...(await importOriginal()),
  showErrorNotification: vi.fn()
}))

vi.mock('../../constants', async importOriginal => ({
  ...(await importOriginal()),
  IS_MF_MODE: true
}))

const getDeleteItem = projectName =>
  generateProjectActionsMenu(
    [{ metadata: { name: projectName }, status: { state: 'online' } }],
    {},
    [],
    vi.fn(),
    vi.fn(),
    vi.fn(),
    vi.fn(),
    vi.fn()
  )[projectName][0].find(item => item.label === 'Delete')

describe('generateProjectActionsMenu', () => {
  it('disables Delete for the default project', () => {
    expect(getDeleteItem('default').disabled).toBe(true)
  })

  it('keeps Delete enabled for other projects', () => {
    expect(getDeleteItem('my-project').disabled).toBe(false)
  })
})

describe('handleDeleteProjectError', () => {
  const forbidden = message => ({
    response: { status: 403, data: { status: { errorMessage: message } } }
  })

  beforeEach(() => showErrorNotification.mockClear())

  it('shows the server reason on 403', () => {
    handleDeleteProjectError(
      forbidden('Project cannot be deleted (name=default)'),
      vi.fn(),
      'default',
      vi.fn(),
      vi.fn()
    )

    expect(showErrorNotification.mock.calls[0][3]).toBe('Project cannot be deleted (name=default)')
  })

  it('falls back to the permission message on 403 without a reason', () => {
    handleDeleteProjectError({ response: { status: 403 } }, vi.fn(), 'p1', vi.fn(), vi.fn())

    expect(showErrorNotification.mock.calls[0][3]).toContain('You do not have permission')
  })
})
