# yoinks-web

Web UI for [yoinks](https://github.com/pablostanley/yoinks) (MIT, by Pablo Stanley). Same yt-dlp engine, browser instead of terminal.

Stack: Vite + React 19 + Tailwind v4 + shadcn/ui (Base UI) + TanStack Query. Server: Bun + `node:http`.

```sh
bun install
bun start          # build + serve em http://localhost:4747  (PORT=5000 bun start para mudar)
bun run dev        # Vite em http://localhost:5173 com HMR + servidor em :4747
```

- yt-dlp é baixado para `~/.yoinks/bin` no primeiro uso (ou usa o seu). ffmpeg do PATH, `ffmpeg-static` como fallback.
- O servidor escuta só em `127.0.0.1`. Não exponha na internet: ele roda yt-dlp para qualquer chamada.
- Arquivos ficam na pasta temporária e são apagados depois que o navegador baixa (ou em 30 min).
- `server/lib/{ytdlp,format,platforms}.ts` vêm do repo original (com ajustes: H.264 no mp4 e estimativa de tamanho).
