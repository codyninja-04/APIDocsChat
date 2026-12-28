import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import GithubSignIn from '@/components/auth/GithubSignIn'
import { LIMITS } from '@/lib/plan'

export const metadata: Metadata = { title: 'Create an account' }

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Create an account</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Free for {LIMITS.free.docs} docs and {LIMITS.free.questions} questions a month. No card needed.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-10" />}>
          <GithubSignIn label="Sign up with GitHub" />
        </Suspense>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">GitHub is only used to sign you in. The app never reads your repositories.</p>
      <p className="mt-6 text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
