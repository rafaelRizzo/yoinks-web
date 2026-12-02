// Props dos componentes da tela do yoinks
import type { Job } from "@/hooks/use-yoink"

export type UrlFormProps = { onSubmit: (url: string) => void }

export type JobItemProps = { job: Job; onPick: (index: number) => void; onRemove: () => void }

export type FormatRowProps = {
  label: string
  kind: "video" | "audio"
  busy: boolean
  disabled: boolean
  pct: number
  progressText: string
  onClick: () => void
}
