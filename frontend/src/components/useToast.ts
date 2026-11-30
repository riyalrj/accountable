import { createContext, useContext } from 'react'

export type Tone = 'success' | 'error'
export type ShowToast = (text: string, tone?: Tone) => void

export const ToastContext = createContext<ShowToast>(() => {})

/** Shows a short message such as "Deal saved". The messages are drawn by ToastProvider. */
export function useToast(): ShowToast {
  return useContext(ToastContext)
}
