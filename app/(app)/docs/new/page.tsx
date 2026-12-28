import type { Metadata } from 'next'
import Link from 'next/link'
import DocsInput from '@/components/docs/DocsInput'
import { getPlanState } from '@/lib/plan'
import { requireUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Add docs' }

export default async function NewDocsPage() {
  const { supabase, user } = await requireUser()
  const plan = await getPlanState(supabase, user.id)

  return (
    <div className="page">
      <h1 className="text-2xl font-semibold tracking-tight">Add docs</h1>
      <p className="mt-1.5 text-sm text-muted">Give it the reference pages you keep going back to, then ask away.</p>

      {plan.docsLeft === 0 ? (
        <div className="card mt-7 p-6">
          <h2 className="font-medium">All {plan.docs} of your doc slots are in use</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Delete docs you have finished with to make room. Their chats go with them.
          </p>
          <Link href="/history" className="btn-primary mt-5">
            Choose docs to delete
          </Link>
        </div>
      ) : (
        <DocsInput maxChars={plan.docChars} defaultLanguage={plan.defaultLanguage} />
      )}
    </div>
  )
}
