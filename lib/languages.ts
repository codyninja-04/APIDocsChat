/** Languages people can ask for examples in. `id` is also the Shiki grammar. */
export const EXAMPLE_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'python', label: 'Python' },
  { id: 'go', label: 'Go' },
  { id: 'ruby', label: 'Ruby' },
  { id: 'php', label: 'PHP' },
  { id: 'java', label: 'Java' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'swift', label: 'Swift' },
  { id: 'csharp', label: 'C#' },
  { id: 'rust', label: 'Rust' },
  { id: 'bash', label: 'cURL' },
] as const

const LABELS: Record<string, string> = {
  ...Object.fromEntries(EXAMPLE_LANGUAGES.map((l) => [l.id, l.label])),
  bash: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  http: 'HTTP',
  html: 'HTML',
  xml: 'XML',
  sql: 'SQL',
  graphql: 'GraphQL',
  jsx: 'JSX',
  tsx: 'TSX',
}

/** Every grammar worth loading: the ones above plus what docs tend to contain. */
export const HIGHLIGHT_LANGUAGES = Object.keys(LABELS)

const ALIASES: Record<string, string> = {
  js: 'javascript',
  node: 'javascript',
  ts: 'typescript',
  py: 'python',
  python3: 'python',
  golang: 'go',
  rb: 'ruby',
  kt: 'kotlin',
  cs: 'csharp',
  'c#': 'csharp',
  rs: 'rust',
  sh: 'bash',
  shell: 'bash',
  curl: 'bash',
  zsh: 'bash',
  console: 'bash',
  yml: 'yaml',
  jsonc: 'json',
}

export function normalizeLanguage(value: string | null | undefined): string | null {
  if (!value) return null
  const key = value.toLowerCase().trim()
  if (key in LABELS) return key
  return ALIASES[key] ?? null
}

export function languageLabel(id: string): string {
  return LABELS[id] ?? id
}

export function isExampleLanguage(value: unknown): value is string {
  return EXAMPLE_LANGUAGES.some((l) => l.id === value)
}

/** How the language is named to Claude. */
export function promptLanguage(id: string): string {
  return id === 'bash' ? 'cURL commands' : languageLabel(id)
}
