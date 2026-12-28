import { NextResponse, type NextRequest } from 'next/server'
import { fetchAndCleanDocs } from '@/lib/fetch/clean-html'
import { FetchDocsError } from '@/lib/fetch/safe-fetch'
import { fail, notSignedIn, readJson } from '@/lib/http'
import { getPlanState } from '@/lib/plan'
import { suggestTitle } from '@/lib/sections'
import { getUser } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(request: NextRequest) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()

  const { url } = await readJson(request)
  if (typeof url !== 'string' || !url.trim()) return fail('Enter a link first.')

  try {
    const { docChars } = await getPlanState(supabase, user.id)
    const docs = await fetchAndCleanDocs(url, docChars)
    return NextResponse.json({ ...docs, title: docs.title.slice(0, 160) || suggestTitle(docs.content) })
  } catch (error) {
    if (error instanceof FetchDocsError) return fail(error.message, 422)
    console.error('Reading a docs page failed', error)
    return fail('That page could not be read. Paste the text instead.', 500)
  }
}
