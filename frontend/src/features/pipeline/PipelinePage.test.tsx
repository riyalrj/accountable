import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/helpers'
import { sampleApi } from '../../test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the pipeline', () => {
  it('shows every stage with its deals, and the open totals', async () => {
    sampleApi()
    renderApp('/pipeline')
    expect(await screen.findByText('2 open deals, 1 late')).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Open pipeline' })).getAllByText('$60,000').length,
    ).toBeGreaterThan(0)
    const proposal = screen.getByRole('list', { name: 'Proposal deals' })
    expect(proposal).toHaveTextContent('Halden renewal')
    expect(proposal).toHaveTextContent('Maya Chen')
    const negotiation = screen.getByRole('list', { name: 'Negotiation deals' })
    expect(negotiation).toHaveTextContent('Orrin pilot')
    expect(negotiation).toHaveTextContent('No main contact')
    expect(negotiation).toHaveTextContent('Late')
  })

  it('opens a deal when its card is clicked', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/pipeline')
    await user.click(await screen.findByRole('button', { name: /^Halden renewal/ }))
    expect(await screen.findByRole('heading', { name: 'Halden renewal' })).toBeInTheDocument()
  })

  it('opens a deal with Enter', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/pipeline')
    ;(await screen.findByRole('button', { name: /^Orrin pilot/ })).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Orrin pilot' })).toBeInTheDocument()
  })

  it('starts a new deal in the stage it was added from', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/pipeline')
    await user.click(await screen.findByRole('button', { name: 'Add deal in Qualified' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Qualified'))
  })

  it('moves a deal to the next stage from the keyboard and saves the move', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'POST /api/deals/3/move': { id: 3 } })
    renderApp('/pipeline')
    ;(await screen.findByRole('button', { name: /^Halden renewal/ })).focus()

    await user.keyboard('[Space]')
    await user.keyboard('[ArrowRight]')
    await user.keyboard('[Space]')

    await waitFor(() => expect(calls.some((call) => call.path === '/api/deals/3/move')).toBe(true))
    expect(calls.find((call) => call.path === '/api/deals/3/move')?.body).toEqual({
      stage: 'negotiation',
      before_id: 4,
    })
  })

  it('puts a deal back when the move is cancelled', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/pipeline')
    ;(await screen.findByRole('button', { name: /^Halden renewal/ })).focus()

    await user.keyboard('[Space]')
    await user.keyboard('[ArrowLeft]')
    await user.keyboard('[Escape]')

    expect(within(screen.getByRole('list', { name: 'Proposal deals' })).getByText('Halden renewal')).toBeInTheDocument()
    expect(calls.some((call) => call.path.endsWith('/move'))).toBe(false)
  })

  it("puts the board back and says so when a move isn't saved", async () => {
    const user = userEvent.setup()
    sampleApi({ 'POST /api/deals/3/move': () => new Response('{}', { status: 500 }) })
    renderApp('/pipeline')
    ;(await screen.findByRole('button', { name: /^Halden renewal/ })).focus()

    await user.keyboard('[Space]')
    await user.keyboard('[ArrowRight]')
    await user.keyboard('[Space]')

    expect(await screen.findByText("The move wasn't saved. Try again.")).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Proposal deals' })).getByText('Halden renewal')).toBeInTheDocument()
  })

  it('offers to try again when the board fails to load', async () => {
    sampleApi({ 'GET /api/pipeline': () => new Response('{}', { status: 500 }) })
    renderApp('/pipeline')
    expect(await screen.findByRole('button', { name: 'try again' })).toBeInTheDocument()
  })
})
