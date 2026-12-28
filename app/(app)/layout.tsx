import Header from '@/components/layout/Header'
import Sidebar from '@/components/layout/Sidebar'
import { requireUser } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser()
  const { data } = await supabase
    .from('doc_sources')
    .select('id, title')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)
  const docs = data ?? []

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <Sidebar docs={docs} />
      <Header docs={docs} />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}
