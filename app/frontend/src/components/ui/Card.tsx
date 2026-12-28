import type { ComponentProps } from 'react'
import { classNames } from '../../lib/classNames'
import styles from './Card.module.css'

type Props = ComponentProps<'section'> & { tone?: 'glass' | 'yellow' }

export function Card({ tone = 'glass', className, ...rest }: Props) {
  return <section className={classNames(styles.card, styles[tone], className)} {...rest} />
}
