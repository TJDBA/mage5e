// Paradox check (the Roll Paradox button) and the Hubris roll.
// Built on WoD5E's WOD5eRoll class and the Mage dice from dice.js, like spell-roll.js.
// The check never touches Quintessence on the sheet and never lowers Paradox.

const MODULE_ID = 'mage5e'
const TEMPLATE = `modules/${MODULE_ID}/templates/dialogs/paradox-check.hbs`
const MAGE_DIE = 'a'
const PARADOX_DIE = 'p'
export const PARADOX_MAX = 5

// Each checked box adds its value to the pool
export const CHECK_OPTIONS = [
  { id: 'optVulgar', key: 'Vulgar', value: 1 },
  { id: 'optWitnesses', key: 'Witnesses', value: 1 },
  { id: 'optReach', key: 'Reach', value: 1 },
  { id: 'optConflict', key: 'ConflictingConsensus', value: 1 },
  { id: 'optParadoxFailure', key: 'ParadoxFailure', value: 3 }
]

/** Pool size: 1 base die + checked options + 1 die per Quintessence point. */
export function checkPool(checkedIds, quintessence) {
  const added = CHECK_OPTIONS.filter((o) => checkedIds.includes(o.id)).reduce((sum, o) => sum + o.value, 0)
  return 1 + added + Math.max(0, Math.trunc(quintessence) || 0)
}

/** Each die under 6 is a failure and adds 1 Paradox, up to the maximum. Leftover failures are Backlash. */
export function applyFailures(current, failures, max = PARADOX_MAX) {
  const start = Math.min(Math.max(0, Math.trunc(current) || 0), max)
  const newScore = Math.min(start + failures, max)
  return { newScore, leftover: failures - (newScore - start) }
}

/** Hubris pool (book rule): dice equal to current Hubris, at least 1. */
export function hubrisPool(hubris) {
  return Math.max(Math.trunc(hubris) || 0, 1)
}

function getRollClass() {
  return CONFIG.Dice.rolls.find((cls) => cls.name === 'WOD5eRoll') ?? CONFIG.Dice.rolls[0]
}

function readChoices(el) {
  const chosen = CHECK_OPTIONS.filter((o) => el.querySelector(`#${o.id}`)?.checked)
  const quintessence = Math.max(0, Math.trunc(el.querySelector('#inputQuintessence')?.valueAsNumber) || 0)
  const total = checkPool(
    chosen.map((o) => o.id),
    quintessence
  )
  return { chosen, quintessence, total }
}

function bindDialog(el) {
  const refresh = () => {
    el.querySelector('#paradoxTotal').textContent = readChoices(el).total
  }
  // Witnesses cannot be on without Vulgar
  const vulgar = el.querySelector('#optVulgar')
  const witnesses = el.querySelector('#optWitnesses')
  witnesses.addEventListener('change', () => {
    if (witnesses.checked) vulgar.checked = true
  })
  vulgar.addEventListener('change', () => {
    if (!vulgar.checked) witnesses.checked = false
  })
  const input = el.querySelector('#inputQuintessence')
  el.querySelectorAll('[data-quintessence]').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = button.dataset.quintessence === 'plus' ? 1 : -1
      input.value = Math.max(0, (Math.trunc(input.valueAsNumber) || 0) + delta)
      refresh()
    })
  })
  el.addEventListener('input', refresh)
  el.addEventListener('change', refresh)
  refresh()
}

async function askCheck() {
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, {
    options: CHECK_OPTIONS.map((o) => ({
      id: o.id,
      value: o.value,
      label: game.i18n.localize(`MAGE5E.${o.key}`)
    }))
  })
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize('MAGE5E.ParadoxCheck') },
    content,
    classes: ['wod5e', 'mage', 'roll-dialog'],
    buttons: [
      {
        action: 'roll',
        icon: 'fas fa-dice',
        label: game.i18n.localize('WOD5E.RollList.Label'),
        default: true,
        callback: (_event, _button, dialog) => readChoices(dialog.element)
      },
      { action: 'cancel', icon: 'fas fa-times', label: game.i18n.localize('WOD5E.Cancel') }
    ],
    render: (_event, dialog) => bindDialog(dialog.element),
    rejectClose: false
  })
  return result && typeof result === 'object' ? result : null
}

/** Live (not rerolled) dice of one letter on a roll. */
function liveResults(roll, letter) {
  return roll.terms
    .filter((t) => t.denomination === letter)
    .flatMap((t) => t.results ?? [])
    .filter((r) => r.active !== false && !r.discarded)
}

/** Open the Paradox check popup, roll, raise Paradox, post one card. */
export async function rollParadoxCheck({ actor }) {
  const picked = await askCheck()
  if (!picked) return null
  const { chosen, quintessence, total } = picked
  const rollMode = game.settings.get('core', 'rollMode')

  const RollClass = getRollClass()
  const roll = await new RollClass(`${total}d${PARADOX_DIE}cs>5`, actor.system, {
    system: 'mage',
    title: game.i18n.localize('MAGE5E.ParadoxCheck'),
    difficulty: 0,
    activeModifiers: [],
    rollMode,
    [MODULE_ID]: { paradoxCheck: true }
  }).roll()

  const failures = liveResults(roll, PARADOX_DIE).filter((r) => r.result < 6).length
  const current = actor.system.paradox?.value ?? 0
  const { newScore, leftover } = applyFailures(current, failures)
  if (newScore !== current) await actor.update({ 'system.paradox.value': newScore })

  const L = (key) => game.i18n.localize(key)
  const recap = [
    L('MAGE5E.ParadoxBaseDie'),
    ...chosen.map((o) => `${L(`MAGE5E.${o.key}`)} (+${o.value})`),
    ...(quintessence > 0 ? [`${L('MAGE5E.QuintessenceEmpowerment')} (+${quintessence})`] : [])
  ].join(', ')
  let summary = `<div class="paradox-check-summary">
    <p><strong>${L('MAGE5E.CheckOptions')}:</strong> ${recap}</p>
    <p><strong>${L('MAGE5E.TotalDice')}:</strong> ${total}</p>
    <p><strong>${L('MAGE5E.TotalFailures')}:</strong> ${failures}</p>
    <p>${game.i18n.format('MAGE5E.ParadoxIncreasedTo', { score: newScore })}</p>`
  if (leftover > 0) {
    summary += `<p>${game.i18n.format('MAGE5E.LeftoverFailures', { count: leftover })}</p>
    <p><strong>${L('MAGE5E.BacklashBang')}</strong></p>`
  }
  summary += '</div>'
  roll.options.flavor = summary

  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }) }, { rollMode })
  return roll
}

/**
 * Hubris roll, book rule: pool = current Hubris, minimum 1, normal Mage dice (no Paradox dice).
 * The card only shows the result. Hubris and Quiet are never changed by the roll.
 */
export async function rollHubris({ actor }) {
  const pool = hubrisPool(actor.system.hubris?.value)
  const rollMode = game.settings.get('core', 'rollMode')

  const RollClass = getRollClass()
  const roll = await new RollClass(`${pool}d${MAGE_DIE}cs>5`, actor.system, {
    system: 'mage',
    title: game.i18n.localize('MAGE5E.RollingHubris'),
    difficulty: 0,
    activeModifiers: [],
    rollMode,
    [MODULE_ID]: { hubrisRoll: true }
  }).roll()
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }) }, { rollMode })
  return roll
}

/**
 * Quiet Disassociation roll, book rule: pool = filled Quiet dots, minimum 1, normal Mage dice, difficulty 1.
 * No popup. Text only on no successes; Hubris and Quiet are never changed by the roll.
 */
export async function rollDisassociation({ actor }) {
  const pool = hubrisPool(actor.system.hubris?.quiet)
  const rollMode = game.settings.get('core', 'rollMode')

  const RollClass = getRollClass()
  const roll = await new RollClass(`${pool}d${MAGE_DIE}cs>5`, actor.system, {
    system: 'mage',
    title: game.i18n.localize('MAGE5E.RollingDisassociation'),
    difficulty: 1,
    activeModifiers: [],
    rollMode,
    [MODULE_ID]: { disassociationRoll: true }
  }).roll()
  if (liveResults(roll, MAGE_DIE).filter((r) => r.result > 5).length === 0) {
    roll.options.flavor = `<p><strong>${game.i18n.localize('MAGE5E.QuietSlip')}</strong></p>`
  }
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }) }, { rollMode })
  return roll
}