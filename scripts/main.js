import { MageActorModel, FactionItemModel, RoteItemModel } from './models.js'
import { MageActorSheet, Mage5eItemSheet } from './sheets.js'
import { registerMageDice, setupMageDiceHooks } from './dice.js'

const MODULE_ID = 'mage5e'
const ACTOR_TYPE = `${MODULE_ID}.mage`

// WoD5E sets system.gamesystem from the actor type and knows nothing about ours.
// Wrap prepareDerivedData (async, not awaited by Foundry) to mark Mage actors as 'mage'.
function wrapPrepareDerivedData() {
  const proto = CONFIG.Actor.documentClass.prototype
  if (proto.prepareDerivedData.__mage5e) return
  const original = proto.prepareDerivedData

  const wrapped = async function (...args) {
    // The original sets gamesystem synchronously before its first await
    const pending = original.apply(this, args)
    const isMage = this.type === ACTOR_TYPE
    if (isMage) this.system.gamesystem = 'mage'
    const result = await pending
    if (isMage) {
      this.system.gamesystem = 'mage'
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
    `modules/${MODULE_ID}/templates/actors/parts/arete.hbs`
  ])

  console.log(`${MODULE_ID} | Registered ${ACTOR_TYPE}, ${itemTypes.join(', ')}`)
})