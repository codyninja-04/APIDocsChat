'use client'

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="page">
      <h1 className="text-xl font-semibold tracking-tight">This page did not load</h1>
      <p className="mt-1.5 text-sm text-muted">Your docs and chats are safe. It is usually a brief connection problem.</p>
      <button type="button" onClick={reset} className="btn-primary mt-5">
        Try again
      </button>
    </div>
  )
}
