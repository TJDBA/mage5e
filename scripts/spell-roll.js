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

/** Result-card labels. Returns the label keys to show, plus whether Potential Backlash is added. */
export function spellLabels({ tens, paradoxTens, paradoxOnes, total, difficulty, paradox }) {
  const difficultySet = difficulty > 0
  const labels = []
  if (tens >= 2 && paradoxTens >= 1) {
    labels.push({
      cls: 'messy-critical',
      key: difficultySet ? 'MAGE5E.ParadoxCritical' : 'MAGE5E.PossibleParadoxCritical'
    })
  }
  if (paradoxOnes >= 1 && (!difficultySet || total < difficulty)) {
    labels.push({
      cls: 'bestial-failure',
      key: difficultySet ? 'MAGE5E.ParadoxFailure' : 'MAGE5E.PossibleParadoxFailure'
    })
  }
  const backlash = labels.length > 0 && paradox >= PARADOX_MAX
  return { labels, backlash }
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
  return { quintessence, pool: sphereValue + skillValue + rote + quintessence }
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
  const pool = sphereValue + (skill?.value ?? 0) + roteBonus + input.quintessence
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

// Add Paradox labels to the chat card. WoD5E picks labels per game system and has no hook,
// so the labels are added to the rendered card. Needs the roll options saved on the message.
function addParadoxLabels(message, html) {
  const root = html instanceof HTMLElement ? html : html?.[0]
  const roll = message.rolls?.[0]
  const info = roll?.options?.[MODULE_ID]
  const base = root?.querySelector?.('.roll-result-label')
  if (!info || !base || base.dataset.mage5eLabels) return
  base.dataset.mage5eLabels = '1'

  const live = (term) => term.results.filter((r) => r.active && !r.discarded)
  const paradoxResults = roll.terms
    .filter((t) => t.denomination === PARADOX_DIE)
    .flatMap(live)
  const allResults = roll.terms
    .filter((t) => t.denomination === PARADOX_DIE || t.denomination === MAGE_DIE)
    .flatMap(live)

  const { labels, backlash } = spellLabels({
    tens: allResults.filter((r) => r.result === 10).length,
    paradoxTens: paradoxResults.filter((r) => r.result === 10).length,
    paradoxOnes: paradoxResults.filter((r) => r.result === 1).length,
    total: roll.total,
    difficulty: parseInt(roll.options.difficulty) || 0,
    paradox: info.paradox
  })

  const lines = labels.map((l) => ({ cls: l.cls, text: game.i18n.localize(l.key) }))
  if (backlash) {
    lines.push({ cls: 'bestial-failure', text: game.i18n.localize('MAGE5E.PotentialBacklash') })
  }
  let anchor = base
  for (const line of lines) {
    const div = document.createElement('div')
    div.className = `roll-result-label ${line.cls}`
    div.textContent = line.text
    anchor.after(div)
    anchor = div
  }
}

/** Call once from main.js at module load. */
export function setupSpellRollHooks() {
  Hooks.on('renderChatMessageHTML', addParadoxLabels)
}
