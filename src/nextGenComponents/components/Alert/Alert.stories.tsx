import type { Meta, StoryObj } from '@storybook/react-vite'

import Alert from './Alert'

const meta = {
  title: 'NextGen/Alert',
  component: Alert,
  args: {
    children: 'No audience set. Tokens this IdP issued for any app will be accepted.'
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['info', 'warning', 'error'] }
  },
  decorators: [Story => <div style={{ maxWidth: 480 }}>{Story()}</div>]
} satisfies Meta<typeof Alert>

export default meta

type Story = StoryObj<typeof meta>

export const Info: Story = {
  args: { variant: 'info', children: 'Changes apply to new function deployments only.' }
}

export const Warning: Story = {
  args: { variant: 'warning' }
}

export const ErrorMessage: Story = {
  args: {
    variant: 'error',
    children:
      "MLRunBadRequestError('Live issuer check failed: https://idp.example.com is unreachable')"
  }
}
