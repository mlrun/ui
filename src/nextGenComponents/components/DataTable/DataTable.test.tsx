import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'

import DataTable, { type DataTableProps } from './DataTable'
import { TooltipProvider } from '../../ui/tooltip'
import type { DataTableFeatures } from './dataTableFeatures'

vi.mock('@tanstack/react-virtual', () => import('../../testUtils/mockVirtualizer'))

type Row = { name: string; url: string }

const data: Row[] = [
  { name: 'okta', url: 'https://okta.example.com' },
  { name: 'auth0', url: 'https://auth0.example.com' }
]
const columns: ColumnDef<DataTableFeatures, Row>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name' },
  { id: 'url', header: 'URL', accessorKey: 'url', enableSorting: false }
]
const rowActions = () => [
  { label: 'Edit', icon: Pencil, onClick: vi.fn() },
  { label: 'Delete', icon: Trash2, onClick: vi.fn() }
]

const renderTable = (props: Partial<DataTableProps<Row>> = {}) =>
  render(
    <TooltipProvider>
      <DataTable data={data} columns={columns} {...props} />
    </TooltipProvider>
  )

const getTableFrame = () => screen.getByRole('table').parentElement as HTMLElement

describe('DataTable', () => {
  it('is framed by default, with the actions menu in a narrow column', () => {
    renderTable({ rowActions })

    expect(getTableFrame().className).toContain('border-border')
    expect(screen.getByTestId('data-table-header-row').className).toContain('shadow-')
    expect(screen.getByTestId('data-table-header-Name').className).toContain('text-[#7F7989]')
    expect(screen.getByTestId('data-table-header-actions').className).toContain('w-12')
    expect(screen.getByTestId('data-table-row-0').className).toContain('last:border-none')
    expect(screen.getAllByTestId('action-menu-trigger')).toHaveLength(2)
  })

  it('has no frame and a tinted header row in the plain variant', () => {
    renderTable({ variant: 'plain' })

    expect(getTableFrame().className).not.toContain('border-border')
    expect(screen.getByTestId('data-table-header-Name').className).toContain('bg-[#E7EBFF]')
    expect(screen.getByTestId('data-table-header-URL').className).toContain('font-bold')
    expect(screen.getByTestId('data-table-row-0').className).not.toContain('last:border-none')
    expect(screen.getByTestId('data-table-row-0').className).toContain('h-[52px]')
  })

  it('shows the row actions inline in a wider column', () => {
    renderTable({ rowActions, rowActionsDisplay: 'inline' })

    expect(screen.getByTestId('data-table-header-actions').className).toContain('w-24')
    expect(screen.getAllByTestId('row-actions-inline')).toHaveLength(2)
    expect(screen.queryByTestId('action-menu-trigger')).not.toBeInTheDocument()
  })

  it('tells assistive tech how the sortable columns are sorted', () => {
    renderTable({ initialSorting: [{ id: 'name', desc: false }] })

    const nameHeader = screen.getByTestId('data-table-header-Name')

    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByTestId('data-table-header-URL')).not.toHaveAttribute('aria-sort')

    fireEvent.click(screen.getByTestId('data-table-header-button-Name'))

    expect(nameHeader).toHaveAttribute('aria-sort', 'descending')
  })
})
