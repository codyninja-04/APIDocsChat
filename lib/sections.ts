/**
 * Docs are split into sections so that a question about a long document can be
 * answered from the parts that matter, and so an answer can point at where it
 * came from. The split is deterministic: section 12 today is section 12
 * tomorrow, which lets saved chats keep their links.
 */

export interface Section {
  id: number
  /** "Errors", or "Errors (2)" when a long section had to be divided. */
  title: string
  /** Headings above this one, outermost first. */
  path: string[]
  level: number
  text: string
}

const MAX_SECTION = 4000

/** Cuts long text at blank lines, then at any line, and never inside a code block if it can help it. */
function divide(text: string): string[] {
  if (text.length <= MAX_SECTION) return [text]

  const parts: string[] = []
  let current: string[] = []
  let size = 0
  let fence = ''

  const flush = () => {
    const part = current.join('\n').trim()
    if (part) parts.push(part)
    current = []
    size = 0
  }

  for (const line of text.split('\n')) {
    // One enormous line, usually minified. Chop it.
    if (line.length > MAX_SECTION) {
      flush()
      for (let i = 0; i < line.length; i += MAX_SECTION) parts.push(line.slice(i, i + MAX_SECTION))
      continue
    }

    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1]
    if (mark && !fence) fence = mark
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) fence = ''

    const atBreak = !fence && !line.trim()
    if ((atBreak && size > MAX_SECTION * 0.6) || size + line.length > MAX_SECTION * (fence ? 2 : 1)) flush()

    current.push(line)
    size += line.length + 1
  }
  flush()
  return parts
}

/** The first line that reads like words, skipping raw HTML, badges and callout markers. */
function firstProse(text: string): string {
  const line = text.split('\n').find((l) => /^\s*[\p{L}\d*]/u.test(l) && !/="|^\s*[\w-]+=/.test(l))
  return line?.replace(/[`*]/g, '').trim() ?? ''
}

export function splitSections(content: string): Section[] {
  const sections: Section[] = []
  const stack: { level: number; title: string }[] = []
  let title = ''
  let level = 0
  let path: string[] = []
  let body: string[] = []
  let fence = ''

  const push = () => {
    const text = body.join('\n').trim()
    body = []
    if (!text && !title) return
    divide(text).forEach((part, i) => {
      const name = title || firstProse(part).slice(0, 60) || 'Introduction'
      sections.push({
        id: sections.length + 1,
        title: i ? `${name} (${i + 1})` : name,
        path,
        level,
        text: part,
      })
    })
  }

  for (const line of content.replace(/\r\n/g, '\n').split('\n')) {
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1]
    if (mark && !fence) fence = mark
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) fence = ''

    // Inside a code block a leading # is a comment, not a heading.
    const heading = !fence && line.match(/^(#{1,6})\s+(.+?)\s*#*$/)
    if (!heading) {
      body.push(line)
      continue
    }

    push()
    level = heading[1].length
    title = heading[2].replace(/[`*]/g, '').trim().slice(0, 120)
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
    path = stack.map((s) => s.title)
    stack.push({ level, title })
  }
  push()

  return sections
}

/** A title for pasted docs, from the first heading or the first real line. */
export function suggestTitle(content: string): string {
  const start = content.slice(0, 5000)
  const heading = start.match(/^#{1,2}\s+(.+)$/m)?.[1].replace(/[`*]/g, '').trim()
  return (heading || firstProse(start)).slice(0, 80)
}
