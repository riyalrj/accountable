import { toast } from 'sonner'
import { api } from '../../lib/api'
import { useSave } from '../../lib/queries'

export function useMarkDone() {
  return useSave(async (id: number) => {
    try {
      await api(`/activities/${id}`, { method: 'PATCH', body: { done: true } })
      toast.success('Follow-up marked done.')
    } catch (error) {
      toast.error(`Couldn't mark it done. ${error instanceof Error ? error.message : ''}`.trim())
      throw error
    }
  })
}
