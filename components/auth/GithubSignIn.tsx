'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { GithubIcon, SpinnerIcon } from '@/components/ui/Icons'

export default function GithubSignIn({ label }: { label: string }) {
  const params = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(params.get('error'))

  async function signIn() {
    setBusy(true)
    setError(null)

    const next = params.get('next') || '/docs/new'
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || window.location.origin

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    })

    if (error) {
      setError(error.message)
      setBusy(false)
    }
    // On success the browser is already on its way to GitHub, so leave the
    // button in its busy state rather than flashing it back.
  }

  return (
    <div className="space-y-3">
      <button onClick={signIn} disabled={busy} className="btn-primary w-full py-2.5">
        {busy ? <SpinnerIcon className="h-4 w-4" /> : <GithubIcon className="h-4 w-4" />}
        {busy ? 'Opening GitHub' : label}
      </button>

      {error && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
