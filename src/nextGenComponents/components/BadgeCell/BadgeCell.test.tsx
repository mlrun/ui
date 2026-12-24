import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

import BadgeCell, { type BadgeCellProps } from './BadgeCell'
import { getBadgeColor } from '../Badge'

const badges = [{ key: 'fraud-api' }, { key: 'loans-api' }, { key: 'cards-api' }]

const renderCell = (props: Partial<BadgeCellProps> = {}) =>
  render(<BadgeCell badges={badges} maxVisible={1} {...props} />)

const openHiddenBadges = () => {
  fireEvent.click(screen.getByTestId('badge-cell-overflow'))

  return screen.getAllByTestId('badge-cell-hidden-badge')
}

describe('BadgeCell', () => {
  // the cell counts the badges that fit once it is observed: the test observer reports at once
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        callback: (entries: ResizeObserverEntry[]) => void
        constructor(callback: (entries: ResizeObserverEntry[]) => void) {
          this.callback = callback
        }
        observe() {
          this.callback([])
        }
        unobserve() {}
        disconnect() {}
      }
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows the visible badges and the others behind "+N", in the colored look by default', async () => {
    renderCell()

    const overflow = await screen.findByText('+2')

    expect(overflow.className).toContain(getBadgeColor().bg)
    expect(overflow).toHaveAccessibleName('+2')

    const hidden = openHiddenBadges()

    expect(hidden.map(badge => badge.textContent)).toEqual(['loans-api', 'cards-api'])
    expect(hidden[0].className).toContain(getBadgeColor().bg)
    // the default popover is not capped
    expect(screen.getByTestId('badge-cell-hidden-badges').className).not.toContain('max-w-')
  })

  it('uses the gray look in the neutral variant, with long hidden values truncated', async () => {
    renderCell({ variant: 'neutral' })

    const overflow = await screen.findByText('+2')

    expect(overflow.className).toContain('bg-igz-gray-light')
    expect(overflow.className).not.toContain(getBadgeColor().bg)
    // a keyboard focus that shows on the gray badge
    expect(overflow.className).toContain('focus-visible:outline')
    expect(overflow).toHaveAccessibleName('+2 more')

    const hidden = openHiddenBadges()

    expect(hidden[0].className).toContain('bg-igz-gray-light')
    expect(hidden[0].className).toContain('truncate')
    expect(hidden[0]).toHaveAttribute('title', 'loans-api')
    expect(screen.getByTestId('badge-cell-hidden-badges').className).toContain('max-w-')
  })

  it('cuts a neutral badge wider than the cell, with its value as a title, instead of only "+1"', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.dataset.testid === 'badge-cell' ? 100 : (this.textContent?.length ?? 0) * 10
    })
    const audience = 'https://agents.example.com/api/v1'

    render(<BadgeCell badges={[{ key: audience }]} variant="neutral" />)

    const value = await screen.findByTitle(audience)

    expect(value.className).toContain('truncate')
    expect(screen.queryByTestId('badge-cell-overflow')).not.toBeInTheDocument()
  })

  it('renders nothing without badges', () => {
    const { container } = render(<BadgeCell badges={[]} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('measures again when the badges change but their count stays the same', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.dataset.testid === 'badge-cell' ? 200 : (this.textContent?.length ?? 0) * 10
    })
    const short = [{ key: 'a' }, { key: 'b' }, { key: 'c' }]
    const long = [{ key: 'a' }, { key: 'b'.repeat(20) }, { key: 'c' }]
    const { rerender } = render(<BadgeCell badges={short} />)

    expect(screen.queryByTestId('badge-cell-overflow')).not.toBeInTheDocument()

    rerender(<BadgeCell badges={long} />)

    expect(await screen.findByTestId('badge-cell-overflow')).toHaveTextContent('+2')
  })
})
