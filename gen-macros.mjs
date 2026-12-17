/**
 * Turn each macros/<name>.js script into a Macro source doc in src/macros.
 * Edit the .js file, then run: node gen-macros.mjs && node build.mjs
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const scriptDir = join(root, 'macros')
const srcDir = join(root, 'src', 'macros')

// Name and icon for each macro script
const MACROS = {
  'mass-xp': { name: 'Mass XP', img: 'icons/svg/paralysis.svg' }
}

const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function detId (seed) {
  const hash = createHash('sha256').update(seed).digest()
  let id = ''
  for (let i = 0; i < 16; i++) id += ID_ALPHABET[hash[i] % ID_ALPHABET.length]
  return id
}

if (!existsSync(srcDir)) mkdirSync(srcDir, { recursive: true })

for (const file of readdirSync(scriptDir).filter((f) => f.endsWith('.js'))) {
  const key = basename(file, '.js')
  const meta = MACROS[key]
  if (!meta) throw new Error(`No name/icon set in gen-macros.mjs for macros/${file}`)

  const id = detId(`macros/${key}`)
  const doc = {
    name: meta.name,
    type: 'script',
    scope: 'global',
    img: meta.img,
    command: readFileSync(join(scriptDir, file), 'utf8').replace(/\r\n/g, '\n'),
    folder: null,
    sort: 0,
    ownership: { default: 0 },
    flags: {},
    _id: id,
    _key: `!macros!${id}`
  }
  writeFileSync(join(srcDir, `${key}.json`), JSON.stringify(doc, null, 2))
  console.log(`macro: ${meta.name} -> src/macros/${key}.json`)
}
