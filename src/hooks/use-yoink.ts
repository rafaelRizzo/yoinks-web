// Fila de yoinks: cada link vira um job (ler, escolher formato, baixar em série com progresso via SSE)
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { formatBytes, formatTime } from "@/lib/format"
import { log } from "@/lib/log"

export type Choice = { label: string; kind: "video" | "audio" }
export type Probed = {
  id: string
  title: string
  uploader?: string
  duration?: number
  thumbnail?: string
  platform: string
  choices: Choice[]
}
export type DownloadState = { pct: number; text: string }
export type Job = {
  key: string
  url: string
  status: "probing" | "pick" | "queued" | "downloading" | "done" | "error"
  video?: Probed
  index?: number
  dl?: DownloadState
  error?: string
  doneAt?: number
}
type Prefs = { auto: boolean; pref: string | null }
type Progress = { downloadedBytes: number; totalBytes?: number; speed?: number; eta?: number; part: number; totalParts: number }

const PREFS_KEY = "yoinks:prefs"
const HISTORY_KEY = "yoinks:history"
const HISTORY_MAX = 50
const HISTORY_TTL = 7 * 24 * 3600_000

// histórico = jobs concluídos; limpa o que passou de 7 dias e mantém só os 50 mais recentes
const loadHistory = (): Job[] => {
  try {
    const list: Job[] = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]")
    return list.filter((j) => j.doneAt && Date.now() - j.doneAt < HISTORY_TTL).slice(0, HISTORY_MAX)
  } catch {
    return []
  }
}

const loadPrefs = (): Prefs => {
  try {
    return { auto: true, pref: null, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") }
  } catch {
    return { auto: true, pref: null }
  }
}

// formatos fixos do seletor; se o vídeo não tem a resolução, usa a mais próxima que couber
export const PREF_OPTIONS = ["audio", "2160p", "1440p", "1080p", "720p", "480p", "360p"]

// preferência = "audio" ou a resolução ("1080p"), pois o label completo muda a cada vídeo
export const prefOf = (c: Choice) => (c.kind === "audio" ? "audio" : c.label.split(" · ")[0])

// resolução preferida ou a maior que cabe nela; senão a menor disponível
const matchChoice = (choices: Choice[], pref: string | null) => {
  if (!pref) return -1
  if (pref === "audio") return choices.findIndex((c) => c.kind === "audio")
  const target = parseInt(pref) || Infinity
  const videos = choices
    .flatMap((c, i) => (c.kind === "video" ? [{ i, h: parseInt(c.label) || 0 }] : []))
    .sort((a, b) => b.h - a.h)
  return (videos.find((v) => v.h <= target) ?? videos.at(-1))?.i ?? -1
}

const probeRequest = async (url: string): Promise<Probed> => {
  const res = await fetch("/api/probe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

export function useYoink() {
  const [jobs, setJobs] = useState<Job[]>(loadHistory)
  const [prefs, setPrefs] = useState(loadPrefs)
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const busy = useRef(false)

  const patch = (key: string, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.key === key ? { ...j, ...p } : j)))
  const savePrefs = (next: Prefs) => {
    setPrefs(next)
    localStorage.setItem(PREFS_KEY, JSON.stringify(next))
  }

  const add = (url: string) => {
    const key = crypto.randomUUID()
    setJobs((js) => [{ key, url, status: "probing" }, ...js])
    probeRequest(url)
      .then((video) => {
        log("probe", `${video.title} (${video.choices.length} formatos)`, video)
        const index = prefsRef.current.auto ? matchChoice(video.choices, prefsRef.current.pref) : -1
        patch(key, index >= 0 ? { video, index, status: "queued" } : { video, status: "pick" })
      })
      .catch((err: Error) => {
        log("error", err.message)
        toast.error(err.message)
        patch(key, { status: "error", error: err.message })
      })
  }

  const choose = (job: Job, index: number) => {
    savePrefs({ ...prefs, pref: prefOf(job.video!.choices[index]) })
    patch(job.key, { index, status: "queued" })
  }

  const clearDone = () => setJobs((js) => js.filter((j) => j.status !== "done"))

  const remove = (key: string) => setJobs((js) => js.filter((j) => j.key !== key))

  useEffect(() => {
    const history = jobs
      .filter((j) => j.status === "done" && j.video && j.index !== undefined)
      .slice(0, HISTORY_MAX)
      .map((j) => ({ ...j, video: { ...j.video!, choices: [j.video!.choices[j.index!]] }, index: 0 }))
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  }, [jobs])

  // um download por vez (o mais antigo da fila primeiro): ao liberar, o próximo da fila começa
  useEffect(() => {
    if (busy.current) return
    const job = jobs.findLast((j) => j.status === "queued")
    if (!job?.video || job.index === undefined) return
    busy.current = true
    const { key, video, index } = job
    const startedAt = performance.now()
    const finish = (p: Partial<Job>) => {
      es.close()
      busy.current = false
      patch(key, { dl: undefined, ...p })
    }
    patch(key, { status: "downloading", dl: { pct: 0, text: "iniciando…" } })
    log("yoink", video.choices[index].label)
    const es = new EventSource(`/api/download?id=${video.id}&choice=${index}`)

    es.addEventListener("progress", (e) => {
      const p: Progress = JSON.parse(e.data)
      const part = p.totalParts > 1 ? `${p.part + 1}/${p.totalParts} · ` : ""
      const size = p.totalBytes ? `${formatBytes(p.downloadedBytes)} / ${formatBytes(p.totalBytes)}` : formatBytes(p.downloadedBytes)
      const speed = p.speed ? ` · ${formatBytes(p.speed)}/s` : ""
      const eta = p.eta ? ` · ${formatTime(p.eta)}` : ""
      patch(key, { dl: { pct: p.totalBytes ? (p.downloadedBytes / p.totalBytes) * 100 : 0, text: `${part}${size}${speed}${eta}` } })
    })
    es.addEventListener("processing", () => patch(key, { dl: { pct: 100, text: "processando…" } }))
    es.addEventListener("done", (e) => {
      const { token, name } = JSON.parse(e.data)
      log("done", `${name} em ${((performance.now() - startedAt) / 1000).toFixed(1)}s`)
      toast.success("Pronto! Arquivo enviado para seus downloads.")
      finish({ status: "done", doneAt: Date.now() })
      location.href = `/api/file/${token}`
    })
    // evento `error` nomeado traz dados; conexão caída não traz
    es.addEventListener("error", (e) => {
      const message = (e as MessageEvent).data ? JSON.parse((e as MessageEvent).data).message : "Conexão perdida."
      log("error", message)
      toast.error(message)
      finish({ status: "error", error: message })
    })
  }, [jobs])

  return {
    jobs,
    prefs,
    add,
    choose,
    remove,
    clearDone,
    setPref: (pref: string) => savePrefs({ ...prefs, pref }),
    setAuto: (auto: boolean) => savePrefs({ ...prefs, auto }),
  }
}
