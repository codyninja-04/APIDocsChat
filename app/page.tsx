import Link from 'next/link'
import Demo from '@/components/landing/Demo'
import Logo from '@/components/ui/Logo'
import { LIMITS } from '@/lib/plan'

const POINTS = [
  {
    title: 'It says when the docs are silent',
    body: 'If something is not covered you are told so, along with the closest thing that is. No made up endpoints or parameters.',
  },
  {
    title: 'Every answer shows its source',
    body: 'Open the exact section an answer used, right beside the chat, and check it for yourself.',
  },
  {
    title: 'Examples in your language',
    body: 'Docs that only show cURL come back as Python, Go, TypeScript or whichever of the twelve you work in.',
  },
]

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <Link href="/login" className="btn-quiet">
          Sign in
        </Link>
      </header>

      <main>
        <section className="max-w-2xl pb-12 pt-12 sm:pt-20">
          <h1 className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Ask the API docs instead of searching them
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Paste a reference page or a link to it. Ask in plain English and get an answer from those docs, with code you can use.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/signup" className="btn-primary px-5 py-2.5">
              Try it with your docs
            </Link>
            <span className="text-sm text-muted">
              Free for {LIMITS.free.docs} docs and {LIMITS.free.questions} questions a month
            </span>
          </div>
        </section>

        <Demo />

        <section className="grid gap-8 py-20 sm:grid-cols-3">
          {POINTS.map((point) => (
            <div key={point.title}>
              <h2 className="font-medium">{point.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{point.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border py-6 text-sm text-muted">
        APIDocsChat reads docs. It never calls the APIs they describe.
      </footer>
    </div>
  )
}
