// Private WoD5E paths: no stable contract, so these break if the system moves files.
import { MortalActorSheet } from '/systems/wod5e/system/actor/mortal-actor-sheet.js'
import { TraitItemSheet } from '/systems/wod5e/system/item/core/trait-item-sheet.js'
import { SPHERES } from './models.js'
import { rollSpell } from './spell-roll.js'
import { rollParadoxCheck, rollHubris, rollDisassociation } from './paradox-check.js'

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

// Selecting a Sphere or rote only changes what the sheet shows, so it is kept on the sheet, not the actor
async function _onSelectSphere(event, target) {
  event.preventDefault()
  this._selectedSphere = target.dataset.sphere
  this._selectedRote = null
  await this.render({ parts: ['spheres'] })
}

async function _onSelectRote(event, target) {
  event.preventDefault()
  const rote = this.actor.items.get(target.dataset.rote)
  if (!rote) return
  this._selectedSphere = rote.system.sphere
  this._selectedRote = rote.id
  await this.render({ parts: ['spheres'] })
}

async function _onCreateRote(event, target) {
  event.preventDefault()
  if (!hasPermission(this)) return
  const sphere = target.dataset.sphere
  if (!SPHERES.includes(sphere)) return
  const sphereName = game.i18n.localize(`MAGE5E.SphereNames.${sphere}`)
  const [rote] = await this.actor.createEmbeddedDocuments('Item', [
    {
      name: game.i18n.format('MAGE5E.NewRote', { sphere: sphereName }),
      type: 'mage5e.rote',
      system: { sphere }
    }
  ])
  if (rote) {
    this._selectedSphere = sphere
    this._selectedRote = rote.id
    await this.render({ parts: ['spheres'] })
  }
}

// Sphere or rote click: open the spell roll popup. A rote click also passes the rote item.
async function _onSphereRoll(event, target) {
  event.preventDefault()
  if (!hasPermission(this)) return
  const rote = target.dataset.rote ? this.actor.items.get(target.dataset.rote) : null
  const sphere = rote?.system.sphere ?? target.dataset.sphere
  if (!SPHERES.includes(sphere)) return
  await rollSpell({ actor: this.actor, sphere, rote })
}

// Roll Paradox button (header and Arete tab) and Hubris roll button
async function _onParadoxCheck(event) {
  event.preventDefault()
  if (!hasPermission(this)) return
  await rollParadoxCheck({ actor: this.actor })
}

async function _onHubrisRoll(event) {
  event.preventDefault()
  if (!hasPermission(this)) return
  await rollHubris({ actor: this.actor })
}

async function _onDisassociationRoll(event) {
  event.preventDefault()
  if (!hasPermission(this)) return
  await rollDisassociation({ actor: this.actor })
}

export class MageActorSheet extends MortalActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ['mage5e'],
    actions: {
      mageParadoxChange: _onParadoxChange,
      mageParadoxEmpty: _onParadoxEmpty,
      mageParadoxCheck: _onParadoxCheck,
      mageHubrisRoll: _onHubrisRoll,
      mageDisassociationRoll: _onDisassociationRoll,
      mageSphereRoll: _onSphereRoll,
      mageSelectSphere: _onSelectSphere,
      mageSelectRote: _onSelectRote,
      mageCreateRote: _onCreateRote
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
      const rotes = this.actor.items
        .filter((item) => item.type === 'mage5e.rote')
        .sort((a, b) => a.system.level - b.system.level || a.name.localeCompare(b.name))
      const selectedRote = rotes.find((rote) => rote.id === this._selectedRote)
      const selectedKey = selectedRote?.system.sphere ?? this._selectedSphere
      context.spheres = SPHERES.map((key) => ({
        key,
        label: game.i18n.localize(`MAGE5E.SphereNames.${key}`),
        value: this.actor.system.spheres?.[key]?.value ?? 0,
        selected: key === selectedKey,
        rotes: rotes
          .filter((rote) => rote.system.sphere === key)
          .map((rote) => ({ id: rote.id, name: rote.name, img: rote.img, selected: rote.id === selectedRote?.id }))
      }))
      context.selectedSphere = context.spheres.find((sphere) => sphere.selected)
      if (selectedRote) {
        context.selectedRote = selectedRote
        context.selectedRoteDescription = await foundry.applications.ux.TextEditor.implementation.enrichHTML(
          selectedRote.system.description || ''
        )
      }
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