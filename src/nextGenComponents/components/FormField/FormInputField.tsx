import { type ComponentProps, type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { useField } from 'react-final-form'
import { Check, X } from 'lucide-react'

import WarningIcon from 'igz-controls/images/warning.svg?react'

import FormField from './FormField'
import { getFieldHintId } from './formField.utils'
import { Input } from '../../ui/input'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { cn } from '../../lib/utils'
import { getFieldError, getRulesStatus, type ValidationRule } from './validationRules'

export type FormInputFieldProps = Omit<
  ComponentProps<'input'>,
  'name' | 'value' | 'onChange' | 'onBlur' | 'onFocus' | 'required'
> & {
  name: string
  label?: string
  hint?: ReactNode
  required?: boolean
  /** Rules as `getValidationRules()` returns them (igz-controls/utils/validation.util) */
  validationRules?: ValidationRule[]
}

// As igz-controls FormInput: an invalid field shows a warning icon on the right of the input, the icon opens the list
// of the field's rules, each marked as passing or failing. The hint stays under the field.
// Assistive tech gets the required state, the hint and the failing rules from the input itself
const FormInputField = ({
  className,
  disabled = false,
  hint,
  label,
  name,
  required = false,
  validationRules,
  ...inputProps
}: FormInputFieldProps) => {
  const [rulesAreShown, setRulesAreShown] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const validate = useCallback(
    (value: unknown) => getFieldError(value, { disabled, required, validationRules }),
    [disabled, required, validationRules]
  )
  const { input, meta } = useField<string>(name, { validate })
  const isInvalid =
    Boolean(meta.error) && Boolean(meta.touched || meta.modified || meta.submitFailed)
  const rulesStatus = useMemo(
    () => (isInvalid ? getRulesStatus(input.value, { disabled, required, validationRules }) : []),
    [disabled, input.value, isInvalid, required, validationRules]
  )

  const errorId = `${name}-error`
  const describedBy =
    [hint ? getFieldHintId(name) : '', isInvalid ? errorId : ''].filter(Boolean).join(' ') ||
    undefined

  return (
    <FormField
      className={className}
      disabled={disabled}
      hint={hint}
      htmlFor={name}
      label={label}
      name={name}
      required={required}
    >
      {/* the list closes once the value is valid */}
      <Popover open={rulesAreShown && isInvalid} onOpenChange={setRulesAreShown}>
        <PopoverAnchor asChild>
          <div ref={anchorRef} className="relative">
            <Input
              {...inputProps}
              {...input}
              ref={inputRef}
              id={name}
              value={input.value ?? ''}
              disabled={disabled}
              aria-invalid={isInvalid}
              aria-required={required || undefined}
              aria-describedby={describedBy}
              autoComplete="off"
              className={cn(
                'rounded px-4 text-[15px] md:text-[15px]',
                isInvalid ? 'border-igz-danger pr-10' : 'focus:border-igz-secondary'
              )}
              data-testid={`${name}-form-input`}
            />
            {isInvalid && (
              <span id={errorId} className="sr-only">
                {rulesStatus
                  .filter(rule => !rule.isValid)
                  .map(rule => rule.label)
                  .join('. ')}
              </span>
            )}
            {isInvalid && (
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Show the validation rules of ${label ?? name}`}
                  className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
                  data-testid={`${name}-form-field-validation-icon`}
                >
                  <WarningIcon aria-hidden="true" className="size-4" />
                </button>
              </PopoverTrigger>
            )}
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) p-3"
          data-testid={`${name}-form-field-validation-rules`}
          // the focus goes back to the input and stays there: the value can be fixed while the list is open,
          // the rules turn green as it is typed
          onOpenAutoFocus={event => {
            event.preventDefault()
            inputRef.current?.focus()
          }}
          onCloseAutoFocus={event => event.preventDefault()}
          onInteractOutside={event => {
            if (anchorRef.current?.contains(event.target as Node)) event.preventDefault()
          }}
        >
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {rulesStatus.map(rule => (
              <li
                key={rule.name}
                className={cn(
                  'flex items-start gap-2 text-sm',
                  rule.isValid ? 'text-igz-gray' : 'text-igz-primary'
                )}
                data-testid="validation-rule"
                data-valid={rule.isValid}
              >
                {rule.isValid ? (
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-ready" />
                ) : (
                  <X aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-failed" />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </FormField>
  )
}

export default FormInputField
