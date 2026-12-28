import type { Metadata } from 'next'
import Link from 'next/link'
import DeleteAndRefresh from '@/components/docs/DeleteAndRefresh'
import { hostOf, plural, timeAgo } from '@/lib/format'
import { requireUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'History' }

interface ChatRow {
  id: string
  doc_source_id: string
  title: string
  updated_at: string
  message_count: number
}

export default async function HistoryPage() {
  const { supabase, user } = await requireUser()
  const [{ data: docs }, { data: chats }] = await Promise.all([
    supabase
      .from('doc_sources')
      .select('id, title, source_url, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('doc_chat_sessions')
      .select('id, doc_source_id, title, updated_at, message_count')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(300)
      .returns<ChatRow[]>(),
  ])

  const byDoc = new Map<string, ChatRow[]>()
  for (const chat of chats ?? []) byDoc.set(chat.doc_source_id, [...(byDoc.get(chat.doc_source_id) ?? []), chat])

  return (
    <div className="page">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>
      <p className="mt-1.5 text-sm text-muted">Every chat, grouped by the docs it was about.</p>

      {!docs?.length ? (
        <div className="card mt-7 p-6">
          <h2 className="font-medium">No chats yet</h2>
          <p className="mt-1.5 text-sm text-muted">Add some docs and your questions will be kept here.</p>
          <Link href="/docs/new" className="btn-primary mt-5">
            Add docs
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-9">
          {docs.map((doc) => {
            const list = byDoc.get(doc.id) ?? []
            return (
              <section key={doc.id}>
                <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-medium">
                      <Link href={`/docs/${doc.id}`} className="hover:text-primary">
                        {doc.title}
                      </Link>
                    </h2>
                    <p className="text-xs text-muted">
                      {doc.source_url ? hostOf(doc.source_url) : 'Pasted text'}, added {timeAgo(doc.created_at)}
                    </p>
                  </div>
                  <DeleteAndRefresh path={`/api/docs/${doc.id}`} label={`Delete ${doc.title}`} confirmLabel="Delete docs and chats" />
                </div>
                {list.length === 0 ? (
                  <p className="py-3 text-sm text-muted">No questions asked yet.</p>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {list.map((chat) => (
                      <li key={chat.id} className="flex items-center gap-3 py-1.5">
                        <Link href={`/docs/${doc.id}?chat=${chat.id}`} className="group min-w-0 flex-1 py-1">
                          <span className="block truncate text-sm group-hover:text-primary">{chat.title}</span>
                          <span className="text-xs text-muted">
                            {plural(Math.ceil(chat.message_count / 2), 'question')}, {timeAgo(chat.updated_at)}
                          </span>
                        </Link>
                        <DeleteAndRefresh path={`/api/sessions/${chat.id}`} label={`Delete chat: ${chat.title}`} confirmLabel="Delete chat" />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
