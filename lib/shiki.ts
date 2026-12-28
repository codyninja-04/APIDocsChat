import type { Highlighter } from 'shiki'
import { HIGHLIGHT_LANGUAGES } from './languages'

const THEME = 'github-dark-default'

let loaded: Highlighter | null = null
let loading: Promise<void> | null = null

/** Shiki is the heaviest thing here, so it loads when a code block first needs it. */
export function loadHighlighter(): Promise<void> {
  loading ??= import('shiki')
    .then((shiki) => shiki.createHighlighter({ themes: [THEME], langs: HIGHLIGHT_LANGUAGES }))
    .then((highlighter) => {
      loaded = highlighter
    })
    .catch(() => {
      loading = null
    })
  return loading
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Synchronous, so colours keep up with code that is still streaming in. */
export function highlight(code: string, language: string | null): string {
  if (loaded && language) {
    try {
      return loaded.codeToHtml(code, { lang: language, theme: THEME })
    } catch {
      // Fall through to plain text.
    }
  }
  return `<pre class="shiki"><code>${escapeHtml(code)}</code></pre>`
}

export const highlighterReady = () => loaded !== null
