import { ArrowDown, ArrowUp, ArrowUpToLine, ChevronRight, Ellipsis } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useRef } from 'react'
import type { MenuAction } from '../../lib/pipelineMoves'
import { STAGES } from '../../lib/stages'
import type { StageKey } from '../../lib/types'

const ITEM =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm select-none focus-visible:-outline-offset-2 data-[disabled]:cursor-default data-[disabled]:text-ink-muted/60 data-[highlighted]:bg-page'

/** The card's actions menu: move to another stage, up, down or to the top
 * (R-PIPE-5). Focus returns to this button after a move. */
export function CardMenu({
  dealId,
  name,
  stage,
  isFirst,
  isLast,
  onMove,
}: {
  dealId: number
  name: string
  stage: StageKey
  isFirst: boolean
  isLast: boolean
  onMove: (dealId: number, action: MenuAction) => void
}) {
  // After a move the page puts focus back on this button itself, because the
  // card may now be in another column.
  const moved = useRef(false)
  function choose(action: MenuAction) {
    moved.current = true
    onMove(dealId, action)
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="icon-btn -mr-1.5 size-8" aria-label={`Actions for ${name}`} data-actions-for={dealId}>
          <Ellipsis size={18} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="popover z-50 min-w-[200px] p-1.5"
          onCloseAutoFocus={(event) => {
            if (moved.current) event.preventDefault()
            moved.current = false
          }}
        >
          <DropdownMenu.Item className={ITEM} disabled={isFirst} onSelect={() => choose('up')}>
            <ArrowUp size={16} aria-hidden="true" />
            Move up
          </DropdownMenu.Item>
          <DropdownMenu.Item className={ITEM} disabled={isLast} onSelect={() => choose('down')}>
            <ArrowDown size={16} aria-hidden="true" />
            Move down
          </DropdownMenu.Item>
          <DropdownMenu.Item className={ITEM} disabled={isFirst} onSelect={() => choose('top')}>
            <ArrowUpToLine size={16} aria-hidden="true" />
            Move to top
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-page" />
          {STAGES.filter((s) => s.key !== stage).map((s) => (
            <DropdownMenu.Item key={s.key} className={ITEM} onSelect={() => choose({ stage: s.key })}>
              <ChevronRight size={16} aria-hidden="true" />
              Move to {s.name}
              <span className="dot ml-auto" style={{ background: s.color }} aria-hidden="true" />
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
