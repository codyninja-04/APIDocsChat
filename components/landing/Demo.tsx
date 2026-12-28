'use client'

import { useState } from 'react'
import DocsPanel from '@/components/docs/DocsPanel'
import MessageView from '@/components/docs/MessageView'
import { splitSections } from '@/lib/sections'
import type { ChatMessage } from '@/lib/types'

// A made up API. The answers are scripted, but they go through the same
// components as a real chat, so what you see is what the app looks like.
const DOCS = `# Parcel API
Create shipments and follow them to the door. The base URL is \`https://api.parcel.example/v2\`.

## Authentication
Send your secret key as a bearer token with every request.

\`\`\`bash
curl https://api.parcel.example/v2/shipments \\
  -H "Authorization: Bearer sk_live_..."
\`\`\`

Keys that start with \`sk_test_\` never create real shipments.

## Rate limits
Each key can make 100 requests a minute. Beyond that you get a \`429\` with a \`Retry-After\` header, in seconds.

## Pagination
Lists return up to 50 items. Pass \`next_cursor\` from the last response as \`cursor\` to get the next page. It is \`null\` on the last page.

## Shipments
| Field | Type | Notes |
| --- | --- | --- |
| \`to\` | string | Address id, required |
| \`weight_g\` | integer | Weight in grams |`

const sections = splitSections(DOCS)
const id = (title: string) => sections.find((s) => s.title === title)!.id

const EXCHANGES: { question: string; answer: ChatMessage }[] = [
  {
    question: 'Show me an example of pagination',
    answer: {
      role: 'assistant',
      content: `Keep passing \`next_cursor\` back as \`cursor\` until it comes back \`null\`.

\`\`\`javascript
async function* allShipments(key) {
  let cursor = null
  do {
    const url = new URL('https://api.parcel.example/v2/shipments')
    if (cursor) url.searchParams.set('cursor', cursor)

    const res = await fetch(url, {
      headers: { Authorization: \`Bearer \${key}\` },
    })
    const page = await res.json()
    yield page
    cursor = page.next_cursor
  } while (cursor)
}
\`\`\`

Each page holds up to 50 items.`,
      sources: [
        { id: id('Pagination'), title: 'Pagination' },
        { id: id('Authentication'), title: 'Authentication' },
      ],
    },
  },
  {
    question: "What's the rate limit?",
    answer: {
      role: 'assistant',
      content: '**100 requests a minute** for each key. Go over it and you get a `429`. Wait the number of seconds in the `Retry-After` header, then try again.',
      sources: [{ id: id('Rate limits'), title: 'Rate limits' }],
    },
  },
  {
    question: 'How do I verify webhooks?',
    answer: {
      role: 'assistant',
      content: "Based on the docs, I don't see information about webhooks, or any way to be notified when a shipment changes. The closest thing covered is listing shipments, which you could poll within the rate limit.",
      sources: [{ id: id('Rate limits'), title: 'Rate limits' }],
    },
  },
]

export default function Demo() {
  const [active, setActive] = useState(0)
  const [focus, setFocus] = useState<{ id: number } | null>(null)
  const { question, answer } = EXCHANGES[active]

  return (
    <figure>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Example questions">
        {EXCHANGES.map((e, i) => (
          <button
            key={e.question}
            type="button"
            aria-pressed={i === active}
            onClick={() => {
              setActive(i)
              setFocus(null)
            }}
            className={`rounded-lg border px-3 py-1.5 text-sm transition ${
              i === active ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted hover:border-muted/60 hover:text-text'
            }`}
          >
            {e.question}
          </button>
        ))}
      </div>
      <div className="grid overflow-hidden rounded-xl border border-border bg-background shadow-lift lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6 p-5 sm:p-7 lg:min-h-[560px]">
          <MessageView message={{ role: 'user', content: question }} onCite={() => {}} />
          <MessageView key={active} message={answer} onCite={(section) => setFocus({ id: section })} />
        </div>
        <div className="h-72 border-t border-border bg-surface lg:h-auto lg:max-h-[620px] lg:border-l lg:border-t-0">
          <DocsPanel sections={sections} focus={focus} truncated={false} />
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-muted">
        A scripted example with a made up API. Press a section under an answer to see where it came from.
      </figcaption>
    </figure>
  )
}
