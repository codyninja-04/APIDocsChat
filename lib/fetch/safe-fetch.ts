import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP } from 'node:net'
import { pipeline, type Readable } from 'node:stream'
import zlib from 'node:zlib'

/**
 * Fetches a URL that a stranger typed in. A plain fetch() would happily call
 * localhost, the cloud metadata endpoint or anything else our server can see,
 * so every address is checked, including the ones we get redirected to. The
 * check runs inside the socket's own DNS lookup, which means a hostname cannot
 * resolve to something safe first and something private a moment later.
 */

const TIMEOUT_MS = 15_000
const MAX_BYTES = 5 * 1024 * 1024
const MAX_REDIRECTS = 5

export class FetchDocsError extends Error {}

const privateV4 = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  privateV4.addSubnet(net, prefix, 'ipv4')
}

// For IPv6 it is simpler to allow the public range and carve out the parts of
// it that tunnel to IPv4 addresses or are reserved for documentation.
const publicV6 = new BlockList()
publicV6.addSubnet('2000::', 3, 'ipv6')
const reservedV6 = new BlockList()
reservedV6.addSubnet('2001::', 23, 'ipv6')
reservedV6.addSubnet('2001:db8::', 32, 'ipv6')
reservedV6.addSubnet('2002::', 16, 'ipv6')

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip)
  if (family === 4) return !privateV4.check(ip, 'ipv4')
  if (family === 6) return publicV6.check(ip, 'ipv6') && !reservedV6.check(ip, 'ipv6')
  return false
}

const BLOCKED = 'That address is not on the public internet, so it cannot be fetched. Paste the text instead.'

/** Parses what someone typed, and rejects anything we should never request. */
export function parseDocsUrl(input: string, base?: string): URL {
  const raw = input.trim()
  let url: URL
  try {
    url = base ? new URL(raw, base) : new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`)
  } catch {
    throw new FetchDocsError('That does not look like a valid URL.')
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new FetchDocsError('Only http and https links can be fetched.')
  }
  if (url.username || url.password) {
    throw new FetchDocsError('Links with a username or password in them cannot be fetched.')
  }
  if (url.port) {
    throw new FetchDocsError('Links with a custom port cannot be fetched. Paste the text instead.')
  }

  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) ? !isPublicAddress(host) : !host.includes('.') || /\.(local|internal|localhost)\.?$/i.test(host)) {
    throw new FetchDocsError(BLOCKED)
  }

  // GitHub shows Markdown inside an app shell. The raw file is what we want.
  const blob = url.hostname === 'github.com' && url.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/)
  if (blob) return new URL(`https://raw.githubusercontent.com/${blob[1]}/${blob[2]}/${blob[3]}`)

  return url
}

type LookupCallback = (err: Error | null, address?: string | LookupAddress[], family?: number) => void

function guardedLookup(hostname: string, options: { all?: boolean }, callback: LookupCallback) {
  dnsLookup(hostname, { all: true }, (err, addresses) => {
    if (err) return callback(new FetchDocsError('That site could not be found. Check the address.'))
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new FetchDocsError(BLOCKED))
    }
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

export interface FetchedPage {
  body: string
  contentType: string
  url: string
}

type Hop = { redirect: string } | FetchedPage

function requestOnce(url: URL, signal: AbortSignal): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http
    const req = client.get(
      url,
      {
        agent: false,
        signal,
        lookup: guardedLookup as never,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; APIDocsChat/1.0)',
          accept: 'text/html,text/markdown,text/plain,application/json,application/yaml;q=0.9,*/*;q=0.5',
          'accept-encoding': 'gzip, deflate, br',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0
        const discard = (error: FetchDocsError) => {
          res.destroy()
          reject(error)
        }

        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy()
          return resolve({ redirect: res.headers.location })
        }
        if (status === 401 || status === 403) {
          return discard(new FetchDocsError('That site refused the request. Copy the page and paste the text instead.'))
        }
        if (status === 404) return discard(new FetchDocsError('That page does not exist (404).'))
        if (status !== 200) return discard(new FetchDocsError(`That site answered with an error (${status}).`))

        const contentType = res.headers['content-type'] ?? ''
        if (/^(image|audio|video|font)\/|pdf|zip|octet-stream/i.test(contentType)) {
          return discard(new FetchDocsError('That link is a file, not a page of text. Paste the text instead.'))
        }

        const encoding = res.headers['content-encoding']
        const decoder =
          encoding === 'gzip' || encoding === 'x-gzip'
            ? zlib.createGunzip()
            : encoding === 'deflate'
              ? zlib.createInflate()
              : encoding === 'br'
                ? zlib.createBrotliDecompress()
                : null
        const stream: Readable = decoder ? pipeline(res, decoder, () => {}) : res

        // Counted after decompression, so a tiny zip bomb is caught too.
        const chunks: Buffer[] = []
        let size = 0
        stream.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > MAX_BYTES) {
            res.destroy()
            stream.destroy(new FetchDocsError('That page is too large to fetch. Paste the part you need.'))
            return
          }
          chunks.push(chunk)
        })
        stream.on('end', () => {
          const buffer = Buffer.concat(chunks)
          const charset = contentType.match(/charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8'
          let body: string
          try {
            body = new TextDecoder(charset).decode(buffer)
          } catch {
            body = buffer.toString('utf8')
          }
          resolve({ body, contentType, url: url.toString() })
        })
        stream.on('error', reject)
      }
    )
    req.on('error', reject)
  })
}

export async function safeFetch(input: string): Promise<FetchedPage> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = parseDocsUrl(input)

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const result = await requestOnce(url, signal)
      if (!('redirect' in result)) return result
      url = parseDocsUrl(result.redirect, url.toString())
    }
  } catch (error) {
    if (error instanceof FetchDocsError) throw error
    if (signal.aborted) throw new FetchDocsError('That site took too long to answer. Try again, or paste the text.')
    throw new FetchDocsError('That page could not be fetched. Check the address, or paste the text instead.')
  }
  throw new FetchDocsError('That link redirects too many times.')
}
