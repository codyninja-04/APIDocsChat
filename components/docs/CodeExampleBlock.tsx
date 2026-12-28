'use client'

import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, CopyIcon } from '@/components/ui/Icons'
import { languageLabel } from '@/lib/languages'
import { highlight, highlighterReady, loadHighlighter } from '@/lib/shiki'

export default function CodeExampleBlock({ code, language }: { code: string; language: string | null }) {
  // Starts false on the server and the client alike, so hydration agrees.
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    loadHighlighter().then(() => alive && setReady(highlighterReady()))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])

  const html = useMemo(() => highlight(code, ready ? language : null), [code, language, ready])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      // Clipboard access is blocked, and the code can still be selected.
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-border bg-inset">
      <div className="flex items-center justify-between border-b border-border py-1 pl-3.5 pr-1.5">
        <span className="text-xs text-muted">{language ? languageLabel(language) : 'Code'}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-muted transition hover:bg-raised hover:text-text"
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5 text-success" /> : <CopyIcon className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="code-body overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}
