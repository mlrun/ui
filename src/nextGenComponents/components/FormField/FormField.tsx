import { type ReactNode } from 'react'

import { cn } from '../../lib/utils'
import { getFieldHintId } from './formField.utils'

export type FormFieldProps = {
  children: ReactNode
  className?: string
  /** Shown under the control. The errors are not: the control shows them, as igz-controls FormInput */
  hint?: ReactNode
  htmlFor?: string
  label?: string
  name: string
  required?: boolean
  disabled?: boolean
}

// The label / control / hint layout of a form field (igz-controls FormInput, nextGen look)
const FormField = ({
  children,
  className,
  hint,
  htmlFor,
  label,
  name,
  required = false,
  disabled = false
}: FormFieldProps) => (
  <div className={cn('flex flex-col gap-1', className)} data-testid={`${name}-form-field`}>
    {label && (
      <label
        htmlFor={htmlFor}
        className={cn(
          'flex items-center gap-0.5 h-4 text-xs font-normal text-igz-secondary',
          disabled && 'opacity-60'
        )}
      >
        {label}
        {required && (
          <span aria-hidden="true" className="text-igz-danger">
            *
          </span>
        )}
      </label>
    )}
    {children}
    {hint && (
      <div
        id={getFieldHintId(name)}
        className="text-sm text-igz-primary"
        data-testid={`${name}-form-field-hint`}
      >
        {hint}
      </div>
    )}
  </div>
)

export default FormField
