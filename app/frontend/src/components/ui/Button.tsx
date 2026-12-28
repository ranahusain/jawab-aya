import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { classNames } from '../../lib/classNames'
import styles from './Button.module.css'
import { Icon, type IconName } from './Icon'

type Look = {
  variant?: 'primary' | 'dark' | 'outline' | 'danger' | 'dangerOutline' | 'link'
  size?: 'normal' | 'large'
  fullWidth?: boolean
  icon?: IconName
}

function look({ variant = 'primary', size = 'normal', fullWidth = false }: Look, className?: string) {
  return classNames(
    styles.button,
    styles[variant],
    size === 'large' && styles.large,
    fullWidth && styles.fullWidth,
    className,
  )
}

export function Button({
  variant,
  size,
  fullWidth,
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: Look & ComponentProps<'button'>) {
  return (
    <button type={type} className={look({ variant, size, fullWidth }, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

// Looks like a button, but goes to another page.
export function LinkButton({
  variant,
  size,
  fullWidth,
  icon,
  className,
  children,
  ...rest
}: Look & ComponentProps<typeof Link>) {
  return (
    <Link className={look({ variant, size, fullWidth }, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  )
}
