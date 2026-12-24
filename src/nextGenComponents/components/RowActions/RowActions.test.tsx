import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Pencil, Trash2 } from 'lucide-react'

import RowActions from './RowActions'
import { TooltipProvider } from '../../ui/tooltip'
import type { ActionMenuItem } from '../../types/table/rowAction'

const actions: ActionMenuItem[] = [
  { label: 'Edit', icon: Pencil, onClick: vi.fn() },
  { label: 'Delete', icon: Trash2, onClick: vi.fn() }
]

const renderActions = (props: Parameters<typeof RowActions>[0]) =>
  render(
    <TooltipProvider>
      <RowActions {...props} />
    </TooltipProvider>
  )

describe('RowActions', () => {
  it('shows the menu by default', () => {
    renderActions({ actions })

    expect(screen.getByTestId('action-menu-trigger')).toBeInTheDocument()
    expect(screen.queryByTestId('row-actions-inline')).not.toBeInTheDocument()
  })

  it('shows a single enabled action as an icon when the action asks for it', () => {
    renderActions({
      actions: [
        { ...actions[0], singleActionAsIcon: true },
        { ...actions[1], disabled: true }
      ]
    })

    expect(screen.getByTestId('single-action-button')).toBeInTheDocument()
    expect(screen.queryByTestId('action-menu-trigger')).not.toBeInTheDocument()
  })

  it('shows an icon per action in the inline display', () => {
    renderActions({ actions, display: 'inline' })

    expect(screen.getByTestId('row-actions-inline')).toBeInTheDocument()
    expect(screen.queryByTestId('action-menu-trigger')).not.toBeInTheDocument()
  })
})
