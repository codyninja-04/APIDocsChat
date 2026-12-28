import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6">
      <div className="max-w-sm">
        <h1 className="text-xl font-semibold tracking-tight">Nothing at this address</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">The docs may have been deleted, or the link belongs to another account.</p>
        <Link href="/history" className="btn-ghost mt-5">
          See your docs
        </Link>
      </div>
    </main>
  )
}
