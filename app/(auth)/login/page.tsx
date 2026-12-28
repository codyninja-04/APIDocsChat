import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import GithubSignIn from '@/components/auth/GithubSignIn'

export const metadata: Metadata = { title: 'Sign in' }

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">Your docs and past chats are where you left them.</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-10" />}>
          <GithubSignIn label="Continue with GitHub" />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-muted">
        New here?{' '}
        <Link href="/signup" className="text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </>
  )
}
