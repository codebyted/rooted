import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { serviceWorker } from "./sw-plugin";

// The offline app reuses Rooted's components and helpers from the project root. Imports
// that only make sense on the server are pointed at offline versions with the same
// exports: server actions write to on-device storage instead of Supabase, and the
// Next.js modules become a small client-side router.
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here("."),
  base: "/",
  publicDir: here("public"),
  plugins: [react(), tailwindcss(), serviceWorker(here("service-worker.js"))],
  resolve: {
    alias: [
      { find: /^@\/app\/actions\/(.*)$/, replacement: here("src/actions/$1.ts") },
      { find: /^@\/lib\/env$/, replacement: here("src/shims/env.ts") },
      { find: /^@\/lib\/supabase\/client$/, replacement: here("src/shims/empty.ts") },
      { find: /^next\/link$/, replacement: here("src/shims/link.tsx") },
      { find: /^next\/navigation$/, replacement: here("src/shims/navigation.ts") },
      { find: /^server-only$/, replacement: here("src/shims/empty.ts") },
      { find: /^@offline\/(.*)$/, replacement: here("src/$1") },
      { find: /^@\/(.*)$/, replacement: here("../$1") },
    ],
  },
  build: {
    outDir: here("dist"),
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 1500,
  },
  server: { port: 5173, strictPort: true },
});
