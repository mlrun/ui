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
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useReducer } from 'react'
import { Provider } from 'react-redux'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import MembersPopUp from './MembersPopUp'
import ProjectSettingsMembers from '../ProjectSettingsMembers/ProjectSettingsMembers'
import projectsIguazioApi from '../../api/projects-iguazio-api'
import { generateMembers } from '../../components/ProjectSettings/projectSettings.util'
import { initialMembersState, membersReducer } from './membersReducer'

vi.mock('../../constants', async importOriginal => ({
  ...(await importOriginal()),
  IS_MF_MODE: true
}))
vi.mock('../../api/projects-iguazio-api', () => ({
  default: { getProjectPolicies: vi.fn(), setProjectMembership: vi.fn() }
}))

const store = {
  dispatch: vi.fn(),
  getState: () => ({}),
  subscribe: () => () => {}
}

const buildMembersState = ({ groupIds, members }) => ({
  activeUser: {
    data: { attributes: { username: 'userx', user_group_ids: new Set(groupIds) } }
  },
  members,
  groupedOriginalMembers: {},
  projectInfo: { id: 'project-a' },
  projectAuthorizationRoles: [
    { spec: { displayName: 'Admin', role: 'admin' } },
    { spec: { displayName: 'Viewer', role: 'viewer' } }
  ]
})

const groupMember = (id, modification = '') => ({
  id,
  name: `group-${id}`,
  type: 'user_group',
  role: 'Admin',
  initialRole: 'Admin',
  modification
})

const mockLeaderPolicies = items =>
  projectsIguazioApi.getProjectPolicies.mockResolvedValue({ data: { items } })

const renderAndApply = async membersState => {
  const changeMembersCallback = vi.fn()

  render(
    <Provider store={store}>
      <MembersPopUp
        changeMembersCallback={changeMembersCallback}
        membersDispatch={vi.fn()}
        membersState={membersState}
      />
    </Provider>
  )

  await act(async () => {
    fireEvent.click(screen.getByText('Apply'))
  })

  return changeMembersCallback
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = '<div id="overlay_container"></div>'
  projectsIguazioApi.setProjectMembership.mockResolvedValue({})
})

describe('MembersPopUp "user is still a member" check (MF mode)', () => {
  beforeEach(() => {
    mockLeaderPolicies([])
  })

  it('keeps the user a member when a group they belong to (by ID) still has a role', async () => {
    const callback = await renderAndApply(
      buildMembersState({
        groupIds: ['group-uuid-1'],
        members: [groupMember('group-uuid-1'), groupMember('group-uuid-2', 'delete')]
      })
    )

    expect(callback).toHaveBeenCalledWith(true)
  })

  it('drops the user when the only group giving them a role is removed', async () => {
    const callback = await renderAndApply(
      buildMembersState({
        groupIds: ['group-uuid-2'],
        members: [groupMember('group-uuid-1'), groupMember('group-uuid-2', 'delete')]
      })
    )

    expect(callback).toHaveBeenCalledWith(false)
  })

  it('does not match a group by its name', async () => {
    const callback = await renderAndApply(
      buildMembersState({
        groupIds: ['group-uuid-1'],
        members: [
          { ...groupMember('other-uuid'), name: 'group-uuid-1' },
          groupMember('group-uuid-2', 'delete')
        ]
      })
    )

    expect(callback).toHaveBeenCalledWith(false)
  })
})

describe('MembersPopUp save (MF mode)', () => {
  it('keeps the roles of a member the save did not touch', async () => {
    const membersState = {
      ...buildMembersState({
        groupIds: [],
        members: [
          { id: 'userx', name: 'userx', type: 'user', role: 'Admin', initialRole: 'Admin' },
          groupMember('group-uuid-1', 'delete')
        ]
      }),
      projectAuthorizationRoles: [
        {
          spec: { displayName: 'Admin', role: 'admin' },
          status: { assignedMembers: [{ id: 'userx' }, { id: 'group-uuid-1' }] }
        },
        {
          spec: { displayName: 'Viewer', role: 'viewer' },
          status: { assignedMembers: [{ id: 'userx' }] }
        }
      ]
    }

    mockLeaderPolicies(membersState.projectAuthorizationRoles)
    await renderAndApply(membersState)

    expect(projectsIguazioApi.setProjectMembership).toHaveBeenCalledWith('project-a', {
      membership: { admin: { values: ['userx'] }, viewer: { values: ['userx'] } },
      override: true
    })
  })
})

describe('Members tab save (MF mode)', () => {
  const buildPolicies = (admins, viewers = []) =>
    [
      ['Admin', 'admin', admins],
      ['Viewer', 'viewer', viewers]
    ].map(([displayName, role, ids]) => ({
      spec: { displayName, role },
      status: { assignedMembers: ids.map(id => ({ id, name: id, kind: 'user' })) }
    }))

  const changeMembersCallback = vi.fn()

  const buildLoadedState = () => {
    const actions = []

    generateMembers(
      { data: { items: buildPolicies(['userx', 'dave']) } },
      action => actions.push(action),
      'project-a'
    )

    return actions.reduce(membersReducer, initialMembersState)
  }

  const MembersTab = () => {
    const [membersState, membersDispatch] = useReducer(membersReducer, undefined, buildLoadedState)

    return (
      <ProjectSettingsMembers
        changeMembersCallback={changeMembersCallback}
        loading={membersState.loading}
        membersDispatch={membersDispatch}
        membersState={membersState}
        projectMembersIsShown
      />
    )
  }

  const getRow = name => screen.queryByText(name)?.closest('.table-row')
  const click = element => act(async () => fireEvent.click(element))
  const removeDaveAndApply = async () => {
    render(
      <Provider store={store}>
        <MembersTab />
      </Provider>
    )
    await click(getRow('dave').querySelector('.member-actions button'))
    await click(screen.getByText('Remove member'))
    await click(screen.getByText('Apply'))
  }
  const getNotifications = () =>
    store.dispatch.mock.calls.map(([action]) => action.payload?.message).filter(Boolean)

  it('refuses the save and shows the current members when they were changed elsewhere', async () => {
    mockLeaderPolicies(buildPolicies(['userx', 'dave'], ['added-in-vera']))
    await removeDaveAndApply()

    expect(projectsIguazioApi.setProjectMembership).not.toHaveBeenCalled()
    expect(changeMembersCallback).not.toHaveBeenCalled()
    expect(getRow('added-in-vera')).toBeTruthy()
    expect(getRow('dave')).toBeTruthy()
    expect(getNotifications()).toEqual([
      expect.stringContaining('the project members were changed elsewhere')
    ])
  })

  it('shows the loader instead of the members until the save ends', async () => {
    projectsIguazioApi.getProjectPolicies.mockReturnValue(new Promise(() => {}))
    await removeDaveAndApply()

    expect(screen.queryByText('Apply')).toBeNull()
    expect(getRow('userx')).toBeFalsy()
  })

  it.each([
    ['the current members cannot be read', 'getProjectPolicies'],
    ['the save fails', 'setProjectMembership']
  ])('keeps the edits, which can still be discarded, when %s', async (_, failedRequest) => {
    mockLeaderPolicies(buildPolicies(['userx', 'dave']))
    projectsIguazioApi[failedRequest].mockRejectedValue(new Error('Network Error'))
    await removeDaveAndApply()

    expect(changeMembersCallback).not.toHaveBeenCalled()
    expect(getNotifications()).toHaveLength(1)
    expect(getRow('dave')).toBeFalsy()

    await click(screen.getByText('Discard'))
    await click(within(document.getElementById('overlay_container')).getByText('Discard'))

    expect(getRow('dave')).toBeTruthy()
  })
})
