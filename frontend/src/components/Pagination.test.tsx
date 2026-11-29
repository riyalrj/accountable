import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './Pagination'

function setup(page: number, total = 340) {
  const onPage = vi.fn()
  const { container } = render(<Pagination page={page} pageSize={25} total={total} onPage={onPage} label="deals" />)
  return { onPage, text: container.querySelector('p')!.textContent }
}

describe('Pagination', () => {
  it('shows the range and total, with Previous disabled on the first page', async () => {
    const { onPage, text } = setup(1)
    expect(text).toBe('1-25 of 340')
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPage).toHaveBeenCalledWith(2)
  })

  it('disables Next on the last page', async () => {
    const { onPage, text } = setup(14)
    expect(text).toBe('326-340 of 340')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onPage).toHaveBeenCalledWith(13)
  })

  it('handles an empty list', () => {
    const { text } = setup(1, 0)
    expect(text).toBe('0-0 of 0')
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
})
