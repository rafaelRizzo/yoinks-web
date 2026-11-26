// Fluxo completo: ler o link (probe), escolher formato e baixar com progresso via SSE
import { useMutation } from "@tanstack/react-query"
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
export type DownloadState = { index: number; pct: number; text: string }

type Progress = { downloadedBytes: number; totalBytes?: number; speed?: number; eta?: number; part: number; totalParts: number }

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
  const [dl, setDl] = useState<DownloadState | null>(null)
  const source = useRef<EventSource | null>(null)

  useEffect(() => () => source.current?.close(), [])

  const probeMutation = useMutation({
    mutationFn: probeRequest,
    onMutate: () => {
      source.current?.close()
      setDl(null)
    },
    onSuccess: (data) => log("probe", `${data.title} (${data.choices.length} formatos)`, data),
    onError: (err: Error) => {
      log("error", err.message)
      toast.error(err.message)
    },
  })

  const start = (index: number) => {
    const video = probeMutation.data
    if (!video) return
    source.current?.close()
    const startedAt = performance.now()
    setDl({ index, pct: 0, text: "iniciando…" })
    log("yoink", video.choices[index].label)
    const es = new EventSource(`/api/download?id=${video.id}&choice=${index}`)
    source.current = es

    es.addEventListener("progress", (e) => {
      const p: Progress = JSON.parse(e.data)
      const part = p.totalParts > 1 ? `${p.part + 1}/${p.totalParts} · ` : ""
      const size = p.totalBytes ? `${formatBytes(p.downloadedBytes)} / ${formatBytes(p.totalBytes)}` : formatBytes(p.downloadedBytes)
      const speed = p.speed ? ` · ${formatBytes(p.speed)}/s` : ""
      const eta = p.eta ? ` · ${formatTime(p.eta)}` : ""
      setDl({ index, pct: p.totalBytes ? (p.downloadedBytes / p.totalBytes) * 100 : 0, text: `${part}${size}${speed}${eta}` })
    })
    es.addEventListener("processing", () => setDl({ index, pct: 100, text: "processando…" }))
    es.addEventListener("done", (e) => {
      es.close()
      const { token, name } = JSON.parse(e.data)
      log("done", `${name} em ${((performance.now() - startedAt) / 1000).toFixed(1)}s`)
      toast.success("Pronto! Arquivo enviado para seus downloads.")
      setDl(null)
      location.href = `/api/file/${token}`
    })
    // evento `error` nomeado traz dados; conexão caída não traz
    es.addEventListener("error", (e) => {
      es.close()
      const message = (e as MessageEvent).data ? JSON.parse((e as MessageEvent).data).message : "Conexão perdida."
      log("error", message)
      toast.error(message)
      setDl(null)
    })
  }

  return { video: probeMutation.data, probing: probeMutation.isPending, probe: probeMutation.mutate, dl, start }
}
