# Mage: the Ascension 5th Edition for WoD5E (Foundry VTT module)

A module that adds Mage to the World of Darkness 5e (WoD5E) system, with no changes to that system.

## Status

Early work, not ready for play.

## Rules

This module uses the homebrew rules at https://www.v5homebrew.com/wiki/Mage_the_Ascension_5th_Edition by Yogarpg.

## Credits

- Rules by Yogarpg.
- Other credits to EnterEylisum.
- The WoD5E system by WoD5E-Developers: https://github.com/WoD5E-Developers/wod5e

## Legal

Mage: the Ascension and World of Darkness are trademarks of Paradox Interactive. This is an unofficial fan project.

## Building packs

The compendium packs are compiled from the JSON in `src/<pack>/` into `packs/` (LevelDB). The built `packs/` folder is committed so the GitHub zip installs with packs.

```
npm install
npm run build
```

Close Foundry first, or the build cannot open the pack files.
