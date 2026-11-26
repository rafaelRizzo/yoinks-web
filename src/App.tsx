// Tela única do yoinks: logo, campo de link e resultado
import { Skeleton } from "@/components/ui/skeleton"
import { UrlForm } from "@/components/Yoink/url-form"
import { VideoCard } from "@/components/Yoink/video-card"
import { useYoink } from "@/hooks/use-yoink"

const sites = ["youtube", "x / twitter", "instagram", "tiktok", "threads", "reddit", "vimeo", "+1.800 sites"]

export function App() {
  const { video, probing, probe, dl, start } = useYoink()

  return (
    <div className="min-h-svh bg-[radial-gradient(60%_40%_at_50%_0%,oklch(0.93_0.21_123/0.09),transparent_70%)] px-4 py-12 font-mono">
      <main className="mx-auto grid w-full max-w-xl gap-7">
        <header className="grid justify-items-start gap-2.5">
          <img src="/logo-dark.svg" alt="yoinks" className="w-48" />
          <p className="text-sm text-muted-foreground">yoinke qualquer vídeo. cole. yoink. pronto.</p>
        </header>

        <div className="grid gap-3">
          <UrlForm loading={probing} onSubmit={probe} />
          <ul className="flex flex-wrap gap-1.5">
            {sites.map((site) => (
              <li key={site} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                {site}
              </li>
            ))}
          </ul>
        </div>

        {probing && (
          <div className="grid gap-3">
            <div className="flex gap-4">
              <Skeleton className="aspect-video w-32 rounded-lg" />
              <Skeleton className="h-16 flex-1" />
            </div>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}
        {!probing && video && <VideoCard video={video} dl={dl} onPick={start} />}

        <footer className="text-xs text-muted-foreground">
          motor: <a className="underline" href="https://github.com/pablostanley/yoinks">yoinks</a> + yt-dlp · roda na sua máquina
        </footer>
      </main>
    </div>
  )
}
