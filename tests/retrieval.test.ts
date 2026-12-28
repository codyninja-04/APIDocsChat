import { describe, expect, it } from 'vitest'
import { selectSections, stem } from '@/lib/retrieval'
import { splitSections, suggestTitle } from '@/lib/sections'
import { suggestQuestions } from '@/lib/suggestions'

const filler = (topic: string) =>
  Array.from({ length: 60 }, (_, i) => `The ${topic} resource has property number ${i} which stores a value.`).join('\n')

const LONG = [
  '# Acme API\nThe base URL is https://api.acme.test.',
  ...['Invoices', 'Customers', 'Products', 'Coupons', 'Refunds', 'Disputes', 'Payouts', 'Balance'].map((t) => `## ${t}\n${filler(t.toLowerCase())}`),
  '## Authorization\nPass your secret in the Authorization header as a Bearer token.',
  '## Throttling\nYou may send 25 requests per second. After that you get a 429.',
  '## Cursors\nEvery list accepts starting_after to fetch the next page.',
].join('\n\n')

describe('splitSections', () => {
  it('records headings and what they sit under', () => {
    const s = splitSections('Hello\n# A\nText\n## B\n### C\nDeep\n## D\nLast')
    expect(s.map((x) => [x.id, x.title, x.path.join('/')])).toEqual([
      [1, 'Hello', ''], [2, 'A', ''], [3, 'B', 'A'], [4, 'C', 'A/B'], [5, 'D', 'A'],
    ])
  })

  it('does not mistake a comment in code for a heading', () => {
    const s = splitSections('# Setup\n```bash\n# install it\nnpm i acme\n```\nDone')
    expect(s).toHaveLength(1)
    expect(s[0].text).toContain('# install it')
  })

  it('names an untitled opening after its words, not its markup', () => {
    expect(splitSections('> [!NOTE]\n<p align="center">Hi</p>\nA small client\n# Use')[0].title).toBe('A small client')
    expect(splitSections('<p align="center">Hi</p>\n# Use')[0].title).toBe('Introduction')
  })

  it('divides long text without losing any of it', () => {
    const text = Array.from({ length: 900 }, (_, i) => `line-${i} of plain text`).join('\n')
    const s = splitSections(text)
    expect(s.length).toBeGreaterThan(3)
    expect(s.map((x) => x.text).join('\n')).toBe(text)
    expect(splitSections('x'.repeat(9000)).map((x) => x.text).join('')).toHaveLength(9000)
  })
})

describe('selectSections', () => {
  const sections = splitSections(LONG)
  const titles = (q: string, options = {}) => selectSections(sections, q, options).sections.map((s) => s.title)

  it('sends short docs whole', () => {
    expect(selectSections(splitSections('# A\nx\n# B\ny'), 'anything')).toMatchObject({ complete: true })
  })

  it('finds answers past the first 20,000 characters', () => {
    expect(LONG.indexOf('Pass your secret')).toBeGreaterThan(20_000)
    expect(titles('How do I authenticate?')).toContain('Authorization')
    expect(titles("What's the rate limit?")).toContain('Throttling')
    expect(titles('Show me an example of pagination')).toContain('Cursors')
  })

  it('stays inside the budget, in document order, with the intro', () => {
    const { sections: picked, complete } = selectSections(sections, 'refunds')
    expect(complete).toBe(false)
    expect(picked.reduce((n, s) => n + s.text.length, 0)).toBeLessThanOrEqual(20_000)
    expect(picked.map((s) => s.id)).toEqual(picked.map((s) => s.id).sort((a, b) => a - b))
    expect(picked[0].title).toBe('Acme API')
  })

  it('uses the previous turn for a vague follow up', () => {
    const cursors = sections.find((s) => s.title === 'Cursors')!
    const picked = titles('and in Python?', { previousQuestion: 'How do I list customers?', previousSources: [cursors.id], budget: 6000 })
    expect(picked).toContain('Cursors')
  })
})

describe('small helpers', () => {
  it('stems related words to the same thing', () => {
    expect(stem('pagination')).toBe(stem('paginate'))
    expect(stem('authenticate')).toBe(stem('authorization'))
    expect(stem('limits')).toBe(stem('limit'))
    expect(stem('pages')).toBe(stem('page'))
    expect(stem('author')).not.toBe('auth')
  })

  it('suggests a title and questions the docs can answer', () => {
    expect(suggestTitle('```\ncode\n```\n# `Acme` API')).toBe('Acme API')
    expect(suggestTitle('Payments guide\nmore')).toBe('Payments guide')
    expect(suggestQuestions(splitSections(LONG))).toContain('How do I authenticate?')
    expect(suggestQuestions(splitSections('Just some words'))).toHaveLength(2)
  })
})
