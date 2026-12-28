import { Link, NavLink } from 'react-router'
import { Icon, type IconName } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import styles from './Navbar.module.css'

// The Companies tab is added in version 2, together with the scores.
const pages: { to: string; label: string; icon: IconName }[] = [
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/applications', label: 'Applications', icon: 'applications' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

// One menu for both: at the top on the web, floating at the bottom on a phone.
export function Navbar() {
  return (
    <nav aria-label="Main menu" className={styles.navbar}>
      <Link to="/home" className={styles.brand}>
        <Logo size={40} />
        Jawab Aya?
      </Link>
      <ul className={styles.links}>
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
    </nav>
  )
}
