// Cartão do vídeo lido: capa, título, metadados e lista de formatos
import { Badge } from "@/components/ui/badge"
import { formatTime } from "@/lib/format"
import { FormatRow } from "./format-row"
import type { VideoCardProps } from "./types"

export function VideoCard({ video, dl, onPick }: VideoCardProps) {
  const chips = [video.platform, video.uploader, video.duration ? formatTime(video.duration) : undefined].filter(Boolean)

  return (
    <section className="grid gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center gap-4">
        {video.thumbnail && (
          <img
            src={video.thumbnail}
            alt=""
            referrerPolicy="no-referrer"
            className="aspect-video w-32 shrink-0 rounded-lg border object-cover"
          />
        )}
        <div className="min-w-0">
          <h2 className="font-semibold leading-snug wrap-anywhere">{video.title}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <Badge key={chip} variant="outline" className="font-mono font-normal text-muted-foreground">
                {chip}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      <div className="grid gap-1.5">
        {video.choices.map((choice, i) => (
          <FormatRow
            key={choice.label}
            label={choice.label}
            kind={choice.kind}
            busy={dl?.index === i}
            disabled={dl !== null}
            pct={dl?.index === i ? dl.pct : 0}
            progressText={dl?.index === i ? dl.text : ""}
            onClick={() => onPick(i)}
          />
        ))}
      </div>
    </section>
  )
}
