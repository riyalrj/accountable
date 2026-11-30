import { Switch as RadixSwitch, ToggleGroup } from 'radix-ui'
import { useId } from 'react'

type Option = { value: string; label: string }

const ALL = 'all'

/** One choice from a few, such as All, Lead, Qualified and Customer. An empty value means All. */
export function FilterButtons({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Option[]
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value || ALL}
      onValueChange={(next) => {
        // Clicking the chosen one again leaves it chosen.
        if (next) onChange(next === ALL ? '' : next)
      }}
      aria-label={label}
      className="inline-flex rounded-card bg-mist-fill p-1"
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value || ALL}
          value={option.value || ALL}
          className="h-8 rounded-lg px-3 text-[13px] font-medium text-ink data-[state=on]:bg-panel data-[state=on]:font-semibold data-[state=on]:shadow-card"
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="relative h-6 w-10 shrink-0 rounded-full bg-ink-muted data-[state=checked]:bg-raspberry-ink"
      >
        <RadixSwitch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-panel shadow-card transition-transform data-[state=checked]:translate-x-[18px]" />
      </RadixSwitch.Root>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
    </div>
  )
}
