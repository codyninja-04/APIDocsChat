import type { Section } from './sections'

const TOPICS: { pattern: RegExp; question: string }[] = [
  { pattern: /\b(authenticat|authoriz|api[ _-]?key|bearer|oauth)/i, question: 'How do I authenticate?' },
  { pattern: /\brate[ _-]?limit|too many requests|\b429\b/i, question: "What's the rate limit?" },
  { pattern: /\bpaginat|\bcursor\b|starting_after|next_page/i, question: 'Show me an example of pagination' },
  { pattern: /\bwebhook/i, question: 'How do I verify a webhook?' },
  { pattern: /\berror (codes?|handling|responses?)\b|\berrors\b/i, question: 'What errors should I handle?' },
  { pattern: /\bidempoten/i, question: 'How do I retry a request safely?' },
  { pattern: /\b(npm|pip|yarn|gem|composer) (install|add|require)\b/i, question: 'How do I install the SDK?' },
]

/** Openers these docs can plausibly answer, so nobody starts with a dead end. */
export function suggestQuestions(sections: Section[], max = 4): string[] {
  const text = sections.map((s) => `${s.title}\n${s.text}`).join('\n')
  const found = TOPICS.filter((t) => t.pattern.test(text)).map((t) => t.question)
  if (found.length < 2) found.push('What can I do with this API?', 'Show me the simplest working request')
  return found.slice(0, max)
}
