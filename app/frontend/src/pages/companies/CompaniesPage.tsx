import { useState } from 'react'
import { Link, Outlet, useLocation, useSearchParams } from 'react-router'
import { type CompanyFilters, type ListedCompany, type Score, useCities, useCompanies } from '../../api/companies'
import { ReplyBar } from '../../components/company/ReplyBar'
import { ScoreRulesDialog } from '../../components/company/ScoreRulesDialog'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { FilterSelect } from '../../components/ui/FilterSelect'
import { Icon } from '../../components/ui/Icon'
import list from '../../components/ui/ListPage.module.css'
import { MessageCard } from '../../components/ui/MessageCard'
import { PageHeader } from '../../components/ui/PageHeader'
import { countOf, studentsNeeded, waitText } from '../../lib/scores'
import { useDebounced } from '../../lib/useDebounced'
import styles from './CompaniesPage.module.css'

const sorts = { reply_rate: 'Reply rate', fastest: 'Fastest reply' }

export function CompaniesPage() {
  return (
    <>
      <Companies />
      <Outlet />
    </>
  )
}

function Companies() {
  // The filters are in the address, so they are still there after going back.
  const [params, setParams] = useSearchParams()
  const [searchText, setSearchText] = useState(params.get('search') ?? '')
  const [rulesOpen, setRulesOpen] = useState(false)
  const cities = useCities().data ?? []

  const filters: CompanyFilters = {}
  const search = useDebounced(searchText.trim())
  const city = params.get('city')
  const sort = params.get('sort')
  if (search) filters.search = search
  if (city) filters.city = city
  if (params.get('paid') === 'yes') filters.paid = 'yes'
  if (params.get('scored') === 'yes') filters.scored = 'yes'
  if (sort && Object.hasOwn(sorts, sort)) filters.sort = sort
  const hasOtherFilters = Boolean(filters.city || filters.paid || filters.scored)

  const answer = useCompanies(filters)
  const companies = answer.data?.pages.flatMap((page) => page.companies) ?? []
  const total = answer.data?.pages[0]?.total ?? 0
  const isLoading = answer.isPending || (answer.isPlaceholderData && total === 0)
  const isEmpty = answer.isSuccess && !isLoading && total === 0

  function setFilter(name: string, value: string) {
    // The address is always up to date, so two quick changes are both kept.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const toggle = (name: 'paid' | 'scored', label: string) => (
    <button
      type="button"
      aria-pressed={Boolean(filters[name])}
      className={styles.toggle}
      onClick={() => setFilter(name, filters[name] ? '' : 'yes')}
    >
      {filters[name] && <Icon name="check" size={18} />}
      {label}
    </button>
  )

  return (
    <>
      <PageHeader title="Companies" subtitle="See who replies before you apply." />

      <div className={list.tools}>
        <div className={list.search}>
          <Icon name="search" size={24} />
          <input
            type="search"
            aria-label="Search a company"
            placeholder="Search a company"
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
            name="City"
            all="Any city"
            options={Object.fromEntries(cities.map((name) => [name, name]))}
            value={filters.city}
            onChange={(value) => setFilter('city', value)}
          />
          {toggle('paid', 'Paid internships')}
          {toggle('scored', 'Has a score')}
        </div>
      </div>

      <div className={list.summary}>
        <p role="status">
          {isLoading ? 'Loading companies…' : answer.data && countOf(total, 'company', 'companies')}
        </p>
        {!isLoading && answer.data && (
          <div className={list.sort}>
            <select aria-label="Sort" value={filters.sort ?? ''} onChange={(event) => setFilter('sort', event.target.value)}>
              <option value="">Sort: Name</option>
              {Object.entries(sorts).map(([key, label]) => (
                <option key={key} value={key}>
                  Sort: {label}
                </option>
              ))}
            </select>
            <Icon name="down" size={18} />
          </div>
        )}
      </div>

      {isLoading && <LoadingCards />}

      {answer.isError && !answer.data && (
        <MessageCard>
          <h2>We can’t load the companies</h2>
          <p>Check your internet connection.</p>
          <Button fullWidth onClick={() => void answer.refetch()}>
            Try again
          </Button>
        </MessageCard>
      )}

      {isEmpty &&
        (filters.search && !hasOtherFilters ? (
          <NotListed name={filters.search} />
        ) : (
          <MessageCard>
            <Icon name="company" size={56} />
            <h2>Nothing found</h2>
            <p>
              {filters.scored || filters.paid
                ? `Scores open when ${studentsNeeded} students have reported. No company here has enough yet.`
                : 'No company matches these filters.'}
            </p>
            <Button
              fullWidth
              onClick={() => {
                setSearchText('')
                setParams(filters.sort ? { sort: filters.sort } : {}, { replace: true, preventScrollReset: true })
              }}
            >
              Clear filters
            </Button>
          </MessageCard>
        ))}

      {companies.length > 0 && (
        <ul className={styles.companies}>
          {companies.map((company) => (
            <li key={company.id}>
              <CompanyRow company={company} />
            </li>
          ))}
        </ul>
      )}

      {answer.hasNextPage && (
        <Button
          variant="outline"
          className={list.more}
          disabled={answer.isFetchingNextPage}
          onClick={() => void answer.fetchNextPage()}
        >
          {answer.isFetchingNextPage ? 'Loading…' : answer.isFetchNextPageError ? 'Try again' : 'Show more'}
        </Button>
      )}

      <button type="button" className={styles.rules} onClick={() => setRulesOpen(true)}>
        <Icon name="info" />
        <span>How scores work</span>
      </button>
      <ScoreRulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  )
}

function CompanyRow({ company }: { company: ListedCompany }) {
  const { search } = useLocation()
  return (
    <Link to={`/companies/${company.id}`} state={{ listSearch: search }} className={styles.company}>
      <span className={styles.name}>
        <strong>{company.name}</strong>
        {company.city}
      </span>
      <ScoreSummary score={company.score} />
      <span className={styles.end}>
        {company.applied && (
          <span className={styles.applied}>
            <Icon name="check" size={16} />
            You applied
          </span>
        )}
        <Icon name="next" size={22} />
      </span>
    </Link>
  )
}

function ScoreSummary({ score }: { score: Score }) {
  if (score.state !== 'open' || score.students === null || score.replied === null) {
    const isPaused = score.state === 'paused'
    return (
      <span className={styles.locked}>
        <strong>
          <Icon name={isPaused ? 'hourglass' : 'lock'} />
          {isPaused ? 'Score paused' : 'Score locked'}
        </strong>
        {isPaused
          ? 'We’re checking this score'
          : `${countOf(studentsNeeded - (score.students ?? 0), 'more student')} needed`}
      </span>
    )
  }
  return (
    <>
      <span className={styles.replies}>
        <strong>
          {score.replied} of {score.students} students got a reply
        </strong>
        <ReplyBar part={score.replied} total={score.students} />
      </span>
      <span className={styles.facts}>
        {score.medianDays !== null && (
          <span>
            <Icon name="hourglass" size={19} />
            {waitText(score.medianDays)}
          </span>
        )}
        {score.internshipsTotal !== null && (
          <span>
            <Icon name="money" />
            {score.internshipsPaid} of {score.internshipsTotal} internships paid
          </span>
        )}
      </span>
    </>
  )
}

// The user can still track an application there.
function NotListed({ name }: { name: string }) {
  const { search } = useLocation()
  return (
    <MessageCard>
      <Icon name="company" size={64} />
      <h2>{name} isn’t here yet</h2>
      <p>You can still save your application there. Other students will see the company after we check it.</p>
      <LinkButton
        to={{ pathname: '/companies/add', search }}
        state={{ company: { name } }}
        preventScrollReset
        icon="plus"
        fullWidth
      >
        Add it to my applications
      </LinkButton>
    </MessageCard>
  )
}

function LoadingCards() {
  return (
    <div aria-hidden="true" className={list.loading}>
      {[1, 2, 3].map((number) => (
        <Card key={number} className={list.placeholder}>
          <span />
          <span />
          <span />
        </Card>
      ))}
    </div>
  )
}
