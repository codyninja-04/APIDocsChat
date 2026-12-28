import type { Section } from './sections'
import type { AskEvent, Citation } from './types'

const TAG = '<sources>'
export const NOT_COVERED = "Based on the docs, I don't see"

/**
 * Claude ends an answer with <sources>3,7</sources>. This takes the tag off,
 * including a half arrived one, so it never flashes up while streaming.
 */
export function splitAnswer(raw: string): { text: string; sourceIds: number[] } {
  const at = raw.lastIndexOf(TAG)
  if (at !== -1) {
    const ids = raw.slice(at + TAG.length).match(/\d+/g) ?? []
    return { text: raw.slice(0, at).trimEnd(), sourceIds: Array.from(new Set(ids.map(Number))) }
  }
  for (let n = Math.min(TAG.length - 1, raw.length); n > 0; n--) {
    if (raw.endsWith(TAG.slice(0, n))) return { text: raw.slice(0, -n).trimEnd(), sourceIds: [] }
  }
  return { text: raw, sourceIds: [] }
}

/** Only sections that were really in the prompt can be cited. */
export function resolveCitations(ids: number[], sent: Section[]): Citation[] {
  return ids.flatMap((id) => {
    const section = sent.find((s) => s.id === id)
    return section ? [{ id: section.id, title: section.title }] : []
  })
}

export function isNotCovered(text: string): boolean {
  return text.replace(/’/g, "'").trimStart().toLowerCase().startsWith(NOT_COVERED.toLowerCase())
}

/** Network chunks do not respect line breaks. Feed them in, get whole events out. */
export function createEventReader(onEvent: (event: AskEvent) => void) {
  let buffer = ''
  return (chunk: string) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as AskEvent)
  }
}
