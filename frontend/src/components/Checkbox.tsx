// A native checkbox, styled. The dashboard shows a hundred or more of these at once with the speed
// test data, and a single element each keeps it quick.

type Props = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  id?: string
}

export function Checkbox({ checked, onCheckedChange, label, disabled = false, id }: Props) {
  return (
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(event) => onCheckedChange(event.target.checked)}
      aria-label={label}
      disabled={disabled}
      className="checkbox"
    />
  )
}
