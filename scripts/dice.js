// Mage dice: die classes, chat-card faces, Dice So Nice presets and chat-card styling.
// Built only on what WoD5E exposes: WOD5E.WOD5eDie, WOD5E.DiceRegistry, CONFIG.Dice.terms
// and the diceSoNiceReady / renderChatMessageHTML hooks.

const MODULE_ID = 'mage5e'
const ASSETS = `modules/${MODULE_ID}/assets/dice`
const FACES = `${ASSETS}/faces/`
const DSN = `${ASSETS}/dsn/`

// Same letters as the earlier fork. WoD5E core uses m v g h s w r.
export const MAGE_DIE_LETTER = 'a'
export const PARADOX_DIE_LETTER = 'p'

export const mageDiceFaces = {
  success: 'success.png',
  failure: 'failure.png',
  critical: 'critical.png'
}

// Paradox: 1 = spear-tipped failure swirl, 2-5 blank, 6-9 trident, 10 tight swirl
export const paradoxDiceFaces = {
  success: 'paradox-success.png',
  failure: 'paradox-failure.png',
  critical: 'paradox-critical.png',
  backlash: 'mage-crit-failure.png'
}

const img = (file) => `<img src="${FACES}${file}" />`

// Build the classes lazily: WOD5E.WOD5eDie only exists once the system has loaded.
function buildDieClasses() {
  const { WOD5eDie } = WOD5E

  class MageDie extends WOD5eDie {
    static GAME_SYSTEM = 'mage'
    static DIE_TYPE = 'basic'
    static DENOMINATION = MAGE_DIE_LETTER

    static getResultLabel(result) {
      if (result === 10) return img(mageDiceFaces.critical)
      if (result > 5) return img(mageDiceFaces.success)
      return img(mageDiceFaces.failure)
    }
  }

  class MageParadoxDie extends WOD5eDie {
    static GAME_SYSTEM = 'mage'
    static DIE_TYPE = 'advanced'
    static DENOMINATION = PARADOX_DIE_LETTER

    static getResultLabel(result) {
      if (result === 1) return img(paradoxDiceFaces.backlash)
      if (result === 10) return img(paradoxDiceFaces.critical)
      if (result > 5) return img(paradoxDiceFaces.success)
      return img(paradoxDiceFaces.failure)
    }
  }

  return { MageDie, MageParadoxDie }
}

// Register a die letter, never taking one that another package already owns.
function registerTerm(letter, cls, collisions) {
  const existing = CONFIG.Dice.terms[letter]
  if (existing && existing !== cls) {
    collisions.push(letter)
    return false
  }
  CONFIG.Dice.terms[letter] = cls
  return true
}

/** Call during init. */
export function registerMageDice() {
  const { MageDie, MageParadoxDie } = buildDieClasses()
  const collisions = []
  registerTerm(MAGE_DIE_LETTER, MageDie, collisions)
  registerTerm(PARADOX_DIE_LETTER, MageParadoxDie, collisions)
  if (collisions.length) {
    ui.notifications?.warn(
      `${MODULE_ID} | Dice letter(s) ${collisions.join(', ')} already used by another package. Mage dice for that letter are not registered; no other letter was picked.`
    )
    console.warn(`${MODULE_ID} | CONFIG.Dice.terms collision on: ${collisions.join(', ')}`)
  }

  WOD5E.DiceRegistry.registerBasic('mage', {
    imgRoot: FACES,
    faces: mageDiceFaces,
    css: 'mage5e-mage-dice'
  })

  WOD5E.DiceRegistry.registerAdvanced('mage', {
    imgRoot: FACES,
    faces: paradoxDiceFaces,
    css: 'mage5e-paradox-dice',
    resultMap: (num) => {
      if (num === 10) return 'critical'
      if (num > 5) return 'success'
      if (num > 1) return 'failure'
      return 'backlash'
    }
  })
}

const dsn = (file) => `${DSN}${file}`
const ten = (first, blank, win, crit) => [first, blank, blank, blank, blank, win, win, win, win, crit]

function addMageDsn(dice3d) {
  dice3d.addColorset(
    {
      name: 'mage5e-mage',
      description: 'Mage Dice',
      category: 'V5',
      foreground: '#D4AF37',
      background: '#5B2A86',
      texture: 'none',
      edge: '#3B1A5A',
      material: 'plastic',
      font: 'Arial Black'
    },
    'default'
  )
  dice3d.addColorset(
    {
      name: 'mage5e-paradox',
      description: 'Paradox Dice',
      category: 'V5',
      foreground: '#008080',
      background: '#800020',
      texture: 'none',
      edge: '#4D0013',
      material: 'plastic',
      font: 'Arial Black'
    },
    'default'
  )

  const blank = dsn('normal-fail-dsn.png')
  const mageLabels = ten(blank, blank, dsn('mage-success-dsn.png'), dsn('mage-crit-dsn.png'))
  const mageBumps = ten('', '', dsn('mage-success-dsn-bump.png'), dsn('mage-crit-dsn-bump.png'))
  const paradoxLabels = ten(
    dsn('paradox-backlash-dsn.png'),
    dsn('paradox-fail-dsn.png'),
    dsn('paradox-success-dsn.png'),
    dsn('paradox-crit-dsn.png')
  )
  const paradoxBumps = ten(
    dsn('paradox-backlash-dsn-bump.png'),
    '',
    dsn('paradox-success-dsn-bump.png'),
    dsn('paradox-crit-dsn-bump.png')
  )

  // Every WoD5E Dice So Nice system, so the user's own dice look never wins
  for (const system of ['wod5e', 'vtm5x', 'vtm5y']) {
    dice3d.addDicePreset(
      {
        type: `d${MAGE_DIE_LETTER}`,
        labels: mageLabels,
        bumpMaps: mageBumps,
        colorset: 'mage5e-mage',
        system
      },
      'd10'
    )
    dice3d.addDicePreset(
      {
        type: `d${PARADOX_DIE_LETTER}`,
        labels: paradoxLabels,
        bumpMaps: paradoxBumps,
        colorset: 'mage5e-paradox',
        system
      },
      'd10'
    )
  }
}

// The chat card lists each die again as a d10 shape in the tooltip. The advanced dice are the
// last list; mark its items so CSS can colour them without touching other systems.
function markParadoxTooltipDice(message, html) {
  const root = html instanceof HTMLElement ? html : html?.[0]
  if (!root?.querySelectorAll) return
  if (!root.querySelector('img.mage5e-paradox-dice')) return
  const lists = root.querySelectorAll('.dice-tooltip .dice-rolls')
  const list = lists[lists.length - 1]
  list?.querySelectorAll('li.roll').forEach((li) => li.classList.add('mage5e-paradox-die'))
}

/** Call once from main.js at module load. */
export function setupMageDiceHooks() {
  Hooks.once('diceSoNiceReady', addMageDsn)
  Hooks.on('renderChatMessageHTML', markParadoxTooltipDice)
}
