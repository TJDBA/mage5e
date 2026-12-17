// Private WoD5E paths: no stable contract, so these break if the system moves files.
import { MortalActorSheet } from '/systems/wod5e/system/actor/mortal-actor-sheet.js'
import { TraitItemSheet } from '/systems/wod5e/system/item/core/trait-item-sheet.js'

// Step 1: the Mortal sheet as-is. Mage tabs and partials come later.
export class MageActorSheet extends MortalActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ['mage5e']
  }
}

export class Mage5eItemSheet extends TraitItemSheet {
  static DEFAULT_OPTIONS = {
    classes: ['mage5e']
  }
}