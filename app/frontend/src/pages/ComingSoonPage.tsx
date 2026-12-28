import { Outlet } from 'react-router'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'

// Stands in for a page until its own step is built.
export function ComingSoonPage({ title, addPath }: { title: string; addPath: string }) {
  return (
    <>
      <PageHeader title={title}>
        <LinkButton to={addPath} icon="plus">
          Add application
        </LinkButton>
      </PageHeader>
      <Card>
        <p>This page is being built.</p>
      </Card>
      <Outlet />
    </>
  )
}
