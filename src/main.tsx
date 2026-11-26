// Entrada da SPA: providers do React Query e do toast
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "@/App"
import { Toaster } from "@/components/ui/sonner"
import { log } from "@/lib/log"
import "@/index.css"

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

log("yoinks", "pronto. cole um link.")

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster theme="dark" />
    </QueryClientProvider>
  </StrictMode>,
)
