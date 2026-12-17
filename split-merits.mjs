/**
 * Split grouped merits in src/advantages-flaws into one item per dot-rated
 * entry, the way the Vampire compendium does it.
 *
 * A grouped merit (e.g. "Paradox Merits") becomes a folder of that name under
 * the Merits folder. Each "●● Name: text" paragraph becomes its own merit item
 * in that folder, with points set to its dot count. Any intro paragraphs with
 * no dots are kept at the top of every entry.
 *
 * Only merits sitting directly in the Merits folder are split, so running this
 * again does nothing to entries it already split. Merits with no dot-rated
 * paragraphs (the V5 fallbacks such as Looks and Linguistics) are left alone.
 *
 * Usage: node split-merits.mjs
 */
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const srcDir = join(root, 'src', 'advantages-flaws')

const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function detId (seed) {
  const hash = createHash('sha256').update(seed).digest()
  let id = ''
  for (let i = 0; i < 16; i++) id += ID_ALPHABET[hash[i] % ID_ALPHABET.length]
  return id
}
function slug (s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
function readJson (file) {
  return JSON.parse(readFileSync(join(srcDir, file), 'utf8').replace(/^\uFEFF/, ''))
}

const files = readdirSync(srcDir).filter((f) => f.endsWith('.json'))
const docs = files.map((file) => ({ file, doc: readJson(file) }))

const meritsFolder = docs.find(({ doc }) => doc._key?.startsWith('!folders!') && doc.name === 'Merits')
if (!meritsFolder) throw new Error('Merits folder not found in src/advantages-flaws')
const meritsFolderId = meritsFolder.doc._id

// A dot-rated entry: dots, then a name, then a colon and the text
const ENTRY = /^\s*([●]+)\s*([^:]{1,80}?)\s*:\s*([\s\S]*)$/

let split = 0
let created = 0
let groupSort = 100000

for (const { file, doc } of docs) {
  if (doc.type !== 'feature' || doc.system?.featuretype !== 'merit') continue
  if (doc.folder !== meritsFolderId) continue

  const paragraphs = [...doc.system.description.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1])
  const entries = []
  const intro = []
  for (const text of paragraphs) {
    const match = text.match(ENTRY)
    if (match) entries.push({ dots: match[1].length, name: match[2].trim(), text: match[3].trim(), raw: text })
    else if (text.trim()) intro.push(text)
  }
  if (entries.length === 0) continue

  // The group folder, named after the original merit
  const folderId = detId(`folder/af/merit-group/${doc.name}`)
  const folder = {
    name: doc.name,
    type: 'Item',
    folder: meritsFolderId,
    sorting: 'a',
    sort: groupSort,
    color: null,
    flags: {},
    _id: folderId,
    _key: `!folders!${folderId}`
  }
  groupSort += 100000
  writeFileSync(join(srcDir, `_folder-merit-${slug(doc.name)}-${folderId}.json`), JSON.stringify(folder, null, 2))

  const introHtml = intro.map((p) => `<p>${p}</p>`).join('')
  entries.forEach((entry, index) => {
    const id = detId(`af/merit/${doc.name}/${entry.name}/${entry.dots}`)
    const item = {
      ...doc,
      name: `${entry.name} (${'●'.repeat(entry.dots)})`,
      folder: folderId,
      sort: (index + 1) * 100000,
      system: {
        ...doc.system,
        description: `${introHtml}<p>${entry.raw}</p>`,
        points: entry.dots
      },
      _id: id,
      _key: `!items!${id}`
    }
    writeFileSync(join(srcDir, `merit-${slug(doc.name)}-${slug(entry.name)}-${entry.dots}.json`), JSON.stringify(item, null, 2))
    created++
  })

  // The grouped item is replaced by its folder of entries
  rmSync(join(srcDir, file))
  split++
}

console.log(`split-merits: split ${split} grouped merits into ${created} merit items`)
