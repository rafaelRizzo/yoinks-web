// Linha de formato: resolução, extensão e tamanho; vira barra de progresso ao baixar
import { DownloadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { FormatRowProps } from "./types"

export function FormatRow({ label, kind, busy, disabled, pct, progressText, onClick }: FormatRowProps) {
  const [resolution, format, size = ""] = label.split(" · ")

  return (
    <Button
      variant="outline"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-12 min-w-0 justify-start gap-3 overflow-hidden px-3 sm:gap-4 sm:px-4 disabled:opacity-100",
        busy && "border-primary",
        disabled && !busy && "opacity-45",
        kind === "audio" && "mt-2",
      )}
    >
      {busy && <span className="absolute inset-y-0 left-0 bg-primary/20 transition-[width] duration-300" style={{ width: `${pct}%` }} />}
      <span className="relative w-14 text-left font-mono font-bold">{kind === "audio" ? "áudio" : resolution}</span>
      <span className="relative font-mono text-xs text-muted-foreground">{kind === "audio" ? "mp3" : format}</span>
      <span className="relative ml-auto min-w-0 truncate font-mono text-xs text-muted-foreground">
        {busy ? progressText : size.replace("~", "")}
      </span>
      <DownloadIcon className={cn("relative opacity-50", busy && "opacity-0")} />
    </Button>
  )
}
