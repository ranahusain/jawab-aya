import { useState } from 'react'
import { Outlet, useLocation, useSearchParams } from 'react-router'
import { type ListFilters, type ListedApplication, useApplications } from '../../api/applications'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import { MessageCard } from '../../components/ui/MessageCard'
import { PageHeader } from '../../components/ui/PageHeader'
import { Toast } from '../../components/ui/Toast'
import { sourceLabels } from '../../lib/sources'
import { type Status, statusLabels } from '../../lib/status'
import { useDebounced } from '../../lib/useDebounced'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { ApplicationCards } from './ApplicationCards'
import styles from '../../components/ui/ListPage.module.css'
import { ApplicationTable } from './ApplicationTable'
import { FilterSelect } from '../../components/ui/FilterSelect'
import { useStatusChange } from '../../lib/useStatusChange'

const dateLabels = { week: 'Last 7 days', month: 'Last 30 days', older: 'Older than 30 days' }

const choices = {
  status: statusLabels,
  source: sourceLabels,
  date: dateLabels,
  sort: { oldest: 'Oldest first' },
}

type Choice = keyof typeof choices

// What each list row needs.
export type ListProps = {
  applications: ListedApplication[]
  onStatusChange: (application: ListedApplication, status: Status) => void
}

export function ApplicationsPage() {
  return (
    <>
      <MyApplications />
      {/* Kept outside the list, so the open form stays when the first application arrives. */}
      <Outlet />
    </>
  )
}

function MyApplications() {
  // The filters are in the address, so they are still there after a refresh or
  // after going back from an application.
  const [params, setParams] = useSearchParams()
  const [searchText, setSearchText] = useState(params.get('search') ?? '')
  const isWide = useMediaQuery('(min-width: 900px)')
  const { change, toast } = useStatusChange()

  const filters: ListFilters = {}
  const search = useDebounced(searchText.trim())
  if (search) filters.search = search
  for (const name of Object.keys(choices) as Choice[]) {
    const value = params.get(name)
    // Someone can type anything in the address, so unknown values are ignored.
    if (value && Object.hasOwn(choices[name], value)) filters[name] = value
  }
  const { sort, ...narrowing } = filters
  const isFiltered = Object.keys(narrowing).length > 0

  const list = useApplications(filters)
  const applications = list.data?.pages.flatMap((page) => page.applications) ?? []
  const total = list.data?.pages[0]?.total ?? 0
  // An old empty list says nothing about the new filters.
  const isLoading = list.isPending || (list.isPlaceholderData && total === 0)
  const isEmpty = list.isSuccess && !isLoading && total === 0

  function setFilter(name: string, value: string) {
    // The address is always up to date, so two quick changes are both kept.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  function clearFilters() {
    setSearchText('')
    setParams(sort ? { sort } : {}, { replace: true, preventScrollReset: true })
  }

  if (isEmpty && !isFiltered) {
    return (
      <>
        <PageHeader title="My applications" />
        <MessageCard>
          <Logo size={72} />
          <h2>No applications yet</h2>
          <p>Save the jobs you apply for and find them here in seconds.</p>
          <AddButton fullWidth>Add your first application</AddButton>
        </MessageCard>
      </>
    )
  }

  const List = isWide ? ApplicationTable : ApplicationCards

  return (
    <>
      <PageHeader title="My applications">
        <AddButton>{isWide ? 'Add application' : 'Add'}</AddButton>
      </PageHeader>

      <div className={styles.tools}>
        <div className={styles.search}>
          <Icon name="search" size={24} />
          <input
            type="search"
            aria-label="Search company or role"
            placeholder="Search company or role"
            autoComplete="off"
            maxLength={120}
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value)
              setFilter('search', event.target.value.trim())
            }}
          />
        </div>
        <div className={styles.filters}>
          <FilterSelect
            name="Status"
            all="Any status"
            options={statusLabels}
            value={filters.status}
            onChange={(value) => setFilter('status', value)}
          />
          <FilterSelect
            name="Source"
            all="Any source"
            options={sourceLabels}
            value={filters.source}
            onChange={(value) => setFilter('source', value)}
          />
          <FilterSelect
            name="Date"
            all="Any date"
            options={dateLabels}
            value={filters.date}
            onChange={(value) => setFilter('date', value)}
          />
        </div>
      </div>

      <div className={styles.summary}>
        <p role="status">
          {isLoading
            ? 'Loading your applications…'
            : list.data && `${total} ${total === 1 ? 'application' : 'applications'}`}
        </p>
        {!isLoading && list.data && (
          <div className={styles.sort}>
            <select aria-label="Sort" value={sort ?? ''} onChange={(event) => setFilter('sort', event.target.value)}>
              <option value="">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <Icon name="down" size={18} />
          </div>
        )}
      </div>

      {isLoading && <LoadingCards />}

      {list.isError && !list.data && (
        <MessageCard>
          <h2>We can’t load your applications</h2>
          <p>Check your internet connection.</p>
          <Button fullWidth onClick={() => void list.refetch()}>
            Try again
          </Button>
        </MessageCard>
      )}

      {isEmpty && (
        <MessageCard>
          <Icon name="search" size={56} />
          <h2>Nothing found</h2>
          <p>{getNothingFound(narrowing)}</p>
          <Button fullWidth onClick={clearFilters}>
            Clear filters
          </Button>
        </MessageCard>
      )}

      {applications.length > 0 && (
        <List
          applications={applications}
          onStatusChange={(application, status) => change(application, { status })}
        />
      )}

      {list.hasNextPage && (
        <Button
          variant="outline"
          className={styles.more}
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Loading…' : list.isFetchNextPageError ? 'Try again' : 'Show more'}
        </Button>
      )}

      {toast && <Toast {...toast} />}
    </>
  )
}

function AddButton({ children, fullWidth }: { children: string; fullWidth?: boolean }) {
  const { search } = useLocation()
  return (
    <LinkButton
      to={{ pathname: '/applications/new', search }}
      preventScrollReset
      icon="plus"
      fullWidth={fullWidth}
      aria-label={children === 'Add' ? 'Add application' : undefined}
    >
      {children}
    </LinkButton>
  )
}

function getNothingFound({ search, ...others }: ListFilters) {
  const hasOthers = Object.keys(others).length > 0
  if (!search) return 'No application matches these filters.'
  return `No application matches “${search}”${hasOthers ? ' with these filters' : ''}.`
}

// Grey shapes in the place of the first cards.
function LoadingCards() {
  return (
    <div aria-hidden="true" className={styles.loading}>
      {[1, 2, 3].map((number) => (
        <Card key={number} className={styles.placeholder}>
          <span />
          <span />
          <span />
        </Card>
      ))}
    </div>
  )
}
