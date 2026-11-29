import { forwardRef } from 'react'
import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'quiet' | 'danger' | 'ghost'
type Size = 'md' | 'sm'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-sea text-ink hover:brightness-95',
  quiet: 'bg-mist-fill text-ink hover:bg-mist',
  danger: 'bg-raspberry-ink text-white hover:brightness-95',
  ghost: 'text-ink hover:bg-mist-fill',
}

const SIZES: Record<Size, string> = {
  md: 'h-10 px-4 gap-2 rounded-card',
  sm: 'h-8 px-3 gap-1.5 rounded-lg text-[13px]',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'quiet', size = 'md', className = '', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  )
})
