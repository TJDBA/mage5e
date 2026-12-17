// Placeholder data models. Field names follow the earlier in-system Mage build.
// Rolls, Paradox dice and rules logic come in later steps.
const fields = foundry.data.fields

export const SPHERES = [
  'correspondence',
  'entropy',
  'forces',
  'life',
  'matter',
  'mind',
  'prime',
  'spirit',
  'time'
]

export class MageActorModel extends WOD5E.WoDActorModel {
  static defineSchema() {
    const schema = super.defineSchema()

    schema.arete = new fields.SchemaField({
      value: new fields.NumberField({ initial: 1 })
    })

    schema.spheres = new fields.SchemaField(
      Object.fromEntries(
        SPHERES.map((key) => [
          key,
          new fields.SchemaField({ value: new fields.NumberField({ initial: 0 }) })
        ])
      )
    )

    schema.paradox = new fields.SchemaField({
      value: new fields.NumberField({ initial: 0 }),
      max: new fields.NumberField({ initial: 5 }),
      permanent: new fields.NumberField({ initial: 0 })
    })

    schema.quintessence = new fields.SchemaField({
      value: new fields.NumberField({ initial: 0, min: 0 })
    })

    schema.hubris = new fields.SchemaField({
      value: new fields.NumberField({ initial: 0 }),
      quiet: new fields.NumberField({ initial: 0 }),
      quietType: new fields.StringField({ initial: '' })
    })

    return schema
  }
}

export class FactionItemModel extends WOD5E.WoDItemModel {
  static defineSchema() {
    const schema = super.defineSchema()
    schema.focus = new fields.HTMLField({ initial: '' })
    return schema
  }
}

export class RoteItemModel extends WOD5E.WoDItemModel {
  static defineSchema() {
    const schema = super.defineSchema()
    schema.level = new fields.NumberField({ initial: 0 })
    schema.cost = new fields.NumberField({ initial: 0 })
    schema.sphere = new fields.StringField({ initial: 'correspondence' })
    schema.isRote = new fields.BooleanField({ initial: false })
    return schema
  }
}