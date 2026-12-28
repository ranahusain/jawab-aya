import styles from './Toast.module.css'

type Props = { message: string; action?: { label: string; onClick: () => void } }

// A short message at the bottom of the screen, such as "Company B is now Replied".
export function Toast({ message, action }: Props) {
  return (
    <div role="status" className={styles.toast}>
      <span>{message}</span>
      {action && (
        <button type="button" className={styles.action} onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  )
}
