import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Form } from 'react-final-form'

import FormTagsInput from './FormTagsInput'

const renderTagsInput = (
  initialTags: string[] = [],
  disabled = false,
  onDraftChange?: (draft: string) => void
) => {
  let currentValues: { audiences?: string[] } = {}

  render(
    <Form initialValues={{ audiences: initialTags }} onSubmit={() => {}}>
      {({ values }) => {
        currentValues = values

        return (
          <FormTagsInput
            name="audiences"
            label="Audience"
            placeholder="Add a value"
            disabled={disabled}
            hint="Allowed Audience"
            onDraftChange={onDraftChange}
          />
        )
      }}
    </Form>
  )

  return {
    input: screen.getByTestId('audiences-form-tags-input'),
    getTags: () => currentValues.audiences
  }
}

describe('FormTagsInput', () => {
  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
    ['Comma', ',']
  ])('commits the typed value on %s', (_, key) => {
    const { input, getTags } = renderTagsInput()

    fireEvent.change(input, { target: { value: ' fraud-api ' } })
    fireEvent.keyDown(input, { key })

    expect(getTags()).toEqual(['fraud-api'])
    expect(input).toHaveValue('')
    expect(screen.getByTestId('form-field-tag')).toHaveTextContent('fraud-api')
  })

  it('ignores empty and duplicate values', () => {
    const { input, getTags } = renderTagsInput(['fraud-api'])

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'fraud-api' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(getTags()).toEqual(['fraud-api'])
  })

  it('splits a pasted list on commas and spaces, without duplicates', () => {
    const { input, getTags } = renderTagsInput(['fraud-api'])

    fireEvent.change(input, { target: { value: 'p1,p2 p3, fraud-api,p1' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(getTags()).toEqual(['fraud-api', 'p1', 'p2', 'p3'])
  })

  it('reports the typed value that is not a tag yet', () => {
    const onDraftChange = vi.fn()
    const { input } = renderTagsInput([], false, onDraftChange)

    fireEvent.change(input, { target: { value: 'cards' } })
    expect(onDraftChange).toHaveBeenLastCalledWith('cards')

    fireEvent.blur(input)
    expect(onDraftChange).toHaveBeenLastCalledWith('')
  })

  it('reports no draft that only repeats the tags', () => {
    const onDraftChange = vi.fn()
    const { input } = renderTagsInput(['a'], false, onDraftChange)

    fireEvent.change(input, { target: { value: 'a' } })
    expect(onDraftChange).toHaveBeenLastCalledWith('')

    fireEvent.change(input, { target: { value: 'a b' } })
    expect(onDraftChange).toHaveBeenLastCalledWith('a b')
  })

  it('shows the keyboard focus of a remove button', () => {
    renderTagsInput(['fraud-api'])

    expect(screen.getByRole('button', { name: 'Remove fraud-api' }).className).toContain(
      'focus-visible:outline'
    )
  })

  it('describes the input with the hint', () => {
    const { input } = renderTagsInput()

    expect(input).toHaveAccessibleDescription('Allowed Audience')
  })

  it('turns the last tag back into editable text on Backspace in an empty input', () => {
    const { input, getTags } = renderTagsInput(['fraud-api', 'loans-api'])

    fireEvent.keyDown(input, { key: 'Backspace' })

    expect(getTags()).toEqual(['fraud-api'])
    expect(input).toHaveValue('loans-api')
  })

  it('removes a tag with its remove button and commits the draft on blur', () => {
    const { input, getTags } = renderTagsInput(['fraud-api', 'loans-api'])

    fireEvent.click(screen.getByRole('button', { name: 'Remove fraud-api' }))
    expect(getTags()).toEqual(['loans-api'])

    fireEvent.change(input, { target: { value: 'cards-api' } })
    fireEvent.blur(input)
    expect(getTags()).toEqual(['loans-api', 'cards-api'])
  })

  it('has no remove buttons when disabled', () => {
    const { input } = renderTagsInput(['fraud-api'], true)

    expect(input).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove fraud-api' })).not.toBeInTheDocument()
  })
})
