'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookIcon, ClockIcon, LogOutIcon, PlusIcon, SettingsIcon } from '@/components/ui/Icons'

export interface NavDoc {
  id: string
  title: string
}

/** Shared by the desktop sidebar and the mobile menu. */
export default function Nav({ docs, onNavigate }: { docs: NavDoc[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  const item = (active: boolean) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
      active ? 'bg-raised text-text' : 'text-muted hover:bg-raised/60 hover:text-text'
    }`

  return (
    <nav className="flex min-h-0 flex-1 flex-col" aria-label="Main">
      <div className="px-3">
        <Link href="/docs/new" onClick={onNavigate} className="btn-ghost w-full">
          <PlusIcon />
          Add docs
        </Link>
      </div>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-3">
        <p className="px-3 pb-1.5 text-xs text-muted">Your docs</p>
        {docs.length === 0 && <p className="px-3 py-1 text-sm text-muted/80">Nothing here yet.</p>}
        <ul className="space-y-0.5">
          {docs.map((doc) => {
            const active = pathname === `/docs/${doc.id}`
            return (
              <li key={doc.id}>
                <Link href={`/docs/${doc.id}`} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={item(active)}>
                  <BookIcon className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                  <span className="truncate">{doc.title}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="space-y-0.5 border-t border-border p-3">
        <Link href="/history" onClick={onNavigate} className={item(pathname === '/history')}>
          <ClockIcon />
          History
        </Link>
        <Link href="/settings" onClick={onNavigate} className={item(pathname === '/settings')}>
          <SettingsIcon />
          Settings
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className={`${item(false)} w-full`}>
            <LogOutIcon />
            Sign out
          </button>
        </form>
      </div>
    </nav>
  )
}
