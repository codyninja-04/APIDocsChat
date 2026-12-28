import { describe, expect, it } from 'vitest'
import { htmlToMarkdown } from '@/lib/fetch/clean-html'
import { isPublicAddress, parseDocsUrl } from '@/lib/fetch/safe-fetch'

const page = (body: string) => htmlToMarkdown(`<html><head><title>Acme  API</title></head><body>${body}</body></html>`)

describe('htmlToMarkdown', () => {
  it('keeps headings and drops page furniture', () => {
    const { title, text } = page(
      '<nav>Home Pricing</nav><h1>Auth<a class="headerlink">¶</a></h1><script>track()</script><p>Send a <code>Bearer</code> token &amp; go.</p><footer>Legal</footer>'
    )
    expect(title).toBe('Acme API')
    expect(text).toBe('# Auth\n\nSend a `Bearer` token & go.')
  })

  it('keeps line breaks and indents in highlighted code', () => {
    const { text } = page(
      '<div class="highlight-python"><pre><span class="k">def</span> go():\n    <span>return</span> 1\n\n\n\nx = &lt;y&gt;</pre></div>'
    )
    expect(text).toBe('```python\ndef go():\n    return 1\n\n\n\nx = <y>\n```')
  })

  it('handles highlighters that wrap each line in a div', () => {
    const { text } = page(
      '<pre class="language-js"><code><div class="token-line">a()<br></div><div class="token-line">  b()<br></div></code></pre>'
    )
    expect(text).toBe('```javascript\na()\n  b()\n```')
  })

  it('turns tables and nested lists into Markdown', () => {
    const { text } = page(
      '<table><tr><th>Field</th><th>Type</th></tr><tr><td>id</td><td>a|b</td></tr></table><ul><li>One<ul><li>Deep</li></ul></li><li>Two</li></ul>'
    )
    expect(text).toContain('| Field | Type |\n| --- | --- |\n| id | a\\|b |')
    expect(text).toContain('- One\n  - Deep\n- Two')
  })

  it('keeps a section whose id happens to be a navigation word', () => {
    const { text } = page('<section id="pagination"><h2>Pagination</h2><p>Use a cursor.</p></section>')
    expect(text).toContain('Use a cursor.')
  })
})

describe('address checks', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1', '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '2002:7f00:1::', 'nonsense'])(
    'blocks %s',
    (ip) => expect(isPublicAddress(ip)).toBe(false)
  )

  it.each(['8.8.8.8', '172.32.0.1', '2606:4700:4700::1111'])('allows %s', (ip) => expect(isPublicAddress(ip)).toBe(true))
})

describe('parseDocsUrl', () => {
  it.each([
    'http://localhost/x', 'http://127.1/', 'http://0x7f000001/', 'http://2130706433/', 'http://[::1]/', 'http://[::ffff:7f00:1]/',
    'http://db.internal/', 'file:///etc/passwd', 'https://user:pw@example.com', 'https://example.com:8080/', 'javascript:alert(1)',
  ])('rejects %s', (url) => expect(() => parseDocsUrl(url)).toThrow())

  it('adds https and turns GitHub pages into raw files', () => {
    expect(parseDocsUrl('docs.example.com/api').toString()).toBe('https://docs.example.com/api')
    expect(parseDocsUrl('https://github.com/a/b/blob/main/README.md').toString()).toBe('https://raw.githubusercontent.com/a/b/main/README.md')
  })

  it('checks where a redirect points', () => {
    expect(parseDocsUrl('/v2', 'https://example.com/v1').toString()).toBe('https://example.com/v2')
    expect(() => parseDocsUrl('http://169.254.169.254/latest', 'https://example.com')).toThrow()
  })
})
