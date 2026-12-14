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
// The steps of the Trusted issuers tab of the project settings (ML-13215), shown in ORIS mode only.
// The selectors are in the page object (project-settings.po.js, trustedIssuersTab).
import axios from 'axios'
import { expect } from '@playwright/test'
import { Given, When, Then } from '../support/world.js'
import { test_port, test_url, workerHeaders } from '../../config.js'
import { waitForPageQuiet } from '../common-tools/element.js'
import projectSettings from '../common/page-objects/project-settings.po.js'

const tab = projectSettings.trustedIssuersTab

// the MLRun API, through the app to the mock server instance of this Playwright worker (scripts/mockServer.js)
const MLRUN_API_URL = `http://${test_url}:${test_port}/api/v1`

const getIssuerRow = (page, name) =>
  page.locator(tab.Issuer_Rows, {
    has: page.locator(tab.Issuer_Name, { hasText: new RegExp(`^${name}$`) })
  })

const getDialogInput = (page, field) => page.locator(tab.getDialogInput(field))

const addAudiences = async (page, audiences) => {
  const tagsInput = page.locator(tab.Audiences_Input)

  for (const audience of audiences) {
    await tagsInput.fill(audience)
    await tagsInput.press('Enter')
  }
}

// rows: | field | value |, `audiences` is comma-separated
const fillIssuerForm = async (page, dataTable) => {
  for (const [field, value] of dataTable.rows()) {
    if (field === 'audiences') {
      await addAudiences(
        page,
        value
          .split(',')
          .map(audience => audience.trim())
          .filter(Boolean)
      )
    } else {
      if (field === 'jwks_url' && !(await getDialogInput(page, field).isVisible())) {
        await page.locator(tab.Advanced_Toggle).click()
      }

      await getDialogInput(page, field).fill(value)
    }
  }
}

const saveIssuerForm = async page => {
  await page.locator(tab.Save_Button).click()
  await waitForPageQuiet(page)
}

// the row's actions show on hover
const clickRowAction = async (page, name, action) => {
  const row = getIssuerRow(page, name)

  // Delete is blocked while the number of the functions that use the issuer is read
  await expect(row.locator(tab.Issuer_Used_By_Loader)).toHaveCount(0)
  await row.hover()
  await row.locator(tab.getRowAction(action)).click()
}

// e.g. an issuer that a project's owner added, for a member who can only read them: the request plays the owner
Given(
  '{string} trusted issuer is added to {string} project on the backend',
  async function (name, project) {
    const response = await axios.post(
      `${MLRUN_API_URL}/projects/${project}/trusted-issuers`,
      { name, issuer_url: `https://${name}.example.com` },
      {
        headers: { ...workerHeaders(), 'x-mock-act-as-trusted-issuers-manager': 'true' },
        validateStatus: () => true
      }
    )

    expect(response.status, `Adding "${name}" issuer: ${JSON.stringify(response.data)}`).toBe(201)
  }
)

When('add a trusted issuer:', async function (dataTable) {
  await this.page.locator(tab.Add_Issuer_Button).click()
  await expect(this.page.locator(tab.Issuer_Dialog)).toBeVisible()
  await fillIssuerForm(this.page, dataTable)
  await saveIssuerForm(this.page)
})

When('edit {string} trusted issuer:', async function (name, dataTable) {
  await clickRowAction(this.page, name, 'Edit')
  await expect(this.page.locator(tab.Issuer_Dialog)).toBeVisible()
  await fillIssuerForm(this.page, dataTable)
  await saveIssuerForm(this.page)
})

When('delete {string} trusted issuer', async function (name) {
  await clickRowAction(this.page, name, 'Delete')
  await this.page.locator(tab.Confirm_Dialog).getByRole('button', { name: 'Delete' }).click()
  await waitForPageQuiet(this.page)
})

Then('the trusted issuers empty state is shown', async function () {
  await expect(this.page.locator(tab.Empty_State)).toContainText('No trusted issuers yet')
})

Then('{string} trusted issuer is shown with {string} usage', async function (name, usage) {
  await expect(getIssuerRow(this.page, name).locator(tab.Issuer_Used_By)).toHaveText(usage)
})

// what a member without the permission gets of an issuer: its name only
Then('{string} trusted issuer shows only its name', async function (name) {
  const row = getIssuerRow(this.page, name)

  await expect(row.locator(tab.Issuer_Url)).toHaveText('–')
  await expect(row.locator(tab.Audience_Not_Set)).toHaveCount(0)
})

Then('{string} trusted issuer has {string} audiences', async function (name, audiences) {
  const audienceCell = getIssuerRow(this.page, name).locator(tab.Issuer_Audiences)

  for (const audience of audiences.split(',').map(value => value.trim())) {
    await expect(audienceCell).toContainText(audience)
  }
})

Then('{string} trusted issuer has no audience set', async function (name) {
  await expect(getIssuerRow(this.page, name).locator(tab.Audience_Not_Set)).toBeVisible()
})

Then(
  'deleting {string} trusted issuer is disabled with the {string} hint',
  async function (name, hint) {
    const row = getIssuerRow(this.page, name)
    const deleteButton = row.locator(tab.getRowAction('Delete'))

    await row.hover()
    await expect(deleteButton).toBeDisabled()
    await deleteButton.hover()
    await expect(this.page.getByRole('tooltip')).toContainText(hint)
  }
)

// a rejected save: the dialog stays open with the error (the notifications are under its overlay)
Then('the trusted issuer modal is still open with the {string} error', async function (error) {
  await expect(this.page.locator(tab.Issuer_Dialog)).toBeVisible()
  await expect(this.page.locator(tab.Save_Error)).toContainText(error)
})

Then('the trusted issuers are read-only', async function () {
  await expect(this.page.locator(tab.Add_Issuer_Button)).toHaveCount(0)
  await expect(this.page.locator(tab.Row_Actions)).toHaveCount(0)
})

Then('the trusted issuers table is shown', async function () {
  await expect(this.page.locator(tab.Issuers_Table)).toBeVisible()
})
