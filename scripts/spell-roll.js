// Mage spell roll: Sphere + one Skill, Rote +1, Quintessence, Paradox dice swap.
// Uses its own popup and WoD5E's WOD5eRoll class. WoD5E's own roll code is never called, so
// the Paradox swap is built here. The spell roll never changes the Paradox tracker.

const MODULE_ID = 'mage5e'
const TEMPLATE = `modules/${MODULE_ID}/templates/dialogs/spell-roll.hbs`
const MAGE_DIE = 'a'
const PARADOX_DIE = 'p'
const PARADOX_MAX = 5

/** Split a pool: Paradox dice = Paradox score (capped to the pool), the rest are Mage dice. Minimum pool is 1. */
export function splitPool(pool, paradox) {
  const total = Math.max(1, Math.trunc(pool) || 0)
  const paradoxDice = Math.min(total, Math.max(0, Math.trunc(paradox) || 0))
  return { total, mageDice: total - paradoxDice, paradoxDice }
}

/**
 * Result-card labels from the dice counts. Returns the labels to show (in order) and whether
 * Potential Backlash is added. Paradox Critical wins over Paradox Failure: one label, not both.
 * With a difficulty set, the critical labels also need the roll to succeed.
 */
export function spellLabels({ tens, paradoxTens, paradoxOnes, total, difficulty, paradox }) {
  const difficultySet = difficulty > 0
  const succeeds = !difficultySet || total >= difficulty
  const labels = []
  const paradoxCritical = tens >= 2 && paradoxTens >= 1 && succeeds
  if (paradoxCritical) {
    labels.push({
      cls: 'messy-critical',
      key: difficultySet ? 'MAGE5E.ParadoxCritical' : 'MAGE5E.PossibleParadoxCritical'
    })
  } else if (tens >= 2 && succeeds) {
    labels.push({
      cls: 'critical-success',
      key: difficultySet ? 'MAGE5E.Critical' : 'MAGE5E.PossibleCritical'
    })
  }
  const paradoxFailure = paradoxOnes >= 1 && !paradoxCritical && (!difficultySet || total < difficulty)
  if (paradoxFailure) {
    labels.push({
      cls: 'bestial-failure',
      key: difficultySet ? 'MAGE5E.ParadoxFailure' : 'MAGE5E.PossibleParadoxFailure'
    })
  }
  // A 1 on a Paradox die counts even when the roll succeeded
  const backlash = paradox >= PARADOX_MAX && (paradoxCritical || paradoxOnes >= 1)
  return { labels, backlash }
}

/** Count tens and ones on the roll's Mage and Paradox dice, ignoring rerolled/discarded dice. */
export function countDice(terms) {
  const live = (term) => (term.results ?? []).filter((r) => r.active !== false && !r.discarded)
  // Match by die letter, or by WoD5E's own die metadata (system 'mage', basic or advanced)
  const of = (letter, type) =>
    terms
      .filter((t) => t.denomination === letter || (t.gameSystem === 'mage' && t.dieType === type))
      .flatMap(live)
  const paradoxDice = of(PARADOX_DIE, 'advanced')
  const mageDice = of(MAGE_DIE, 'basic')
  const tens = (list) => list.filter((r) => r.result === 10).length
  return {
    tens: tens(paradoxDice) + tens(mageDice),
    paradoxTens: tens(paradoxDice),
    paradoxOnes: paradoxDice.filter((r) => r.result === 1).length,
    diceFound: paradoxDice.length + mageDice.length
  }
}
function getRollClass() {
  return CONFIG.Dice.rolls.find((cls) => cls.name === 'WOD5eRoll') ?? CONFIG.Dice.rolls[0]
}

function skillList(actor) {
  const defs = WOD5E.Skills.getList({})
  return Object.entries(defs).map(([key, def]) => ({
    key,
    label: def.displayName || game.i18n.localize(def.label),
    value: Number(foundry.utils.getProperty(actor, def.path ?? `system.skills.${key}.value`)) || 0
  }))
}

// Show the dialog; resolves to the chosen values, or null if cancelled
async function askSpell({ actor, sphereLabel, sphereValue, isRote }) {
  const paradox = Math.max(0, actor.system.paradox?.value ?? 0)
  const quintessenceAvailable = actor.system.quintessence?.value ?? 0
  const skillOptions = skillList(actor)
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, {
    sphereLabel,
    sphereValue,
    skillOptions,
    rote: isRote,
    quintessenceAvailable,
    difficulty: 0,
    rollMode: game.settings.get('core', 'rollMode'),
    rollModes: CONFIG.Dice.rollModes,
    paradox
  })

  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: `${game.i18n.localize('MAGE5E.SpellRoll')}: ${sphereLabel}` },
    content,
    classes: ['wod5e', 'mage', 'roll-dialog'],
    buttons: [
      {
        action: 'roll',
        icon: 'fas fa-dice',
        label: game.i18n.localize('WOD5E.RollList.Label'),
        default: true,
        callback: (_event, _button, dialog) => {
          const el = dialog.element
          const pool = readPool(el, sphereValue)
          return {
            skill: el.querySelector('#skillSelect').value,
            rote: el.querySelector('#rote').checked,
            quintessence: pool.quintessence,
            tools: pool.tools,
            misc: pool.misc,
            difficulty: Math.max(0, parseInt(el.querySelector('#inputDifficulty').value) || 0),
            rollMode: el.querySelector('[name="rollMode"]').value
          }
        }
      },
      { action: 'cancel', icon: 'fas fa-times', label: game.i18n.localize('WOD5E.Cancel') }
    ],
    render: (_event, dialog) => bindDialog(dialog.element, sphereValue, paradox),
    rejectClose: false
  })

  return result && typeof result === 'object' ? result : null
}

function readPool(el, sphereValue) {
  const skillValue = Number(el.querySelector('#skillSelect').selectedOptions[0]?.dataset.value) || 0
  const rote = el.querySelector('#rote').checked ? 1 : 0
  const quintessence = Math.max(0, Math.trunc(el.querySelector('#inputQuintessence').valueAsNumber) || 0)
  const tools = Math.max(0, Math.trunc(el.querySelector('#inputTools').valueAsNumber) || 0)
  const misc = Math.trunc(el.querySelector('#inputMisc').valueAsNumber) || 0
  return { quintessence, tools, misc, pool: sphereValue + skillValue + rote + quintessence + tools + misc }
}

function bindDialog(el, sphereValue, paradox) {
  const quintInput = el.querySelector('#inputQuintessence')
  const update = () => {
    const { pool } = readPool(el, sphereValue)
    const split = splitPool(pool, paradox)
    el.querySelector('#outMageDice').value = split.mageDice
    el.querySelector('#outParadoxDice').value = split.paradoxDice
    el.querySelector('#outPool').textContent = split.total
  }
  el.querySelector('#skillSelect').addEventListener('change', update)
  el.querySelector('#rote').addEventListener('change', update)
  quintInput.addEventListener('input', update)
  const toolsInput = el.querySelector('#inputTools')
  toolsInput.addEventListener('input', update)
  el.querySelectorAll('[data-tools]').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = button.dataset.tools === 'plus' ? 1 : -1
      toolsInput.value = Math.max(0, (Math.trunc(toolsInput.valueAsNumber) || 0) + delta)
      update()
    })
  })
  const miscInput = el.querySelector('#inputMisc')
  miscInput.addEventListener('input', update)
  el.querySelectorAll('[data-misc]').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = button.dataset.misc === 'plus' ? 1 : -1
      miscInput.value = (Math.trunc(miscInput.valueAsNumber) || 0) + delta
      update()
    })
  })
  el.querySelectorAll('[data-quintessence]').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = button.dataset.quintessence === 'plus' ? 1 : -1
      quintInput.value = Math.max(0, (Math.trunc(quintInput.valueAsNumber) || 0) + delta)
      update()
    })
  })
  update()
}

/**
 * Open the spell roll popup and roll.
 * @param {Actor} actor
 * @param {string} sphere  Sphere key, for example 'entropy'
 * @param {Item} [rote]    A rote item; ticks Rote +1 when its isRote flag is set
 */
export async function rollSpell({ actor, sphere, rote = null }) {
  const sphereValue = Number(actor.system.spheres?.[sphere]?.value) || 0
  const sphereLabel = game.i18n.localize(`MAGE5E.SphereNames.${sphere}`)
  const input = await askSpell({
    actor,
    sphereLabel,
    sphereValue,
    isRote: !!rote?.system?.isRote
  })
  if (!input) return null

  const skill = input.skill ? skillList(actor).find((s) => s.key === input.skill) : null
  const roteBonus = input.rote ? 1 : 0
  const paradox = Math.max(0, actor.system.paradox?.value ?? 0)
  const pool = sphereValue + (skill?.value ?? 0) + roteBonus + input.quintessence + input.tools + input.misc
  const { mageDice, paradoxDice } = splitPool(pool, paradox)

  const title = skill ? `${sphereLabel} + ${skill.label}` : sphereLabel
  const activeModifiers = []
  if (roteBonus) activeModifiers.push({ label: game.i18n.localize('MAGE5E.Rote'), value: '+1' })
  if (input.quintessence) {
    activeModifiers.push({
      label: game.i18n.localize('MAGE5E.Quintessence'),
      value: `+${input.quintessence}`
    })
  }

  if (input.tools) {
    activeModifiers.push({ label: game.i18n.localize('MAGE5E.Tools'), value: `+${input.tools}` })
  }

  if (input.misc) {
    const sign = input.misc > 0 ? '+' : '-'
    activeModifiers.push({ label: game.i18n.localize('MAGE5E.Misc'), value: `${sign}${Math.abs(input.misc)}` })
  }

  const formula = `${mageDice}d${MAGE_DIE}cs>5 + ${paradoxDice}d${PARADOX_DIE}cs>5`
  const RollClass = getRollClass()
  const roll = await new RollClass(formula, actor.system, {
    system: 'mage',
    difficulty: input.difficulty,
    title,
    flavor: '',
    activeModifiers,
    rollMode: input.rollMode,
    [MODULE_ID]: { paradox, sphere }
  }).roll()

  await roll.toMessage(
    { speaker: ChatMessage.getSpeaker({ actor }) },
    { rollMode: input.rollMode }
  )

  // Spent Quintessence comes off the sheet, never below 0
  if (input.quintessence > 0) {
    const current = actor.system.quintessence?.value ?? 0
    await actor.update({ 'system.quintessence.value': Math.max(0, current - input.quintessence) })
  }

  return roll
}

// Paradox labels on the chat card, shown the way the old system fork did it: the first label
// takes over WoD5E's result line (its text and colour), and Potential Backlash is a bold line
// inside it. WoD5E 5.3.29 picks labels per game system with no hook, so this runs on the card.
function addParadoxLabels(message, html) {
  try {
    const root = html instanceof HTMLElement ? html : html?.[0]
    const roll = message.rolls?.[0]
    if (!root?.querySelector || !roll?.terms) return
    // Paradox checks and Hubris rolls carry Mage dice too, but are not spell rolls
    if (roll.options?.[MODULE_ID]?.paradoxCheck || roll.options?.[MODULE_ID]?.hubrisRoll) return
    const counts = countDice(roll.terms)
    // Only Mage spell rolls: they carry Mage or Paradox dice
    if (!counts.diceFound) return
    const base = root.querySelector('.dice-result .roll-result-label')
    if (!base || base.dataset.mage5eLabels) return
    base.dataset.mage5eLabels = '1'

    const { labels, backlash } = spellLabels({
      ...counts,
      total: Number(roll.total) || 0,
      difficulty: parseInt(roll.options?.difficulty) || 0,
      paradox: Number(
        roll.options?.[MODULE_ID]?.paradox ?? message.speakerActor?.system?.paradox?.value ?? 0
      )
    })
    if (!labels.length && !backlash) return

    if (labels.length) {
      base.className = `roll-result-label ${labels[0].cls}`
      base.textContent = labels.map((l) => game.i18n.localize(l.key)).join(' / ')
    }
    if (backlash) {
      const div = document.createElement('div')
      div.className = 'potential-backlash'
      const strong = document.createElement('strong')
      strong.textContent = game.i18n.localize('MAGE5E.PotentialBacklash')
      div.append(strong)
      base.append(div)
    }
  } catch (err) {
    console.error(`${MODULE_ID} | Could not add Paradox labels to the chat card`, err)
  }
}
/** Call once from main.js at module load. */
export function setupSpellRollHooks() {
  Hooks.on('renderChatMessageHTML', addParadoxLabels)
  // Backup: if a card reaches the page without the hook adding labels, add them when it appears
  Hooks.once('ready', () => {
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement)) continue
          const cards = node.matches('.chat-message[data-message-id]')
            ? [node]
            : [...node.querySelectorAll('.chat-message[data-message-id]')]
          for (const card of cards) {
            const message = game.messages.get(card.dataset.messageId)
            if (message) addParadoxLabels(message, card)
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  })
}
