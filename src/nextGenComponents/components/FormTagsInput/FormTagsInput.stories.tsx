import type { Meta, StoryObj } from '@storybook/react-vite'
import { Form } from 'react-final-form'

import FormTagsInput from './FormTagsInput'
import Alert from '../Alert/Alert'

// Enter, Space or Comma adds the typed value, Backspace in the empty input edits the last value
const meta = {
  title: 'NextGen/FormTagsInput',
  component: FormTagsInput,
  args: {
    name: 'audiences',
    label: 'Audience',
    placeholder: 'Add a value and press Enter...',
    hint: 'Allowed Audience'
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
} satisfies Meta<typeof FormTagsInput>

export default meta

type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const WithValues: Story = {
  parameters: { initialValues: { audiences: ['ecliptos-agent-api', 'fraud-api'] } }
}

// A warning in place of the hint, as the Trusted issuer dialog shows while no audience is set
export const WithWarningHint: Story = {
  args: {
    hint: (
      <Alert variant="warning">
        No audience set. Tokens this IdP issued for any app will be accepted.
      </Alert>
    )
  }
}

export const Disabled: Story = {
  args: { disabled: true },
  parameters: { initialValues: { audiences: ['ecliptos-agent-api'] } }
}
