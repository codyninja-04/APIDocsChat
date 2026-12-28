import { NextResponse, type NextRequest } from 'next/server'
import { FetchDocsError, parseDocsUrl } from '@/lib/fetch/safe-fetch'
import { fail, notSignedIn, readJson } from '@/lib/http'
import { isExampleLanguage } from '@/lib/languages'
import { getPlanState } from '@/lib/plan'
import { suggestTitle } from '@/lib/sections'
import { getUser } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()

  const body = await readJson(request)
  // Postgres text cannot hold a null character.
  const text = typeof body.content === 'string' ? body.content.replace(/\u0000/g, '').trim() : ''
  if (text.length < 40) return fail('Add a bit more documentation, there is not enough here to answer from.')

  const isUrl = body.source_type === 'url'
  let sourceUrl: string | null = null
  if (isUrl) {
    try {
      sourceUrl = parseDocsUrl(String(body.source_url ?? '')).toString()
    } catch (error) {
      return fail(error instanceof FetchDocsError ? error.message : 'That link is not valid.')
    }
  }

  const plan = await getPlanState(supabase, user.id)
  if (plan.docsLeft === 0) return fail(`The free plan holds ${plan.docs} docs. Delete one to add another.`, 402)

  const title = (typeof body.title === 'string' && body.title.trim()) || suggestTitle(text) || 'Untitled docs'

  const { data, error } = await supabase
    .from('doc_sources')
    .insert({
      user_id: user.id,
      title: title.slice(0, 160),
      source_type: isUrl ? 'url' : 'pasted_text',
      source_url: sourceUrl,
      content: text.slice(0, plan.docChars),
      is_truncated: body.truncated === true || text.length > plan.docChars,
      preferred_language: isExampleLanguage(body.preferred_language) ? body.preferred_language : plan.defaultLanguage,
    })
    .select('id')
    .single()

  if (error) {
    if (error.message.includes('doc_limit_reached')) return fail('You have reached the free plan limit. Delete a doc to add another.', 402)
    console.error('Saving docs failed', error)
    return fail('Those docs could not be saved. Try again.', 500)
  }
  return NextResponse.json({ id: data.id }, { status: 201 })
}

/** Everything goes, chats included. Used by the settings page. */
export async function DELETE() {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()
  const { error } = await supabase.from('doc_sources').delete().eq('user_id', user.id)
  if (error) return fail('Your docs could not be deleted. Try again.', 500)
  return NextResponse.json({ ok: true })
}
