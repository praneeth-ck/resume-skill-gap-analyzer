import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Button, MetricCard, ProgressBar, Badge } from './ui'
import { formatBytes, formatPercent, initials } from '../lib/format'

describe('ui components', () => {
  it('renders a button with loading state and disables clicks', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick} loading>Save</Button>)
    const button = screen.getByRole('button', { name: /save/i })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('shows unavailable instead of hiding missing metrics', () => {
    render(<MetricCard label="Overall estimate" value={null} unavailable description="Not available" />)
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
    expect(screen.getByText('Not available')).toBeInTheDocument()
  })

  it('clamps progress bars to 0-100', () => {
    const { rerender } = render(<ProgressBar value={150} />)
    expect(document.querySelector('[style*="width"]')).toHaveStyle({ width: '100%' })
    rerender(<ProgressBar value={-10} />)
    expect(document.querySelector('[style*="width"]')).toHaveStyle({ width: '0%' })
  })

  it('renders classification badges', () => {
    render(<Badge variant="success">Direct match</Badge>)
    expect(screen.getByText('Direct match')).toHaveClass('badge')
  })
})

describe('format helpers', () => {
  it('formats percentages and handles null', () => {
    expect(formatPercent(59.04)).toBe('59.0%')
    expect(formatPercent(null)).toBe('—')
  })

  it('formats bytes', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })

  it('builds initials from name or email', () => {
    expect(initials('Jane Doe')).toBe('JD')
    expect(initials(null, 'alex@example.com')).toBe('AL')
  })
})
