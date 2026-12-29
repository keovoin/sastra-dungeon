# Sastra Dungeon

71-class dungeon-crawler browser game. Vite + TypeScript monorepo; the game is
ported 1:1 from the single-file prototype (see file headers in `apps/web/src/`
for provenance line ranges).

## Commands (from repo root)

```
npm install
npm run dev      # vite dev server on :5173
npm run build    # type-check + production build to apps/web/dist
npm run preview  # serve the production build locally
```

## Layout

- `apps/web/` — the game (index.html + src/{main,game,intro,music}.ts, styles.css)
- `apps/web/src/game.ts` — core engine (71 classes, combat, waves, bosses, upgrades, save)
- `apps/web/src/intro.ts` — story cinematic that wraps class selection
- `apps/web/src/music.ts` — WebAudio music engine (M to toggle)
- SOW: `../SOW.md`

## VFX & sound

Combat, spawn, death, UI and weather effects are rendered procedurally by
**[pixelfx](https://github.com/patch-gg/pixelfx)** (MIT © patch-gg), vendored under
`apps/web/src/pixelfx/` (LICENSE + NOTICE.md kept in place). The integration layer
is `apps/web/src/pixfx.ts`: a curated registry with per-effect cooldowns, a budget
cap, and a low-power governor tied to the frame-time monitor. Every spawn is
wrapped so an effect bug can never break gameplay.

## Tests

```
npm run build
npx vite preview --port 4173 &
SMOKE_URL=http://localhost:4173 npm run test:smoke
```

`tests/smoke.mjs` boots the production build headlessly and asserts the shell
renders, all 71 classes list, the Archive opens with four soul tracks and five
bestiary medallions, a run starts, the canvas has a backing store, and no
console or page errors occurred. CI runs the same script on every push
(`.github/workflows/ci.yml`).

## Deploying the security rules

`firestore.rules` is the source of truth and is **not** deployed automatically —
no CI step and no `firebase.json` until this change. To push it:

```
npx firebase login
npm run deploy:rules      # firebase deploy --only firestore:rules
```

The active project is `wholesale-e-com` (`.firebaserc`). Note the client keeps a
fallback: if a ruleset rejects the `meta` field, the save is rewritten without it
so a rules deploy can never cost a player their progress.
