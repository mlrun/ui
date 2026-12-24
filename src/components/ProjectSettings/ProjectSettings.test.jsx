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
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router'
import { configureStore } from '@reduxjs/toolkit'

import ProjectSettings from './ProjectSettings'
import projectsIguazioApi from '../../api/projects-iguazio-api'

// What the page tells the Trusted issuers tab about the user's role, in every state of the roles requests
vi.mock('../../constants', async importOriginal => ({
  ...(await importOriginal()),
  IS_MF_MODE: true
}))
vi.mock('../../api/projects-iguazio-api', () => ({
  default: { getActiveUser: vi.fn(), getProjectPolicies: vi.fn() }
}))
vi.mock('../../common/Breadcrumbs/Breadcrumbs', () => ({ default: () => null }))
vi.mock('../../elements/ContentMenu/ContentMenu', () => ({ default: () => null }))
vi.mock('../../elements/ProjectSettingsGeneral/ProjectSettingsGeneral', () => ({
  default: () => null
}))
vi.mock('../../elements/ProjectSettingsMembers/ProjectSettingsMembers', () => ({
  default: () => null
}))
vi.mock('../../elements/ProjectSettingsSecrets/ProjectSettingsSecrets', () => ({
  default: () => null
}))
vi.mock('../../nextGenComponents/pages/ProjectSettings/TrustedIssuers/TrustedIssuersTab', () => ({
  default: ({ canManage, isRoleLoading }) => (
    <div data-testid="tab">
      {isRoleLoading ? 'loading' : canManage ? 'manageable' : 'read-only'}
    </div>
  )
}))

const getActiveUser = vi.mocked(projectsIguazioApi.getActiveUser)
const getProjectPolicies = vi.mocked(projectsIguazioApi.getProjectPolicies)

const policiesOwnedBy = username => ({
  data: {
    items: [
      {
        spec: { displayName: 'Owner' },
        status: { assignedMembers: [{ id: username, name: username, kind: 'user' }] }
      }
    ]
  }
})

const getSpec = projectMembership => ({ feature_flags: { project_membership: projectMembership } })

const renderPage = (projectMembership = 'enabled', appState = {}) => {
  const store = configureStore({
    reducer: {
      appStore: (
        state = { frontendSpec: getSpec(projectMembership), ...appState },
        { type, payload }
      ) => (type === 'setAppState' ? { ...state, ...payload } : state),
      projectStore: () => ({ projectsToDelete: [], loading: false, project: {} }),
      notificationStore: (state = {}) => state
    }
  })

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/projects/default/settings/trusted-issuers']}>
        <Routes>
          <Route path="/projects/:projectName/settings/:pageTab" element={<ProjectSettings />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  )

  return payload => act(() => store.dispatch({ type: 'setAppState', payload }))
}

const expectTab = text => waitFor(() => expect(screen.getByTestId('tab')).toHaveTextContent(text))

describe('ProjectSettings: the Trusted issuers tab', () => {
  // the tooltips of the page render into it
  const overlayContainer = document.createElement('div')

  overlayContainer.id = 'overlay_container'

  beforeAll(() => document.body.append(overlayContainer))
  afterAll(() => overlayContainer.remove())

  beforeEach(() => {
    vi.resetAllMocks()
    getActiveUser.mockResolvedValue({
      data: { metadata: { id: 'id', username: 'userx' }, relationships: [] }
    })
  })

  it('is loading, not read-only, until the roles are fetched', async () => {
    let resolvePolicies
    getProjectPolicies.mockReturnValue(
      new Promise(resolve => {
        resolvePolicies = resolve
      })
    )

    renderPage()

    await expectTab('loading')

    resolvePolicies(policiesOwnedBy('userx'))

    await expectTab('manageable')
  })

  it('is read-only for a user who is not an owner or an admin', async () => {
    getProjectPolicies.mockResolvedValue(policiesOwnedBy('bob'))

    renderPage()

    await expectTab('read-only')
  })

  it('is read-only when the user may not read the roles', async () => {
    getProjectPolicies.mockRejectedValue({ response: { status: 403 } })

    renderPage()

    await expectTab('read-only')
  })

  it('leaves the decision to the backend when the roles request fails', async () => {
    getProjectPolicies.mockRejectedValue({ response: { status: 500 } })

    renderPage()

    await expectTab('manageable')
  })

  it('does not wait for the roles when project membership is disabled', async () => {
    renderPage('disabled')

    await expectTab('manageable')
    expect(getProjectPolicies).not.toHaveBeenCalled()
  })

  it('is loading, not manageable, until the frontend spec tells whether the roles matter', async () => {
    getProjectPolicies.mockResolvedValue(policiesOwnedBy('bob'))

    const setAppState = renderPage('enabled', { frontendSpec: {} })

    await expectTab('loading')

    setAppState({ frontendSpec: getSpec('enabled') })

    expect(screen.getByTestId('tab')).toHaveTextContent('loading')
    await expectTab('read-only')
  })

  it('does not load forever when the frontend spec could not be fetched', async () => {
    const setAppState = renderPage('enabled', { frontendSpec: {} })

    await expectTab('loading')

    setAppState({ frontendSpecPopupIsOpened: true })

    await expectTab('manageable')
  })
})
