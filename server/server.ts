import http from 'node:http'
import {createReadStream} from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {buildChoices, download, ensureYtDlp, findFfmpeg, probe, type DownloadChoice} from './lib/ytdlp.js'
import {detectPlatform, isProbablyUrl} from './lib/platforms.js'
import {formatBytes, formatSpeed, truncate} from './lib/format.js'

const c = (code: number) => (t: string) => `\x1b[${code}m${t}\x1b[0m`
const [dim, red, green, yellow, cyan, bold] = [c(2), c(31), c(32), c(33), c(36), c(1)]
const stamp = () => dim(new Date().toLocaleTimeString('pt-BR'))
const log = (tag: string, msg: string) => console.log(`${stamp()} ${tag} ${msg}`)

const PORT = Number(process.env.PORT) || 4747
const DIST_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const TTL_MS = 30 * 60_000

type Probed = {url: string; infoJsonPath: string; choices: DownloadChoice[]}
type Ready = {file: string; dir: string}

const probes = new Map<string, Probed>()
const ready = new Map<string, Ready>()
// same link again within the TTL: answer instantly instead of re-running yt-dlp
const probeCache = new Map<string, {payload: unknown; at: number}>()
const PROBE_CACHE_MS = 20 * 60_000

// binaries resolved once; first call may download yt-dlp
let toolsPromise: Promise<{ytdlp: string; ffmpegLocation?: string}> | undefined
const tools = () =>
  (toolsPromise ??= (async () => ({
    ytdlp: await ensureYtDlp(m => log(yellow('setup   '), m)),
    ffmpegLocation: await findFfmpeg(),
  }))().catch(err => {
    toolsPromise = undefined
    throw err
  }))

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {'content-type': 'application/json'})
  res.end(JSON.stringify(body))
}

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 10_000) throw new Error('Body too large.')
  }
  return JSON.parse(raw || '{}')
}

function expire(map: Map<string, unknown>, key: string, cleanup: () => Promise<unknown>) {
  setTimeout(() => {
    if (map.delete(key)) void cleanup()
  }, TTL_MS).unref()
}

async function handleProbe(req: http.IncomingMessage, res: http.ServerResponse) {
  const ac = new AbortController()
  res.on('close', () => !res.writableEnded && ac.abort())
  try {
    const {url} = await readJson(req)
    if (typeof url !== 'string' || !isProbablyUrl(url)) return json(res, 400, {error: 'Paste a valid http(s) link.'})
    const cached = probeCache.get(url.trim())
    if (cached && Date.now() - cached.at < PROBE_CACHE_MS) {
      log(green('probe ok'), dim('cached'))
      return json(res, 200, cached.payload)
    }
    const {ytdlp} = await tools()
    const started = Date.now()
    log(cyan('probe   '), dim(truncate(url.trim(), 70)))
    const {info, infoJsonPath} = await probe(ytdlp, url.trim(), ac.signal)
    const choices = buildChoices(info)
    log(green('probe ok'), `${bold(truncate(info.title, 50))} ${dim(`· ${choices.length} formats · ${Date.now() - started}ms`)}`)
    const id = randomUUID()
    probes.set(id, {url: url.trim(), infoJsonPath, choices})
    expire(probes, id, () => fs.rm(infoJsonPath, {force: true}))
    const payload = {
      id,
      title: info.title,
      uploader: info.uploader,
      thumbnail: info.thumbnail,
      duration: info.duration,
      platform: detectPlatform(url).label,
      choices: choices.map(({label, kind}) => ({label, kind})),
    }
    probeCache.set(url.trim(), {payload, at: Date.now()})
    json(res, 200, payload)
  } catch (err) {
    if (ac.signal.aborted) return
    const error = err instanceof Error ? err.message : String(err)
    log(red('probe err'), error)
    json(res, 500, {error})
  }
}

// SSE: progress events, then `done` with a token the browser fetches as a file
async function handleDownload(url: URL, req: http.IncomingMessage, res: http.ServerResponse) {
  const probed = probes.get(url.searchParams.get('id') ?? '')
  const choice = probed?.choices[Number(url.searchParams.get('choice'))]
  if (!probed || !choice) return json(res, 404, {error: 'Session expired. Paste the link again.'})

  res.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive'})
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)

  const ac = new AbortController()
  res.on('close', () => ac.abort())
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yoinks-web-'))
  const started = Date.now()
  // shortcut: one in-place progress line, garbled if downloads overlap; fine for single-user local use
  let lastTick = 0
  const endLine = () => lastTick && process.stdout.write('\n')
  log(cyan('yoink   '), choice.label)
  try {
    const {ytdlp, ffmpegLocation} = await tools()
    const file = await download(
      {ytdlp, ffmpegLocation, url: probed.url, infoJsonPath: probed.infoJsonPath, choice, outDir: dir},
      {
        onProgress: p => {
          send('progress', p)
          if (Date.now() - lastTick < 250) return
          lastTick = Date.now()
          const pct = p.totalBytes ? Math.round((p.downloadedBytes / p.totalBytes) * 100) : 0
          const filled = Math.round(pct / 5)
          process.stdout.write(
            `\r${stamp()} ${yellow('download')} ${'█'.repeat(filled)}${dim('░'.repeat(20 - filled))} ${String(pct).padStart(3)}% ${dim(`${formatBytes(p.downloadedBytes)} · ${formatSpeed(p.speed ?? 0)}`)}\x1b[K`,
          )
        },
        onProcessing: () => {
          send('processing', {})
          endLine()
          lastTick = 0
          log(yellow('process '), dim('merging / converting…'))
        },
      },
      ac.signal,
    )
    endLine()
    const {size} = await fs.stat(file)
    log(green('done    '), `${bold(truncate(path.basename(file), 50))} ${dim(`· ${formatBytes(size)} · ${((Date.now() - started) / 1000).toFixed(1)}s`)}`)
    const token = randomUUID()
    ready.set(token, {file, dir})
    expire(ready, token, () => fs.rm(dir, {recursive: true, force: true}))
    send('done', {token, name: path.basename(file)})
  } catch (err) {
    endLine()
    await fs.rm(dir, {recursive: true, force: true})
    if (ac.signal.aborted) log(yellow('cancel  '), dim('client left'))
    else {
      const message = err instanceof Error ? err.message : String(err)
      log(red('failed  '), message)
      send('error', {message})
    }
  }
  res.end()
}

async function handleFile(token: string, res: http.ServerResponse) {
  const item = ready.get(token)
  if (!item) return json(res, 404, {error: 'File expired. Yoink again.'})
  ready.delete(token)
  log(green('serve   '), dim(path.basename(item.file)))
  const name = path.basename(item.file)
  const {size} = await fs.stat(item.file)
  res.writeHead(200, {
    'content-type': 'application/octet-stream',
    'content-length': size,
    'content-disposition': `attachment; filename="download${path.extname(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`,
  })
  const stream = createReadStream(item.file)
  stream.pipe(res)
  res.on('close', () => {
    stream.destroy()
    void fs.rm(item.dir, {recursive: true, force: true})
  })
}

async function handleStatic(pathname: string, res: http.ServerResponse) {
  // resolve dentro de dist/ e recusa qualquer caminho que escape dela
  const file = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname)
  if (!file.startsWith(DIST_DIR + path.sep)) return json(res, 404, {error: 'Not found.'})
  try {
    const body = await fs.readFile(file)
    res.writeHead(200, {'content-type': MIME[path.extname(file)] ?? 'application/octet-stream'})
    res.end(body)
  } catch {
    json(res, 404, {error: 'Not found. Run `bun run build` first.'})
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const route =
    req.method === 'POST' && url.pathname === '/api/probe'
      ? handleProbe(req, res)
      : req.method === 'GET' && url.pathname === '/api/download'
        ? handleDownload(url, req, res)
        : req.method === 'GET' && url.pathname.startsWith('/api/file/')
          ? handleFile(url.pathname.slice('/api/file/'.length), res)
          : req.method === 'GET'
            ? handleStatic(url.pathname, res)
            : json(res, 405, {error: 'Method not allowed.'})
  Promise.resolve(route).catch(err => {
    if (!res.headersSent) json(res, 500, {error: String(err)})
    else res.end()
  })
})

// loopback only: this server runs yt-dlp for whoever can reach it
server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  ${bold('yoinks')} ${dim('web')}\n  ${dim('➜')} ${cyan(`http://localhost:${PORT}`)}\n`)
})
