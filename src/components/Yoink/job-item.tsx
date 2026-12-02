// Item da fila: lê o link, mostra formatos para escolher e vira barra de progresso quando entra na fila
import { XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatTime } from "@/lib/format"
import { FormatRow } from "./format-row"
import type { JobItemProps } from "./types"

const statusText = { queued: "na fila…", done: "pronto", error: "" } as const

export function JobItem({ job, onPick, onRemove }: JobItemProps) {
  const { video, status } = job

  if (!video) {
    return (
      <div className="flex min-w-0 items-center gap-3 rounded-lg border p-3 text-sm animate-in fade-in">
        {status === "probing" && <Skeleton className="aspect-video w-16 shrink-0 rounded" />}
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{status === "error" ? job.error : job.url}</span>
        {status === "probing" && <span className="shrink-0 text-xs text-muted-foreground">lendo…</span>}
        {status === "error" && (
          <Button size="icon-sm" variant="ghost" aria-label="Remover" onClick={onRemove}>
            <XIcon />
          </Button>
        )}
      </div>
    )
  }

  const chips = [video.platform, video.uploader, video.duration ? formatTime(video.duration) : undefined].filter(Boolean)
  const picking = status === "pick"
  const rows = picking ? video.choices.map((c, i) => ({ c, i })) : [{ c: video.choices[job.index!], i: job.index! }]

  return (
    <section className="grid gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center gap-3 sm:gap-4">
        {video.thumbnail && (
          <img
            src={video.thumbnail}
            alt=""
            referrerPolicy="no-referrer"
            className="aspect-video w-24 shrink-0 rounded-lg sm:w-32 border object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-snug wrap-anywhere">{video.title}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <Badge key={chip} variant="outline" className="font-mono font-normal text-muted-foreground">
                {chip}
              </Badge>
            ))}
          </div>
        </div>
        {status !== "downloading" && (
          <Button size="icon-sm" variant="ghost" aria-label="Remover" onClick={onRemove}>
            <XIcon />
          </Button>
        )}
      </div>
      <div className="grid gap-1.5">
        {rows.map(({ c, i }) => (
          <FormatRow
            key={c.label}
            label={c.label}
            kind={c.kind}
            busy={!picking}
            disabled={!picking}
            pct={job.dl?.pct ?? (status === "done" ? 100 : 0)}
            progressText={job.dl?.text ?? statusText[status as keyof typeof statusText] ?? ""}
            onClick={() => onPick(i)}
          />
        ))}
      </div>
    </section>
  )
}
