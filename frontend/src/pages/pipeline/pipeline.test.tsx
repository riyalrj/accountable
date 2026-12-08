import type {
  Active,
  Announcements,
  ClientRect,
  CollisionDetection,
  DndContextProps,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DroppableContainer,
  UniqueIdentifier,
} from '@dnd-kit/core'
import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { board, deal } from '../../test/data'
import { Reply, fakeApi } from '../../test/fakeApi'
import { renderApp } from '../../test/render'
import type { Board } from '../../lib/types'
import { boardKeyboardCoordinates, columnId, stageOfColumn } from './dnd'

// The board's DndContext, wrapped so a test can call its drag handlers the
// way dnd-kit does. The real context still runs underneath.
const dnd = vi.hoisted(() => ({ props: null as DndContextProps | null }))
vi.mock('@dnd-kit/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dnd-kit/core')>()
  const { createElement } = await import('react')
  return {
    ...actual,
    DndContext: function RecordingDndContext(props: DndContextProps) {
      dnd.props = props
      return createElement(actual.DndContext, props)
    },
  }
})

function context(): DndContextProps {
  if (!dnd.props) throw new Error('The board has not been drawn.')
  return dnd.props
}

function announcements(): Announcements {
  const found = context().accessibility?.announcements
  if (!found) throw new Error('The board has no announcements.')
  return found
}

const active = (id: number, top = 0) =>
  ({ id, rect: { current: { translated: { top }, initial: null } }, data: { current: {} } }) as unknown as Active

const over = (id: UniqueIdentifier, top = 0, height = 100) =>
  ({ id, rect: { top, height, left: 0, width: 200 }, data: { current: {} }, disabled: false }) as DragOverEvent['over']

function drag(id: number) {
  act(() => context().onDragStart?.({ active: active(id) } as DragStartEvent))
}

function dragOver(id: number, target: UniqueIdentifier, liftedTop = 0) {
  act(() => context().onDragOver?.({ active: active(id, liftedTop), over: over(target) } as DragOverEvent))
}

function drop(id: number, target: UniqueIdentifier | null) {
  act(() => context().onDragEnd?.({ active: active(id), over: target === null ? null : over(target) } as DragEndEvent))
}

const cardsIn = (stage: string) =>
  within(screen.getByRole('list', { name: `${stage} deals` }))
    .queryAllByRole('link')
    .map((a) => a.textContent)

async function showBoard(routes = {}) {
  const api = fakeApi({ 'GET /pipeline': board(), ...routes })
  const view = renderApp('/pipeline')
  await screen.findByRole('list', { name: 'Proposal deals' })
  return { api, ...view }
}

describe('the pipeline board', () => {
  it('shows each stage with its totals and cards', async () => {
    await showBoard()

    expect(screen.getByTestId('total-value')).toHaveTextContent('$198,000')
    expect(screen.getByTestId('total-expected')).toHaveTextContent('$103,500')
    expect(screen.getByTestId('total-count')).toHaveTextContent('4')
    expect(cardsIn('Proposal')).toEqual(['Acme line 3 retrofit', 'Birch school tablets'])
    expect(within(screen.getByRole('list', { name: 'New deals' })).getByText('No deals')).toBeInTheDocument()
    expect(screen.getByTestId('value-negotiation')).toHaveTextContent('$90,000')
    expect(screen.getAllByText('Last 90 days')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'See 12 older deals' })).toHaveAttribute('href', '/deals?stage=won')
    expect(screen.getByRole('link', { name: 'See 1 older deal' })).toHaveAttribute('href', '/deals?stage=lost')

    const late = screen.getByRole('group', { name: 'Birch school tablets, $48,000' })
    expect(within(late).getByText('Late')).toBeInTheDocument()
    expect(late.closest('li')).toHaveAttribute('aria-setsize', '2')
  })

  it('says when it is loading and when it could not load', async () => {
    fakeApi({ 'GET /pipeline': new Reply(500) })
    renderApp('/pipeline')
    expect(screen.getByText('Loading the pipeline...')).toBeInTheDocument()
    expect(await screen.findByText("Couldn't load the pipeline. Check that the server is running.")).toBeInTheDocument()
  })

  it('opens New deal in a column’s stage', async () => {
    const { user } = await showBoard({ 'GET /organizations/options': [] })
    await user.click(screen.getByRole('button', { name: 'Add deal in Negotiation' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveValue('negotiation')
  })
})

describe('moving a card from its actions menu', () => {
  it('moves it down, says so, and puts focus back on its actions button', async () => {
    const after = board()
    after.columns[2].cards.reverse()
    const { api, user } = await showBoard({ 'POST /deals/21/move': after })

    await user.click(screen.getByRole('button', { name: 'Actions for Acme line 3 retrofit' }))
    expect(await screen.findByRole('menuitem', { name: 'Move up' })).toHaveAttribute('data-disabled')
    expect(screen.getByRole('menuitem', { name: 'Move to top' })).toHaveAttribute('data-disabled')
    expect(screen.queryByRole('menuitem', { name: 'Move to Proposal' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Move down' }))

    expect(cardsIn('Proposal')).toEqual(['Birch school tablets', 'Acme line 3 retrofit'])
    expect(screen.getByText('Acme line 3 retrofit moved to Proposal, position 2 of 2')).toBeInTheDocument()
    await waitFor(() => expect(api.sent('POST', '/deals/21/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/21/move')[0].body).toEqual({ stage: 'proposal', before_id: null })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actions for Acme line 3 retrofit' })).toHaveFocus())
  })

  it('moves it up and to the top of its column', async () => {
    const { api, user } = await showBoard({ 'POST /deals/24/move': board() })
    await user.click(screen.getByRole('button', { name: 'Actions for Birch school tablets' }))
    expect(await screen.findByRole('menuitem', { name: 'Move down' })).toHaveAttribute('data-disabled')
    await user.click(screen.getByRole('menuitem', { name: 'Move to top' }))
    await waitFor(() => expect(api.sent('POST', '/deals/24/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/24/move')[0].body).toEqual({ stage: 'proposal', before_id: 21 })

    await user.click(screen.getByRole('button', { name: 'Actions for Birch school tablets' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move up' }))
    await waitFor(() => expect(api.sent('POST', '/deals/24/move')).toHaveLength(2))
  })

  it('moves it to the top of another stage, with that stage’s probability', async () => {
    let release: (value: Board) => void = () => undefined
    const { api, user } = await showBoard({
      'POST /deals/21/move': () => new Promise<Board>((resolve) => (release = resolve)),
    })
    await user.click(screen.getByRole('button', { name: 'Actions for Acme line 3 retrofit' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Negotiation' }))

    expect(cardsIn('Negotiation')).toEqual(['Acme line 3 retrofit', 'Cobalt renewal'])
    const moved = screen.getByRole('group', { name: 'Acme line 3 retrofit, $48,000' })
    expect(within(moved).getByText('75%')).toBeInTheDocument()
    expect(api.sent('POST', '/deals/21/move')[0].body).toEqual({ stage: 'negotiation', before_id: 25 })

    // A fresh board from the server while the move waits is held back.
    await waitFor(() => expect(api.sent('POST', '/deals/21/move')).toHaveLength(1))
    const server = board()
    server.columns[3].cards.unshift(deal({ id: 21, stage: 'negotiation', probability: 75 }))
    server.columns[2].cards.shift()
    act(() => release(server))
    await waitFor(() => expect(cardsIn('Proposal')).toEqual(['Birch school tablets']))
  })

  it('puts the card back and says so when the move fails', async () => {
    const { api, user } = await showBoard({ 'POST /deals/21/move': new Reply(500, { detail: 'Locked.' }) })
    const loads = api.sent('GET', '/pipeline').length
    await user.click(screen.getByRole('button', { name: 'Actions for Acme line 3 retrofit' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Won' }))

    expect(await screen.findByText("Couldn't move the deal. Try again.")).toBeInTheDocument()
    expect(cardsIn('Proposal')).toEqual(['Acme line 3 retrofit', 'Birch school tablets'])
    // The board is loaded again, in case other moves were undone too.
    await waitFor(() => expect(api.sent('GET', '/pipeline').length).toBeGreaterThan(loads))
  })

  it('keeps quick moves in order while their replies are on the way', async () => {
    const waiting: ((value: Board) => void)[] = []
    const held = () => new Promise<Board>((resolve) => waiting.push(resolve))
    const { api, user } = await showBoard({ 'POST /deals/21/move': held, 'POST /deals/25/move': held })

    await user.click(screen.getByRole('button', { name: 'Actions for Acme line 3 retrofit' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to New' }))
    await user.click(screen.getByRole('button', { name: 'Actions for Cobalt renewal' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to New' }))
    expect(cardsIn('New')).toEqual(['Cobalt renewal', 'Acme line 3 retrofit'])
    await waitFor(() => expect(waiting).toHaveLength(2))

    // The first reply is out of date by the time it comes, so it isn't shown.
    act(() => waiting[0](board()))
    await waitFor(() => expect(api.sent('POST', '/deals/25/move')).toHaveLength(1))
    expect(cardsIn('New')).toEqual(['Cobalt renewal', 'Acme line 3 retrofit'])

    const server = board()
    server.columns[0].cards = [
      deal({ id: 25, name: 'Cobalt renewal', stage: 'new' }),
      deal({ id: 21, name: 'Acme line 3 retrofit', stage: 'new' }),
    ]
    server.columns[2].cards = server.columns[2].cards.slice(1)
    server.columns[3].cards = []
    act(() => waiting[1](server))
    await waitFor(() => expect(cardsIn('Negotiation')).toEqual([]))
    expect(cardsIn('New')).toEqual(['Cobalt renewal', 'Acme line 3 retrofit'])
  })
})

describe('dragging a card', () => {
  it('shows it in the column it is dragged over, then saves where it is dropped', async () => {
    const { api } = await showBoard({ 'POST /deals/24/move': board() })

    drag(24)
    dragOver(24, 25, 500)
    expect(cardsIn('Negotiation')).toEqual(['Cobalt renewal', 'Birch school tablets'])
    expect(screen.getByTestId('value-negotiation')).toHaveTextContent('$138,000')
    drop(24, columnId('negotiation'))

    await waitFor(() => expect(api.sent('POST', '/deals/24/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/24/move')[0].body).toEqual({ stage: 'negotiation', before_id: null })
    expect(announcements().onDragEnd?.({ active: active(24), over: over(columnId('negotiation')) } as never)).toBe(
      'Birch school tablets moved to Negotiation, position 2 of 2',
    )
  })

  it('puts it above the card it is over, or into an empty column', async () => {
    const { api } = await showBoard({ 'POST /deals/24/move': board(), 'POST /deals/21/move': board() })
    drag(24)
    dragOver(24, 25, 0)
    expect(cardsIn('Negotiation')).toEqual(['Birch school tablets', 'Cobalt renewal'])
    dragOver(24, 25, 0)
    drop(24, 24)
    await waitFor(() => expect(api.sent('POST', '/deals/24/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/24/move')[0].body).toEqual({ stage: 'negotiation', before_id: 25 })

    drag(21)
    dragOver(21, columnId('new'))
    expect(cardsIn('New')).toEqual(['Acme line 3 retrofit'])
    drop(21, columnId('new'))
    await waitFor(() => expect(api.sent('POST', '/deals/21/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/21/move')[0].body).toEqual({ stage: 'new', before_id: null })
  })

  it('reorders within a column, and saves nothing when dropped where it was', async () => {
    const after = board()
    after.columns[2].cards.reverse()
    const { api } = await showBoard({ 'POST /deals/21/move': after })
    drag(21)
    drop(21, 21)
    drag(21)
    drop(21, null)
    drag(21)
    act(() => context().onDragCancel?.({ active: active(21), over: null } as never))
    // Over its own column, or over nothing, changes nothing.
    drag(21)
    dragOver(21, 24)
    act(() => context().onDragOver?.({ active: active(21), over: null } as unknown as DragOverEvent))
    drop(21, 999)
    expect(api.sent('POST', '/deals/21/move')).toHaveLength(0)

    drag(21)
    drop(21, 24)
    await waitFor(() => expect(api.sent('POST', '/deals/21/move')).toHaveLength(1))
    expect(api.sent('POST', '/deals/21/move')[0].body).toEqual({ stage: 'proposal', before_id: null })
    expect(cardsIn('Proposal')).toEqual(['Birch school tablets', 'Acme line 3 retrofit'])
  })

  it('tells screen readers where the card is', async () => {
    await showBoard()
    const say = announcements()
    drag(21)
    expect(say.onDragStart({ active: active(21) })).toBe(
      "Picked up Acme line 3 retrofit. It's in Proposal, position 1 of 2.",
    )
    expect(say.onDragStart({ active: active(999) })).toBeUndefined()
    // Over its own place, as dnd-kit reports at once: nothing to say yet.
    expect(say.onDragOver({ active: active(21), over: over(21) })).toBeUndefined()
    expect(say.onDragOver({ active: active(21), over: over(columnId('negotiation')) })).toBe(
      'Acme line 3 retrofit is over Negotiation, position 2 of 2.',
    )
    expect(say.onDragOver({ active: active(21), over: over(24) })).toBe(
      'Acme line 3 retrofit is over Proposal, position 2 of 2.',
    )
    expect(say.onDragOver({ active: active(21), over: null })).toBe("Acme line 3 retrofit isn't over a column.")
    expect(say.onDragOver({ active: active(21), over: over(999) })).toBeUndefined()
    expect(say.onDragCancel({ active: active(21), over: null })).toBe(
      "Moving Acme line 3 retrofit was cancelled. It's back in Proposal.",
    )
    expect(say.onDragCancel({ active: active(999), over: null })).toBe('Moving the deal was cancelled.')
    expect(say.onDragEnd({ active: active(21), over: null })).toBeUndefined()
  })
})

// Rects for the collision and keyboard tests: two columns side by side, New
// (empty) on the left and Proposal (two cards) on the right.
function rect(left: number, top: number, width = 200, height = 120): ClientRect {
  return { left, top, width, height, right: left + width, bottom: top + height }
}

const RECTS = new Map<UniqueIdentifier, ClientRect>([
  [columnId('new'), rect(0, 0, 200, 600)],
  [columnId('proposal'), rect(220, 0, 200, 600)],
  [21, rect(220, 100)],
  [24, rect(220, 260)],
  [28, rect(220, 420)],
])

function container(id: UniqueIdentifier, data: object, node = true): DroppableContainer {
  return {
    id,
    key: String(id),
    disabled: false,
    data: { current: data },
    rect: { current: RECTS.get(id) ?? null },
    node: { current: node ? document.createElement('div') : null },
  }
}

const CONTAINERS = [
  container(columnId('new'), { type: 'column', count: 0 }),
  container(columnId('proposal'), { type: 'column', count: 2 }),
  container(21, { type: 'card' }),
  container(24, { type: 'card' }),
  container(28, { type: 'card' }, false),
]

describe('finding what a dragged card is over', () => {
  it('finds the column under the pointer, then the nearest card in it', async () => {
    await showBoard()
    const detect = context().collisionDetection as CollisionDetection
    const args = (x: number, y: number, collision = rect(x, y)) => ({
      active: active(21),
      collisionRect: collision,
      droppableRects: RECTS,
      droppableContainers: CONTAINERS,
      pointerCoordinates: { x, y },
    })

    expect(detect(args(300, 270))).toEqual([{ id: 24 }])
    expect(detect(args(50, 50))).toEqual([{ id: columnId('new') }])
    // Between columns, it keeps the last one.
    expect(detect(args(2000, 2000))).toEqual([{ id: columnId('new') }])
    // Just after a move into another column, it stays on the card itself.
    drag(21)
    dragOver(21, columnId('new'))
    expect(detect(args(2000, 2000))).toEqual([{ id: 21 }])
  })
})

describe('moving a lifted card with the arrow keys', () => {
  const press = (code: string, from: UniqueIdentifier, overId: UniqueIdentifier | null = from) => {
    const event = { code, preventDefault: vi.fn() } as unknown as KeyboardEvent
    const droppableContainers = {
      getEnabled: () => CONTAINERS,
      get: (id: UniqueIdentifier) => CONTAINERS.find((c) => c.id === id),
    }
    const point = boardKeyboardCoordinates(event, {
      active: from,
      currentCoordinates: { x: 0, y: 0 },
      context: {
        active: { id: from },
        collisionRect: RECTS.get(from) ?? null,
        droppableRects: RECTS,
        droppableContainers,
        over: overId === null ? null : { id: overId },
      },
    } as never)
    return { point, event }
  }

  it('goes to the next card down, or into an empty column', () => {
    expect(press('ArrowDown', 21).point).toEqual({ x: 220, y: 260 })
    expect(press('ArrowLeft', 21).point).toEqual({ x: 12, y: 112 })
  })

  it('skips the card it is already over', () => {
    expect(press('ArrowDown', 21, 24).point).toBeUndefined()
  })

  it('does nothing for other keys, or with nothing to go to', () => {
    const other = press('KeyA', 21)
    expect(other.point).toBeUndefined()
    expect(other.event.preventDefault).not.toHaveBeenCalled()
    expect(press('ArrowRight', 21).point).toBeUndefined()
    expect(press('ArrowDown', 28, null).point).toBeUndefined()
  })

  it('tells card ids from column ids', () => {
    expect(stageOfColumn(columnId('won'))).toBe('won')
    expect(stageOfColumn(21)).toBeNull()
    expect(stageOfColumn('card:21')).toBeNull()
  })
})
