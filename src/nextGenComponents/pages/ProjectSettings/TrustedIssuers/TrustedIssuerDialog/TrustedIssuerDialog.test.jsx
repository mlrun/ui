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
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'

import TrustedIssuerDialog from './TrustedIssuerDialog'
import projectsApi from '../../../../../api/projects-api'
import { TRUSTED_ISSUER_DIALOG_TEXTS } from './trustedIssuerDialog.constants'
import { renderWithProviders } from '../trustedIssuersTest.utils'

vi.mock('../../../../../api/projects-api', () => ({
  default: { storeTrustedIssuer: vi.fn() }
}))

const storeTrustedIssuer = vi.mocked(projectsApi.storeTrustedIssuer)
const ABORTABLE = { signal: expect.any(AbortSignal) }

const issuer = {
  name: 'partner-acme',
  issuer_url: 'https://auth.acme.io',
  audiences: ['ecliptos-agent-api'],
  identity_claim: '',
  jwks_url: ''
}

const dispatch = vi.fn()

const renderDialog = (props = {}) => {
  const onClose = vi.fn()
  const onSaved = vi.fn()

  const { router } = renderWithProviders(
    <TrustedIssuerDialog
      issuer={null}
      existingNames={['partner-acme']}
      projectName="default"
      onClose={onClose}
      onSaved={onSaved}
      {...props}
    />,
    dispatch
  )

  return { onClose, onSaved, router }
}

const getNotificationMessages = () => dispatch.mock.calls.map(([action]) => action.payload?.message)

const getFailingRules = name => {
  fireEvent.click(screen.getByTestId(`${name}-form-field-validation-icon`))

  return within(screen.getByTestId(`${name}-form-field-validation-rules`))
    .getAllByTestId('validation-rule')
    .filter(rule => rule.dataset.valid === 'false')
    .map(rule => rule.textContent)
}

const typeInto = (name, value) => {
  const input = screen.getByTestId(`${name}-form-input`)

  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
}

const save = async () => {
  await act(async () => {
    fireEvent.click(screen.getByTestId('trusted-issuer-save'))
  })
}

describe('TrustedIssuerDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('creates an issuer with the filled values', async () => {
    storeTrustedIssuer.mockResolvedValue({ status: 201, data: '' })
    const { onClose, onSaved } = renderDialog()

    expect(screen.getByText('Add trusted issuer')).toBeInTheDocument()
    expect(screen.getByTestId('no-audience-warning')).toHaveTextContent(
      TRUSTED_ISSUER_DIALOG_TEXTS.NO_AUDIENCE_WARNING
    )
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()

    typeInto('name', 'bank-customers')
    typeInto('issuer_url', 'https://login.bank.com')
    fireEvent.change(screen.getByTestId('audiences-form-tags-input'), {
      target: { value: 'fraud-api' }
    })
    fireEvent.keyDown(screen.getByTestId('audiences-form-tags-input'), { key: 'Enter' })

    expect(screen.queryByTestId('no-audience-warning')).not.toBeInTheDocument()

    await save()

    expect(storeTrustedIssuer).toHaveBeenCalledWith(
      'default',
      {
        name: 'bank-customers',
        issuer_url: 'https://login.bank.com',
        audiences: ['fraud-api']
      },
      ABORTABLE
    )
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onSaved).toHaveBeenCalled()
    expect(getNotificationMessages()).toEqual(['Issuer created successfully'])
  })

  it('shows the errors of a taken name and a non-https issuer URL, and does not submit', async () => {
    renderDialog()

    typeInto('name', 'partner-acme')
    typeInto('issuer_url', 'http://example.io')

    // the failing rule of each field is in the rules list of its warning icon
    expect(getFailingRules('name')).toEqual(['Name must be unique'])
    expect(getFailingRules('issuer_url')).toContain('Must be an absolute https:// URL')
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()

    await save()

    expect(storeTrustedIssuer).not.toHaveBeenCalled()
  })

  it('locks name and issuer URL in edit mode and stores the whole edited issuer', async () => {
    storeTrustedIssuer.mockResolvedValue({ status: 201, data: '' })
    renderDialog({ issuer })

    expect(screen.getByText('Edit trusted issuer')).toBeInTheDocument()
    expect(screen.getByTestId('name-form-input')).toBeDisabled()
    expect(screen.getByTestId('issuer_url-form-input')).toBeDisabled()
    // nothing changed yet
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()

    typeInto('identity_claim', 'email')
    await save()

    // the store call replaces the issuer: it carries every field that is set, not only the change
    expect(storeTrustedIssuer).toHaveBeenCalledWith(
      'default',
      {
        name: 'partner-acme',
        issuer_url: 'https://auth.acme.io',
        audiences: ['ecliptos-agent-api'],
        identity_claim: 'email'
      },
      ABORTABLE
    )
    expect(getNotificationMessages()).toEqual(['Issuer edited successfully'])
  })

  it('enables Save in edit mode for an audience typed but not added yet, and saves it', async () => {
    storeTrustedIssuer.mockResolvedValue({ status: 201, data: '' })
    renderDialog({ issuer })

    const tagsInput = screen.getByTestId('audiences-form-tags-input')

    fireEvent.change(tagsInput, { target: { value: 'aud-2' } })

    expect(screen.getByTestId('trusted-issuer-save')).toBeEnabled()

    // pressing Save takes the focus from the field, which adds the audience
    fireEvent.blur(tagsInput)
    await save()

    expect(storeTrustedIssuer).toHaveBeenCalledWith(
      'default',
      {
        name: 'partner-acme',
        issuer_url: 'https://auth.acme.io',
        audiences: ['ecliptos-agent-api', 'aud-2']
      },
      ABORTABLE
    )
  })

  it('keeps the dialog open when the backend rejects the issuer', async () => {
    storeTrustedIssuer.mockRejectedValue({
      response: { status: 400, data: { detail: 'Live issuer check failed' } }
    })
    const { onClose, onSaved } = renderDialog()

    typeInto('name', 'bank-customers')
    typeInto('issuer_url', 'https://unreachable.io')
    await save()

    expect(storeTrustedIssuer).toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByTestId('trusted-issuer-dialog')).toBeInTheDocument()
    // in the dialog: a notification would be under its overlay
    expect(screen.getByTestId('trusted-issuer-save-error')).toHaveTextContent(
      'Live issuer check failed'
    )
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('shows the error of a rejected edit in the dialog, and clears it on the next save', async () => {
    storeTrustedIssuer.mockRejectedValueOnce({
      response: { status: 400, data: { detail: 'jwks_url must be an absolute https URL' } }
    })
    const { onClose } = renderDialog({ issuer })

    typeInto('identity_claim', 'email')
    await save()

    expect(screen.getByTestId('trusted-issuer-save-error')).toHaveTextContent(
      'jwks_url must be an absolute https URL'
    )
    expect(onClose).not.toHaveBeenCalled()

    storeTrustedIssuer.mockResolvedValueOnce({ status: 201, data: '' })
    await save()

    expect(screen.queryByTestId('trusted-issuer-save-error')).not.toBeInTheDocument()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('shows a rejected save out of the scrolled fields, where it is always in sight', async () => {
    storeTrustedIssuer.mockRejectedValue({ response: { status: 400, data: { detail: 'Failed' } } })
    renderDialog({ issuer })

    typeInto('identity_claim', 'email')
    await save()

    expect(screen.getByTestId('dialog-body')).not.toContainElement(
      screen.getByTestId('trusted-issuer-save-error')
    )
  })

  it('hides the no-audience warning as soon as an audience is typed', () => {
    renderDialog()

    const tagsInput = screen.getByTestId('audiences-form-tags-input')

    fireEvent.change(tagsInput, { target: { value: 'f' } })

    expect(screen.queryByTestId('no-audience-warning')).not.toBeInTheDocument()
    expect(screen.getByTestId('audiences-form-field-hint')).toHaveTextContent('Allowed Audience')

    fireEvent.change(tagsInput, { target: { value: '' } })

    expect(screen.getByTestId('no-audience-warning')).toBeInTheDocument()
  })

  it.each([
    'https:idp.example.com',
    'https:/idp.example.com',
    'https:\\\\idp.example.com',
    'https:///idp.example.com'
  ])('rejects %s: it is sent as typed, not as a browser would repair it', url => {
    renderDialog()

    typeInto('issuer_url', url)

    expect(getFailingRules('issuer_url')).toEqual(['Must be an absolute https:// URL'])
  })

  it.each([
    ['an uppercase letter', 'Bank-customers', /Valid characters/],
    ['an underscore', 'bank_customers', /Valid characters/],
    ['a dash at the end', 'bank-', /Must begin and end with/],
    ['a dot next to a dash', 'bank.-customers', /No consecutive characters/]
  ])('rejects a name with %s: the backend takes a Kubernetes DNS-1123 name', (_, name, rule) => {
    renderDialog()

    typeInto('name', name)
    fireEvent.click(screen.getByTestId('name-form-field-validation-icon'))

    const failingRules = within(screen.getByTestId('name-form-field-validation-rules'))
      .getAllByTestId('validation-rule')
      .filter(item => item.dataset.valid === 'false')
      .map(item => item.textContent)

    expect(failingRules.some(label => rule.test(label))).toBe(true)
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()
  })

  it('accepts a DNS-1123 name with dots, dashes and digits', () => {
    renderDialog()

    typeInto('name', 'idp-1.bank-customers')

    expect(screen.queryByTestId('name-form-field-validation-icon')).not.toBeInTheDocument()
  })

  it('closes with Cancel and with Escape without saving', () => {
    const { onClose } = renderDialog()

    fireEvent.click(screen.getByTestId('trusted-issuer-cancel'))
    fireEvent.keyDown(screen.getByTestId('trusted-issuer-dialog'), { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(2)
    expect(storeTrustedIssuer).not.toHaveBeenCalled()
  })

  it.each([
    ['Cancel', () => fireEvent.click(screen.getByTestId('trusted-issuer-cancel'))],
    ['the close icon', () => fireEvent.click(screen.getByTestId('dialog-close-button'))],
    [
      'Escape',
      () => fireEvent.keyDown(screen.getByTestId('trusted-issuer-dialog'), { key: 'Escape' })
    ]
  ])('asks before %s discards the changes', (_, close) => {
    const { onClose } = renderDialog()

    typeInto('name', 'bank-customers')
    close()

    expect(screen.getByTestId('confirm-dialog')).toHaveTextContent('All changes will be lost')

    fireEvent.click(screen.getByTestId('confirm-dialog-cancel'))

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('name-form-input')).toHaveValue('bank-customers')

    close()
    fireEvent.click(screen.getByTestId('confirm-dialog-confirm'))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('asks before an audience typed but not added yet is discarded', () => {
    const { onClose } = renderDialog({ issuer })

    fireEvent.change(screen.getByTestId('audiences-form-tags-input'), { target: { value: 'aud' } })
    fireEvent.click(screen.getByTestId('trusted-issuer-cancel'))

    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it("asks before the browser's Back leaves the changes", async () => {
    const { router } = renderDialog()

    typeInto('name', 'bank-customers')
    await act(() => router.navigate(-1))

    fireEvent.click(screen.getByTestId('confirm-dialog-cancel'))

    expect(router.state.location.pathname).toBe('/projects/default/settings/trusted-issuers')
    expect(screen.getByTestId('name-form-input')).toHaveValue('bank-customers')

    await act(() => router.navigate(-1))
    await act(async () => fireEvent.click(screen.getByTestId('confirm-dialog-confirm')))

    await waitFor(() => expect(router.state.location.pathname).toBe('/projects'))
  })

  it("does not ask on the browser's Back with no changes", async () => {
    const { router } = renderDialog()

    await act(() => router.navigate(-1))

    expect(router.state.location.pathname).toBe('/projects')
  })

  it('treats a taken name with a trailing space as taken', () => {
    renderDialog()

    typeInto('name', 'partner-acme ')

    expect(getFailingRules('name')).toContain('Name must be unique')
  })

  it('rejects an issuer URL with a space in its host', () => {
    renderDialog()

    typeInto('issuer_url', 'https://exa mple.com')

    expect(getFailingRules('issuer_url')).toEqual(['Must be an absolute https:// URL'])
  })

  it('shows the JWKS URL field under Advanced', () => {
    renderDialog()

    expect(screen.getByTestId('jwks_url-form-input')).not.toBeVisible()

    fireEvent.click(screen.getByTestId('collapsible-trigger-Advanced'))

    expect(screen.getByTestId('jwks_url-form-input')).toBeVisible()
  })

  it('keeps Advanced open while its JWKS URL is invalid: the reason Save is disabled stays in sight', () => {
    renderDialog()

    typeInto('name', 'qa-jwks')
    typeInto('issuer_url', 'https://jwks.example.com')
    fireEvent.click(screen.getByTestId('collapsible-trigger-Advanced'))
    typeInto('jwks_url', 'http://jwks.example.com/keys')

    expect(getFailingRules('jwks_url')).toEqual(['Must be an absolute https:// URL'])
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()

    fireEvent.click(screen.getByTestId('collapsible-trigger-Advanced'))

    expect(screen.getByTestId('jwks_url-form-input')).toBeVisible()
    expect(screen.getByTestId('trusted-issuer-save')).toBeDisabled()

    // valid again, it can be collapsed
    typeInto('jwks_url', 'https://jwks.example.com/keys')
    fireEvent.click(screen.getByTestId('collapsible-trigger-Advanced'))

    expect(screen.getByTestId('jwks_url-form-input')).not.toBeVisible()
    expect(screen.getByTestId('trusted-issuer-save')).toBeEnabled()
  })

  it('opens Advanced for an issuer with a JWKS URL', () => {
    renderDialog({ issuer: { ...issuer, jwks_url: 'https://auth.acme.io/keys' } })

    expect(screen.getByTestId('jwks_url-form-input')).toBeVisible()
    expect(screen.getByTestId('jwks_url-form-input')).toHaveValue('https://auth.acme.io/keys')
  })

  it('gives the locked name and issuer URL their full value as a title', () => {
    renderDialog({ issuer })

    expect(screen.getByTestId('name-form-input')).toHaveAttribute('title', 'partner-acme')
    expect(screen.getByTestId('issuer_url-form-input')).toHaveAttribute(
      'title',
      'https://auth.acme.io'
    )
  })

  it("can't be closed or saved again while the save is in progress", async () => {
    let rejectCreate
    storeTrustedIssuer.mockReturnValue(
      new Promise((_, reject) => {
        rejectCreate = reject
      })
    )
    const { onClose } = renderDialog()

    typeInto('name', 'bank-customers')
    typeInto('issuer_url', 'https://login.bank.com')

    const saveButton = screen.getByTestId('trusted-issuer-save')

    await save()

    expect(saveButton).toBeDisabled()
    expect(screen.getByTestId('trusted-issuer-cancel')).toBeDisabled()
    // the fields are locked under a loader: a change made now would be lost
    expect(screen.getByTestId('loader')).toBeInTheDocument()
    expect(screen.getByTestId('dialog-body')).toHaveAttribute('inert')

    fireEvent.keyDown(screen.getByTestId('trusted-issuer-dialog'), { key: 'Escape' })
    fireEvent.click(screen.getByTestId('dialog-close-button'))
    // and no second save
    await save()

    expect(onClose).not.toHaveBeenCalled()
    expect(storeTrustedIssuer).toHaveBeenCalledTimes(1)

    await act(async () => {
      rejectCreate({ response: { status: 400, data: { detail: 'Live issuer check failed' } } })
    })

    expect(screen.getByTestId('trusted-issuer-save-error')).toHaveTextContent(
      'Live issuer check failed'
    )
    expect(saveButton).toBeEnabled()
    expect(screen.queryByTestId('loader')).not.toBeInTheDocument()
    expect(screen.getByTestId('dialog-body')).not.toHaveAttribute('inert')

    fireEvent.click(screen.getByTestId('trusted-issuer-cancel'))
    fireEvent.click(screen.getByTestId('confirm-dialog-confirm'))

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
