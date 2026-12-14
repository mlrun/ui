import type { Meta, StoryObj } from '@storybook/react-vite'
import { Form } from 'react-final-form'

import FormInputField from './FormInputField'
import { getValidationRules } from './validationRules'

// A react-final-form field: the stories render it in a form, as it is used
const meta = {
  title: 'NextGen/FormInputField',
  component: FormInputField,
  args: {
    name: 'issuer_url',
    label: 'Issuer URL',
    placeholder: 'https://',
    hint: "The identity provider's address."
  },
  parameters: { initialValues: {} },
  decorators: [
    (Story, { parameters }) => (
      <div style={{ maxWidth: 480 }}>
        <Form initialValues={parameters.initialValues} onSubmit={() => {}}>
          {() => Story()}
        </Form>
      </div>
    )
  ]
} satisfies Meta<typeof FormInputField>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

// Type a value that is not an https:// URL: the warning icon on the right opens the list of the rules
export const WithValidation: Story = {
  args: {
    required: true,
    validationRules: getValidationRules('project.trustedIssuer.url')
  }
}

export const Disabled: Story = {
  args: { disabled: true },
  parameters: { initialValues: { issuer_url: 'https://auth.acme.io' } }
}
