// @ts-nocheck
/* pixfx.ts — pixelfx integration layer.
   The effect library is MIT © patch-gg (github.com/patch-gg/pixelfx), vendored verbatim in
   ./pixelfx/ (LICENSE + NOTICE.md kept). Every effect here is a small piece of procedural code
   rendered into a pixel frame — no image assets, recolorable, mirrorable.

   This module owns:
   - a curated registry of effects that fit a top-down Khmer dungeon crawler,
   - a budgeted instance pool (cap, per-effect cooldowns, low-power thinning),
   - world-space blitting (combat events at entity positions) and
     screen-space blitting (ambient weather, UI moments),
   - setAmbient(biomeKey) so each realm carries its own weather loop.

   The game calls:  Pfx.tick(dt)   once per frame (update + composite)
                    Pfx.drawWorld(ctx) / Pfx.drawScreen(ctx, W, H) at render time
                    Pfx.spawn(name, x, y, opts) at event sites (always wrapped in try/catch) */

import { createFrame, clearFrame, createFx, composite, hex, mix, scale, WHITE } from './pixelfx/core/index.js';

import * as HitSpark       from './pixelfx/fx/impacts/hit-spark.js';
import * as CritHit        from './pixelfx/fx/impacts/crit-hit.js';
import * as GroundSlam     from './pixelfx/fx/impacts/ground-slam.js';
import * as BigExplosion   from './pixelfx/fx/explosions/big-explosion.js';
import * as SmallExplosion from './pixelfx/fx/explosions/small-explosion.js';
import * as Implosion      from './pixelfx/fx/explosions/implosion.js';
import * as FireRing       from './pixelfx/fx/fire/fire-ring.js';
import * as FlamePillar    from './pixelfx/fx/fire/flame-pillar.js';
import * as Meteor         from './pixelfx/fx/fire/meteor.js';
import * as FrostNova      from './pixelfx/fx/ice/frost-nova.js';
import * as IceShatter     from './pixelfx/fx/ice/ice-shatter.js';
import * as Freeze         from './pixelfx/fx/ice/freeze.js';
import * as ChainLightning from './pixelfx/fx/lightning/chain-lightning.js';
import * as LightningStrike from './pixelfx/fx/lightning/lightning-strike.js';
import * as HolyPillar     from './pixelfx/fx/holy/holy-pillar.js';
import * as Smite          from './pixelfx/fx/holy/smite.js';
import * as Heal           from './pixelfx/fx/holy/heal.js';
import * as DarkExplosion  from './pixelfx/fx/shadow/dark-explosion.js';
import * as Curse          from './pixelfx/fx/shadow/curse.js';
import * as ShadowTendrils from './pixelfx/fx/shadow/shadow-tendrils.js';
import * as LifeSteal      from './pixelfx/fx/shadow/life-steal.js';
import * as EarthSpike     from './pixelfx/fx/nature/earth-spike.js';
import * as Quake          from './pixelfx/fx/nature/quake.js';
import * as SporeBurst     from './pixelfx/fx/nature/spore-burst.js';
import * as DoubleSlash    from './pixelfx/fx/melee/double-slash.js';
import * as SpinSlash      from './pixelfx/fx/melee/spin-slash.js';
import * as HeavyCleave    from './pixelfx/fx/melee/heavy-cleave.js';
import * as HammerSmash    from './pixelfx/fx/melee/hammer-smash.js';
import * as Poof           from './pixelfx/fx/spawn/poof.js';
import * as Disintegrate   from './pixelfx/fx/spawn/disintegrate.js';
import * as ShatterDeath   from './pixelfx/fx/spawn/shatter-death.js';
import * as SoulRise       from './pixelfx/fx/spawn/soul-rise.js';
import * as SpawnPortal    from './pixelfx/fx/spawn/spawn-portal.js';
import * as SummonRise     from './pixelfx/fx/spawn/summon-rise.js';
import * as CollectBurst   from './pixelfx/fx/pickups/collect-burst.js';
import * as ChestOpen      from './pixelfx/fx/pickups/chest-open.js';
import * as LevelUp        from './pixelfx/fx/ui/level-up.js';
import * as Achievement    from './pixelfx/fx/ui/achievement.js';
import * as Confetti       from './pixelfx/fx/ui/confetti.js';
import * as Exclamation    from './pixelfx/fx/ui/exclamation.js';
import * as SlashWipe      from './pixelfx/fx/transitions/slash-wipe.js';
import * as PixelDissolve  from './pixelfx/fx/transitions/pixel-dissolve.js';
import * as Iris           from './pixelfx/fx/transitions/iris.js';
import * as Fog            from './pixelfx/fx/weather/fog.js';
import * as Fireflies      from './pixelfx/fx/weather/fireflies.js';
import * as GodRays        from './pixelfx/fx/weather/god-rays.js';
import * as Rain           from './pixelfx/fx/weather/rain.js';
import * as Snow           from './pixelfx/fx/weather/snow.js';
import * as Blizzard       from './pixelfx/fx/weather/blizzard.js';
import * as Drip           from './pixelfx/fx/water/drip.js';
import * as ManaBurst      from './pixelfx/fx/arcane/mana-burst.js';
import * as ArcaneMissiles from './pixelfx/fx/arcane/arcane-missiles.js';

/* registry: name -> [module, default world scale per effect-px, cooldown ms]
   scale is tuned for this game's world units (enemies ~r 10-30); cooldowns keep
   frequent events (hits, coins) from flooding the pool. */
const REG = {
  'hit-spark':       [HitSpark,       0.80, 70],
  'crit-hit':        [CritHit,        1.05, 120],
  'ground-slam':     [GroundSlam,     1.00, 250],
  'big-explosion':   [BigExplosion,   1.35, 300],
  'small-explosion': [SmallExplosion, 1.00, 200],
  'implosion':       [Implosion,      1.00, 200],
  'fire-ring':       [FireRing,       1.05, 150],
  'flame-pillar':    [FlamePillar,    1.05, 250],
  'meteor':          [Meteor,         1.20, 400],
  'frost-nova':      [FrostNova,      1.10, 150],
  'ice-shatter':     [IceShatter,     1.00, 150],
  'freeze':          [Freeze,         1.00, 300],
  'chain-lightning': [ChainLightning, 1.05, 150],
  'lightning-strike':[LightningStrike,1.10, 250],
  'holy-pillar':     [HolyPillar,     1.05, 200],
  'smite':           [Smite,          1.05, 250],
  'heal':            [Heal,           0.95, 250],
  'dark-explosion':  [DarkExplosion,  1.20, 300],
  'curse':           [Curse,          1.05, 250],
  'shadow-tendrils': [ShadowTendrils, 1.05, 250],
  'life-steal':      [LifeSteal,      1.00, 250],
  'earth-spike':     [EarthSpike,     1.05, 200],
  'quake':           [Quake,          1.20, 350],
  'spore-burst':     [SporeBurst,     1.05, 200],
  'double-slash':    [DoubleSlash,    0.90, 120],
  'spin-slash':      [SpinSlash,      0.90, 120],
  'heavy-cleave':    [HeavyCleave,    1.00, 150],
  'hammer-smash':    [HammerSmash,    1.05, 200],
  'poof':            [Poof,           0.70, 90],
  'disintegrate':    [Disintegrate,   0.85, 150],
  'shatter-death':   [ShatterDeath,   0.95, 150],
  'soul-rise':       [SoulRise,       0.70, 400],
  'spawn-portal':    [SpawnPortal,    1.20, 200],
  'summon-rise':     [SummonRise,     1.05, 200],
  'collect-burst':   [CollectBurst,   0.60, 180],
  'chest-open':      [ChestOpen,      0.90, 300],
  'level-up':        [LevelUp,        0.90, 300],
  'achievement':     [Achievement,    1.00, 500],
  'confetti':        [Confetti,       0.90, 400],
  'exclamation':     [Exclamation,    1.00, 400],
  'slash-wipe':      [SlashWipe,      1.00, 400],
  'pixel-dissolve':  [PixelDissolve,  1.00, 400],
  'iris':            [Iris,           1.00, 400],
  'fog':             [Fog,            1.00, 0],
  'fireflies':       [Fireflies,      1.00, 0],
  'god-rays':        [GodRays,        1.00, 0],
  'rain':            [Rain,           1.00, 0],
  'snow':            [Snow,           1.00, 0],
  'blizzard':        [Blizzard,       1.00, 0],
  'drip':            [Drip,           1.00, 0],
  'mana-burst':      [ManaBurst,      1.05, 150],
  'arcane-missiles': [ArcaneMissiles, 1.05, 200],
} as const;

/* 7-step color ramp dark -> base -> hot -> white, shaped like the effects' own
   default palettes. Pass the result as opts.palette to re-skin an effect per element. */
export function ramp(c) {
  const h = hex(c);
  return [scale(h, 0.30), scale(h, 0.58), h, mix(h, WHITE, 0.30), mix(h, WHITE, 0.55), mix(h, WHITE, 0.80), 0xffffff];
}

/* ambient weather per realm biome key (screen-space loops, subtle alpha so the
   darkness pass and HUD stay readable) */
const AMBIENT = {
  menu:      ['fireflies', { alpha: 0.55, palette: ramp('#ffcf7a') }],
  crypt:     ['fog',       { alpha: 0.42, palette: ramp('#3a3348') }],
  caverns:   ['drip',      { alpha: 0.50 }],
  frost:     ['snow',      { alpha: 0.50 }],
  volcano:   ['fireflies', { alpha: 0.45, palette: ramp('#ff8a2a') }],
  shadow:    ['fog',       { alpha: 0.40, palette: ramp('#5a2a8a') }],
  celestial: ['god-rays',  { alpha: 0.38 }],
};

class Pool {
  enabled = true;
  lowPower = false;
  cap = 26;
  act = [];      // active instances (world + screen + ambient)
  amb = null;    // current ambient instance ref
  ambKey = null; // which ambient is set (menu / biome key)
  cool = {};     // name -> earliest spawn time (ms)

  spawn(name, x, y, o = {}) {
    try {
      const ent = REG[name];
      if (!ent || !this.enabled) return null;
      const [mod, ds, dcd] = ent;
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (!o.force && (this.cool[name] || 0) > now) return null;
      this.cool[name] = now + (o.cd !== undefined ? o.cd : dcd);
      if (this.act.length >= this.cap) return null;
      if (this.lowPower && !o.force && Math.random() < 0.5) return null;
      const meta = mod.meta || {};
      const size = meta.size || [64, 64];
      const mw = size[0], mh = size[1];
      const origin = meta.origin || [mw >> 1, mh - 2];
      const frame = createFrame(mw, mh);
      const cv = document.createElement('canvas');
      cv.width = mw; cv.height = mh;
      const cx = cv.getContext('2d');
      const img = cx.createImageData(mw, mh);
      const opts = { x: origin[0], y: origin[1], seed: o.seed !== undefined ? o.seed : ((Math.random() * 1e9) | 0), flip: !!o.flip };
      if (o.palette) opts.palette = o.palette;
      if (o.aim !== undefined) opts.aim = o.aim;
      if (o.height !== undefined) opts.height = o.height;
      if (o.light !== undefined) opts.light = o.light;
      const inst = createFx(mod, opts);
      const rec = {
        inst, frame, cv, cx, img, x, y,
        s: o.scale !== undefined ? o.scale : ds,
        mode: o.mode || 'world',
        mw, mh, ox: origin[0], oy: origin[1],
        age: 0, stopped: false,
        maxT: o.maxT !== undefined ? o.maxT : (meta.loop ? Infinity : (meta.duration || 1)),
        alpha: o.alpha !== undefined ? o.alpha : 1,
        amb: !!o.amb,
      };
      this.act.push(rec);
      return rec;
    } catch (e) { return null; }
  }

  tick(dt) {
    try {
      for (let i = this.act.length - 1; i >= 0; i--) {
        const a = this.act[i];
        a.age += dt;
        if (!a.stopped && a.maxT < Infinity && a.age >= a.maxT) { a.inst.stop(); a.stopped = true; }
        a.inst.update(dt);
        if (a.inst.done()) { this.act.splice(i, 1); if (a.amb && this.amb === a) this.amb = null; continue; }
        clearFrame(a.frame);
        a.inst.draw(a.frame, 'front');
        composite(a.frame, a.img.data, null);
        a.cx.putImageData(a.img, 0, 0);
      }
    } catch (e) { /* effects never break the game */ }
  }

  drawWorld(ctx, view) {
    try {
      ctx.imageSmoothingEnabled = false;
      for (const a of this.act) {
        if (a.mode !== 'world') continue;
        if (view && (a.x < view.x0 - 240 || a.x > view.x2 + 240 || a.y < view.y0 - 240 || a.y > view.y2 + 240)) continue;
        ctx.globalAlpha = a.alpha;
        ctx.drawImage(a.cv, a.x - a.ox * a.s, a.y - a.oy * a.s, a.mw * a.s, a.mh * a.s);
      }
      ctx.globalAlpha = 1;
    } catch (e) {}
  }

  drawScreen(ctx, W, H) {
    try {
      ctx.imageSmoothingEnabled = false;
      for (const a of this.act) {
        if (a.mode !== 'screen') continue;
        const s = Math.max(W / a.mw, H / a.mh);
        ctx.globalAlpha = a.alpha;
        ctx.drawImage(a.cv, (W - a.mw * s) / 2, (H - a.mh * s) / 2, a.mw * s, a.mh * s);
      }
      ctx.globalAlpha = 1;
    } catch (e) {}
  }

  stopAmbient() {
    try {
      if (this.amb) {
        const i = this.act.indexOf(this.amb);
        if (i >= 0) this.act.splice(i, 1);
      }
      this.amb = null; this.ambKey = null;
    } catch (e) {}
  }

  setAmbient(biomeKey) {
    try {
      this.stopAmbient();
      const m = AMBIENT[biomeKey];
      if (!m) return;
      const o = { mode: 'screen', amb: true, cd: 0, force: true, ...m[1] };
      const savedCap = this.cap; this.cap = Math.max(this.cap, this.act.length + 1);
      this.amb = this.spawn(m[0], 0, 0, o);
      this.ambKey = biomeKey;
      this.cap = savedCap;
    } catch (e) {}
  }

  reset() { try { this.act.length = 0; this.amb = null; this.ambKey = null; this.cool = {}; } catch (e) {} }
}

export const Pfx = new Pool();