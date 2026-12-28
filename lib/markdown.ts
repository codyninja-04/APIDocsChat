import { normalizeLanguage } from './languages'

/**
 * Just enough Markdown for answers and docs. It becomes React nodes rather
 * than an HTML string, so nothing in a fetched page can inject markup.
 */
export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'code'; language: string | null; code: string }

const BULLET = /^\s*[-*]\s+/
const NUMBERED = /^\s*(\d+)[.)]\s+/
const FENCE = /^\s*(`{3,}|~{3,})\s*([^\s`]*).*$/
const HEADING = /^#{1,6}\s+(.*)$/
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'))
}

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  const isTable = (at: number) => lines[at].includes('|') && at + 1 < lines.length && lines[at + 1].includes('|') && TABLE_RULE.test(lines[at + 1])

  while (i < lines.length) {
    const line = lines[i]

    const fence = line.match(FENCE)
    if (fence) {
      const indent = line.length - line.trimStart().length
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) {
        body.push(lines[i].replace(new RegExp(`^\\s{0,${indent}}`), ''))
        i++
      }
      i++
      blocks.push({ kind: 'code', language: normalizeLanguage(fence[2]), code: body.join('\n') })
    } else if (HEADING.test(line)) {
      blocks.push({ kind: 'heading', text: line.match(HEADING)![1].trim() })
      i++
    } else if (isTable(i)) {
      const head = cells(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|')) rows.push(cells(lines[i++]))
      blocks.push({ kind: 'table', head, rows })
    } else if (BULLET.test(line) || NUMBERED.test(line)) {
      const ordered = NUMBERED.test(line)
      const pattern = ordered ? NUMBERED : BULLET
      const start = ordered ? Number(line.match(NUMBERED)![1]) : 1
      const items: string[] = []
      while (i < lines.length && pattern.test(lines[i])) {
        let item = lines[i++].replace(pattern, '')
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !BULLET.test(lines[i]) && !NUMBERED.test(lines[i]) && !FENCE.test(lines[i])) {
          item += ` ${lines[i++].trim()}`
        }
        items.push(item)
      }
      blocks.push({ kind: 'list', ordered, start, items })
    } else if (!line.trim()) {
      i++
    } else {
      const paragraph = [line.trim()]
      i++
      while (i < lines.length && lines[i].trim() && ![FENCE, HEADING, BULLET, NUMBERED].some((p) => p.test(lines[i])) && !isTable(i)) {
        paragraph.push(lines[i++].trim())
      }
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') })
    }
  }
  return blocks
}
