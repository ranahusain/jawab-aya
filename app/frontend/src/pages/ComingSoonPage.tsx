import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'

// Stands in for a page until its own step is built.
export function ComingSoonPage({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <p>This page is being built.</p>
      </Card>
    </>
  )
}
