import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Pencil, Trash2 } from 'lucide-react'

import RowActions from '../RowActions'
import { TooltipProvider } from '../../../ui/tooltip'
import type { ActionMenuItem } from '../../../types/table/rowAction'

const renderActions = (actions: ActionMenuItem[]) =>
  render(
    <TooltipProvider>
      <RowActions actions={actions} display="inline" />
    </TooltipProvider>
  )

describe('RowActions inline', () => {
  it('shows an icon button per visible action', () => {
    const onEdit = vi.fn()

    renderActions([
      { label: 'Edit', icon: Pencil, onClick: onEdit },
      { label: 'Delete', icon: Trash2, onClick: vi.fn() },
      { label: 'Hidden', onClick: vi.fn(), hidden: true }
    ])

    expect(screen.getByTestId('row-action-Edit')).toBeInTheDocument()
    expect(screen.getByTestId('row-action-Delete')).toBeInTheDocument()
    expect(screen.queryByTestId('row-action-Hidden')).not.toBeInTheDocument()
    expect(screen.queryByTestId('action-menu-trigger')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('shows the reason of a disabled action in its tooltip, and does not run it', async () => {
    const onDelete = vi.fn()

    renderActions([
      {
        label: 'Delete',
        icon: Trash2,
        onClick: onDelete,
        disabled: true,
        tooltip: 'Used by 3 functions. Remove it from those functions first.'
      }
    ])

    const deleteButton = screen.getByTestId('row-action-Delete')

    // not natively disabled: a disabled button gets no hover, so no tooltip
    expect(deleteButton).toHaveAttribute('aria-disabled', 'true')
    expect(deleteButton).not.toBeDisabled()

    fireEvent.focus(deleteButton)

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Used by 3 functions. Remove it from those functions first.'
    )

    fireEvent.click(deleteButton)

    expect(onDelete).not.toHaveBeenCalled()
  })

  it('disables an action without a reason natively', () => {
    renderActions([{ label: 'Delete', icon: Trash2, onClick: vi.fn(), disabled: true }])

    expect(screen.getByTestId('row-action-Delete')).toBeDisabled()
  })

  it('renders nothing without visible actions', () => {
    renderActions([{ label: 'Edit', onClick: vi.fn(), hidden: true }])

    expect(screen.queryByTestId('row-actions-inline')).not.toBeInTheDocument()
  })
})
