'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { SendIcon, StopIcon } from '@/components/ui/Icons'
import { createEventReader, splitAnswer } from '@/lib/answer'
import { messageOf } from '@/lib/api'
import { plural } from '@/lib/format'
import type { Section } from '@/lib/sections'
import type { ChatMessage } from '@/lib/types'
import DocHeader, { type ChatDoc } from './DocHeader'
import DocsPanel from './DocsPanel'
import MessageView from './MessageView'

interface Props {
  doc: ChatDoc
  sections: Section[]
  sessionId: string
  initialMessages: ChatMessage[]
  suggestions: string[]
  recentChats: { id: string; title: string }[]
  questionsLeft: number | null
}

export default function DocsChat({ doc, sections, sessionId, initialMessages, suggestions, recentChats, questionsLeft }: Props) {
  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [left, setLeft] = useState(questionsLeft)
  // Null means nobody has touched it: open on wide screens, closed on small ones.
  const [panel, setPanel] = useState<boolean | null>(null)
  const [focus, setFocus] = useState<{ id: number } | null>(null)

  const abort = useRef<AbortController | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const pinned = useRef(true)

  const busy = streaming !== null
  const outOfQuestions = left === 0

  useEffect(() => () => abort.current?.abort(), [])

  // Follow the answer down, unless the reader has scrolled up to look at something.
  useEffect(() => {
    if (pinned.current && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [messages, streaming, error])

  useEffect(() => {
    const el = textarea.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [input])

  const cite = useCallback((id: number) => {
    setPanel(true)
    setFocus({ id })
  }, [])

  async function ask(question: string) {
    const text = question.trim()
    if (!text || busy || outOfQuestions) return

    const controller = new AbortController()
    abort.current = controller
    pinned.current = true
    setError(null)
    setInput('')
    setStreaming('')
    setMessages((m) => [...m, { role: 'user', content: text }])
    window.history.replaceState(null, '', `/docs/${doc.id}?chat=${sessionId}`)

    let raw = ''
    let finished = false
    const finish = (message: ChatMessage) => {
      finished = true
      setMessages((m) => [...m, message])
      setLeft((n) => (n === null ? null : Math.max(0, n - 1)))
    }

    try {
      const res = await fetch(`/api/docs/${doc.id}/ask`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: text, sessionId }),
        signal: controller.signal,
      })
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        if (res.status === 402) setLeft(0)
        throw new Error(data?.error ?? 'That question could not be sent. Try again.')
      }

      const read = createEventReader((event) => {
        if (event.type === 'delta') {
          raw += event.text
          setStreaming(raw)
        } else if (event.type === 'done') {
          finish(event.message)
          if (!event.saved) setError('That answer could not be saved, so it will not be here when you come back.')
        } else {
          throw new Error(event.error)
        }
      })
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        read(decoder.decode(value, { stream: true }))
      }
      if (!finished) throw new Error('The connection dropped before the answer finished. Try again.')
    } catch (e) {
      if (controller.signal.aborted) {
        const partial = splitAnswer(raw).text
        finish({ role: 'assistant', content: partial || 'Stopped before an answer came back.', stopped: true })
      } else if (!finished) {
        // Put the question back where it can be sent again.
        setMessages((m) => m.slice(0, -1))
        setInput((current) => current || text)
        setError(e instanceof TypeError ? 'You seem to be offline. Check your connection and try again.' : messageOf(e))
      }
    }
    setStreaming(null)
    abort.current = null
    textarea.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    // isComposing: Enter also confirms a word in Chinese or Japanese input.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      ask(input)
    }
  }

  function togglePanel() {
    setPanel((current) => !(current ?? window.matchMedia('(min-width: 1280px)').matches))
  }

  const otherChats = recentChats.filter((c) => c.id !== sessionId)
  const panelClass =
    panel === null
      ? 'hidden xl:block'
      : panel
        ? 'fixed inset-0 z-30 sm:left-auto sm:w-[420px] sm:border-l xl:static xl:z-auto xl:w-[380px]'
        : 'hidden'

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <DocHeader doc={doc} canStartNew={messages.length > 0 && !busy} onTogglePanel={togglePanel} onError={setError} />

        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto flex min-h-full max-w-3xl flex-col px-4 py-6 sm:px-6">
            {messages.length === 0 ? (
              <div className="my-auto py-6">
                <h2 className="text-xl font-semibold tracking-tight">What do you need to know?</h2>
                <p className="mt-1.5 text-sm text-muted">Answers come only from these docs, with a link to the section used.</p>
                <ul className="mt-5 space-y-2">
                  {suggestions.map((question) => (
                    <li key={question}>
                      <button
                        type="button"
                        disabled={outOfQuestions}
                        onClick={() => ask(question)}
                        className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-left text-sm transition hover:border-primary/50 hover:bg-raised disabled:opacity-50 sm:w-auto sm:min-w-[340px]"
                      >
                        {question}
                      </button>
                    </li>
                  ))}
                </ul>
                {otherChats.length > 0 && (
                  <div className="mt-8">
                    <p className="text-xs text-muted">Pick up where you left off</p>
                    <ul className="mt-2 space-y-1.5">
                      {otherChats.map((chat) => (
                        <li key={chat.id}>
                          <Link href={`/docs/${doc.id}?chat=${chat.id}`} className="block truncate text-sm text-primary hover:underline">
                            {chat.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-7">
                {messages.map((message, i) => (
                  <MessageView key={i} message={message} onCite={cite} />
                ))}
                {busy && <MessageView message={{ role: 'assistant', content: splitAnswer(streaming).text }} streaming onCite={cite} />}
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-4 pb-4 sm:px-6">
          <div className="mx-auto max-w-3xl">
            {error && (
              <p role="alert" className="notice-error mb-3">
                {error}
              </p>
            )}
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                ask(input)
              }}
              className="flex items-end gap-2 rounded-xl border border-border bg-surface p-2 transition focus-within:border-primary/60"
            >
              <textarea
                ref={textarea}
                rows={1}
                value={input}
                maxLength={2000}
                disabled={outOfQuestions}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                aria-label="Your question"
                placeholder={outOfQuestions ? 'No questions left this month' : 'Ask about these docs'}
                className="max-h-[180px] flex-1 resize-none bg-transparent px-2 py-1.5 text-base leading-relaxed outline-none placeholder:text-muted/80 sm:text-sm"
              />
              {busy ? (
                <button type="button" onClick={() => abort.current?.abort()} aria-label="Stop" className="btn-ghost h-9 w-9 shrink-0 p-0">
                  <StopIcon className="h-5 w-5" />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim() || outOfQuestions} aria-label="Send" className="btn-primary h-9 w-9 shrink-0 p-0">
                  <SendIcon />
                </button>
              )}
            </form>
            {left !== null && (
              <p className={`mt-2 text-center text-xs ${left <= 3 ? 'text-warning' : 'text-muted'}`}>
                {left === 0 ? 'You have used all your questions. They reset on the first of the month.' : `${plural(left, 'question')} left this month`}
              </p>
            )}
          </div>
        </div>
      </div>

      <aside className={`shrink-0 border-border bg-surface xl:w-[380px] xl:border-l ${panelClass}`} aria-label="Documentation">
        <DocsPanel sections={sections} focus={focus} truncated={doc.truncated} onClose={() => setPanel(false)} />
      </aside>
    </div>
  )
}
