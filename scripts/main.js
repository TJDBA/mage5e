import { MageActorModel, FactionItemModel, RoteItemModel } from './models.js'
import { MageActorSheet, Mage5eItemSheet } from './sheets.js'
import { registerMageDice, setupMageDiceHooks } from './dice.js'
import { setupSpellRollHooks } from './spell-roll.js'

const MODULE_ID = 'mage5e'
const ACTOR_TYPE = `${MODULE_ID}.mage`

// WoD5E sets system.gamesystem from the actor type and does not know ours, so a Mage keeps
// gamesystem 'mortal'. That is on purpose: skill and attribute rolls then use WoD5E's normal
// Mortal dice and dialog, with no Paradox dice. Setting 'mage' would make WoD5E build a roll
// whose dice do not match its system and fail. The spell roll (spell-roll.js) sets 'mage' itself.
// Wrap prepareDerivedData (async, not awaited by Foundry) to keep Paradox at or above Permanent Paradox.
function wrapPrepareDerivedData() {
  const proto = CONFIG.Actor.documentClass.prototype
  if (proto.prepareDerivedData.__mage5e) return
  const original = proto.prepareDerivedData

  const wrapped = async function (...args) {
    const result = await original.apply(this, args)
    if (this.type === ACTOR_TYPE) {
      // Paradox never sits below Permanent Paradox
      const paradox = this.system.paradox
      if (paradox) paradox.value = Math.max(paradox.value ?? 0, Math.min(paradox.permanent ?? 0, paradox.max ?? 5))
    }
    return result
  }
  wrapped.__mage5e = true
  proto.prepareDerivedData = wrapped
}

setupMageDiceHooks()
setupSpellRollHooks()

Hooks.once('init', async () => {
  if (game.system.id !== 'wod5e' || !globalThis.WOD5E) {
    console.error(`${MODULE_ID} | Requires the WoD5E system; not initialising.`)
    return
  }

  // Types declared in module.json are prefixed with the module id by Foundry
  const itemTypes = [`${MODULE_ID}.faction`, `${MODULE_ID}.rote`]

  CONFIG.Actor.dataModels[ACTOR_TYPE] = MageActorModel
  CONFIG.Item.dataModels[`${MODULE_ID}.faction`] = FactionItemModel
  CONFIG.Item.dataModels[`${MODULE_ID}.rote`] = RoteItemModel

  const { DocumentSheetConfig } = foundry.applications.apps
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, MageActorSheet, {
    types: [ACTOR_TYPE],
    makeDefault: true,
    label: 'Mage5e Mage'
  })
  DocumentSheetConfig.registerSheet(Item, MODULE_ID, Mage5eItemSheet, {
    types: itemTypes,
    makeDefault: true,
    label: 'Mage5e Item'
  })

  wrapPrepareDerivedData()
  registerMageDice()

  // Partials used with {{> }} must be registered before the sheet renders
  await foundry.applications.handlebars.loadTemplates([
    `modules/${MODULE_ID}/templates/actors/mage-header.hbs`,
    `modules/${MODULE_ID}/templates/actors/parts/paradox.hbs`,
    `modules/${MODULE_ID}/templates/actors/parts/spheres.hbs`,
    `modules/${MODULE_ID}/templates/actors/parts/arete.hbs`,
    `modules/${MODULE_ID}/templates/dialogs/spell-roll.hbs`,
    `modules/${MODULE_ID}/templates/dialogs/paradox-check.hbs`
  ])

  console.log(`${MODULE_ID} | Registered ${ACTOR_TYPE}, ${itemTypes.join(', ')}`)
})