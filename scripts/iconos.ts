// Genera los iconos de la app a partir de Fonen. Uso: node scripts/iconos.ts
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const fonen = readFileSync('public/iconos/fonen.svg', 'utf8').replace(/<ellipse[^>]*opacity="\.4"\/>/, '')
const navegador = await chromium.launch()
for (const [archivo, lado, escala, radio] of [
  ['icono-180', 180, .74, 0], ['icono-192', 192, .78, .22], ['icono-512', 512, .78, .22], ['icono-adaptable-512', 512, .6, 0],
] as const) {
  const p = await navegador.newPage({ viewport: { width: lado, height: lado } })
  await p.setContent(`<style>body{margin:0;background:transparent}div{width:${lado}px;height:${lado}px;display:grid;place-items:center;border-radius:${radio * 100}%;background:radial-gradient(120% 90% at 12% 0%,#1A7D72 0%,#0F5D56 45%,#0A4540 100%)}svg{height:${escala * 100}%;width:auto}</style><div>${fonen}</div>`)
  await p.screenshot({ path: `public/iconos/${archivo}.png`, omitBackground: true })
  await p.close()
}
await navegador.close()
