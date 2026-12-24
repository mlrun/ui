import { type FocusEvent, type KeyboardEvent, type ReactNode, useState } from 'react'
import { useField } from 'react-final-form'
import { X } from 'lucide-react'

import Badge from '../Badge'
import FormField from '../FormField/FormField'
import { getFieldHintId } from '../FormField/formField.utils'
import { cn, FOCUS_RING_CLASSES } from '../../lib/utils'

const COMMIT_KEYS = ['Enter', ' ', ',']
// a pasted list ("a, b c") is split as the typed one
const SEPARATORS = /[\s,]+/

export type FormTagsInputProps = {
  className?: string
  disabled?: boolean
  hint?: ReactNode
  label?: string
  name: string
  placeholder?: string
  /**
   * Called with the typed value when it would add a tag (it becomes one on Enter, Space, Comma or blur), and with ''
   * otherwise, e.g. to enable the Save button of a form that it would change
   */
  onDraftChange?: (draft: string) => void
}

// A field of free-text values (a string array): Enter, Space or Comma adds the typed value, Backspace in an empty
// input takes the last value back for editing
const FormTagsInput = ({
  className,
  disabled = false,
  hint,
  label,
  name,
  placeholder = '',
  onDraftChange
}: FormTagsInputProps) => {
  const { input } = useField<string[]>(name)
  const [draft, setDraft] = useState('')
  const tags = Array.isArray(input.value) ? input.value : []

  const getNewTags = (value: string, currentTags: string[]) => {
    const values = value
      .split(SEPARATORS)
      .map(item => item.trim())
      .filter(Boolean)

    return values.filter(
      (item, index) => !currentTags.includes(item) && values.indexOf(item) === index
    )
  }

  const updateDraft = (value: string, currentTags: string[] = tags) => {
    setDraft(value)
    // only a draft that would add a tag is a pending change (blur drops the values that are tags already)
    onDraftChange?.(getNewTags(value, currentTags).length > 0 ? value : '')
  }

  const commitDraft = () => {
    const newTags = getNewTags(draft, tags)

    if (newTags.length > 0) {
      input.onChange([...tags, ...newTags])
    }

    updateDraft('')
  }

  const removeTag = (tagToRemove: string) => {
    input.onChange(tags.filter(tag => tag !== tagToRemove))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (COMMIT_KEYS.includes(event.key)) {
      event.preventDefault()
      commitDraft()
    } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
      event.preventDefault()
      updateDraft(tags[tags.length - 1], tags.slice(0, -1))
      input.onChange(tags.slice(0, -1))
    }
  }

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    commitDraft()
    input.onBlur(event)
  }

  return (
    <FormField
      className={className}
      disabled={disabled}
      hint={hint}
      htmlFor={name}
      label={label}
      name={name}
    >
      <div
        className={cn(
          'flex min-h-10 w-full flex-wrap items-center gap-1 rounded border border-solid border-input bg-background px-4 py-1',
          // as the text inputs of the form fields (FormInputField)
          'focus-within:border-igz-secondary',
          disabled && 'cursor-not-allowed opacity-50'
        )}
      >
        {tags.map(tag => (
          <Badge key={tag} label={tag} variant="neutral" data-testid="form-field-tag">
            <span className="max-w-[240px] truncate">{tag}</span>
            {!disabled && (
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                className={cn(
                  'inline-flex cursor-pointer items-center rounded-sm border-0 bg-transparent p-0 text-current',
                  FOCUS_RING_CLASSES
                )}
                onClick={() => removeTag(tag)}
              >
                <X aria-hidden="true" />
              </button>
            )}
          </Badge>
        ))}
        <input
          id={name}
          aria-describedby={hint ? getFieldHintId(name) : undefined}
          autoComplete="off"
          className="min-w-[120px] flex-1 border-0 bg-transparent py-0.5 text-[15px] text-igz-primary outline-none placeholder:text-[#C4C2C8] disabled:cursor-not-allowed"
          data-testid={`${name}-form-tags-input`}
          disabled={disabled}
          onBlur={handleBlur}
          onChange={event => updateDraft(event.target.value)}
          onFocus={input.onFocus}
          onKeyDown={handleKeyDown}
          placeholder={tags.length === 0 ? placeholder : ''}
          value={draft}
        />
      </div>
    </FormField>
  )
}

export default FormTagsInput
