import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { applyServerErrors } from '../lib/serverErrors'
import { TextField } from './Fields'
import { FormDialog } from './FormDialog'

type Values = { name: string; email: string }

function Harness({ save }: { save: (values: Values) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState } = useForm<Values>({ defaultValues: { name: '', email: '' } })
  const onSubmit = handleSubmit(async (values) => {
    try {
      await save(values)
      setOpen(false)
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['name', 'email'], 'contact'))
    }
  })
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        New contact
      </button>
      <FormDialog open={open} onOpenChange={setOpen} title="New contact" onSubmit={onSubmit} formError={formError}>
        <TextField label="Name" error={formState.errors.name?.message} {...register('name')} />
        <TextField label="Email" error={formState.errors.email?.message} {...register('email')} />
      </FormDialog>
    </>
  )
}

describe('FormDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('saves with Ctrl+Enter', async () => {
    const user = userEvent.setup()
    const save = vi.fn().mockResolvedValue(undefined)
    render(<Harness save={save} />)
    await user.click(screen.getByRole('button', { name: 'New contact' }))
    await user.type(screen.getByLabelText('Name'), 'Maya Chen')
    await user.keyboard('{Control>}{Enter}{/Control}')
    await waitFor(() => expect(save).toHaveBeenCalledWith({ name: 'Maya Chen', email: '' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('saves with Cmd+Enter on a Mac', async () => {
    const user = userEvent.setup()
    const save = vi.fn().mockResolvedValue(undefined)
    render(<Harness save={save} />)
    await user.click(screen.getByRole('button', { name: 'New contact' }))
    await user.type(screen.getByLabelText('Name'), 'Maya Chen')
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    await waitFor(() => expect(save).toHaveBeenCalled())
  })

  it('keeps focus inside the dialog while Tab cycles', async () => {
    const user = userEvent.setup()
    render(<Harness save={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = screen.getByRole('dialog', { name: 'New contact' })
    for (let step = 0; step < 8; step++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('closes with Esc and returns focus to the button that opened it', async () => {
    const user = userEvent.setup()
    render(<Harness save={vi.fn()} />)
    const opener = screen.getByRole('button', { name: 'New contact' })
    await user.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('shows each 422 message beside its field and stays open', async () => {
    const user = userEvent.setup()
    const save = vi
      .fn()
      .mockRejectedValue(
        new ApiError(422, 'Check the fields', { email: 'Enter a valid email address, such as name@example.com' }),
      )
    render(<Harness save={save} />)
    await user.click(screen.getByRole('button', { name: 'New contact' }))
    await user.type(screen.getByLabelText('Name'), 'Maya Chen')
    await user.type(screen.getByLabelText('Email'), 'maya-at-example')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a valid email address, such as name@example.com')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save the contact. Check the fields marked below.")
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
