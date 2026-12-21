import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
const mime = {
  '.jpg': 'image/jpeg',
  '.vtt': 'text/vtt',
  '.webmanifest': 'application/manifest+json',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.csv': 'text/csv',
}
export function start(port = 0) {
  const s = createServer(async (req, res) => {
    try {
      const rel =
        decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html'
      const f = resolve(rel.endsWith('/') ? rel + 'index.html' : rel)
      if (
        !f.startsWith(process.cwd() + sep) ||
        rel.split('/').some((p) => p.startsWith('.') || p === 'node_modules')
      )
        throw Error()
      const d = await readFile(f)
      res.writeHead(200, { 'Content-Type': mime[extname(f)] || 'text/plain; charset=utf-8' })
      res.end(d)
    } catch {
      res.writeHead(404).end()
    }
  })
  return new Promise((ok) =>
    s.listen(port, '127.0.0.1', () =>
      ok({ url: 'http://127.0.0.1:' + s.address().port + '/', close: () => s.close() }),
    ),
  )
}
export async function browser() {
  return chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
  })
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await start(8731)).url)
