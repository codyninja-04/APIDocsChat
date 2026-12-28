'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import LanguageSelect from '@/components/docs/LanguageSelect'
import ConfirmButton from '@/components/ui/ConfirmButton'
import { api, messageOf } from '@/lib/api'

export function DefaultLanguage({ initial }: { initial: string }) {
  const [language, setLanguage] = useState(initial)
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null)

  async function change(next: string) {
    const before = language
    setLanguage(next)
    setNote(null)
    try {
      await api('/api/profile', 'PATCH', { default_language: next })
      setNote({ text: 'Saved' })
    } catch (e) {
      setLanguage(before)
      setNote({ text: messageOf(e), bad: true })
    }
  }

  return (
    <div className="flex items-center gap-3">
      <LanguageSelect id="default-language" value={language} onChange={change} className="max-w-[200px]" />
      <span role="status" className={`text-xs ${note?.bad ? 'text-danger' : 'text-success'}`}>
        {note?.text}
      </span>
    </div>
  )
}

export function DeleteEverything() {
  const router = useRouter()
  return (
    <ConfirmButton
      path="/api/docs"
      label="Delete all docs and chats"
      confirmLabel="Yes, delete everything"
      className="btn-danger"
      onDone={() => router.refresh()}
    >
      Delete all docs and chats
    </ConfirmButton>
  )
}
