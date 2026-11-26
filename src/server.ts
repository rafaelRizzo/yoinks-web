import http from 'node:http'
import {createReadStream} from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {buildChoices, download, ensureYtDlp, findFfmpeg, probe, type DownloadChoice} from './lib/ytdlp.js'
import {detectPlatform, isProbablyUrl} from './lib/platforms.js'

const PORT = Number(process.env.PORT) || 3000
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const TTL_MS = 30 * 60_000

type Probed = {url: string; infoJsonPath: string; choices: DownloadChoice[]}
type Ready = {file: string; dir: string}

const probes = new Map<string, Probed>()
const ready = new Map<string, Ready>()

// binaries resolved once; first call may download yt-dlp
let toolsPromise: Promise<{ytdlp: string; ffmpegLocation?: string}> | undefined
const tools = () =>
  (toolsPromise ??= (async () => ({
    ytdlp: await ensureYtDlp(m => console.log(m)),
    ffmpegLocation: await findFfmpeg(),
  }))().catch(err => {
    toolsPromise = undefined
    throw err
  }))

const MIME: Record<string, string> = {'.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml'}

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
    const {ytdlp} = await tools()
    const {info, infoJsonPath} = await probe(ytdlp, url.trim(), ac.signal)
    const choices = buildChoices(info)
    const id = randomUUID()
    probes.set(id, {url: url.trim(), infoJsonPath, choices})
    expire(probes, id, () => fs.rm(infoJsonPath, {force: true}))
    json(res, 200, {
      id,
      title: info.title,
      uploader: info.uploader,
      duration: info.duration,
      platform: detectPlatform(url).label,
      choices: choices.map(({label, kind}) => ({label, kind})),
    })
  } catch (err) {
    if (!ac.signal.aborted) json(res, 500, {error: err instanceof Error ? err.message : String(err)})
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
  try {
    const {ytdlp, ffmpegLocation} = await tools()
    const file = await download(
      {ytdlp, ffmpegLocation, url: probed.url, infoJsonPath: probed.infoJsonPath, choice, outDir: dir},
      {onProgress: p => send('progress', p), onProcessing: () => send('processing', {})},
      ac.signal,
    )
    const token = randomUUID()
    ready.set(token, {file, dir})
    expire(ready, token, () => fs.rm(dir, {recursive: true, force: true}))
    send('done', {token, name: path.basename(file)})
  } catch (err) {
    await fs.rm(dir, {recursive: true, force: true})
    if (!ac.signal.aborted) send('error', {message: err instanceof Error ? err.message : String(err)})
  }
  res.end()
}

async function handleFile(token: string, res: http.ServerResponse) {
  const item = ready.get(token)
  if (!item) return json(res, 404, {error: 'File expired. Yoink again.'})
  ready.delete(token)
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
  // basename blocks path traversal
  const name = pathname === '/' ? 'index.html' : path.basename(pathname)
  try {
    const body = await fs.readFile(path.join(PUBLIC_DIR, name))
    res.writeHead(200, {'content-type': MIME[path.extname(name)] ?? 'application/octet-stream'})
    res.end(body)
  } catch {
    json(res, 404, {error: 'Not found.'})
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
server.listen(PORT, '127.0.0.1', () => console.log(`yoinks web: http://localhost:${PORT}`))
