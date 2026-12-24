import type { Meta, StoryObj } from '@storybook/react-vite'
import { Copy } from 'lucide-react'
import DeleteIcon from 'igz-controls/images/delete.svg?react'
import EditIcon from 'igz-controls/images/edit.svg?react'
import { fn } from 'storybook/test'

import RowActions from './RowActions'

// In a DataTable row the inline icons show while the row is hovered or focused (the row is the `group`):
// the stories wrap the actions in a `group` element, hover it to see them
const meta = {
  title: 'NextGen/RowActions',
  component: RowActions,
  args: {
    actions: [
      { label: 'Edit', icon: EditIcon, onClick: fn() },
      { label: 'Copy', icon: Copy, onClick: fn() },
      { label: 'Delete', icon: DeleteIcon, variant: 'danger', onClick: fn() }
    ]
  },
  argTypes: {
    display: { control: 'inline-radio', options: ['menu', 'inline'] }
  },
  decorators: [
    Story => (
      <div
        className="group"
        style={{ display: 'inline-flex', padding: 8, border: '1px dashed #ccc' }}
      >
        {Story()}
      </div>
    )
  ]
} satisfies Meta<typeof RowActions>

export default meta

type Story = StoryObj<typeof meta>

export const Menu: Story = {
  args: { display: 'menu' }
}

export const Inline: Story = {
  args: { display: 'inline' }
}

// A disabled action keeps its tooltip, so the reason it is disabled can be read on hover, and looks disabled (light gray)
export const InlineWithDisabledAction: Story = {
  args: {
    display: 'inline',
    actions: [
      { label: 'Edit', icon: EditIcon, onClick: fn() },
      {
        label: 'Delete',
        icon: DeleteIcon,
        variant: 'danger',
        disabled: true,
        tooltip: 'Used by 3 functions. Remove it from those functions first.',
        onClick: fn()
      }
    ]
  }
}
