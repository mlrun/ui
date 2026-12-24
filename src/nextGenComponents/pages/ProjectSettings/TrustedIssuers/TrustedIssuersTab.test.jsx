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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'

import TrustedIssuersTab from './TrustedIssuersTab'
import nuclioApi from '../../../../api/nuclio'
import projectsApi from '../../../../api/projects-api'
import { renderWithProviders, testIssuers, testUsedByCounts } from './trustedIssuersTest.utils'

// The tab with its hooks, against mocked APIs. The requests' own cases (aborts, retries, races) are the hooks' tests
vi.mock('@tanstack/react-virtual', () => import('../../../testUtils/mockVirtualizer'))
vi.mock('../../../../api/projects-api', () => ({
  default: { getTrustedIssuers: vi.fn(), deleteTrustedIssuer: vi.fn() }
}))
vi.mock('../../../../api/nuclio', () => ({
  default: { getTrustedIssuerFunctionsCount: vi.fn() }
}))

const getTrustedIssuers = vi.mocked(projectsApi.getTrustedIssuers)
const deleteTrustedIssuer = vi.mocked(projectsApi.deleteTrustedIssuer)
const getFunctionsCount = vi.mocked(nuclioApi.getTrustedIssuerFunctionsCount)
const dispatch = vi.fn()

const renderTab = (canManage = true) =>
  renderWithProviders(<TrustedIssuersTab canManage={canManage} />, dispatch)

const getRow = name => {
  const row = screen.getByText(name).closest('tr')

  if (!row) throw new Error(`No row for ${name}`)

  return row
}

// the rows with their counts: Delete is blocked until a row's count is read
const findRows = async () => {
  await screen.findAllByTestId('issuer-name')
  await waitFor(() => expect(screen.queryByTestId('issuer-used-by-loader')).not.toBeInTheDocument())
}

const getNotificationMessages = () => dispatch.mock.calls.map(([action]) => action.payload?.message)

const confirmDeleteOf = async name => {
  fireEvent.click(within(getRow(name)).getByTestId('row-action-Delete'))
  await act(async () => {
    fireEvent.click(screen.getByTestId('confirm-dialog-confirm'))
  })
}

describe('TrustedIssuersTab', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  beforeEach(() => {
    vi.resetAllMocks()
    getTrustedIssuers.mockResolvedValue({ data: testIssuers })
    getFunctionsCount.mockImplementation((project, name) =>
      Promise.resolve({ data: { count: testUsedByCounts[name] ?? 0 } })
    )
  })

  describe('list', () => {
    it('shows the loader while the issuers load', async () => {
      renderTab()

      expect(screen.getByTestId('loader')).toBeInTheDocument()

      await findRows()

      expect(screen.queryByTestId('loader')).not.toBeInTheDocument()
    })

    it.each([
      ['a list', testIssuers],
      ['no issuers', []]
    ])('shows only the loader until the role of the user is known, with %s', async (_, data) => {
      getTrustedIssuers.mockResolvedValue({ data })

      await act(async () => {
        renderWithProviders(<TrustedIssuersTab canManage={false} isRoleLoading />, dispatch)
      })

      expect(screen.getByTestId('loader')).toBeInTheDocument()
      expect(screen.queryByTestId('trusted-issuers-table')).not.toBeInTheDocument()
      expect(screen.queryByTestId('trusted-issuers-empty')).not.toBeInTheDocument()
    })

    it('lists the issuers by name, case-insensitively, with their audiences and usage', async () => {
      getTrustedIssuers.mockResolvedValue({
        data: [...testIssuers, { name: 'Okta', issuer_url: 'https://okta.io', audiences: ['x'] }]
      })

      renderTab()

      await findRows()

      expect(screen.getAllByTestId('issuer-name').map(name => name.textContent)).toEqual([
        'bank-customers',
        'Okta',
        'partner-acme'
      ])
      expect(within(getRow('bank-customers')).getByTestId('issuer-used-by')).toHaveTextContent(
        '3 functions'
      )
      expect(within(getRow('bank-customers')).getByTestId('issuer-audiences')).toHaveTextContent(
        'ecliptos-agent-api'
      )
      expect(within(getRow('partner-acme')).getByTestId('issuer-used-by')).toHaveTextContent('–')
      expect(within(getRow('partner-acme')).getByTestId('audience-not-set')).toBeInTheDocument()
    })

    it('renders the table before the counts, with a loader in their cells', async () => {
      getFunctionsCount.mockReturnValue(new Promise(() => {}))

      renderTab()

      await screen.findAllByTestId('issuer-name')

      expect(getRow('bank-customers')).toHaveTextContent('https://login.bank.com')
      expect(screen.getAllByTestId('issuer-used-by-loader')).toHaveLength(2)
    })

    it('keeps an open list of audiences open when the count of another issuer arrives', async () => {
      // a narrow cell: the audiences that don't fit go to the "+N" list
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function () {
        return this.dataset.testid === 'badge-cell' ? 150 : (this.textContent?.length ?? 0) * 10
      })
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback) {
            this.callback = callback
          }
          observe() {
            this.callback([])
          }
          unobserve() {}
          disconnect() {}
        }
      )
      let resolveCount
      getTrustedIssuers.mockResolvedValue({
        data: [testIssuers[0], { ...testIssuers[1], audiences: ['fraud-api', 'loans-api'] }]
      })
      getFunctionsCount.mockImplementation((project, name) =>
        name === 'partner-acme'
          ? new Promise(resolve => {
              resolveCount = resolve
            })
          : Promise.resolve({ data: { count: 3 } })
      )

      renderTab()

      fireEvent.click(await screen.findByTestId('badge-cell-overflow'))

      const audiencesList = screen.getByTestId('badge-cell-hidden-badges')

      await act(async () => resolveCount({ data: { count: 2 } }))

      expect(getRow('partner-acme')).toHaveTextContent('2 functions')
      expect(audiencesList).toBeInTheDocument()
    })

    it('sorts by the number of the functions, also by the counts that arrive later', async () => {
      let resolveCount
      getFunctionsCount.mockImplementation((project, name) =>
        name === 'partner-acme'
          ? new Promise(resolve => {
              resolveCount = resolve
            })
          : Promise.resolve({ data: { count: 3 } })
      )
      const getNames = () => screen.getAllByTestId('issuer-name').map(name => name.textContent)

      renderTab()

      await screen.findByTestId('issuer-used-by')
      const header = screen.getByTestId('data-table-header-button-Used by')

      fireEvent.click(header)
      if (getNames()[0] !== 'bank-customers') fireEvent.click(header)

      expect(getNames()).toEqual(['bank-customers', 'partner-acme'])

      await act(async () => resolveCount({ data: { count: 5 } }))

      expect(getNames()).toEqual(['partner-acme', 'bank-customers'])
    })

    it('reads a count again from its cell when it could not be read', async () => {
      getFunctionsCount.mockRejectedValueOnce({ response: { status: 500 } })

      renderTab()

      const retryButton = await screen.findByTestId('issuer-used-by-retry')

      getFunctionsCount.mockResolvedValue({ data: { count: 3 } })
      fireEvent.click(retryButton)

      await waitFor(() => expect(screen.getAllByTestId('issuer-used-by')).toHaveLength(2))
      expect(screen.queryByTestId('issuer-used-by-retry')).not.toBeInTheDocument()
    })

    it('shows the names only that a member without the permission gets, with no actions', async () => {
      getTrustedIssuers.mockResolvedValue({
        data: [{ name: 'okta-prod', issuer_url: null, jwks_url: null, audiences: null }]
      })

      // even when the UI thinks the user can manage them: the backend decides
      renderTab(true)

      await findRows()

      const row = getRow('okta-prod')

      expect(within(row).getByTestId('issuer-url')).toHaveTextContent('–')
      expect(within(row).getByTestId('issuer-audiences')).toHaveTextContent('–')
      expect(within(row).queryByTestId('audience-not-set')).not.toBeInTheDocument()
      expect(within(row).queryByTestId('row-action-Edit')).not.toBeInTheDocument()
    })
  })

  describe('empty and error states', () => {
    it('shows the empty state with an Add button', async () => {
      getTrustedIssuers.mockResolvedValue({ data: [] })

      renderTab()

      const emptyState = await screen.findByTestId('trusted-issuers-empty')

      expect(emptyState).toHaveTextContent('No trusted issuers yet')
      expect(within(emptyState).getByTestId('add-trusted-issuer')).toBeInTheDocument()
    })

    it('tells a member who cannot manage the issuers that the owners add them', async () => {
      getTrustedIssuers.mockResolvedValue({ data: [] })

      renderTab(false)

      const emptyState = await screen.findByTestId('trusted-issuers-empty')

      expect(emptyState).toHaveTextContent(
        'Only project owners and admins can add trusted issuers.'
      )
      expect(within(emptyState).queryByTestId('add-trusted-issuer')).not.toBeInTheDocument()
    })

    it('shows the error of a failed fetch instead of the empty state', async () => {
      getTrustedIssuers.mockRejectedValue({ response: { status: 403 } })

      renderTab()

      expect(await screen.findByTestId('trusted-issuers-error')).toHaveTextContent(
        'Permission denied'
      )
      expect(screen.queryByTestId('add-trusted-issuer')).not.toBeInTheDocument()
    })
  })

  describe('row actions', () => {
    it('has no actions and no Add button for a member who cannot manage the issuers', async () => {
      renderTab(false)

      await findRows()

      expect(screen.queryByTestId('add-trusted-issuer')).not.toBeInTheDocument()
      expect(screen.queryByTestId('row-action-Edit')).not.toBeInTheDocument()
      expect(screen.queryByTestId('row-action-Delete')).not.toBeInTheDocument()
    })

    it('blocks Delete while the count is read and for an issuer in use, with the reason', async () => {
      let resolveCount
      getFunctionsCount.mockImplementation((project, name) =>
        name === 'partner-acme'
          ? new Promise(resolve => {
              resolveCount = resolve
            })
          : Promise.resolve({ data: { count: 3 } })
      )

      renderTab()

      await screen.findAllByTestId('issuer-name')

      const partnerDelete = within(getRow('partner-acme')).getByTestId('row-action-Delete')

      expect(partnerDelete).toHaveAttribute('aria-disabled', 'true')

      fireEvent.focus(partnerDelete)

      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'Checking whether functions use this issuer…'
      )

      await act(async () => resolveCount({ data: { count: 0 } }))

      expect(partnerDelete).not.toHaveAttribute('aria-disabled')
      expect(within(getRow('bank-customers')).getByTestId('row-action-Delete')).toHaveAttribute(
        'aria-disabled',
        'true'
      )
    })

    it('rejects the name of a listed issuer in the add dialog', async () => {
      renderTab()

      await findRows()
      fireEvent.click(screen.getByTestId('add-trusted-issuer'))

      const saveButton = screen.getByTestId('trusted-issuer-save')

      fireEvent.change(screen.getByTestId('issuer_url-form-input'), {
        target: { value: 'https://new.io' }
      })
      fireEvent.change(screen.getByTestId('name-form-input'), { target: { value: 'new-issuer' } })

      expect(saveButton).toBeEnabled()

      fireEvent.change(screen.getByTestId('name-form-input'), { target: { value: 'partner-acme' } })

      expect(saveButton).toBeDisabled()
    })

    it('opens the edit dialog with the issuer', async () => {
      renderTab()

      await findRows()

      fireEvent.click(within(getRow('partner-acme')).getByTestId('row-action-Edit'))

      const dialog = screen.getByTestId('trusted-issuer-dialog')

      expect(dialog).toHaveTextContent('Edit trusted issuer')
      expect(within(dialog).getByTestId('name-form-input')).toHaveValue('partner-acme')
    })
  })

  describe('delete', () => {
    it('deletes an issuer after the confirmation and fetches the list again', async () => {
      deleteTrustedIssuer.mockResolvedValue({ status: 204 })

      renderTab()

      await findRows()
      fireEvent.click(within(getRow('partner-acme')).getByTestId('row-action-Delete'))

      expect(screen.getByTestId('confirm-dialog')).toHaveTextContent(
        'You are trying to delete the trusted issuer "partner-acme".'
      )

      await act(async () => {
        fireEvent.click(screen.getByTestId('confirm-dialog-confirm'))
      })

      expect(deleteTrustedIssuer).toHaveBeenCalledWith('default', 'partner-acme', expect.anything())
      await waitFor(() => expect(getTrustedIssuers).toHaveBeenCalledTimes(2))
      expect(getNotificationMessages()).toContain('Issuer deleted successfully')
    })

    it('blocks the list while it reloads: its issuers may be changed already', async () => {
      let resolveReload
      getTrustedIssuers.mockResolvedValueOnce({ data: testIssuers })
      getTrustedIssuers.mockReturnValueOnce(
        new Promise(resolve => {
          resolveReload = resolve
        })
      )
      deleteTrustedIssuer.mockResolvedValue({ status: 204 })

      renderTab()

      await findRows()
      await confirmDeleteOf('partner-acme')

      const editButton = within(getRow('bank-customers')).getByTestId('row-action-Edit')

      expect(editButton.closest('[inert]')).not.toBeNull()

      await act(async () => resolveReload({ data: [testIssuers[1]] }))

      expect(
        within(getRow('bank-customers')).getByTestId('row-action-Edit').closest('[inert]')
      ).toBeNull()
    })

    it('cancels the confirmation without deleting', async () => {
      renderTab()

      await findRows()
      fireEvent.click(within(getRow('partner-acme')).getByTestId('row-action-Delete'))
      fireEvent.click(screen.getByTestId('confirm-dialog-cancel'))

      await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument())
      expect(deleteTrustedIssuer).not.toHaveBeenCalled()
    })

    it('shows a refused delete, fetches the list and the count of the issuer again', async () => {
      deleteTrustedIssuer.mockRejectedValue({
        response: { status: 409, data: { detail: 'Trusted issuer is used by 2 functions' } }
      })

      renderTab()

      await findRows()
      await confirmDeleteOf('partner-acme')

      expect(getNotificationMessages()).toContain('Trusted issuer is used by 2 functions')
      await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(getTrustedIssuers).toHaveBeenCalledTimes(2))
      expect(
        getFunctionsCount.mock.calls.filter(([, name]) => name === 'partner-acme')
      ).toHaveLength(2)
    })
  })
})
