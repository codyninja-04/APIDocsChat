'use client'

import { useEffect, useState } from 'react'
import Logo from '@/components/ui/Logo'
import { MenuIcon, XIcon } from '@/components/ui/Icons'
import Nav, { type NavDoc } from './Nav'

/** Small screens only. On a wide one the sidebar already does this job. */
export default function Header({ docs }: { docs: NavDoc[] }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="shrink-0 border-b border-border lg:hidden">
      <div className="flex items-center justify-between px-4 py-2.5">
        <Logo href="/docs/new" />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="btn-quiet px-2"
        >
          {open ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[53px] z-40 flex flex-col bg-background pt-4">
          <Nav docs={docs} onNavigate={() => setOpen(false)} />
        </div>
      )}
    </header>
  )
}
