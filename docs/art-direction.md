# Sastra Dungeon — Art Direction & Higgsfield Prompt Pack

Generated-art slots for the game, with the exact prompts to run through the
Higgsfield MCP once credits are available.

## Style anchor (paste VERBATIM into every prompt)

```
hand-painted Khmer/Angkor pixel art, 16-bit SNES-era palette, dark outlines,
warm gold + deep violet + emerald accents, carved laterite stone texture,
temple silhouettes, anamorphic glow, crisp pixels, no text, no watermark
```

## Where the art lands

| Asset type | Destination | Loaded by |
|---|---|---|
| Boss portraits | `apps/web/public/art/boss-<img>.png` | `game.ts` archive screen (`boss-${b.img}.png`) |
| Key art / social | `apps/web/public/art/keyart.png`, `og-image.png` | menu + og meta |
| Hero class sprites | `apps/web/src/heropix.ts` (procedural, not image files) | `hero()` |
| Enemy sprites | `apps/web/src/pixelfam.ts` (`SPRITES` keyed canvas sheets) | `drawPxSprite()` |
| Spell VFX | `apps/web/public/assets/fx_*.png` sheets | `fxassets.ts` (`LISTS`/`ONES`) |

Generated art is **reference/concept**, not a runtime sprite sheet — the engine
draws procedural pixels at `PIX_CHUNK=1`. Use the generated images to guide
`heropix.ts` / `pixelfam.ts` shape language and as boss/key art.

## Characters — 9 archetypes

Each prompt: 1 credit at `gpt_image_2_6` 1k, `aspect_ratio: "3:4"`, transparent
background off.

### Warrior
```
<STYLE ANCHOR> — heroic Khmer temple warrior, laterite armor plates with gold
trim, curved daab sword, bare arms, stone-dust cloak, determined stance,
front-facing three-quarter view, full body, centered
```

### Ranger
```
<STYLE ANCHOR> — Khmer forest ranger, rattan and bark armor, carved recurve
bow, quiver of leaf-fletched arrows, banyan-root cloak, keen eyes, full body
three-quarter view, centered
```

### Mage
```
<STYLE ANCHOR> — Khmer arcane caster, saffron-and-indigo robes, floating
inscribed palm-leaf scroll, a glowing mandala sigil behind the shoulders, full
body three-quarter view, centered
```

### Rogue
```
<STYLE ANCHOR> — Khmer temple thief, wrapped dark linen, twin kris daggers,
face half-hidden under a shadowed hood, spring-loaded sandals, crouched ready
stance, full body three-quarter view, centered
```

### Necromancer
```
<STYLE ANCHOR> — Khmer bone priest, skull crown, rib-bone ritual staff,
tattered funerary cloth, faint green soulfire, gaunt silhouette, full body
three-quarter view, centered
```

### Healer
```
<STYLE ANCHOR> — Khmer apsara healer, flowing celadon robes, lotus halo,
glowing palm-light, gold bangles, serene expression, full body three-quarter
view, centered
```

### Summoner
```
<STYLE ANCHOR> — Khmer spirit caller, horned naga-scale mantle, orb-tipped
staff, a half-summoned serpent coiling behind, full body three-quarter view,
centered
```

### Druid
```
<STYLE ANCHOR> — Khmer forest guardian, living banyan bark armor, antlered
crown, grass-woven mantle, glowing seed in hand, full body three-quarter view,
centered
```

### Demon
```
<STYLE ANCHOR> — Khmer asura demon, crimson skin, four arms, carved fanged
mask, obsidian blade, embers rising from the shoulders, full body
three-quarter view, centered
```

## Spells / VFX families

One sheet per family, `aspect_ratio: "1:1"`, transparent background.

```
<STYLE ANCHOR> — spell VFX sprite sheet, 8 frames left-to-right on a black
strip, [FAMILY] effect, bright core, dark silhouette rim, readable at 32px
```

| Family | Effect |
|---|---|
| `fx_fire_*` | rolling temple-forge flame, ember spiral |
| `fx_frost_*` | rimeshard burst, frost crawl on stone |
| `fx_holy_*` | lotus light column, apsara halo ring |
| `fx_death_*` | green soulfire wisps, skull-shaped smoke |
| `fx_void_*` | violet portal tear, gravity swirl |
| `fx_nature_*` | banyan root whip, leaf storm |
| `fx_stone_*` | laterite shard spray, ground crack |
| `fx_storm_*` | naga lightning arc, rain splash |

## Environments — 6 realms

`aspect_ratio: "16:9"`, no characters.

### I. Angkor Sankranti Crypt (`crypt`)
```
<STYLE ANCHOR> — interior of an ancient Angkor underground crypt, laterite
pillars carved with serpents, torchlight pooling on cracked stone, dust in the
air, deep shadow, stone causeway receding into darkness
```

### II. Ta Prohm Root Caverns (`caverns`)
```
<STYLE ANCHOR> — Ta Prohm-style temple swallowed by banyan roots, green
half-light through the canopy, broken galleries reclaimed by moss, hanging
vines, damp stone
```

### III. Preah Vihear Sky Peak (`frost`)
```
<STYLE ANCHOR> — Preah Vihear temple on a cliff edge at altitude, rime frost on
carved stone, cold blue dawn light, cloud sea below, wind-swept banners
```

### IV. Banteay Srei Sacred Forge (`volcano`)
```
<STYLE ANCHOR> — Banteay Srei pink-sandstone temple turned sacred forge,
glowing lava channels, embers in the air, red-orange rim light on carvings
```

### V. Bayon Shadow Sanctum (`shadow`)
```
<STYLE ANCHOR> — interior of Bayon temple, colossal serene faces half in
darkness, violet shadow, faint candle glow, cold stone, oppressive hush
```

### VI. Phnom Bakheng Celestial Court (`celestial`)
```
<STYLE ANCHOR> — Phnom Bakheng hilltop sanctuary above the clouds, golden
hour light, celestial geometry in the stone, warm white-gold glow, star
specks in the upper sky
```

## Budget notes

- `estimate_image_cost` before every batch; `gpt_image_2_6` was **1 credit** per
  1k image (observed 2026-12-15).
- 9 archetype sheet + 8 VFX families + 6 realms = **23 generations ≈ 23 credits**.
- Higgsfield `use_unlim` is app-gated — rejected from Hermes MCP; only Claude
  chat / Claude Cowork / ChatGPT clients get the unlimited allowance.
