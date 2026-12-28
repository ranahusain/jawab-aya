import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { type Application, type StatusUpdate, useSaveStatus, useUndoStatus } from '../api/applications'
import { ApiError } from '../api/client'
import type { Toast } from '../components/ui/Toast'
import { statusLabels } from './status'

type Message = ComponentProps<typeof Toast>
type Target = Pick<Application, 'id' | 'companyName'>

// Changes a status and shows a message with Undo for ten seconds.
export function useStatusChange() {
  const saveStatus = useSaveStatus()
  const undoStatus = useUndoStatus()
  const [toast, setToast] = useState<Message>()
  // One change at a time, so quick taps can't mix up Undo.
  const isBusy = useRef(false)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(undefined), 10_000)
    return () => clearTimeout(timer)
  }, [toast])

  async function run(action: () => Promise<Message | undefined>) {
    if (isBusy.current) return
    isBusy.current = true
    setToast(undefined)
    try {
      setToast(await action())
    } finally {
      isBusy.current = false
    }
  }

  const showProblem = (error: unknown) => setToast({ message: getStatusProblem(error) })

  // The caller shows the problem if this fails.
  function save({ id, companyName }: Target, update: StatusUpdate) {
    return run(async () => {
      const { eventId, status } = await saveStatus.mutateAsync({ id, update })
      if (eventId === null) {
        return update.interviewAt === undefined ? undefined : { message: 'Interview time saved' }
      }
      const undo = async () => {
        const result = await undoStatus.mutateAsync({ id, eventId })
        return { message: `Undone. ${companyName} is back to ${statusLabels[result.status]}.` }
      }
      return {
        message:
          status === update.status
            ? `${companyName} is now ${statusLabels[status]}`
            : // An older date goes into the history, but a later status still counts.
              `Added to the timeline. The status is still ${statusLabels[status]}.`,
        action: { label: 'Undo', onClick: () => void run(undo).catch(showProblem) },
      }
    })
  }

  return {
    toast,
    showToast: setToast,
    save,
    change: (target: Target, update: StatusUpdate) => void save(target, update).catch(showProblem),
  }
}

export function getStatusProblem(error: unknown) {
  const isRefused = error instanceof ApiError && error.status < 500
  return isRefused ? error.message : 'That didn’t work. Please try again.'
}
