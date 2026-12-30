import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import styles from './PrivacyPage.module.css'

// Change the date whenever the text changes.
const updated = '30 December 2026'

export function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy" subtitle={`Last changed on ${updated}`} />
      <Card className={styles.text}>
        <p className={styles.short}>
          <strong>In short:</strong> your list is private. We show no ads, we don’t sell your data, and you can
          download or delete everything yourself.
        </p>

        <h2>What Google gives us</h2>
        <p>
          When you sign in, Google gives us your name, your email address, your Google account ID and a link to
          your profile picture. We use them only for signing in and to fill in your display name. We don’t use the
          picture. We never see your password, and we never ask to read your emails.
        </p>

        <h2>What you save</h2>
        <p>
          We save what you type: companies, roles, dates, status, pay, job links and descriptions, CV labels,
          contacts and notes. Only the company, role and date are needed. The rest is your choice.
        </p>
        <p>Please don’t save things you don’t need, such as ID card or bank numbers.</p>

        <h2>Feedback</h2>
        <p>
          When you send feedback, we save your answer, your message, the date, and whether you were in the demo. We
          don’t save who sent it, even if you are signed in. If you want a reply, you can add an email or WhatsApp
          number. We use it only to answer you.
        </p>
        <p>
          Because we don’t know whose it is, deleting your account doesn’t delete your feedback. Tell us in a new
          message if you want one removed.
        </p>

        <h2>Who can see it</h2>
        <ul>
          <li>
            <strong>Only you</strong> can see your list in the app. No other student and no company can open it.
          </li>
          <li>
            <strong>The person who runs Jawab Aya?</strong> can reach the database to keep the app working, but
            doesn’t read your list for any other reason.
          </li>
        </ul>

        <h2>What is shared as totals</h2>
        <p>
          Signed-in users can see how often a company replies, such as “4 of 10 students got a reply”, how long
          replies usually took, and how many internships were paid. Totals use only the company, dates, reply
          status and pay, and never your name, role or notes.
        </p>
        <p>
          The results appear only after 5 different students have reported. Before that, users see only how many
          have. Totals change in batches, usually once a week, also after you change or delete something.
        </p>
        <p>
          We also ask some students in person and add their answer, if they agree. We save the company, dates, reply
          and pay with a code such as P1, and never their name.
        </p>
        <p>
          If you add a new company, we may add its name to the public company list. We don’t save who added it.
        </p>

        <h2>When you report a company</h2>
        <p>
          An admin reads your report, but doesn’t see who sent it. We save the sender only to stop spam, and remove it
          when you delete your account.
        </p>

        <h2>Where it is kept</h2>
        <p>
          Your data is in a Supabase database in Mumbai, India, and the website runs on Vercel. These services also
          keep technical records, such as the IP address and browser used to sign in, to keep accounts safe.
        </p>
        <p>We use no advertising or tracking cookies. Your browser saves only what keeps you signed in.</p>

        <h2>Your choices</h2>
        <p>In Settings you can:</p>
        <ul>
          <li>change your display name</li>
          <li>download your whole list</li>
          <li>
            delete your account. This removes your login, your profile, all your applications and their history
            from our database at once.
          </li>
        </ul>

        <h2>Questions</h2>
        <p>
          Write to us on{' '}
          <a href="https://github.com/ranahusain/jawab-aya/issues" target="_blank" rel="noopener noreferrer">
            our GitHub page
          </a>
          . Everyone can read messages there, so don’t include private details.
        </p>
      </Card>
    </>
  )
}
