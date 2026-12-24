import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

import Alert from './Alert'

describe('Alert', () => {
  it('shows the message as an info by default, which is not announced as an alert', () => {
    render(<Alert>Changes apply to new deployments only.</Alert>)

    const alert = screen.getByTestId('alert')

    expect(alert).not.toHaveAttribute('role')
    expect(alert).toHaveTextContent('Changes apply to new deployments only.')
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
