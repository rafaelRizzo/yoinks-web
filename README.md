# yoinks-web

Web UI for [yoinks](https://github.com/pablostanley/yoinks) (MIT, by Pablo Stanley). Same yt-dlp engine, browser instead of terminal.

```sh
npm install
npm start          # http://localhost:3000  (PORT=4000 npm start to change)
```

Paste a link, pick a resolution (or mp3), the browser downloads the file.

- Needs Node 18+. yt-dlp is fetched to `~/.yoinks/bin` on first use (or uses yours). ffmpeg from PATH, `ffmpeg-static` as fallback.
- Server binds to `127.0.0.1` only. Do not expose it publicly: it runs yt-dlp for any caller.
- Files are staged in the OS temp dir and deleted after the browser fetches them (or after 30 min).
- `src/lib/{ytdlp,format,platforms}.ts` are copied from upstream.
