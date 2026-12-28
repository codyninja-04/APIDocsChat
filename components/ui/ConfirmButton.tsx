'use client'

import { useState, type ReactNode } from 'react'
import { api, messageOf } from '@/lib/api'
import { SpinnerIcon } from './Icons'

/** Two steps, in place. The second one says what is about to go. */
export default function ConfirmButton({
  path,
  children,
  confirmLabel,
  label,
  className = 'btn-quiet px-2 py-1.5',
  onDone,
}: {
  path: string
  children: ReactNode
  confirmLabel: string
  label: string
  className?: string
  onDone: () => void
}) {
  const [step, setStep] = useState<'idle' | 'asking' | 'busy'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function run() {
    setStep('busy')
    setError(null)
    try {
      await api(path, 'DELETE')
      onDone()
    } catch (e) {
      setError(messageOf(e))
    }
    setStep('idle')
  }

  if (step === 'idle') {
    return (
      <span className="inline-flex items-center gap-2">
        {error && <span className="text-xs text-danger">{error}</span>}
        <button type="button" onClick={() => setStep('asking')} aria-label={label} title={label} className={className}>
          {children}
        </button>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" autoFocus onClick={run} disabled={step === 'busy'} className="btn-danger px-2.5 py-1.5 text-xs">
        {step === 'busy' && <SpinnerIcon className="h-3.5 w-3.5" />}
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setStep('idle')} disabled={step === 'busy'} className="btn-quiet px-2 py-1.5 text-xs">
        Cancel
      </button>
    </span>
  )
}
