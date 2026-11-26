// Logs coloridos no console do navegador, uma cor por etiqueta

const colors = { yoinks: "#c6f432", probe: "#5ec8ff", yoink: "#ffd23f", done: "#4ade80", error: "#ff7b72" }

export const log = (tag: keyof typeof colors, ...message: unknown[]) =>
  console.log(`%c ${tag} `, `background:${colors[tag]};color:#111;font-weight:700;border-radius:3px`, ...message)
