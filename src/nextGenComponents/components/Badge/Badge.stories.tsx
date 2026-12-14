import type { Meta, StoryObj } from '@storybook/react-vite'
import { TriangleAlert } from 'lucide-react'

import Badge from './Badge'

const meta = {
  title: 'NextGen/Badge',
  component: Badge,
  args: { label: 'ecliptos-agent-api' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neutral', 'warning'] }
  }
} satisfies Meta<typeof Badge>

export default meta

type Story = StoryObj<typeof meta>

// The default colored badge (one color for every label)
export const Default: Story = {}

// A value chip, e.g. an audience of a trusted issuer
export const Neutral: Story = {
  args: { variant: 'neutral' }
}

export const Warning: Story = {
  args: {
    variant: 'warning',
    label: 'Not set',
    children: (
      <>
        <TriangleAlert aria-hidden="true" />
        Not set
      </>
    )
  }
}
