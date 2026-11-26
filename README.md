# yoinks-web

<p align="center">
  <img src="assets/screenshot.png" width="800" alt="yoinks-web: cole um link, escolha a resolução ou mp3 e baixe">
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-c6f432?style=flat-square&labelColor=0a0c0f"></a>
  <img alt="Bun" src="https://img.shields.io/badge/Bun-1.x-fbf0df?style=flat-square&logo=bun&logoColor=white&labelColor=0a0c0f">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white&labelColor=0a0c0f">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646cff?style=flat-square&logo=vite&logoColor=white&labelColor=0a0c0f">
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0a0c0f">
  <img alt="shadcn/ui" src="https://img.shields.io/badge/shadcn%2Fui-000000?style=flat-square&logo=shadcnui&logoColor=white&labelColor=0a0c0f">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white&labelColor=0a0c0f">
  <img alt="Powered by yt-dlp" src="https://img.shields.io/badge/powered%20by-yt--dlp-ff0000?style=flat-square&labelColor=0a0c0f">
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-4ade80?style=flat-square&labelColor=0a0c0f">
</p>

Web UI para o [yoinks](https://github.com/pablostanley/yoinks) (MIT, de Pablo Stanley). Mesmo motor yt-dlp, navegador no lugar do terminal.

Cole um link, escolha a resolução (ou mp3) e o navegador baixa o arquivo. YouTube, X, Instagram, Threads, TikTok, Reddit, Vimeo e mais de 1.800 sites.

**Stack:** Vite + React 19 + Tailwind v4 + shadcn/ui (Base UI) + TanStack Query. Servidor em Bun + `node:http`, que roda o yt-dlp.

## Uso

```sh
git clone <este-repo> && cd yoinks-web
bun install
bun start          # build + serve em http://localhost:4747  (PORT=5000 bun start para mudar)
bun run dev        # Vite em http://localhost:5173 com HMR + servidor em :4747
bun run typecheck
```

Requisitos: [Bun](https://bun.sh). ffmpeg no PATH ajuda (junta vídeo e áudio, extrai mp3); sem ele usa o `ffmpeg-static`.

## Como funciona

- O yt-dlp é baixado para `~/.yoinks/bin` no primeiro uso, ou usa o seu se já estiver no PATH. Com Python 3.10+ usa o zipapp (abre em ~1s); sem Python, o binário standalone (~4s para abrir).
- O mp4 sai em H.264 + AAC, que toca no QuickTime e no Edge (AV1/VP9 dentro de mp4 dá áudio sem imagem).
- Arquivos ficam na pasta temporária e são apagados depois que o navegador baixa (ou em 30 min). Links repetidos respondem do cache por 20 min.
- Logs coloridos no terminal do servidor e no console do navegador.
- `server/lib/{ytdlp,format,platforms}.ts` vêm do repo original, com ajustes.

## Segurança

O servidor escuta só em `127.0.0.1`. **Não exponha na internet**: ele roda o yt-dlp para quem chamar. Para hospedar, ponha autenticação e limite de uso na frente.

## Aviso legal

Baixe apenas conteúdo que você tem direito de baixar: o seu, domínio público, licenças livres ou o que o site e a lei do seu país permitem. Baixar vídeo pode violar os termos de uso de uma plataforma ou direitos autorais. O uso é por sua conta e risco; os autores não se responsabilizam por isso.

## Licença

[MIT](LICENSE): uso livre, comercial ou não, com modificação e redistribuição, desde que mantenha o aviso de copyright (inclusive o de Pablo Stanley, autor do yoinks original). Sem garantia.
