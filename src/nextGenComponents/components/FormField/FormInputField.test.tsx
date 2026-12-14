import { describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Form } from 'react-final-form'

import FormInputField, { type FormInputFieldProps } from './FormInputField'
import { REQUIRED_FIELD_MESSAGE, getFieldError, type ValidationRule } from './validationRules'

const httpsRule: ValidationRule = {
  name: 'https',
  label: 'Must be an https:// URL',
  pattern: value => value.startsWith('https://')
}
const lengthRule: ValidationRule = {
  name: 'length',
  label: 'Max 5 characters',
  pattern: /^.{0,5}$/
}

const renderField = (props: Partial<FormInputFieldProps> = {}, initialValue = '') =>
  render(
    <Form initialValues={{ url: initialValue }} onSubmit={() => {}}>
      {({ handleSubmit }) => (
        <form onSubmit={handleSubmit}>
          <FormInputField name="url" label="URL" hint="The address" {...props} />
          <button type="submit">Save</button>
        </form>
      )}
    </Form>
  )

describe('getFieldError', () => {
  it('returns the label of the first failing rule', () => {
    expect(getFieldError('http://too-long', { validationRules: [httpsRule, lengthRule] })).toBe(
      httpsRule.label
    )
    expect(getFieldError('https://a', { validationRules: [httpsRule, lengthRule] })).toBe(
      lengthRule.label
    )
  })

  it('treats an empty optional field and a disabled field as valid', () => {
    expect(getFieldError('', { validationRules: [httpsRule] })).toBeUndefined()
    expect(getFieldError('  ', { required: true })).toBe(REQUIRED_FIELD_MESSAGE)
    expect(
      getFieldError('http://x', { disabled: true, validationRules: [httpsRule] })
    ).toBeUndefined()
  })
})

describe('FormInputField', () => {
  it('shows the label with the required mark and the hint', () => {
    renderField({ required: true })

    expect(screen.getByText('URL')).toBeInTheDocument()
    expect(screen.getByText('*')).toBeInTheDocument()
    expect(screen.getByTestId('url-form-field-hint')).toHaveTextContent('The address')
  })

  it('shows a warning icon on an invalid value and keeps the hint', () => {
    renderField({ validationRules: [httpsRule, lengthRule] })

    const input = screen.getByTestId('url-form-input')

    expect(screen.queryByTestId('url-form-field-validation-icon')).not.toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'http://example.io' } })

    expect(screen.getByTestId('url-form-field-validation-icon')).toBeInTheDocument()
    expect(screen.getByTestId('url-form-field-hint')).toHaveTextContent('The address')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('lists every rule with whether it passes when the icon is clicked', () => {
    renderField({ validationRules: [httpsRule, lengthRule] })

    fireEvent.change(screen.getByTestId('url-form-input'), {
      target: { value: 'https://too-long' }
    })
    fireEvent.click(screen.getByTestId('url-form-field-validation-icon'))

    const rules = within(screen.getByTestId('url-form-field-validation-rules')).getAllByTestId(
      'validation-rule'
    )

    expect(rules.map(rule => [rule.textContent, rule.dataset.valid])).toEqual([
      [httpsRule.label, 'true'],
      [lengthRule.label, 'false']
    ])
  })

  it('lists the required rule for an empty required field', () => {
    renderField({ required: true, validationRules: [httpsRule] })

    const input = screen.getByTestId('url-form-input')

    fireEvent.focus(input)
    fireEvent.blur(input)
    fireEvent.click(screen.getByTestId('url-form-field-validation-icon'))

    expect(screen.getByTestId('url-form-field-validation-rules')).toHaveTextContent(
      REQUIRED_FIELD_MESSAGE
    )
  })

  it('removes the icon once the value is valid', () => {
    renderField({ validationRules: [httpsRule] })

    const input = screen.getByTestId('url-form-input')

    fireEvent.change(input, { target: { value: 'http://example.io' } })
    fireEvent.change(input, { target: { value: 'https://example.io' } })

    expect(screen.queryByTestId('url-form-field-validation-icon')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'false')
  })

  it('does not validate a disabled field', () => {
    renderField({ disabled: true, validationRules: [httpsRule] }, 'http://example.io')

    expect(screen.getByTestId('url-form-input')).toBeDisabled()
    expect(screen.queryByTestId('url-form-field-validation-icon')).not.toBeInTheDocument()
  })

  it('tells assistive tech that the field is required, its hint and its failing rules', () => {
    renderField({ required: true, validationRules: [httpsRule, lengthRule] })

    const input = screen.getByTestId('url-form-input')

    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input).toHaveAccessibleDescription('The address')

    fireEvent.change(input, { target: { value: 'http://too-long' } })

    expect(input).toHaveAccessibleDescription(`The address ${httpsRule.label}. ${lengthRule.label}`)
  })

  it('keeps the rules list open while the value is fixed in the input, and closes it once valid', async () => {
    const hostRule: ValidationRule = {
      name: 'host',
      label: 'Has a host',
      pattern: value => value.length > 'https://'.length
    }

    renderField({ validationRules: [httpsRule, hostRule] })

    const input = screen.getByTestId('url-form-input')

    fireEvent.change(input, { target: { value: 'http://' } })
    fireEvent.click(screen.getByTestId('url-form-field-validation-icon'))

    // the focus goes back to the input
    expect(input).toHaveFocus()

    // going back to the input is not an interaction outside the list (the list listens for them after a tick)
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    fireEvent.pointerDown(input)
    fireEvent.focusIn(input)
    fireEvent.change(input, { target: { value: 'https://' } })

    const rules = within(screen.getByTestId('url-form-field-validation-rules')).getAllByTestId(
      'validation-rule'
    )

    expect(rules.map(rule => rule.dataset.valid)).toEqual(['true', 'false'])

    fireEvent.change(input, { target: { value: 'https://a' } })

    expect(screen.queryByTestId('url-form-field-validation-rules')).not.toBeInTheDocument()
    expect(input).toHaveFocus()
  })

  it('closes the rules list when the focus leaves the field, the value still invalid', async () => {
    renderField({ validationRules: [httpsRule] })

    fireEvent.change(screen.getByTestId('url-form-input'), { target: { value: 'http://' } })
    fireEvent.click(screen.getByTestId('url-form-field-validation-icon'))

    expect(screen.getByTestId('url-form-field-validation-rules')).toBeInTheDocument()

    // the list listens for the interactions outside it after a tick. Tab to the Save button: outside the field
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    fireEvent.focusIn(screen.getByRole('button', { name: 'Save' }))

    expect(screen.queryByTestId('url-form-field-validation-rules')).not.toBeInTheDocument()
    expect(screen.getByTestId('url-form-field-validation-icon')).toBeInTheDocument()
  })

  it('shows the icon of an untouched required field after a failed submit', () => {
    renderField({ required: true })

    expect(screen.queryByTestId('url-form-field-validation-icon')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByTestId('url-form-field-validation-icon')).toBeInTheDocument()
  })
})
