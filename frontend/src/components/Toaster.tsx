// Short messages such as "Deal saved", using Radix Toast.

import { Toast } from 'radix-ui'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { ToastContext } from './useToast'
import type { ShowToast, Tone } from './useToast'

type Message = { id: number; text: string; tone: Tone }

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([])

  const show = useCallback<ShowToast>((text, tone = 'success') => {
    setMessages((current) => [...current.slice(-2), { id: nextId++, text, tone }])
  }, [])

  return (
    <ToastContext.Provider value={show}>
      <Toast.Provider duration={4000} label="Messages">
        {children}
        {messages.map((message) => (
          <Toast.Root
            key={message.id}
            type={message.tone === 'error' ? 'foreground' : 'background'}
            onOpenChange={(open) => {
              if (!open) setMessages((current) => current.filter((m) => m.id !== message.id))
            }}
            className={`flex items-center gap-3 rounded-card px-4 py-3 font-medium shadow-lg ${
              message.tone === 'error' ? 'bg-raspberry-tint text-ink' : 'bg-ink text-white'
            }`}
          >
            {message.tone === 'error' ? (
              <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-raspberry-ink" />
            ) : (
              <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-sea" />
            )}
            <Toast.Title>{message.text}</Toast.Title>
          </Toast.Root>
        ))}
        <Toast.Viewport className="fixed right-6 bottom-6 z-[60] flex w-[360px] max-w-[calc(100vw-48px)] flex-col gap-2 outline-none" />
      </Toast.Provider>
    </ToastContext.Provider>
  )
}
