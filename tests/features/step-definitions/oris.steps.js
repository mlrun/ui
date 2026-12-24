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
// The steps of the scenarios that run the app in ORIS (Module Federation) mode, where project changes go to the leader
// (Orca) and its authorization service: see tests/features/common/actions/oris.actions.js
import { expect } from '@playwright/test'
import { Given, When, Then } from '../support/world.js'
import { test_port, test_url } from '../../config.js'
import { waitForPageQuiet } from '../common-tools/element.js'
import { navigateToPage } from '../common/actions/common.action.js'
import {
  ORCA_DESIRED_STATES,
  createLeaderProject,
  enableOrisMode,
  getLeaderProject,
  getLeaderProjectMembers,
  recordLeaderPolicyReads,
  recordLeaderProjectUpdates,
  recordMlrunProjectSaves,
  setLeaderProjectMembers,
  transferLeaderProjectOwner,
  verifyOrisApiProxy
} from '../common/actions/oris.actions.js'

const NOTIFICATION = '#overlay_container .notification__body'
const SETTINGS_TABS = '.content-menu__tab'
const OWNER_NAME = '.settings__owner-row .row-name'
const OWNER_SEARCH_INPUT = '.change-owner input'
const DESCRIPTION_TEXTAREA = 'textarea#description'

const getMemberRow = (page, member) =>
  page.locator('.members-table .table-row', {
    has: page.locator('.member-name', { hasText: new RegExp(`^${member}$`) })
  })

// `a, b` -> ['a', 'b'], an empty cell -> []
const parseMembers = cell =>
  cell
    .split(',')
    .map(member => member.trim())
    .filter(Boolean)

const parseMembership = dataTable =>
  Object.fromEntries(dataTable.rows().map(([role, members]) => [role, parseMembers(members)]))

const getProjectUpdates = (world, project) =>
  (world.testContext.leaderUpdates ?? []).filter(update => update.project === project)

const getProjectSaves = (world, project) =>
  (world.testContext.mlrunSaves ?? []).filter(save => save.project === project)

// The precondition of every ORIS scenario, before its first navigation
Given('the app runs in ORIS mode', async function () {
  await verifyOrisApiProxy()
  await enableOrisMode(this.page)

  this.testContext.leaderUpdates = []
  this.testContext.mlrunSaves = []
  recordLeaderProjectUpdates(this.page, this.testContext.leaderUpdates)
  this.testContext.leaderPolicyReads = []
  recordLeaderPolicyReads(this.page, this.testContext.leaderPolicyReads)
  recordMlrunProjectSaves(this.page, this.testContext.mlrunSaves)
})

Given('{string} project is created on the leader by {string}', async function (project, owner) {
  await createLeaderProject(project, owner)
})

// e.g. the owner changed in another tab, or by another user, after the page was loaded
Given('the leader transfers {string} project to {string}', async function (project, owner) {
  await transferLeaderProjectOwner(project, owner)
})

// rows: | role | members |, the role is the leader's key (e.g. `viewer`), the members are comma-separated
Given('the leader adds members to {string} project:', async function (project, dataTable) {
  await setLeaderProjectMembers(project, parseMembership(dataTable))
})

Given(
  'the leader replaces the members of {string} project with:',
  async function (project, dataTable) {
    await setLeaderProjectMembers(project, parseMembership(dataTable), { override: true })
  }
)

When('open the {string} tab of {string} project settings', async function (tab, project) {
  await navigateToPage(
    this.page,
    `http://${test_url}:${test_port}/projects/${project}/settings/${tab}`
  )
  await waitForPageQuiet(this.page)
})

When('change the project description to {string}', async function (description) {
  const textarea = this.page.locator(DESCRIPTION_TEXTAREA)
  const project = this.page.url().match(/\/projects\/([^/]+)\//)[1]
  const savesBefore = getProjectSaves(this, project).length

  // the op id the save has to carry: the app reads the leader's current one right before saving
  this.testContext.leaderOpIdBeforeSave = (await getLeaderProject(project)).status.opId

  await textarea.fill(description)
  // the General tab saves when a field loses the focus
  await textarea.blur()
  await expect
    .poll(() => getProjectSaves(this, project).length, {
      message: `The description change of the "${project}" project is not sent to MLRun`
    })
    .toBeGreaterThan(savesBefore)
  await waitForPageQuiet(this.page)
})

When('change the project owner to {string} in the owner box', async function (owner) {
  const ownerBox = this.page.locator('.change-owner')
  const applyButton = ownerBox.getByRole('button', { name: 'Apply' })

  await this.page.locator(OWNER_SEARCH_INPUT).fill(owner)
  // the owner box picks the matching user once its debounced search answers
  await expect(applyButton).toBeEnabled()
  await applyButton.click()
  await waitForPageQuiet(this.page)
})

When('remove {string} member from project members', async function (member) {
  const row = getMemberRow(this.page, member)

  // the row's actions show on hover
  await row.hover()
  await row.locator('.member-actions button').click()
  await this.page.getByRole('button', { name: 'Remove member' }).click()
})

When('apply the project members changes', async function () {
  await this.page.locator('.apply-discard-buttons').getByRole('button', { name: 'Apply' }).click()
  await waitForPageQuiet(this.page)
})

Then('the project owner in the owner box is {string}', async function (owner) {
  await expect(this.page.locator(OWNER_NAME)).toHaveText(owner)
})

Then('{string} member is shown with the {string} role', async function (member, role) {
  await expect(getMemberRow(this.page, member).locator('.member-roles')).toContainText(role)
})

Then('{string} member is not shown', async function (member) {
  await expect(getMemberRow(this.page, member)).toHaveCount(0)
})

const waitForPageToHandleResponses = async page => {
  await waitForPageQuiet(page)
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)))
}

Then('the project settings tabs are {string}', async function (tabs) {
  await waitForPageToHandleResponses(this.page)
  expect(await this.page.locator(SETTINGS_TABS).allInnerTexts(), 'The tabs shown').toEqual(
    parseMembers(tabs)
  )
})

Then('no notification is shown', async function () {
  await waitForPageToHandleResponses(this.page)
  expect(await this.page.locator(NOTIFICATION).allInnerTexts(), 'The notifications shown').toEqual(
    []
  )
})

Then(
  'the leader answers the policies request of {string} project with {int}',
  async function (project, status) {
    const getStatuses = () =>
      this.testContext.leaderPolicyReads
        .filter(read => read.project === project)
        .map(read => read.status)

    await expect
      .poll(() => getStatuses().length > 0, {
        message: `No policies request of the "${project}" project: ${JSON.stringify(this.testContext.leaderPolicyReads)}`
      })
      .toBe(true)
    await waitForPageToHandleResponses(this.page)
    const statuses = getStatuses()

    expect(
      statuses.every(readStatus => readStatus === status),
      `The policies requests of the "${project}" project answered with ${statuses}, expected ${status}`
    ).toBe(true)
  }
)

// MLRun accepted the last settings save (200): its `status.op_id` was the op id the leader had (a stale one gets a 409),
// and its owner is the given one (a stale owner would transfer the ownership back). Until ORIS-5417 the save goes to
// MLRun with the whole project, which forwards a change of the common fields to the leader (ML-13217)
Then(
  'the last settings save of {string} project is accepted by MLRun with {string} owner',
  async function (project, owner) {
    const lastSave = () => getProjectSaves(this, project).at(-1)

    await expect
      .poll(() => lastSave()?.status, {
        message: `The last settings save of the "${project}" project: ${JSON.stringify(lastSave())}`
      })
      .toBe(200)
    expect(lastSave().body.spec.owner).toBe(owner)
    expect(lastSave().body.status.op_id).toBe(this.testContext.leaderOpIdBeforeSave)
  }
)

// The settings save reached the leader: MLRun forwarded the changed description (ML-13217), which started a new leader
// operation, so the op id moved on from the one the save carried
Then(
  '{string} project has {string} description on the leader',
  async function (project, description) {
    const leaderProject = await getLeaderProject(project)

    expect(leaderProject.spec.description).toBe(description)
    expect(leaderProject.status.opId).not.toBe(this.testContext.leaderOpIdBeforeSave)
  }
)

Then(
  'the last update of {string} project requests the {string} state from the leader',
  async function (project, state) {
    const lastUpdate = () => getProjectUpdates(this, project).at(-1)

    await expect
      .poll(() => lastUpdate()?.body?.spec?.desiredState, {
        message: `The last update of the "${project}" project: ${JSON.stringify(lastUpdate())}`
      })
      .toBe(ORCA_DESIRED_STATES[state])
    await expect.poll(() => lastUpdate().status).toBe(202)
  }
)

Then('{string} project is {string} on the leader', async function (project, state) {
  await expect.poll(async () => (await getLeaderProject(project)).status.state).toBe(state)
})

Then('{string} project is owned by {string} on the leader', async function (project, owner) {
  expect((await getLeaderProject(project)).spec.owner).toBe(owner)
})

// rows: | role | members |, the role is its display name (e.g. `Viewer`), the members are comma-separated
Then('the members of {string} project on the leader are:', async function (project, dataTable) {
  const expected = parseMembership(dataTable)
  const actual = await getLeaderProjectMembers(project)

  Object.entries(expected).forEach(([role, members]) => {
    expect([...(actual[role] ?? [])].sort(), `The ${role} members`).toEqual([...members].sort())
  })
})
