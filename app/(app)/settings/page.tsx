import type { Metadata } from 'next'
import { DefaultLanguage, DeleteEverything } from '@/components/settings/SettingsControls'
import { getPlanState, LIMITS, nextReset } from '@/lib/plan'
import { requireUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Settings' }

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const share = limit === null ? 0 : Math.min(100, (used / limit) * 100)
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted">{limit === null ? `${used}, no limit` : `${used} of ${limit}`}</span>
      </div>
      {limit !== null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
          <div className={`h-full rounded-full ${share >= 100 ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${share}%` }} />
        </div>
      )}
    </div>
  )
}

export default async function SettingsPage() {
  const { supabase, user } = await requireUser()
  const plan = await getPlanState(supabase, user.id)
  const limits = LIMITS[plan.plan]
  const github = user.user_metadata?.user_name as string | undefined
  const reset = nextReset().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

  return (
    <div className="page space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1.5 text-sm text-muted">Signed in with GitHub{github ? ` as ${github}` : ''}.</p>
      </div>

      <section>
        <h2 className="font-medium">
          <label htmlFor="default-language">Default language for examples</label>
        </h2>
        <p className="mb-3 mt-1 text-sm text-muted">Used for docs you add from now on. You can change it inside any chat too.</p>
        <DefaultLanguage initial={plan.defaultLanguage} />
      </section>

      <section>
        <h2 className="font-medium">{plan.plan === 'pro' ? 'Pro plan' : 'Free plan'}</h2>
        <div className="card mt-3 space-y-5 p-5">
          <Usage label="Docs" used={plan.docs} limit={limits.docs} />
          <Usage label="Questions this month" used={plan.questions} limit={limits.questions} />
          <p className="text-xs text-muted">
            Up to {limits.docChars.toLocaleString('en-US')} characters per doc. Questions reset on {reset}.
          </p>
        </div>
        {plan.plan === 'free' && (
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Pro will be $8 a month for unlimited docs and questions, with docs up to {LIMITS.pro.docChars.toLocaleString('en-US')} characters. It is
            not on sale yet.
          </p>
        )}
      </section>

      <section>
        <h2 className="font-medium">Delete your data</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Removes every doc and chat for good. Your question count for the month stays.</p>
        <DeleteEverything />
      </section>
    </div>
  )
}
