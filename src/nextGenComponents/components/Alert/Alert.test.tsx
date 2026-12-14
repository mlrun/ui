import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

import Alert from './Alert'

describe('Alert', () => {
  it('shows the message as an info alert by default', () => {
    render(<Alert>Changes apply to new deployments only.</Alert>)

    const alert = screen.getByRole('alert')

    expect(alert).toHaveTextContent('Changes apply to new deployments only.')
    expect(alert).toHaveAttribute('data-testid', 'alert')
    expect(alert.className).toContain('bg-igz-tab-active-bg')
    expect(alert.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('uses the warning colors and a custom test id', () => {
    render(
      <Alert variant="warning" data-testid="no-audience-warning">
        No audience set.
      </Alert>
    )

    expect(screen.getByTestId('no-audience-warning').className).toContain('bg-status-error/15')
  })

  it('uses the error colors', () => {
    render(<Alert variant="error">Live issuer check failed</Alert>)

    expect(screen.getByRole('alert').className).toContain('bg-igz-danger/10')
  })
})
