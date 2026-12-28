import Link from 'next/link'
import { ChatIcon } from './Icons'

export default function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface text-primary">
        <ChatIcon className="h-[18px] w-[18px]" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">APIDocsChat</span>
    </Link>
  )
}
