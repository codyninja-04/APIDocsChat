import { Fragment, memo, type ReactNode } from 'react'
import CodeExampleBlock from '@/components/docs/CodeExampleBlock'
import { parseBlocks } from '@/lib/markdown'

function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{inline(part.slice(2, -2))}</strong>
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener">
          {link[1]}
        </a>
      )
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}

function Markdown({ source }: { source: string }) {
  return (
    <div className="prose-answer min-w-0 break-words text-sm">
      {parseBlocks(source).map((block, i) => {
        switch (block.kind) {
          case 'heading':
            return <h3 key={i}>{inline(block.text)}</h3>
          case 'paragraph':
            return <p key={i}>{inline(block.text)}</p>
          case 'list': {
            const items = block.items.map((item, j) => <li key={j}>{inline(item)}</li>)
            return block.ordered ? (
              <ol key={i} start={block.start}>
                {items}
              </ol>
            ) : (
              <ul key={i}>{items}</ul>
            )
          }
          case 'table':
            return (
              <div key={i} className="my-3 overflow-x-auto rounded-lg border border-border">
                <table>
                  <thead>
                    <tr>
                      {block.head.map((cell, j) => (
                        <th key={j}>{inline(cell)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, j) => (
                          <td key={j}>{inline(cell)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'code':
            return <CodeExampleBlock key={i} code={block.code} language={block.language} />
        }
      })}
    </div>
  )
}

export default memo(Markdown)
