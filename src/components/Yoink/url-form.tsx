// Campo de link com botão de yoink; colar um link envia direto
import { SparklesIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { UrlFormProps } from "./types"

export function UrlForm({ onSubmit }: UrlFormProps) {
  const [url, setUrl] = useState("")

  return (
    <form
      className="flex gap-2 rounded-2xl border bg-card p-1.5 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15"
      onSubmit={(e) => {
        e.preventDefault()
        if (url.trim()) {
          onSubmit(url.trim())
          setUrl("")
        }
      }}
    >
      <Input
        autoFocus
        required
        type="url"
        value={url}
        aria-label="Link do vídeo"
        placeholder="cole um link e aperte enter"
        autoComplete="off"
        className="h-11 min-w-0 border-0 bg-transparent px-3 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
        onChange={(e) => setUrl(e.target.value)}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text").trim()
          if (/^https?:\/\//.test(pasted)) {
            e.preventDefault()
            onSubmit(pasted)
          }
        }}
      />
      <Button type="submit" size="lg" className="h-11 px-3 font-bold sm:px-5">
        <SparklesIcon />
        yoink
      </Button>
    </form>
  )
}
