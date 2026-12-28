'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronIcon, XIcon } from '@/components/ui/Icons'
import Markdown from '@/components/ui/Markdown'
import type { Section } from '@/lib/sections'

/** The docs themselves, one collapsible row per section. Citations land here. */
export default function DocsPanel({
  sections,
  focus,
  truncated,
  onClose,
}: {
  sections: Section[]
  /** A new object each time, so clicking the same citation twice still scrolls. */
  focus: { id: number } | null
  truncated: boolean
  onClose?: () => void
}) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focus) return
    setOpen((prev) => new Set(prev).add(focus.id))
    const frame = requestAnimationFrame(() => {
      const box = list.current
      const row = box?.querySelector(`[data-section="${focus.id}"]`)
      if (!box || !row) return
      // Not scrollIntoView, which would drag the whole landing page along.
      box.scrollTo({ top: box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focus])

  function toggle(id: number) {
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-medium">The docs</h2>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close docs" className="btn-quiet px-1.5 py-1.5">
            <XIcon />
          </button>
        )}
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {sections.map((section) => {
          const expanded = open.has(section.id)
          return (
            <section key={section.id} data-section={section.id}>
              <button
                type="button"
                onClick={() => toggle(section.id)}
                aria-expanded={expanded}
                className={`flex w-full items-center gap-2 py-1.5 pr-4 text-left text-sm transition hover:bg-raised/60 ${
                  focus?.id === section.id ? 'text-primary' : expanded ? 'text-text' : 'text-muted'
                }`}
                style={{ paddingLeft: 12 + Math.min(section.path.length, 4) * 12 }}
              >
                <ChevronIcon className={`h-3.5 w-3.5 shrink-0 transition ${expanded ? 'rotate-90' : ''}`} />
                <span className="truncate">{section.title}</span>
              </button>
              {expanded && (
                <div className="border-y border-border bg-background px-4 py-3 text-text/90">
                  {section.text ? <Markdown source={section.text} /> : <p className="text-sm text-muted">Only a heading.</p>}
                </div>
              )}
            </section>
          )
        })}
        {truncated && (
          <p className="notice-warning m-4">The original was longer than your plan allows, so the end is missing here.</p>
        )}
      </div>
    </div>
  )
}
