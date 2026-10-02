# Rules-Aware Variable Effects for 5e

A Foundry VTT module for creating D&D 5e Active Effects with native dnd5e filters, computed values, and extra change operations.
Personal, non-commercial use is permitted subject to the terms in [LICENSE](https://github.com/thatlonelybugbear/rave5e/blob/main/LICENSE). No other rights are granted without the author's written permission.

## Release Status

Known early-release limits:

- Requires Foundry VTT 14.365 or newer and supports dnd5e 5.3.3.
- Evaluation uses the affected actor and, where applicable, the current item or activity being rolled. It does not inspect targets or roll dialog choices.
- Native filters use dnd5e's missing-path behavior. Legacy Rave conditions retain their original missing-path guards through runtime migration.
- Rave 5e changes are saved on the Active Effect. If the module is disabled, those changes stay there, but they only become Rave-editable and affect behavior again when the module is re-enabled.

## How to Use

Create or edit an Active Effect and add a change row. Select `Rave 5e` as its change type, choose the attribute key, and open the Rave 5e Editor. The editor generates a small JSON value. `op` says what to do, `value` is what to apply, and `when` contains a native dnd5e filter: `k` is the data path, `o` the comparison or group, and `v` the comparison value or child filters.

Inline example:

```json
{ "op": "add", "value": 2, "when": { "path": "attributes.ac.equippedArmor", "exists": false } }
```

This means: add 2 when the actor has no equipped armor.

Conditions can check normal dnd5e actor data, plus extra Rave 5e paths for items, owned effects, and movement.

## Examples

### Unarmored Defense (Monk)

While you aren't wearing armor or wielding a Shield, your base Armor Class equals 10 plus your Dexterity and Wisdom modifiers.

Active Effect change:

| Key | Type | Value |
| --- | --- | --- |
| `system.attributes.ac.calc` | `Rave 5e` | `{"op":"override","value":"custom","when":{"all":[{"path":"attributes.ac.equippedArmor","exists":false},{"path":"attributes.ac.equippedShield","exists":false}]}}` |
| `system.attributes.ac.formula` | `Rave 5e` | `{"op":"override","value":"10 + @abilities.dex.mod + @abilities.wis.mod","when":{"all":[{"path":"attributes.ac.equippedArmor","exists":false},{"path":"attributes.ac.equippedShield","exists":false}]}}` |

### Unarmored Movement (Monk)

While you aren't wearing armor or wielding a Shield, your speed increases by your Monk movement scale value.

Active Effect change:

| Key | Type | Value |
| --- | --- | --- |
| `system.attributes.movement.walk` | `Rave 5e` | `{"op":"add","value":"@scale.monk.unarmored-movement","when":{"all":[{"path":"attributes.ac.equippedArmor","exists":false},{"path":"attributes.ac.equippedShield","exists":false}]}}` |

### Unarmored Defense (Barbarian)

While you aren't wearing any armor, your base Armor Class equals 10 plus your Dexterity and Constitution modifiers. You can use a Shield and still gain this benefit.

Active Effect change:

| Key                            | Type      | Value                                                                                                                                   |
| ------------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `system.attributes.ac.calc`    | `Rave 5e` | `{"op":"override","value":"custom","when":{"path":"attributes.ac.equippedArmor","exists":false}}`                                       |
| `system.attributes.ac.formula` | `Rave 5e` | `{"op":"override","value":"10 + @abilities.dex.mod + @abilities.con.mod","when":{"path":"attributes.ac.equippedArmor","exists":false}}` |

### Scimitar Attack Bonus

Add +2 to attack rolls made with an item named Scimitar.

Active Effect change:

| Key                          | Type      | Value                                                                  |
| ---------------------------- | --------- | ---------------------------------------------------------------------- |
| `system.bonuses.mwak.attack` | `Rave 5e` | `{"op":"add","value":"2","when":{"path":"item.name","eq":"Scimitar"}}` |

### Scimitar Fire Damage

Add 2d6 fire damage to damage rolls made with an item named Scimitar.

Active Effect change:

| Key                          | Type      | Value                                                                          |
| ---------------------------- | --------- | ------------------------------------------------------------------------------ |
| `system.bonuses.mwak.damage` | `Rave 5e` | `{"op":"add","value":"2d6[fire]","when":{"path":"item.name","eq":"Scimitar"}}` |

## Item-aware Changes

Rave 5e can make changes depend on the item being prepared or rolled in two ways.

### Actor Bonus Keys

Use keys such as `system.bonuses.mwak.attack` and `system.bonuses.mwak.damage` when you want to add an attack or damage bonus for matching items. For example, you can add cold damage only when the item is named Dagger or Staff.

Example:

| Key                          | Type      | Value                                                                                  |
| ---------------------------- | --------- | -------------------------------------------------------------------------------------- |
| `system.bonuses.mwak.damage` | `Rave 5e` | `{"op":"add","value":"2d8[cold]","when":{"path":"item.name","in":["Dagger","Staff"]}}` |

### Direct Item Preparation Keys

Use item keys such as `activities[<activity-id>].damage.parts`, `system.damage.types`, `name`, or `img` when you want the owned item itself to temporarily change. This can work like a conditional enchantment without permanently editing the item.

Example:

| Key                               | Type      | Value                                                                           |
| --------------------------------- | --------- | ------------------------------------------------------------------------------- |
| `activities[attack].damage.parts` | `Rave 5e` | `{"op":"add","value":["2d6","fire"],"when":{"path":"item.type","eq":"weapon"}}` |

Add fire to the available damage types for matching item damage parts:

| Key                   | Type      | Value                                                                           |
| --------------------- | --------- | ------------------------------------------------------------------------------- |
| `system.damage.types` | `Rave 5e` | `{"op":"add","value":"[fire]","when":{"path":"item.name","includes":"Dagger"}}` |

### Runtime Item Changes

Enable Runtime when an item change needs activity-use data such as scaling choices. Runtime changes are evaluated during activity use instead of normal item preparation.

In the Rave 5e Editor, the inline Runtime checkbox adds `"runtimeOnly":true` to the generated JSON. Use it when the value or condition needs data that only exists while an activity is being used, such as `@scaling`, `@scaling.increase`, or the current `activity`.

Example: set a spherical save template size from the chosen scaling value and the scene grid distance.

| Key | Type | Value |
| --- | --- | --- |
| `activities[save].target.template.size` | `Rave 5e` | `{"op":"override","value":"@scaling * @gridDistance","when":{"all":[{"path":"activity.target.template.type","eq":"sphere"},{"path":"scaling.increase","gt":0}]},"runtimeOnly":true}` |

### Runtime Damage Resistance, Immunity, and Vulnerability

Use `"phase":"damageCalculation"` on `system.traits.dr.value`, `system.traits.di.value`, or `system.traits.dv.value` to change the cloned traits used for one incoming damage calculation. Supported operations are `add` and `subtract`; values may be a damage type, `ALL`, or an array of those values.

| Key | Type | Value |
| --- | --- | --- |
| `system.traits.dr.value` | `Rave 5e` | `{"op":"add","value":"ALL","when":{"path":"item.type","eq":"spell"},"phase":"damageCalculation"}` |

Damage-calculation conditions can inspect `target`, `attacker`, `item`, `activity`, `damages`, `options`, and `damageCalculation`. The change is ignored when the originating activity or item is unavailable. This integration affects the core D&D5e/BM5E mitigation path; Midi-QOL damage mitigation is not currently supported because BM5E does not perform its trait calculation for Midi damage.

### Conditional Condition Immunity

Condition immunity can be conditional too. This also applies when dnd5e creates condition effects from normal statuses or rider statuses.

Example: gain immunity to poisoned only when the origin item name contains Elf Poison.

| Key                      | Type      | Value                                                                                 |
| ------------------------ | --------- | ------------------------------------------------------------------------------------- |
| `system.traits.ci.value` | `Rave 5e` | `{"op":"add","value":"poisoned","when":{"path":"item.name","includes":"Elf Poison"}}` |

Custom condition immunity names are stored by dnd5e as a semicolon-separated string. Conditional handling for custom trait text such as `system.traits.ci.custom` is intentionally deferred for a later pass.

## Paths You Can Check

Paths marked `*` are added by Rave 5e. Paths marked `**` are exposed by Rave 5e but depend on dnd5e's preparation phase and may be `0` when the system has not prepared them.

| Path | Meaning |
| --- | --- |
| `item.name` | The item's name, when Rave is checking a specific item. |
| `item.identifier` | The item's identifier, when available. |
| `item.id` | The item's id, when available. |
| `item.type` | The item's type, such as `weapon`, `spell`, or `equipment`. |
| `item.uuid` | The item's UUID, when available. |
| `activity.name` | The rolling activity's name, when available. |
| `activity.id` | The rolling activity's id, when available. |
| `activity.type` | The rolling activity's type, when available. |
| `activity.uuid` | The rolling activity's UUID, when available. |
| `gridDistance` | The current scene grid distance. Use `@gridDistance` inside formula-style values. |
| `attributes.hp.pct` ** | Current hit points as a percentage of maximum hit points. |
| `attributes.hp.max` ** | Maximum hit points prepared by dnd5e. |
| `attributes.hp.effectiveMax` ** | Effective maximum hit points prepared by dnd5e. |
| `attributes.hd.pct` ** | Current hit dice as a percentage of maximum hit dice. |
| `attributes.encumbrance.pct` ** | Current encumbrance as a percentage of maximum encumbrance. |
| `items.names` | Actor item names. |
| `items.<id>.*` | Actor item data by item id, including `name`, `uuid`, `id`, `identifier`, `type`, `systemType`, `uses`, `equipped`, `properties`, `mastery`, `magicalBonus`, `rarity`, and `attuned`. |
| `items.<type>.names` | Actor item names grouped by item type. |
| `equippedItems.names` | Equipped actor item names. |
| `equippedItems.identifiers` | Equipped actor item identifiers. |
| `effects.names` | Enabled actor and owned-item effect names visible to Rave. |
| `effect.<id>.*` | Enabled actor or owned-item effect data by effect id, including `name`, `uuid`, `id`, `disabled`, and `suppressed`. |
| `flags.*` | Actor flags that currently exist on the actor. |
| `movementLastSegment` | Combat movement cost for the actor token's most recent movement segment, when an active combat and token are available. |
| `movementTurn` | Accumulated combat movement cost for the actor token, when an active combat and token are available. |

## Change Operations

`op` controls what happens when the condition passes.

| op          | Effect                                                                           |
| ----------- | -------------------------------------------------------------------------------- |
| `add`       | Adds the value to the target.                                                    |
| `subtract`  | Subtracts the value from the target.                                             |
| `override`  | Replaces the target with the value.                                              |
| `upgrade`   | Replaces the target only if the value is higher.                                 |
| `downgrade` | Replaces the target only if the value is lower.                                  |
| `multiply`  | Multiplies the target by the value.                                              |
| `toggle`    | Adds or removes the value from Set and array targets, or flips a boolean target. |

## Conditions

Conditions check actor data and Rave 5e's added paths using the [dnd5e filter format](https://github.com/foundryvtt/dnd5e/wiki/Filters). Comparison and group options come from the installed system, and dnd5e evaluates its native comparisons and groups. Case-sensitive text comparisons are labeled `Contains (case sensitive)`, `Startswith (case sensitive)`, and `Endswith (case sensitive)`; their `i` variants are labeled `Contains`, `Startswith`, and `Endswith`.

| Condition | Native filter example |
| --- | --- |
| equals | `{"k":"abilities.dex.mod","o":"exact","v":3}` |
| greater than | `{"k":"attributes.hp.value","o":"gt","v":0}` |
| collection membership | `{"k":"traits.languages.value","o":"has","v":"elvish"}` |
| case-insensitive text containment | `{"k":"item.name","o":"icontains","v":"dagger"}` |
| nonempty value | `{"k":"effects.names","o":"empty","v":false}` |
| all pass | `{"o":"AND","v":[{"k":"attributes.hp.pct","o":"gt","v":50},{"k":"traits.languages.value","o":"has","v":"elvish"}]}` |
| invert a comparison | `{"o":"NOT","v":{"k":"item.type","o":"exact","v":"spell"}}` |

Rave adds `raveExists` (path presence, including a present undefined value), `raveDefined` (value is not undefined), `raveTruthy` (JavaScript truthiness), `raveIncludes` (text substring or structural array/Set membership), and `raveGt`, `raveGte`, `raveLt`, `raveLte` (finite numeric coercion). These comparisons use the same `k`/`o`/`v` shape and are available in Rave changes only. Native dnd5e condition fields offer native comparisons only. Set/array toggle operations and Rave value expressions remain available.

Existing Rave change values are migrated in memory when evaluated. Opening the editor migrates the draft, and Apply saves the new filter representation. Migration does not update stored effects or items during preparation. It preserves legacy truthiness, path presence, missing-path guards, substring and structural membership, and numeric coercion. For example, `{"path":"x","ne":1}` becomes an `AND` of `raveDefined` and `NOT exact`, so a missing `x` continues to fail. Filters the visual editor cannot represent, including consecutive `NOT` groups, remain editable as JSON.

The following legacy examples remain supported:

| Condition                              | Example                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| path has a value                       | `{"path":"attributes.ac.equippedArmor"}`                                                               |
| path exists                            | `{"path":"attributes.ac.equippedArmor","exists":true}`                                                 |
| path missing                           | `{"path":"attributes.ac.equippedArmor","exists":false}`                                                |
| equals                                 | `{"path":"abilities.dex.mod","eq":3}`                                                                  |
| not equals                             | `{"path":"details.type.value","ne":"undead"}`                                                          |
| greater than                           | `{"path":"attributes.hp.value","gt":0}`                                                                |
| greater or equal                       | `{"path":"abilities.str.value","gte":13}`                                                              |
| less than                              | `{"path":"attributes.hp.value","lt":10}`                                                               |
| less or equal                          | `{"path":"attributes.exhaustion","lte":2}`                                                             |
| actor value is one of these values     | `{"path":"details.type.value","in":["humanoid","fiend"]}`                                              |
| actor array or Set contains this value | `{"path":"traits.languages.value","includes":"elvish"}`                                                |
| all pass                               | `{"all":[{"path":"attributes.hp.pct","gt":50},{"path":"attributes.ac.equippedArmor","exists":false}]}` |
| any passes                             | `{"any":[{"path":"traits.di.value","includes":"fire"},{"path":"traits.dr.value","includes":"fire"}]}`  |
| not                                    | `{"not":{"path":"attributes.ac.equippedArmor"}}`                                                       |

## Values

`value` can be a literal or a small numeric expression.

| Value          | Example                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| literal number | `2`                                                                     |
| literal string | `"elvish"`                                                              |
| actor path     | `{"path":"abilities.dex.mod"}`                                          |
| add            | `{"add":[1,{"path":"abilities.dex.mod"}]}`                              |
| subtract       | `{"sub":[{"path":"attributes.hp.max"},{"path":"attributes.hp.value"}]}` |
| multiply       | `{"mul":[2,{"path":"prof"}]}`                                           |
| divide         | `{"div":[{"path":"attributes.hp.max"},2]}`                              |
| floor          | `{"floor":{"div":[{"path":"attributes.hp.max"},2]}}`                    |
| ceil           | `{"ceil":{"div":[{"path":"attributes.hp.max"},2]}}`                     |
| round          | `{"round":{"div":[{"path":"attributes.hp.max"},2]}}`                    |
| absolute       | `{"abs":-2}`                                                            |
| minimum        | `{"min":[1,2,3]}`                                                       |
| maximum        | `{"max":[1,2,3]}`                                                       |

Formula-style strings can also use roll-data references directly:

| Value                   | Example                                          |
| ----------------------- | ------------------------------------------------ |
| actor formula           | `"10 + @abilities.dex.mod + @abilities.wis.mod"` |
| runtime scaling formula | `"@scaling * @gridDistance"`                     |

Use the `@` prefix for roll-data references in formula-style strings.
