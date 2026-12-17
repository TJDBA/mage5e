// Mass XP: add or spend XP on checked player-owned actors.
// Each actor gets the same XP entry the sheet's Add/Spend XP buttons save.

if (!game.user.isGM) {
  ui.notifications.warn("Only the GM can change XP on players' actors.")
  return
}

const actors = game.actors
  .filter((actor) => actor.hasPlayerOwner && actor.type !== 'group')
  .sort((a, b) => a.name.localeCompare(b.name))

if (!actors.length) {
  ui.notifications.warn('No player-owned actors found.')
  return
}

const escape = Handlebars.Utils.escapeExpression

const actorRows = actors
  .map(
    (actor) => `
    <label class="checkbox" style="display:flex; align-items:center; gap:6px;">
      <input type="checkbox" name="massXpActor" value="${actor.id}" checked>
      ${escape(actor.name)}
    </label>`
  )
  .join('')

const content = `
  <div style="display:flex; flex-direction:column; gap:8px;">
    <div style="max-height:300px; overflow-y:auto; display:flex; flex-direction:column; gap:2px;">
      ${actorRows}
    </div>
    <div class="form-group">
      <label for="massXpValue">XP</label>
      <input type="number" id="massXpValue" min="1" step="1" value="1" inputmode="numeric">
    </div>
  </div>`

// Read the checked actors and the XP amount from the window
function readChoices(element, mode) {
  const ids = [...element.querySelectorAll('input[name="massXpActor"]:checked')].map((box) => box.value)
  const raw = element.querySelector('#massXpValue').value.trim()
  const value = Number(raw)

  if (!ids.length) {
    ui.notifications.warn('Check at least one actor.')
    return null
  }
  if (!/^\d+$/.test(raw) || !Number.isInteger(value) || value < 1) {
    ui.notifications.warn('XP must be a whole number of 1 or more.')
    return null
  }
  return { mode, ids, value }
}

const result = await foundry.applications.api.DialogV2.wait({
  window: { title: 'Mass XP' },
  content,
  buttons: [
    {
      action: 'add',
      icon: 'fas fa-plus',
      label: game.i18n.localize('WOD5E.Experience.AddExperience'),
      default: true,
      callback: (_event, _button, dialog) => readChoices(dialog.element, 'add')
    },
    {
      action: 'spend',
      icon: 'fas fa-minus',
      label: game.i18n.localize('WOD5E.Experience.SpendExperience'),
      callback: (_event, _button, dialog) => readChoices(dialog.element, 'spend')
    }
  ],
  render: (_event, dialog) => {
    // Only allow whole numbers: block decimals, signs and exponents
    const input = dialog.element.querySelector('#massXpValue')
    input.addEventListener('keydown', (event) => {
      if (['.', ',', 'e', 'E', '-', '+'].includes(event.key)) event.preventDefault()
    })
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '')
    })
  },
  rejectClose: false
})

if (!result) return

// Same entry shape as the sheet's Add/Spend XP buttons
const isSpend = result.mode === 'spend'
const name = game.i18n.localize(isSpend ? 'WOD5E.Experience.XPSpent' : 'WOD5E.Experience.XPGained')
const value = isSpend ? -Math.abs(result.value) : Math.abs(result.value)

for (const id of result.ids) {
  const actor = game.actors.get(id)
  if (!actor) continue

  const experiences = [...(actor.system.experiences || [])]
  experiences.push({
    id: foundry.utils.randomID(8),
    name,
    value,
    timestamp: Date.now()
  })

  await actor.update({ 'system.experiences': experiences })
}

ui.notifications.info(
  `${isSpend ? 'Spent' : 'Added'} ${result.value} XP for ${result.ids.length} actor(s).`
)
