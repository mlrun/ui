import type { Meta, StoryObj } from '@storybook/react-vite'

import BadgeCell from './BadgeCell'

// The badges that fit in the cell's width, the others behind "+N" (resize the frame to see them move)
const meta = {
  title: 'NextGen/BadgeCell',
  component: BadgeCell,
  args: {
    badges: [
      { key: 'app', value: 'fraud' },
      { key: 'tier', value: 'gold' },
      { key: 'owner', value: 'admin' },
      { key: 'region', value: 'eu-west-1' },
      { key: 'team', value: 'risk' }
    ]
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neutral'] }
  },
  decorators: [
    Story => (
      <div
        style={{
          width: 260,
          padding: 8,
          border: '1px dashed #ccc',
          resize: 'horizontal',
          overflow: 'auto'
        }}
      >
        {Story()}
      </div>
    )
  ]
} satisfies Meta<typeof BadgeCell>

export default meta

type Story = StoryObj<typeof meta>

// Colored `key:value` badges, e.g. the labels of an application
export const Default: Story = {}

// Gray value chips, e.g. the audiences of a trusted issuer: a long hidden value is truncated in the "+N" list
export const Neutral: Story = {
  args: {
    variant: 'neutral',
    badges: [
      { key: 'ecliptos-agent-api' },
      { key: 'fraud-api' },
      { key: 'loans-api' },
      { key: `aud-${'x'.repeat(100)}` },
      { key: 'cards-api' }
    ]
  }
}
