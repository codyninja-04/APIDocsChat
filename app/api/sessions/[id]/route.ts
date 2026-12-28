import { NextResponse, type NextRequest } from 'next/server'
import { fail, isUuid, notSignedIn } from '@/lib/http'
import { getUser } from '@/lib/supabase/server'

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const { supabase, user } = await getUser()
  if (!user) return notSignedIn()
  if (!isUuid(params.id)) return fail('Not found.', 404)
  const { error } = await supabase.from('doc_chat_sessions').delete().eq('id', params.id)
  if (error) return fail('That chat could not be deleted. Try again.', 500)
  return NextResponse.json({ ok: true })
}
