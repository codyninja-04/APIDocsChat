import { NextResponse, type NextRequest } from 'next/server'
import { fail, notSignedIn, readJson } from '@/lib/http'
import { isExampleLanguage } from '@/lib/languages'
import { getUser } from '@/lib/supabase/server'

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()
  const { default_language } = await readJson(request)
  if (!isExampleLanguage(default_language)) return fail('Pick a language from the list.')
  const { error } = await supabase.from('profiles').update({ default_language }).eq('id', user.id)
  if (error) return fail('That could not be saved. Try again.', 500)
  return NextResponse.json({ ok: true })
}
