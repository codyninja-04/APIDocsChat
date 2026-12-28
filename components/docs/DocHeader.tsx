'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import ConfirmButton from '@/components/ui/ConfirmButton'
import { EditIcon, PanelIcon, PlusIcon, TrashIcon } from '@/components/ui/Icons'
import { api, messageOf } from '@/lib/api'
import { hostOf } from '@/lib/format'
import LanguageSelect from './LanguageSelect'

export interface ChatDoc {
  id: string
  title: string
  sourceUrl: string | null
  truncated: boolean
  language: string
}

export default function DocHeader({
  doc,
  canStartNew,
  onTogglePanel,
  onError,
}: {
  doc: ChatDoc
  canStartNew: boolean
  onTogglePanel: () => void
  onError: (message: string) => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState(doc.title)
  const [draft, setDraft] = useState<string | null>(null)
  const [language, setLanguage] = useState(doc.language)

  async function rename(event: FormEvent) {
    event.preventDefault()
    const next = draft?.trim()
    setDraft(null)
    if (!next || next === title) return
    const before = title
    setTitle(next)
    try {
      await api(`/api/docs/${doc.id}`, 'PATCH', { title: next })
      router.refresh()
    } catch (e) {
      setTitle(before)
      onError(messageOf(e))
    }
  }

  async function changeLanguage(next: string) {
    const before = language
    setLanguage(next)
    try {
      await api(`/api/docs/${doc.id}`, 'PATCH', { preferred_language: next })
    } catch (e) {
      setLanguage(before)
      onError(messageOf(e))
    }
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2.5 sm:px-6">
      <div className="min-w-0 flex-1 basis-48">
        {draft === null ? (
          <div className="flex items-center gap-1">
            <h1 className="truncate text-[15px] font-semibold">{title}</h1>
            <button type="button" onClick={() => setDraft(title)} aria-label="Rename" title="Rename" className="btn-quiet shrink-0 px-1.5 py-1">
              <EditIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <form onSubmit={rename}>
            <input
              autoFocus
              aria-label="Title"
              value={draft}
              maxLength={160}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={rename}
              onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
              className="input max-w-sm py-1"
            />
          </form>
        )}
        {doc.sourceUrl && draft === null && (
          <a href={doc.sourceUrl} target="_blank" rel="noreferrer noopener" className="block truncate text-xs text-muted hover:text-primary">
            {hostOf(doc.sourceUrl)}
          </a>
        )}
      </div>

      <div className="flex items-center gap-1">
        <label htmlFor="chat-language" className="sr-only">
          Code examples in
        </label>
        <LanguageSelect id="chat-language" value={language} onChange={changeLanguage} className="w-auto py-1.5 text-xs" />
        <button
          type="button"
          onClick={() => router.push(`/docs/${doc.id}`)}
          disabled={!canStartNew}
          aria-label="New chat"
          className="btn-quiet px-2 py-1.5 text-xs"
        >
          <PlusIcon />
          <span className="hidden sm:inline">New chat</span>
        </button>
        <button type="button" onClick={onTogglePanel} aria-label="Show or hide the docs" className="btn-quiet px-2 py-1.5 text-xs">
          <PanelIcon />
          <span className="hidden sm:inline">Docs</span>
        </button>
        <ConfirmButton
          path={`/api/docs/${doc.id}`}
          label="Delete these docs"
          confirmLabel="Delete docs and chats"
          onDone={() => {
            router.push('/docs/new')
            router.refresh()
          }}
        >
          <TrashIcon />
        </ConfirmButton>
      </div>
    </div>
  )
}
