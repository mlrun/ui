import {
  checkPatternsValidity,
  getValidationRules as getRules
} from 'igz-controls/utils/validation.util'

export type ValidationRule = {
  name: string
  label: string
  pattern: RegExp | ((value: string) => boolean)
  async?: boolean
}

export const REQUIRED_FIELD_MESSAGE = 'This field is required'

// `getValidationRules` of igz-controls/utils/validation.util, typed for FormInputField
export const getValidationRules = (
  type: string,
  additionalRules?: ValidationRule | ValidationRule[]
): ValidationRule[] => getRules(type, additionalRules) as ValidationRule[]

type FieldValidationOptions = {
  disabled?: boolean
  required?: boolean
  validationRules?: ValidationRule[]
}

export type ValidationRuleStatus = {
  name: string
  label: string
  isValid: boolean
}

// Every rule of a value with whether it passes, as the rules menu of igz-controls FormInput lists them. An empty field
// has only the required rule (none when it is optional), a disabled field has none
export const getRulesStatus = (
  value: unknown,
  { disabled, required, validationRules }: FieldValidationOptions
): ValidationRuleStatus[] => {
  if (disabled) return []

  const text = value == null ? '' : String(value)

  if (text.trim().length === 0) {
    return required ? [{ name: 'required', label: REQUIRED_FIELD_MESSAGE, isValid: false }] : []
  }

  const [rules] = checkPatternsValidity(validationRules ?? [], text) as [
    Array<ValidationRule & { isValid: boolean }>,
    boolean
  ]

  return rules.map(({ name, label, isValid }) => ({ name, label, isValid }))
}

// The error of the first failing rule, as igz-controls FormInput validates: an empty optional field and a disabled
// field are valid
export const getFieldError = (
  value: unknown,
  options: FieldValidationOptions
): string | undefined => getRulesStatus(value, options).find(rule => !rule.isValid)?.label
