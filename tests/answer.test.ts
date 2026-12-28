import { describe, expect, it } from 'vitest'
import { createEventReader, isNotCovered, resolveCitations, splitAnswer } from '@/lib/answer'
import { buildDocsQASystemPrompt, toClaudeMessages } from '@/lib/claude/docs-qa'
import { parseBlocks } from '@/lib/markdown'
import { monthStart, nextReset, planState } from '@/lib/plan'
import { selectSections } from '@/lib/retrieval'
import { splitSections } from '@/lib/sections'
import type { AskEvent, ChatMessage } from '@/lib/types'

describe('splitAnswer', () => {
  it('takes the source tag off', () => {
    expect(splitAnswer('Use a key.\n\n<sources>3, 7,3</sources>')).toEqual({ text: 'Use a key.', sourceIds: [3, 7] })
    expect(splitAnswer('None.\n<sources></sources>')).toEqual({ text: 'None.', sourceIds: [] })
  })

  it('never shows part of the tag while it streams in', () => {
    const full = 'Use a key.\n\n<sources>3</sources>'
    for (let i = 12; i <= full.length; i++) expect(splitAnswer(full.slice(0, i)).text.trimEnd()).toBe('Use a key.')
  })

  it('leaves other angle brackets alone', () => {
    expect(splitAnswer('if (a < b) {').text).toBe('if (a < b) {')
  })

  it('only cites sections that were sent', () => {
    expect(resolveCitations([1, 99], splitSections('# A\nx'))).toEqual([{ id: 1, title: 'A' }])
  })

  it('spots an honest gap, curly quotes included', () => {
    expect(isNotCovered('Based on the docs, I don’t see information about webhooks.')).toBe(true)
    expect(isNotCovered('Send a key.')).toBe(false)
  })
})

it('reads events however the network slices them', () => {
  const events: AskEvent[] = [{ type: 'delta', text: 'a\nb' }, { type: 'delta', text: 'c' }]
  const wire = events.map((e) => `${JSON.stringify(e)}\n`).join('')
  for (const size of [1, 7, 500]) {
    const seen: AskEvent[] = []
    const read = createEventReader((e) => seen.push(e))
    for (let i = 0; i < wire.length; i += size) read(wire.slice(i, i + size))
    expect(seen).toEqual(events)
  }
})

describe('the prompt', () => {
  const build = (content: string, truncated = false, budget?: number) => {
    const allSections = splitSections(content)
    return buildDocsQASystemPrompt({
      title: 'Acme', language: 'bash', allSections, truncated, selection: selectSections(allSections, 'keys', { budget }),
    })
  }

  it('grounds answers in the docs and names the language', () => {
    const prompt = build('# Keys\nUse a key.')
    expect(prompt).toContain('ONLY the documentation below')
    expect(prompt).toContain('cURL commands')
    expect(prompt).toContain('<section id="1" heading="Keys">')
    expect(prompt).not.toContain('other_headings')
  })

  it('lists what was left out of a long doc', () => {
    const prompt = build(`# Keys\nUse a key.\n# Webhooks\n${'word '.repeat(300)}`, true, 300)
    expect(prompt).toContain('<other_headings>\n- Webhooks')
    expect(prompt).toContain('cut off')
  })

  it('keeps history short and starting with a question', () => {
    const history: ChatMessage[] = Array.from({ length: 21 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i}` }))
    const messages = toClaudeMessages(history, 'now')
    expect(messages[0].role).toBe('user')
    expect(messages.length).toBeLessThanOrEqual(9)
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'now' })
  })
})

describe('parseBlocks', () => {
  it('reads the shapes Claude uses', () => {
    const kinds = parseBlocks('Hi\n\n### T\n- a\n- b\n\n| A | B |\n| --- | --- |\n| 1 | x\\|y |\n\n```js\na\n\nb\n```').map((b) => b.kind)
    expect(kinds).toEqual(['paragraph', 'heading', 'list', 'table', 'code'])
  })

  it('survives a code block that has not finished arriving', () => {
    expect(parseBlocks('```python\nx = 1')).toEqual([{ kind: 'code', language: 'python', code: 'x = 1' }])
  })

  it('keeps numbering when code sits between steps', () => {
    const lists = parseBlocks('1. One\n\n```\nx\n```\n\n2. Two').filter((b) => b.kind === 'list')
    expect(lists.map((l) => l.kind === 'list' && l.start)).toEqual([1, 2])
  })
})

describe('plan', () => {
  it('counts down on free and never on pro', () => {
    expect(planState('free', 3, 25)).toMatchObject({ docsLeft: 0, questionsLeft: 0 })
    expect(planState('pro', 30, 250)).toMatchObject({ docsLeft: null, questionsLeft: null })
  })

  it('resets on the first of the month, across a year end', () => {
    const now = new Date('2026-12-31T23:59:59Z')
    expect(monthStart(now).toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(nextReset(now).toISOString()).toBe('2027-01-01T00:00:00.000Z')
  })
})
