import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil, Trash2 } from 'lucide-react'
import { fn } from 'storybook/test'
import type { ColumnDef } from '@tanstack/react-table'

import DataTable from './DataTable'
import type { DataTableFeatures } from './dataTableFeatures'

type Issuer = { name: string; issuerUrl: string; usedBy: number }

const issuers: Issuer[] = [
  { name: 'bank-customers', issuerUrl: 'https://login.bank.com', usedBy: 3 },
  { name: 'partner-acme', issuerUrl: 'https://auth.acme.io', usedBy: 0 },
  {
    name: 'a-very-long-issuer-name-that-does-not-fit-in-its-column',
    issuerUrl: 'https://a-very-long-subdomain.of-an-identity-provider.example.com/realms/customers',
    usedBy: 1
  }
]

const columns: ColumnDef<DataTableFeatures, Issuer>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', size: 604 },
  {
    id: 'issuerUrl',
    header: 'Issuer URL',
    accessorKey: 'issuerUrl',
    size: 300,
    enableSorting: false
  },
  { id: 'usedBy', header: 'Used by', accessorKey: 'usedBy', size: 136 }
]

const meta = {
  title: 'NextGen/DataTable',
  component: DataTable<Issuer>,
  args: {
    data: issuers,
    columns,
    initialSorting: [{ id: 'name', desc: false }]
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'plain'] },
    rowActionsDisplay: { control: 'inline-radio', options: ['menu', 'inline'] }
  },
  decorators: [Story => <div style={{ display: 'flex', height: 320 }}>{Story()}</div>]
} satisfies Meta<typeof DataTable<Issuer>>

export default meta

type Story = StoryObj<typeof meta>

// A framed table, the row actions in the "⋮" menu
export const Default: Story = {
  args: {
    rowActions: () => [
      { label: 'Edit', icon: Pencil, onClick: fn() },
      { label: 'Delete', icon: Trash2, variant: 'danger', onClick: fn() }
    ]
  }
}

// No frame, a tinted header row, the row actions as icons shown on hover (e.g. the project settings tables)
export const PlainWithInlineActions: Story = {
  args: {
    variant: 'plain',
    rowActionsDisplay: 'inline',
    rowActions: issuer => [
      { label: 'Edit', icon: Pencil, onClick: fn() },
      {
        label: 'Delete',
        icon: Trash2,
        variant: 'danger',
        disabled: issuer.usedBy > 0,
        tooltip:
          issuer.usedBy > 0
            ? 'Used by functions. Remove it from those functions first.'
            : undefined,
        onClick: fn()
      }
    ]
  }
}
