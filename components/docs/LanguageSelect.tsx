import { EXAMPLE_LANGUAGES } from '@/lib/languages'

export default function LanguageSelect({
  id,
  value,
  onChange,
  className = '',
}: {
  id: string
  value: string
  onChange: (language: string) => void
  className?: string
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`input ${className}`}>
      {EXAMPLE_LANGUAGES.map((l) => (
        <option key={l.id} value={l.id}>
          {l.label}
        </option>
      ))}
    </select>
  )
}
