import { MageActorModel, FactionItemModel, RoteItemModel } from './models.js'
import { MageActorSheet, Mage5eItemSheet } from './sheets.js'

const MODULE_ID = 'mage5e'

Hooks.once('init', () => {
  if (game.system.id !== 'wod5e' || !globalThis.WOD5E) {
    console.error(`${MODULE_ID} | Requires the WoD5E system; not initialising.`)
    return
  }

  // Types declared in module.json are prefixed with the module id by Foundry
  const actorType = `${MODULE_ID}.mage`
  const itemTypes = [`${MODULE_ID}.faction`, `${MODULE_ID}.rote`]

  CONFIG.Actor.dataModels[actorType] = MageActorModel
  CONFIG.Item.dataModels[`${MODULE_ID}.faction`] = FactionItemModel
  CONFIG.Item.dataModels[`${MODULE_ID}.rote`] = RoteItemModel

  const { DocumentSheetConfig } = foundry.applications.apps
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, MageActorSheet, {
    types: [actorType],
    makeDefault: true,
    label: 'Mage5e Mage'
  })
  DocumentSheetConfig.registerSheet(Item, MODULE_ID, Mage5eItemSheet, {
    types: itemTypes,
    makeDefault: true,
    label: 'Mage5e Item'
  })

  console.log(`${MODULE_ID} | Registered ${actorType}, ${itemTypes.join(', ')}`)
})