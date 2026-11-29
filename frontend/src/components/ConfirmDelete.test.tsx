import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDelete } from './ConfirmDelete'

function Harness({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete Halden Foods
      </button>
      <ConfirmDelete
        open={open}
        onOpenChange={setOpen}
        title="Delete organization"
        message="Delete Halden Foods? This also deletes 4 contacts. This can't be undone."
        onConfirm={onConfirm}
      />
    </>
  )
}

describe('ConfirmDelete', () => {
  it('names the record, with Cancel focused first', async () => {
    const user = userEvent.setup()
    render(<Harness onConfirm={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Delete Halden Foods' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete organization' })
    expect(dialog).toHaveTextContent("Delete Halden Foods? This also deletes 4 contacts. This can't be undone.")
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('Esc cancels without deleting and returns focus', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    const opener = screen.getByRole('button', { name: 'Delete Halden Foods' })
    await user.click(opener)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(opener).toHaveFocus()
  })

  it('Delete confirms', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Delete Halden Foods' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('waits for the counts before Delete can be pressed', () => {
    render(
      <ConfirmDelete open onOpenChange={() => {}} title="Delete deal" message={null} onConfirm={() => {}} />,
    )
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
})
