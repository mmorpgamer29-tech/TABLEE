import { defineConfig, type Plugin } from 'vite'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'

/** Rend le build ouvrable par double-clic (file://) : script classique au lieu d'un module, sans attribut crossorigin. */
const fileProtocolFriendly = (): Plugin => ({
  name: 'file-protocol-friendly',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: (html) => html.replace('<script type="module" crossorigin', '<script defer').replace('rel="stylesheet" crossorigin', 'rel="stylesheet"')
})

/** Après le build : injecte dans dist/sw.js la liste de tous les fichiers à pré-mettre en cache et un numéro de version. */
const precacheManifest = (): Plugin => {
  let outDir = 'dist'
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
  return {
    name: 'precache-manifest',
    apply: 'build',
    configResolved: (c) => { outDir = c.build.outDir },
    closeBundle() {
      const files = walk(outDir).map((f) => relative(outDir, f).split('\\').join('/')).filter((f) => f !== 'sw.js' && f !== '.nojekyll')
      const hash = createHash('sha1')
      files.sort().forEach((f) => hash.update(f).update(readFileSync(join(outDir, f))))
      const list = ['./', ...files.map((f) => './' + f)].join('|')
      const sw = join(outDir, 'sw.js')
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__PRECACHE__', list).replace('__VERSION__', hash.digest('hex').slice(0, 10)))
    }
  }
}

// base './' : fonctionne sur GitHub Pages quel que soit le nom du dépôt
export default defineConfig({
  base: './',
  plugins: [react(), fileProtocolFriendly(), precacheManifest()],
  build: { rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } } }
})
