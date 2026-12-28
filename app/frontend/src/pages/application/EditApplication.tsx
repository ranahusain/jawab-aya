import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import type { Application } from '../../api/applications'
import { ApplicationForm } from './ApplicationForm'
import { FormPanel } from './FormPanel'

// Opens on top of the details page, which passes the application.
export function EditApplication() {
  const application = useOutletContext<Application>()
  const page = `/applications/${application.id}`
  const navigate = useNavigate()
  const { hash } = useLocation()
  const [isEdited, setIsEdited] = useState(false)
  const [isSaved, setIsSaved] = useState(false)

  // An "Add" link names its field, such as /edit#notes.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.focus()
  }, [hash])

  // Waits until the form no longer counts as unsaved, or the panel would ask.
  useEffect(() => {
    if (isSaved) void navigate(page, { replace: true, preventScrollReset: true })
  }, [isSaved, navigate, page])

  return (
    <FormPanel title="Edit application" backTo={page} hasUnsavedText={isEdited && !isSaved}>
      <ApplicationForm
        saved={application}
        onEdit={() => setIsEdited(true)}
        onSaved={() => setIsSaved(true)}
      />
    </FormPanel>
  )
}
