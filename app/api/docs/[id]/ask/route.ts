import type { NextRequest } from 'next/server'
import { resolveCitations, splitAnswer } from '@/lib/answer'
import { friendlyClaudeError } from '@/lib/claude/client'
import { buildDocsQASystemPrompt, streamDocsQA, toClaudeMessages } from '@/lib/claude/docs-qa'
import { fail, isUuid, notSignedIn, readJson } from '@/lib/http'
import { selectSections } from '@/lib/retrieval'
import { splitSections } from '@/lib/sections'
import { createServiceClient, getUser } from '@/lib/supabase/server'
import type { AskEvent, ChatMessage } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_QUESTION = 2000

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()

  const body = await readJson(request)
  const question = typeof body.question === 'string' ? body.question.trim() : ''
  const sessionId = body.sessionId
  if (!question) return fail('Type a question first.')
  if (question.length > MAX_QUESTION) return fail(`Keep questions under ${MAX_QUESTION} characters.`)
  if (!isUuid(params.id) || !isUuid(sessionId)) return fail('Not found.', 404)

  const [{ data: doc }, { data: session }] = await Promise.all([
    supabase
      .from('doc_sources')
      .select('id, title, content, is_truncated, preferred_language')
      .eq('id', params.id)
      .maybeSingle(),
    supabase.from('doc_chat_sessions').select('messages').eq('id', sessionId).eq('doc_source_id', params.id).maybeSingle(),
  ])
  if (!doc) return fail('Those docs no longer exist.', 404)

  const { data: usageId, error: claimError } = await supabase.rpc('claim_question')
  if (claimError) {
    console.error('Claiming a question failed', claimError)
    return fail('That question could not be sent. Try again.', 500)
  }
  if (!usageId) return fail('You have used all your questions for this month.', 402)

  /** Nobody should pay for an answer they never got. */
  const refund = async () => {
    const service = createServiceClient()
    if (service) await service.from('question_usage').delete().eq('id', usageId)
  }

  const history = (session?.messages ?? []) as ChatMessage[]
  const lastQuestion = history.filter((m) => m.role === 'user').at(-1)
  const lastAnswer = history.filter((m) => m.role === 'assistant').at(-1)

  const allSections = splitSections(doc.content)
  const selection = selectSections(allSections, question, {
    previousQuestion: lastQuestion?.content,
    previousSources: lastAnswer?.sources?.map((s) => s.id),
  })
  const system = buildDocsQASystemPrompt({
    title: doc.title,
    language: doc.preferred_language,
    selection,
    allSections,
    truncated: doc.is_truncated,
  })

  const abort = new AbortController()
  request.signal.addEventListener('abort', () => abort.abort())
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AskEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {
          // The browser has gone. Carry on so the answer still gets saved.
        }
      }

      let raw = ''
      let cutOff = false
      let failure: unknown = null
      try {
        const claude = streamDocsQA(system, toClaudeMessages(history, question), {
          cache: selection.complete,
          signal: abort.signal,
        })
        for await (const event of claude) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            raw += event.delta.text
            send({ type: 'delta', text: event.delta.text })
          } else if (event.type === 'message_delta') {
            cutOff = event.delta.stop_reason === 'max_tokens'
          }
        }
      } catch (error) {
        failure = error
      }

      const stopped = abort.signal.aborted
      const { text, sourceIds } = splitAnswer(raw)

      if ((failure && !stopped) || !text.trim()) {
        if (failure && !stopped) console.error('Answering failed', failure)
        // Pressing stop is a choice, so that one still counts.
        if (!stopped) await refund()
        send({ type: 'error', error: failure ? friendlyClaudeError(failure) : 'Claude came back empty. Try again.' })
      } else {
        const message: ChatMessage = {
          role: 'assistant',
          content: text,
          sources: resolveCitations(sourceIds, selection.sections),
          ...(cutOff && { cutOff }),
          ...(stopped && { stopped }),
        }
        const { error } = await supabase.rpc('append_messages', {
          p_session: sessionId,
          p_doc: doc.id,
          p_title: question.slice(0, 120),
          p_messages: [{ role: 'user', content: question }, message],
        })
        if (error) console.error('Saving a chat failed', error)
        send({ type: 'done', message, saved: !error })
      }

      try {
        controller.close()
      } catch {
        // Already closed by the browser leaving.
      }
    },
    cancel() {
      abort.abort()
    },
  })

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  })
}
