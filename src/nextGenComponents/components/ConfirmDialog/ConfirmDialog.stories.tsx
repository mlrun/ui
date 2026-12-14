import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import ConfirmDialog from './ConfirmDialog'

// Controlled: the stories keep it open, the actions panel shows the cancel and confirm calls
const meta = {
  title: 'NextGen/ConfirmDialog',
  component: ConfirmDialog,
  args: {
    open: true,
    title: 'Delete trusted issuer?',
    message:
      'You are trying to delete the trusted issuer "partner-acme". Deleted issuers cannot be restored.',
    confirmLabel: 'Delete',
    onCancel: fn(),
    onConfirm: fn()
  }
} satisfies Meta<typeof ConfirmDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    title: 'Discard changes?',
    message: 'The changes you made will be lost.',
    confirmLabel: 'Discard'
  }
}

export const Destructive: Story = {
  args: { confirmVariant: 'destructive' }
}

// While the confirm action runs, the buttons are disabled and the dialog can't be closed
export const Loading: Story = {
  args: { confirmVariant: 'destructive', loading: true }
}
