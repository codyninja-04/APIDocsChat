import { NextResponse, type NextRequest } from 'next/server'
import { fail, isUuid, notSignedIn, readJson } from '@/lib/http'
import { isExampleLanguage } from '@/lib/languages'
import { getUser } from '@/lib/supabase/server'

type Context = { params: { id: string } }

export async function PATCH(request: NextRequest, { params }: Context) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()
  if (!isUuid(params.id)) return fail('Not found.', 404)

  const body = await readJson(request)
  const changes: { title?: string; preferred_language?: string } = {}
  if (typeof body.title === 'string' && body.title.trim()) changes.title = body.title.trim().slice(0, 160)
  if (isExampleLanguage(body.preferred_language)) changes.preferred_language = body.preferred_language
  if (!Object.keys(changes).length) return fail('Nothing to change.')

  const { data, error } = await supabase.from('doc_sources').update(changes).eq('id', params.id).select('id').maybeSingle()
  if (error) return fail('That change could not be saved. Try again.', 500)
  if (!data) return fail('Not found.', 404)
  return NextResponse.json({ ok: true })
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()
  if (!isUuid(params.id)) return fail('Not found.', 404)
  const { error } = await supabase.from('doc_sources').delete().eq('id', params.id)
  if (error) return fail('Those docs could not be deleted. Try again.', 500)
  return NextResponse.json({ ok: true })
}
