import Logo from '@/components/ui/Logo'
import Nav, { type NavDoc } from './Nav'

export default function Sidebar({ docs }: { docs: NavDoc[] }) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface/50 lg:flex">
      <div className="px-5 py-4">
        <Logo href="/docs/new" />
      </div>
      <Nav docs={docs} />
    </aside>
  )
}
