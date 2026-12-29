import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { Brand } from '../ui/Brand'
import { isDemo } from '../../lib/isDemo'
import { Icon, type IconName } from '../ui/Icon'
import styles from './Navbar.module.css'
import { useElasticMenu } from './useElasticMenu'

// The Companies tab is added in version 2, together with the scores.
const allPages: { to: string; label: string; icon: IconName }[] = [
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/applications', label: 'Applications', icon: 'applications' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

// The demo has no account, so it has no settings.
const pages = allPages.filter((page) => !(isDemo && page.to === '/settings'))

// One menu for both: at the top on the web, floating at the bottom on a phone.
export function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const current = pages.findIndex(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  const { barRef, glassRef, shadowRef, indicatorRef, touch } = useElasticMenu(current, (index) => {
    const page = pages[index]
    if (page) navigate(page.to)
  })
  return (
    <nav aria-label="Main menu" ref={barRef} className={styles.navbar}>
      {/* The glass and its border and shadow are separate, so they can change shape. */}
      <div aria-hidden="true" ref={glassRef} className={styles.glass}>
        <svg width="100%" height="100%">
          <path />
          <path transform="translate(0 1)" />
        </svg>
      </div>
      <div aria-hidden="true" ref={shadowRef} className={styles.shadow} />
      <Link to="/home" className={styles.brand}>
        <Brand />
      </Link>
      <div className={styles.menu}>
        <ul className={styles.links} {...touch}>
          {pages.map((page) => (
            <li key={page.to}>
              <NavLink to={page.to} className={styles.link}>
                <span className={styles.icon}>
                  <Icon name={page.icon} size={24} />
                </span>
                {page.label}
              </NavLink>
            </li>
          ))}
        </ul>
        {/* The same items in the selected colours, cut to the moving shape. */}
        <div aria-hidden="true" ref={indicatorRef} className={styles.indicator}>
          {pages.map((page) => (
            <span key={page.to} className={styles.link}>
              <span className={styles.icon}>
                <Icon name={page.icon} size={24} />
              </span>
              {page.label}
            </span>
          ))}
        </div>
      </div>
    </nav>
  )
}
