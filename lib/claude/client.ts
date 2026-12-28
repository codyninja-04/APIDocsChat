import Anthropic from '@anthropic-ai/sdk'

export const MODEL = 'claude-sonnet-4-6'

let cached: Anthropic | null = null

export function anthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set')
  cached ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return cached
}

/** Turn SDK errors into something worth showing a person. */
export function friendlyClaudeError(error: unknown): string {
  if (error instanceof Anthropic.APIError) {
    if (error.status === 429 || error.status === 529) return 'Claude is busy right now. Give it a few seconds and try again.'
    if (error.status === 401) return 'The Anthropic API key is missing or invalid.'
  }
  if (error instanceof Error && error.message.includes('ANTHROPIC_API_KEY')) {
    return 'The Anthropic API key is not configured.'
  }
  return 'Something went wrong while answering. Try again.'
}
