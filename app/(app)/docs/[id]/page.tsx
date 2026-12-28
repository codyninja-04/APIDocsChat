import { randomUUID } from 'node:crypto'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import DocsChat from '@/components/docs/DocsChat'
import { isUuid } from '@/lib/http'
import { getPlanState } from '@/lib/plan'
import { splitSections } from '@/lib/sections'
import { suggestQuestions } from '@/lib/suggestions'
import { requireUser } from '@/lib/supabase/server'
import type { ChatMessage, DocSource } from '@/lib/types'

export const metadata: Metadata = { title: 'Chat' }

export default async function DocsChatPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { chat?: string }
}) {
  if (!isUuid(params.id)) notFound()
  const { supabase, user } = await requireUser()

  // A chat that is not saved yet, say after a refresh mid answer, just opens empty.
  const sessionId = isUuid(searchParams.chat) ? searchParams.chat : randomUUID()

  const [{ data: doc }, { data: session }, { data: recent }, plan] = await Promise.all([
    supabase.from('doc_sources').select('*').eq('id', params.id).maybeSingle<DocSource>(),
    supabase.from('doc_chat_sessions').select('messages').eq('id', sessionId).eq('doc_source_id', params.id).maybeSingle(),
    supabase
      .from('doc_chat_sessions')
      .select('id, title')
      .eq('doc_source_id', params.id)
      .order('updated_at', { ascending: false })
      .limit(3),
    getPlanState(supabase, user.id),
  ])
  if (!doc) notFound()

  const sections = splitSections(doc.content)

  return (
    <DocsChat
      key={sessionId}
      doc={{
        id: doc.id,
        title: doc.title,
        sourceUrl: doc.source_url,
        truncated: doc.is_truncated,
        language: doc.preferred_language,
      }}
      sections={sections}
      sessionId={sessionId}
      initialMessages={(session?.messages ?? []) as ChatMessage[]}
      suggestions={suggestQuestions(sections)}
      recentChats={recent ?? []}
      questionsLeft={plan.questionsLeft}
    />
  )
}
