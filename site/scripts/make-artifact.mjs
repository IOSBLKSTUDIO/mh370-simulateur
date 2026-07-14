// Transforme le build single-file Vite (dist/index.html) en fragment publiable
// comme Artifact : sans doctype/html/head/body, en conservant <title>, <style>
// et le <script type="module"> inline.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(resolve(root, 'dist/index.html'), 'utf8')

const grab = (re) => {
  const m = html.match(re)
  return m ? m[0] : ''
}

const title = grab(/<title>[\s\S]*?<\/title>/i)
const styles = [...html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi)].map(m => m[0]).join('\n')
const scripts = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(m => m[0]).join('\n')
const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
let body = bodyMatch ? bodyMatch[1] : '<div id="root"></div>'
// retirer les scripts déjà capturés du corps pour éviter les doublons
body = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').trim()

const out = `${title}\n${styles}\n${body}\n${scripts}\n`
const dest = resolve(root, 'dist/artifact.html')
writeFileSync(dest, out)
console.log(`artifact fragment: ${dest} (${(out.length / 1024).toFixed(0)} kB)`)
