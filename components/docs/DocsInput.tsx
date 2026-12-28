'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowRightIcon, CheckIcon, LinkIcon, SpinnerIcon } from '@/components/ui/Icons'
import { api, messageOf } from '@/lib/api'
import { hostOf, plural } from '@/lib/format'
import { splitSections, suggestTitle } from '@/lib/sections'
import type { SourceType } from '@/lib/types'
import LanguageSelect from './LanguageSelect'

interface Fetched {
  title: string
  content: string
  url: string
  truncated: boolean
}

export default function DocsInput({ maxChars, defaultLanguage }: { maxChars: number; defaultLanguage: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<SourceType>('url')
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [fetched, setFetched] = useState<Fetched | null>(null)
  const [title, setTitle] = useState('')
  // Once someone types a title, stop suggesting over the top of it.
  const [ownTitle, setOwnTitle] = useState(false)
  const [language, setLanguage] = useState(defaultLanguage)
  const [busy, setBusy] = useState<'fetching' | 'saving' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)

  const content = mode === 'url' ? (fetched?.content ?? '') : text
  const suggested = mode === 'url' ? (fetched?.title ?? '') : suggestTitle(text)
  const headings = useMemo(() => (fetched ? splitSections(fetched.content).filter((s) => s.level > 0) : []), [fetched])

  async function fetchUrl(target: string) {
    if (!target.trim()) return
    const run = ++latest.current
    setBusy('fetching')
    setError(null)
    setFetched(null)
    try {
      const docs = await api<Fetched>('/api/docs/fetch-url', 'POST', { url: target })
      if (run === latest.current) setFetched(docs)
    } catch (e) {
      if (run === latest.current) setError(messageOf(e))
    }
    if (run === latest.current) setBusy(null)
  }

  function switchMode(next: SourceType) {
    latest.current++
    setMode(next)
    setBusy(null)
    setError(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (mode === 'url' && !fetched) return fetchUrl(url)

    setBusy('saving')
    setError(null)
    try {
      const { id } = await api<{ id: string }>('/api/docs', 'POST', {
        source_type: mode,
        source_url: fetched?.url,
        content,
        title: ownTitle ? title : suggested,
        truncated: mode === 'url' && fetched?.truncated,
        preferred_language: language,
      })
      router.push(`/docs/${id}`)
      router.refresh()
    } catch (e) {
      setError(messageOf(e))
      setBusy(null)
    }
  }

  const tab = (active: boolean) =>
    `flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
      active ? 'bg-raised text-text shadow-[0_0_0_1px_#30363D]' : 'text-muted hover:text-text'
    }`

  return (
    <form onSubmit={submit} className="mt-7 space-y-6">
      <div className="flex max-w-xs gap-1 rounded-lg border border-border bg-surface p-1" role="group" aria-label="Where the docs come from">
        <button type="button" aria-pressed={mode === 'url'} onClick={() => switchMode('url')} className={tab(mode === 'url')}>
          Enter URL
        </button>
        <button type="button" aria-pressed={mode === 'pasted_text'} onClick={() => switchMode('pasted_text')} className={tab(mode === 'pasted_text')}>
          Paste text
        </button>
      </div>

      {mode === 'url' ? (
        <div>
          <label htmlFor="url" className="field-label">
            Link to the docs page
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="url"
                autoFocus
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={url}
                onChange={(e) => {
                  latest.current++
                  setUrl(e.target.value)
                  setFetched(null)
                  setBusy(null)
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text').trim()
                  if (url || !/^https?:\/\/\S+$/.test(pasted)) return
                  e.preventDefault()
                  setUrl(pasted)
                  fetchUrl(pasted)
                }}
                placeholder="https://docs.example.com/api"
                className="input pl-9"
              />
            </div>
            <button type="button" onClick={() => fetchUrl(url)} disabled={!url.trim() || busy !== null} className="btn-ghost">
              {busy === 'fetching' && <SpinnerIcon />}
              {busy === 'fetching' ? 'Reading' : fetched ? 'Read again' : 'Read page'}
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            Reads that one page. For pages behind a login, or ones that load with JavaScript, paste the text.
          </p>

          {fetched && (
            <div className="card mt-4 animate-fade-up p-4">
              <p className="flex items-center gap-2 text-sm">
                <CheckIcon className="h-4 w-4 text-success" />
                Read {plural(fetched.content.length, 'character')} from {hostOf(fetched.url)}
              </p>
              {headings.length > 0 && (
                <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto border-t border-border pt-3 text-sm text-muted">
                  {headings.map((s) => (
                    <li key={s.id} className="truncate" style={{ paddingLeft: s.path.length * 14 }}>
                      {s.title}
                    </li>
                  ))}
                </ul>
              )}
              {fetched.truncated && (
                <p className="notice-warning mt-3">
                  This page is longer than your plan allows, so only the first {maxChars.toLocaleString('en-US')} characters are kept.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor="text" className="field-label">
            Documentation text
          </label>
          <textarea
            id="text"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            spellCheck={false}
            placeholder={'# Authentication\n\nSend your key in the Authorization header...'}
            className="input resize-y font-mono text-[13px] leading-relaxed"
          />
          <p className={`mt-2 text-xs ${text.length > maxChars ? 'text-warning' : 'text-muted'}`}>
            {text.length > maxChars
              ? `Only the first ${maxChars.toLocaleString('en-US')} of ${plural(text.length, 'character')} will be kept.`
              : text
                ? `${text.length.toLocaleString('en-US')} of ${maxChars.toLocaleString('en-US')} characters`
                : 'Markdown, plain text or an OpenAPI file all work. Headings make answers easier to trace.'}
          </p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
        <div>
          <label htmlFor="title" className="field-label">
            Title
          </label>
          <input
            id="title"
            value={ownTitle ? title : suggested}
            onChange={(e) => {
              setTitle(e.target.value)
              setOwnTitle(e.target.value !== '')
            }}
            maxLength={160}
            placeholder="Filled in from the docs"
            className="input"
          />
        </div>
        <div>
          <label htmlFor="language" className="field-label">
            Code examples in
          </label>
          <LanguageSelect id="language" value={language} onChange={setLanguage} />
        </div>
      </div>

      {error && (
        <p role="alert" className="notice-error">
          {error}
        </p>
      )}

      <button type="submit" disabled={busy !== null || (mode === 'url' ? !url.trim() : !text.trim())} className="btn-primary w-full py-2.5 sm:w-auto">
        {busy === 'saving' && <SpinnerIcon />}
        {mode === 'url' && !fetched ? 'Read this page' : 'Start chatting with these docs'}
        {!busy && <ArrowRightIcon />}
      </button>
    </form>
  )
}
