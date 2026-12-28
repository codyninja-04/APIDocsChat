import { parse, HTMLElement, TextNode, type Node } from 'node-html-parser'
import { normalizeLanguage } from '../languages'
import { FetchDocsError, safeFetch } from './safe-fetch'

/**
 * Turns a docs page into light Markdown. Headings, code blocks and tables have
 * to survive: headings are how we find the right section later, and a code
 * sample squashed onto one line is no use to anyone.
 */

const SKIP_TAGS = new Set([
  'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'nav', 'footer',
  'button', 'input', 'select', 'textarea', 'dialog', 'img', 'video', 'audio', 'head',
])

// Matched against whole class names. Ids are left alone on purpose, since a
// section with id="pagination" is exactly the kind of thing we want to keep.
const SKIP_CLASSES = new Set([
  'sidebar', 'toc', 'table-of-contents', 'breadcrumb', 'breadcrumbs', 'navbar', 'skip-link',
  'pagination-nav', 'headerlink', 'hash-link', 'header-anchor', 'anchor-link', 'sr-only',
  'visually-hidden', 'gutter', 'lineno', 'linenos', 'theme-doc-toc-mobile', 'cookie-banner',
])

const BLOCK_TAGS = new Set([
  'p', 'div', 'section', 'article', 'main', 'header', 'aside', 'blockquote', 'figure', 'figcaption',
  'details', 'summary', 'dl', 'dd', 'form', 'fieldset', 'body', 'html', 'address', 'hr',
])

const tagOf = (el: HTMLElement) => (el.rawTagName ?? '').toLowerCase()
const elements = (node: Node) => node.childNodes.filter((c): c is HTMLElement => c instanceof HTMLElement)

function shouldSkip(el: HTMLElement): boolean {
  if (SKIP_TAGS.has(tagOf(el))) return true
  const hidden = el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden')
  const classes = (el.getAttribute('class') ?? '').split(/\s+/)
  if (!hidden && !classes.some((c) => SKIP_CLASSES.has(c.toLowerCase()))) return false
  // Never throw away the page itself because of an oddly named wrapper.
  return !el.querySelector('h1')
}

/** Text inside <pre>, with every line break and indent intact. */
function codeText(node: Node): string {
  let out = ''
  for (const child of node.childNodes) {
    if (child instanceof TextNode) {
      out += child.text
    } else if (child instanceof HTMLElement) {
      const tag = tagOf(child)
      if (tag === 'br') out += '\n'
      else if (shouldSkip(child)) continue
      else {
        out += codeText(child)
        // Some highlighters wrap each line in its own block and skip the \n.
        if ((tag === 'div' || tag === 'tr' || tag === 'li') && !out.endsWith('\n')) out += '\n'
      }
    }
  }
  return out
}

function codeLanguage(pre: HTMLElement): string {
  const candidates: (HTMLElement | null | undefined)[] = [pre.querySelector('code'), pre, pre.parentNode, pre.parentNode?.parentNode]
  for (const el of candidates) {
    const match = el?.getAttribute?.('class')?.match(/(?:language|lang|highlight-source|highlight)-([\w#+]+)/)
    const language = normalizeLanguage(match?.[1])
    if (language) return language
  }
  return ''
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

export function htmlToMarkdown(html: string): { title: string; text: string } {
  const root = parse(html, { blockTextElements: { script: false, style: false, noscript: false } })
  const codeBlocks: string[] = []

  function children(node: Node, depth: number): string {
    return node.childNodes.map((child) => render(child, depth)).join('')
  }

  function render(node: Node, depth: number): string {
    if (node instanceof TextNode) return node.text.replace(/\s+/g, ' ')
    if (!(node instanceof HTMLElement) || shouldSkip(node)) return ''

    const tag = tagOf(node)
    if (tag === 'br') return '\n'

    if (/^h[1-6]$/.test(tag)) {
      const text = squash(children(node, depth)).replace(/[\u200b\u00b6#]+$/, '').replace(/^#+\s*/, '').trim()
      return text ? `\n\n${'#'.repeat(Number(tag[1]))} ${text}\n\n` : ''
    }

    if (tag === 'pre') {
      const code = codeText(node).replace(/^\n+|\s+$/g, '')
      if (!code) return ''
      const fence = code.includes('```') ? '````' : '```'
      codeBlocks.push(`${fence}${codeLanguage(node)}\n${code}\n${fence}`)
      return `\n\n\u0000${codeBlocks.length - 1}\u0000\n\n`
    }

    if (tag === 'code' || tag === 'kbd') {
      const text = squash(node.text)
      return text ? `\`${text}\`` : ''
    }

    if (tag === 'strong' || tag === 'b') {
      const text = squash(children(node, depth))
      return text ? `**${text}** ` : ''
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = elements(node).filter((el) => tagOf(el) === 'li' && !shouldSkip(el))
      const lines = items.map((li, i) => {
        const marker = tag === 'ol' ? `${i + 1}. ` : '- '
        const body = children(li, depth + 1).replace(/\n\s*\n+/g, '\n').trim()
        return '  '.repeat(depth) + marker + body
      })
      return `\n\n${lines.join('\n')}\n\n`
    }

    if (tag === 'table' && !node.querySelector('pre')) {
      const rows = node
        .querySelectorAll('tr')
        .map((row) =>
          elements(row)
            .filter((el) => ['td', 'th'].includes(tagOf(el)))
            .map((cell) => squash(children(cell, 0)).replace(/\|/g, '\\|'))
        )
        .filter((cells) => cells.some(Boolean))
      if (!rows.length) return ''
      const line = (cells: string[]) => `| ${cells.join(' | ')} |`
      return `\n\n${[line(rows[0]), line(rows[0].map(() => '---')), ...rows.slice(1).map(line)].join('\n')}\n\n`
    }

    if (tag === 'dt') return `\n\n**${squash(children(node, depth))}**\n`

    const inner = children(node, depth)
    return BLOCK_TAGS.has(tag) || ['table', 'tr', 'td', 'th'].includes(tag) ? `\n\n${inner}\n\n` : inner
  }

  const articles = root.querySelectorAll('article')
  const candidates = [
    root.querySelector('main'),
    root.querySelector('[role=main]'),
    articles.length === 1 ? articles[0] : null,
    root.querySelector('.markdown-body'),
  ]
  const longEnough = (el: HTMLElement | null) => !!el && squash(el.text).length > 200
  const content = candidates.find(longEnough) ?? root.querySelector('body') ?? root

  const text = children(content, 0)
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n (?=\S)/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => codeBlocks[Number(i)])
    .trim()

  const title = squash(root.querySelector('title')?.text || root.querySelector('h1')?.text || '')
  return { title, text }
}

export interface CleanedDocs {
  title: string
  content: string
  url: string
  truncated: boolean
}

export async function fetchAndCleanDocs(url: string, maxChars: number): Promise<CleanedDocs> {
  const page = await safeFetch(url)
  const isHtml = /html/i.test(page.contentType) || /^\s*<(!doctype html|html)/i.test(page.body)

  let title = ''
  let text = page.body.replace(/\r\n/g, '\n').trim()

  if (isHtml) {
    ;({ title, text } = htmlToMarkdown(page.body))
    if (text.length < 200) {
      throw new FetchDocsError(
        'There was almost no text on that page. It probably builds itself with JavaScript, so copy the page and paste the text instead.'
      )
    }
  } else if (/json/i.test(page.contentType)) {
    // Minified specs have no line breaks to split on.
    try {
      text = JSON.stringify(JSON.parse(text), null, 1)
    } catch {
      // Not valid JSON after all, keep it as it came.
    }
  }

  if (!text) throw new FetchDocsError('That page is empty.')

  return { title, content: text.slice(0, maxChars), url: page.url, truncated: text.length > maxChars }
}
