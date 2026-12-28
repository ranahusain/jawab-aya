import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { type ListedApplication, useChangeStatus, useUndoStatus } from '../../api/applications'
import { ApiError } from '../../api/client'
import type { Toast } from '../../components/ui/Toast'
import { type Status, statusLabels } from '../../lib/status'

type Message = ComponentProps<typeof Toast>

// Changes a status and shows a message with Undo for ten seconds.
export function useStatusChange() {
  const changeStatus = useChangeStatus()
  const undoStatus = useUndoStatus()
  const [toast, setToast] = useState<Message>()
  // One change at a time, so quick taps can't mix up Undo.
  const isBusy = useRef(false)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(undefined), 10_000)
    return () => clearTimeout(timer)
  }, [toast])

  async function run(action: () => Promise<Message>) {
    if (isBusy.current) return
    isBusy.current = true
    setToast(undefined)
    try {
      setToast(await action())
    } catch (error) {
      const isRefused = error instanceof ApiError && error.status < 500
      setToast({ message: isRefused ? error.message : 'That didn’t work. Please try again.' })
    } finally {
      isBusy.current = false
    }
  }

  function change({ id, companyName }: ListedApplication, status: Status) {
    void run(async () => {
      const { eventId } = await changeStatus.mutateAsync({ id, status })
      const undo = () =>
        void run(async () => {
          const result = await undoStatus.mutateAsync({ id, eventId })
          return { message: `${companyName} is ${statusLabels[result.status]} again` }
        })
      return {
        message: `${companyName} is now ${statusLabels[status]}`,
        action: { label: 'Undo', onClick: undo },
      }
    })
  }

  return { change, toast }
}
