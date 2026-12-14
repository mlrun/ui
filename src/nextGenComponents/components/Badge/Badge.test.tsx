import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

import Badge from './Badge'
import { getBadgeColor } from './badge.utils'

describe('Badge', () => {
  it('uses the default colors', () => {
    render(<Badge label="fraud-api" />)

    const badge = screen.getByTestId('badge')

    expect(badge).toHaveTextContent('fraud-api')
    expect(badge.className).toContain(getBadgeColor().bg)
  })

  it('renders the warning variant with its children', () => {
    render(
      <Badge label="Not set" variant="warning" data-testid="audience-not-set">
        <span>!</span> Not set
      </Badge>
    )

    const badge = screen.getByTestId('audience-not-set')

    expect(badge).toHaveTextContent('! Not set')
    expect(badge.className).toContain('bg-igz-warning-bg')
    expect(badge.className).not.toContain(getBadgeColor().bg)
  })

  it('renders the neutral variant in the running text size', () => {
    render(<Badge label="ecliptos-agent-api" variant="neutral" />)

    const badge = screen.getByTestId('badge')

    expect(badge.className).toContain('bg-igz-gray-light')
    expect(badge.className).toContain('text-[15px]')
    expect(badge.className).not.toContain(getBadgeColor().bg)
  })
})
