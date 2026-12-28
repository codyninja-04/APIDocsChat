export type Plan = 'free' | 'pro'
export type SourceType = 'pasted_text' | 'url'

export interface DocSource {
  id: string
  created_at: string
  title: string
  source_type: SourceType
  source_url: string | null
  content: string
  is_truncated: boolean
  preferred_language: string
}

/** A section of the docs that an answer was drawn from. */
export interface Citation {
  id: number
  title: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: Citation[]
  /** Claude ran out of room. */
  cutOff?: boolean
  /** The person pressed stop. */
  stopped?: boolean
}

/** One line of the newline delimited JSON sent by the ask route. */
export type AskEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; message: ChatMessage; saved: boolean }
  | { type: 'error'; error: string }
