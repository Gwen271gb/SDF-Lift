/**
 * Classic interface: the app's original design, frozen in frontend/classic.
 * Built into public/classic so the Material app serves it at /classic/
 * (same origin, so both interfaces share the same localStorage data).
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { appVersionDefine } from '../scripts/appVersion'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  root: here('.'),
  base: '/classic/',
  define: appVersionDefine(),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': here('./src') },
  },
  build: {
    outDir: here('../public/classic'),
    emptyOutDir: true,
  },
})
