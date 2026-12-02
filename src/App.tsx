// Tela única do yoinks: logo, campo de link e resultado
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { UrlForm } from "@/components/Yoink/url-form"
import { JobItem } from "@/components/Yoink/job-item"
import { PREF_OPTIONS, useYoink } from "@/hooks/use-yoink"

const PAGE_SIZE = 3
const sites = ["youtube", "x / twitter", "instagram", "tiktok", "threads", "reddit", "vimeo", "+1.800 sites"]

export function App() {
  const { jobs, prefs, add, choose, remove, clearDone, setAuto, setPref } = useYoink()
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const done = jobs.filter((j) => j.status === "done").length
  const failed = jobs.filter((j) => j.status === "error").length

  return (
    <div className="min-h-svh bg-[radial-gradient(60%_40%_at_50%_0%,oklch(0.93_0.21_123/0.09),transparent_70%)] px-4 py-8 font-mono sm:py-12">
      <main className="mx-auto grid w-full max-w-xl gap-7">
        <header className="grid justify-items-start gap-2.5">
          <img src="/logo-dark.svg" alt="yoinks" className="w-40 sm:w-48" />
          <p className="text-sm text-muted-foreground">yoinke qualquer vídeo. cole. yoink. pronto.</p>
        </header>

        <div className="grid gap-3">
          <UrlForm onSubmit={add} />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={prefs.auto} onCheckedChange={setAuto} />
            download automático
          </label>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 text-muted-foreground">formato:</span>
            {PREF_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={prefs.pref === opt}
                onClick={() => setPref(opt)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 transition-colors",
                  prefs.pref === opt ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt === "audio" ? "mp3" : opt}
              </button>
            ))}
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {sites.map((site) => (
              <li key={site} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                {site}
              </li>
            ))}
          </ul>
        </div>

        {jobs.length > 0 && (
          <div className="grid gap-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {jobs.length} no total · {done} prontos{failed > 0 && ` · ${failed} com erro`}
                {done > 0 && (
                  <button type="button" className="ml-2 underline hover:text-foreground" onClick={clearDone}>
                    limpar histórico
                  </button>
                )}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label="Página anterior" disabled={current === 0} onClick={() => setPage(current - 1)}>
                    <ChevronLeftIcon />
                  </Button>
                  <span>
                    página {current + 1}/{pages}
                  </span>
                  <Button size="icon-sm" variant="ghost" aria-label="Próxima página" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
                    <ChevronRightIcon />
                  </Button>
                </div>
              )}
            </div>
            {jobs.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE).map((job) => (
              <JobItem key={job.key} job={job} onPick={(i) => choose(job, i)} onRemove={() => remove(job.key)} />
            ))}
          </div>
        )}

        <footer className="text-xs text-muted-foreground">
          motor: <a className="underline" href="https://github.com/pablostanley/yoinks">yoinks</a> + yt-dlp · roda na sua máquina
        </footer>
      </main>
    </div>
  )
}
