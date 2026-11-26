// Props dos componentes da tela do yoinks
import type { DownloadState, Probed } from "@/hooks/use-yoink"

export type UrlFormProps = { loading: boolean; onSubmit: (url: string) => void }

export type VideoCardProps = { video: Probed; dl: DownloadState | null; onPick: (index: number) => void }

export type FormatRowProps = {
  label: string
  kind: "video" | "audio"
  busy: boolean
  disabled: boolean
  pct: number
  progressText: string
  onClick: () => void
}
