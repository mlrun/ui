import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

import ConfirmDialog, { type ConfirmDialogProps } from './ConfirmDialog'
import { TooltipProvider } from '../../ui/tooltip'

const renderDialog = (props: Partial<ConfirmDialogProps> = {}) => {
  const onCancel = vi.fn()
  const onConfirm = vi.fn()

  render(
    <TooltipProvider>
      <ConfirmDialog
        open
        title="Delete trusted issuer?"
        message='You are trying to delete "bank".'
        confirmLabel="Delete"
        confirmVariant="destructive"
        onCancel={onCancel}
        onConfirm={onConfirm}
        {...props}
      />
    </TooltipProvider>
  )

  return { onCancel, onConfirm }
}

describe('ConfirmDialog', () => {
  it('shows the title and the message, and confirms', () => {
    const { onConfirm, onCancel } = renderDialog()

    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Delete trusted issuer?')
    expect(screen.getByText('You are trying to delete "bank".')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('wraps a long word of the message (e.g. a name with no spaces) instead of cutting it', () => {
    renderDialog({ message: `Delete "${'n'.repeat(200)}"?` })

    expect(screen.getByTestId('dialog-description').className).toContain('wrap-break-word')
  })

  it('cancels with the Cancel button', () => {
    const { onCancel, onConfirm } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('disables both buttons while the action is in progress', () => {
    renderDialog({ loading: true })

    expect(screen.getByTestId('confirm-dialog-confirm')).toBeDisabled()
    expect(screen.getByTestId('confirm-dialog-cancel')).toBeDisabled()
  })

  it('renders nothing when closed', () => {
    renderDialog({ open: false })

    expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument()
  })

  it('cancels with Escape', () => {
    const { onCancel } = renderDialog()

    fireEvent.keyDown(screen.getByTestId('confirm-dialog'), { key: 'Escape' })

    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('can not be closed with Escape while the action is in progress', () => {
    const { onCancel } = renderDialog({ loading: true })

    fireEvent.keyDown(screen.getByTestId('confirm-dialog'), { key: 'Escape' })

    expect(onCancel).not.toHaveBeenCalled()
    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument()
  })
})
