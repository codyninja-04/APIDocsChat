import { memo } from 'react'
import { BookIcon } from '@/components/ui/Icons'
import Markdown from '@/components/ui/Markdown'
import { isNotCovered } from '@/lib/answer'
import type { ChatMessage } from '@/lib/types'

function MessageView({
  message,
  streaming = false,
  onCite,
}: {
  message: ChatMessage
  streaming?: boolean
  onCite: (id: number) => void
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-raised px-4 py-2.5 text-sm leading-relaxed">
          {message.content}
        </p>
      </div>
    )
  }

  const missing = isNotCovered(message.content)

  return (
    <div className={missing ? 'rounded-xl border border-warning/30 bg-warning/[0.06] px-4 py-3' : ''}>
      {missing && <p className="mb-1 text-xs font-medium text-warning">Not in these docs</p>}
      {message.content ? (
        <Markdown source={message.content} />
      ) : (
        <p className="text-sm text-muted" role="status">
          Looking through the docs
          <span className="ml-1 inline-block h-3.5 w-[7px] translate-y-0.5 animate-blink bg-primary" />
        </p>
      )}

      {message.cutOff && <p className="mt-3 text-xs text-warning">This answer hit the length limit. Ask it to continue for the rest.</p>}
      {message.stopped && <p className="mt-3 text-xs text-muted">Stopped early.</p>}

      {!streaming && !!message.sources?.length && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-xs text-muted">From</span>
          {message.sources.map((source) => (
            <button
              key={source.id}
              type="button"
              onClick={() => onCite(source.id)}
              className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 text-xs text-primary transition hover:border-primary/50 hover:bg-raised"
            >
              <BookIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{source.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default memo(MessageView)
