import type { Section } from './sections'

/** How much documentation goes to Claude with each question. */
export const CONTEXT_CHARS = 20_000

const STOP = new Set(
  'a an and any are as at be but by can do does for from get give have how i in is it me my of on or our please should show so tell that the them then there this to use using want was we what when where which will with would you your example examples explain api docs'.split(' ')
)

// People and docs use different words for the same handful of things.
const RELATED_WORDS: Record<string, string> = {
  authenticate: 'authorization bearer token key credential oauth header',
  login: 'authentication token oauth',
  rate: 'limit throttle quota 429',
  throttle: 'rate limit 429',
  pagination: 'page cursor limit offset next',
  page: 'cursor offset pagination',
  error: 'status code exception fail',
  webhook: 'event signature callback',
  retry: 'idempotency backoff 429',
  delete: 'remove destroy',
  create: 'post new',
  install: 'npm pip package sdk',
  url: 'endpoint base host',
}

/** Rough on purpose. It only has to send "paginate" and "pagination" to the same place. */
export function stem(word: string): string {
  if (/^auth/.test(word) && !/^authors?$/.test(word)) return 'auth'
  const singular = word.length > 3 ? word.replace(/([^s])s$/, '$1') : word
  if (singular.length < 5) return singular
  return singular.replace(/(ization|isation|ation|ating|ated|ate|ing|ed|er|e|y)$/, '').replace(/([lnpt])\1$/, '$1')
}

const RELATED = new Map(
  Object.entries(RELATED_WORDS).map(([word, related]) => [stem(word), related.split(' ').map(stem)])
)

function words(text: string): string[] {
  const out: string[] = []
  for (const raw of text.match(/[A-Za-z0-9][A-Za-z0-9_-]*/g) ?? []) {
    const parts = raw.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[\s_-]+/)
    if (parts.length > 1) out.push(raw.toLowerCase())
    for (const part of parts) if (part) out.push(stem(part.toLowerCase()))
  }
  return out
}

function queryTerms(question: string, weight: number, into: Map<string, number>) {
  const add = (term: string, w: number) => into.set(term, Math.max(into.get(term) ?? 0, w))
  const kept = (question.match(/[A-Za-z0-9][A-Za-z0-9_-]*/g) ?? []).filter((w) => !STOP.has(w.toLowerCase()))
  for (const term of words(kept.join(' '))) {
    add(term, weight)
    for (const related of RELATED.get(term) ?? []) add(related, weight * 0.35)
  }
}

export interface Selection {
  sections: Section[]
  /** True when every section fitted, so nothing was left out. */
  complete: boolean
}

const cost = (s: Section) => s.text.length + s.title.length + s.path.join('').length + 60

/**
 * Picks the sections for a question. Short docs are sent whole. Longer ones are
 * ranked with BM25 over headings and text, which is quick, needs no second
 * service, and suits API docs where the exact word usually matters.
 */
export function selectSections(
  sections: Section[],
  question: string,
  options: { previousQuestion?: string; previousSources?: number[]; budget?: number } = {}
): Selection {
  const budget = options.budget ?? CONTEXT_CHARS
  if (sections.reduce((sum, s) => sum + cost(s), 0) <= budget) return { sections, complete: true }

  const query = new Map<string, number>()
  queryTerms(question, 1, query)
  // "And in Python?" only makes sense next to the question before it.
  if (options.previousQuestion) queryTerms(options.previousQuestion, 0.4, query)

  const docs = sections.map((section) => {
    const counts = new Map<string, number>()
    const tokens = words(section.text)
    for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1)
    return {
      section,
      counts,
      length: tokens.length + 1,
      title: new Set(words(section.title)),
      path: new Set(words(section.path.join(' '))),
    }
  })
  const average = docs.reduce((sum, d) => sum + d.length, 0) / docs.length

  const scores = new Map<number, number>()
  query.forEach((weight, term) => {
    const matching = docs.filter((d) => d.counts.has(term) || d.title.has(term) || d.path.has(term))
    if (!matching.length) return
    const idf = Math.log(1 + (docs.length - matching.length + 0.5) / (matching.length + 0.5))
    for (const d of matching) {
      const tf = (d.counts.get(term) ?? 0) + (d.title.has(term) ? 4 : 0) + (d.path.has(term) ? 1.5 : 0)
      const score = (weight * idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * d.length) / average))
      scores.set(d.section.id, (scores.get(d.section.id) ?? 0) + score)
    }
  })

  const best = Math.max(0, ...Array.from(scores.values()))
  for (const id of options.previousSources ?? []) scores.set(id, (scores.get(id) ?? 0) + best * 0.5)

  const ranked = sections
    .filter((s) => scores.has(s.id))
    .sort((a, b) => scores.get(b.id)! - scores.get(a.id)! || a.id - b.id)

  // The opening section usually holds the base URL. Whatever room is left goes
  // to the start of the docs, in order.
  const order = [...ranked.slice(0, 1), sections[0], ...ranked.slice(1), ...sections]
  const chosen = new Set<Section>()
  let used = 0
  for (const section of order) {
    if (chosen.has(section) || used + cost(section) > budget) continue
    chosen.add(section)
    used += cost(section)
  }

  return { sections: sections.filter((s) => chosen.has(s)), complete: false }
}
