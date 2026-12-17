// Private WoD5E paths: no stable contract, so these break if the system moves files.
import { MortalActorSheet } from '/systems/wod5e/system/actor/mortal-actor-sheet.js'
import { TraitItemSheet } from '/systems/wod5e/system/item/core/trait-item-sheet.js'
import { SPHERES } from './models.js'

const PARADOX_MAX = 5

function hasPermission(sheet) {
  if (sheet.actor.permission >= CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER) return true
  ui.notifications.warn(game.i18n.format('MAGE5E.NoPermission', { name: sheet.actor.name }))
  return false
}

// Paradox can never drop below Permanent Paradox. Like Hunger, it stays editable on a locked sheet.
async function _onParadoxChange(event, target) {
  event.preventDefault()
  if (!hasPermission(this)) return
  const index = parseInt(target.dataset.index)
  const steps = target.parentElement.querySelectorAll('.resource-value-step').length
  if (!(index >= 0 && index < steps)) return
  const permanent = Math.min(this.actor.system.paradox?.permanent ?? 0, PARADOX_MAX)
  await this.actor.update({ 'system.paradox.value': Math.max(index + 1, permanent) })
}

async function _onParadoxEmpty(event) {
  event.preventDefault()
  if (!hasPermission(this)) return
  const permanent = Math.min(this.actor.system.paradox?.permanent ?? 0, PARADOX_MAX)
  await this.actor.update({ 'system.paradox.value': permanent })
}

// Placeholder until spell rolls exist (step 4)
async function _onSphereRoll(event) {
  event.preventDefault()
  ui.notifications.info(game.i18n.localize('MAGE5E.RollsLater'))
}

export class MageActorSheet extends MortalActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ['mage5e'],
    actions: {
      mageParadoxChange: _onParadoxChange,
      mageParadoxEmpty: _onParadoxEmpty,
      mageSphereRoll: _onSphereRoll
    }
  }

  static PARTS = {
    header: { template: 'modules/mage5e/templates/actors/mage-header.hbs' },
    tabs: { template: 'systems/wod5e/display/shared/actors/parts/tab-navigation.hbs' },
    stats: { template: 'systems/wod5e/display/shared/actors/parts/stats.hbs' },
    experience: { template: 'systems/wod5e/display/shared/actors/parts/experience.hbs' },
    spheres: { template: 'modules/mage5e/templates/actors/parts/spheres.hbs' },
    arete: { template: 'modules/mage5e/templates/actors/parts/arete.hbs' },
    features: { template: 'systems/wod5e/display/shared/actors/parts/features.hbs' },
    equipment: { template: 'systems/wod5e/display/shared/actors/parts/equipment.hbs' },
    biography: { template: 'systems/wod5e/display/shared/actors/parts/biography.hbs' },
    notepad: { template: 'systems/wod5e/display/shared/actors/parts/notepad.hbs' },
    settings: { template: 'systems/wod5e/display/shared/actors/parts/actor-settings.hbs' },
    banner: { template: 'systems/wod5e/display/shared/actors/parts/type-banner.hbs' },
    limited: { template: 'systems/wod5e/display/shared/actors/limited-sheet.hbs' }
  }

  tabs = {
    stats: {
      id: 'stats',
      group: 'primary',
      title: 'WOD5E.Tabs.Stats',
      icon: '<i class="fa-regular fa-chart-line"></i>'
    },
    experience: {
      id: 'experience',
      group: 'primary',
      title: 'WOD5E.Tabs.Experience',
      icon: '<i class="fa-solid fa-file-contract"></i>'
    },
    spheres: {
      id: 'spheres',
      group: 'primary',
      title: 'MAGE5E.Spheres',
      icon: '<i class="fa-solid fa-atom"></i>'
    },
    arete: {
      id: 'arete',
      group: 'primary',
      title: 'MAGE5E.AreteTab',
      icon: '<i class="fa-solid fa-hand-sparkles"></i>'
    },
    features: {
      id: 'features',
      group: 'primary',
      title: 'WOD5E.Tabs.Features',
      icon: '<i class="fas fa-gem"></i>'
    },
    equipment: {
      id: 'equipment',
      group: 'primary',
      title: 'WOD5E.Tabs.Equipment',
      icon: '<i class="fa-solid fa-toolbox"></i>'
    },
    biography: {
      id: 'biography',
      group: 'primary',
      title: 'WOD5E.Tabs.Biography',
      icon: '<i class="fas fa-id-card"></i>'
    },
    notepad: {
      id: 'notepad',
      group: 'primary',
      title: 'WOD5E.Tabs.Notes',
      icon: '<i class="fas fa-sticky-note"></i>'
    },
    settings: {
      id: 'settings',
      group: 'primary',
      title: 'WOD5E.Tabs.Settings',
      icon: '<i class="fa-solid fa-gears"></i>'
    }
  }

  async _prepareContext() {
    const data = await super._prepareContext()
    const system = this.actor.system

    // WoD5E has no label for module actor types and would show the raw type id
    const typeLabel = 'TYPES.Actor.mage5e.mage'
    data.currentTypeLabel = typeLabel
    data.actorOptions = { [this.actor.type]: typeLabel }

    data.paradox = system.paradox
    data.arete = system.arete
    data.quintessence = system.quintessence
    data.hubris = system.hubris
    data.faction = this.actor.items.find((item) => item.type === 'mage5e.faction')

    return data
  }

  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options)

    if (partId === 'spheres') {
      context.tab = context.tabs.spheres
      const rotes = this.actor.items.filter((item) => item.type === 'mage5e.rote')
      context.spheres = SPHERES.map((key) => ({
        key,
        label: game.i18n.localize(`MAGE5E.Spheres.${key}`),
        value: this.actor.system.spheres?.[key]?.value ?? 0,
        rotes: rotes.filter((rote) => rote.system.sphere === key)
      }))
    } else if (partId === 'arete') {
      context.tab = context.tabs.arete
    }

    return context
  }
}

export class Mage5eItemSheet extends TraitItemSheet {
  static DEFAULT_OPTIONS = {
    classes: ['mage5e']
  }
}