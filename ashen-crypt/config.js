// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (ashen-crypt-run.html); the tweak panel, an add-on, writes them back here.
// Values are taken 1:1 from the pygame version's settings.py / skulls.py / enemies.py / boss.py.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from ?seed= or the clock (this one for ?scene= checks)
  v06_content: { value: /[?&]v06=0(&|$)/.test(location.search) ? 0 : 1, min: 0, max: 1, step: 1 }, // v0.6 content switch; ?v06=0 = exact v0.5 behaviour (read at load, before anything registers)
  v06_vfx: { value: 1, min: 0, max: 1, step: 0.05 },             // v0.6 effect density (perf ladder lowers it to 0.5)
  wp_hold_s: { value: 0.25, min: 0.1, max: 0.6, step: 0.01 },    // s of holding J after a swing before a weapon charge arms
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  render_scale_max: { value: 3, min: 0.75, max: 3, step: 0.25 }, // canvas pixels per view pixel (960x540 view): figures, effects, HUD, text
  world_scale_max: { value: 3, min: 0.5, max: 3, step: 0.25 }, // the same for the room layer (background, floor, light, back fog): the costliest pixels

  // --- Combat feel (most-tuned first) ---
  attack_cost: { value: 10, min: 0, max: 50, step: 1 },          // stamina per light attack
  dodge_cost: { value: 25, min: 0, max: 60, step: 1 },           // stamina per dodge
  dodge_time: { value: 0.35, min: 0.15, max: 0.8, step: 0.01 },  // s, roll length
  dodge_speed: { value: 560, min: 200, max: 1000, step: 10 },    // px/s
  dodge_iframe_start: { value: 0.02, min: 0, max: 0.2, step: 0.01 }, // s into the dodge
  dodge_iframe_end: { value: 0.27, min: 0.05, max: 0.8, step: 0.01 }, // s into the dodge
  hurt_iframes: { value: 0.6, min: 0, max: 2, step: 0.05 },      // s invulnerable after a hit
  input_buffer: { value: 0.15, min: 0, max: 0.5, step: 0.01 },   // s an action press is remembered
  hitstop_hit: { value: 0.045, min: 0, max: 0.2, step: 0.005 },  // s freeze on landing a hit
  hitstop_hurt: { value: 0.06, min: 0, max: 0.2, step: 0.005 },  // s freeze on taking a hit
  shake_scale: { value: 1, min: 0, max: 2, step: 0.1 },          // screen-shake multiplier

  // --- Movement ---
  gravity: { value: 2200, min: 800, max: 4000, step: 50 },       // px/s²
  jump_speed: { value: 780, min: 400, max: 1200, step: 10 },     // px/s
  jump_cut: { value: 0.45, min: 0.1, max: 1, step: 0.05 },       // vy multiplier when jump released early
  max_fall: { value: 1200, min: 400, max: 2400, step: 50 },      // px/s
  coyote_time: { value: 0.1, min: 0, max: 0.3, step: 0.01 },     // s
  jump_buffer: { value: 0.12, min: 0, max: 0.3, step: 0.01 },    // s
  fall_gravity_mult: { value: 1.35, min: 1, max: 3, step: 0.05 },
  apex_hang_speed: { value: 90, min: 0, max: 300, step: 10 },    // px/s, |vy| below this = apex
  apex_hang_mult: { value: 0.5, min: 0.1, max: 1, step: 0.05 },
  camera_lookahead: { value: 60, min: 0, max: 200, step: 5 },    // px

  // --- Player ---
  player_hp: { value: 100, min: 20, max: 300, step: 5 },
  player_stamina: { value: 70, min: 20, max: 300, step: 5 },
  stamina_regen: { value: 45, min: 5, max: 150, step: 1 },       // per second
  stamina_delay: { value: 0.6, min: 0, max: 2, step: 0.05 },     // s before regen starts
  swap_cd: { value: 0.5, min: 0, max: 2, step: 0.05 },           // s
  flask_charges: { value: 2, min: 0, max: 8, step: 1 },
  flask_heal: { value: 45, min: 5, max: 150, step: 5 },
  flask_time: { value: 0.8, min: 0.2, max: 2, step: 0.05 },      // s

  // --- Marrow Resonance ---
  resonance_window: { value: 0.3, min: 0.05, max: 1, step: 0.01 }, // s after a hit to swap
  resonance_mult: { value: 1.5, min: 1, max: 3, step: 0.05 },
  resonance_stamina: { value: 20, min: 0, max: 60, step: 1 },

  // --- Ash Echo ---
  echo_seconds: { value: 4, min: 1, max: 10, step: 0.5 },        // s of recording replayed
  echo_damage_mult: { value: 0.5, min: 0, max: 2, step: 0.05 },  // of the skull's damage

  // --- Bonfire levelling ---
  vigor_hp: { value: 12, min: 1, max: 40, step: 1 },             // +max HP per level
  endurance_stamina: { value: 7, min: 1, max: 40, step: 1 },    // +max stamina per level
  strength_mult: { value: 0.1, min: 0.01, max: 0.5, step: 0.01 },// +damage per level
  level_base_cost: { value: 80, min: 10, max: 400, step: 5 },    // souls
  level_cost_growth: { value: 1.15, min: 1, max: 2, step: 0.01 },

  // --- Run and challenge ramp ---
  final_depth: { value: 3, min: 1, max: 6, step: 1 },            // floor whose boss ends the run
  enemy_hp_per_depth: { value: 0.35, min: 0, max: 1, step: 0.05 },
  enemy_dmg_per_depth: { value: 0.2, min: 0, max: 1, step: 0.05 },
  enemy_souls_per_depth: { value: 0.5, min: 0, max: 2, step: 0.05 },
  enemies_per_room_max: { value: 6, min: 1, max: 12, step: 1 },
  boss_hp: { value: 700, min: 100, max: 3000, step: 50 },
  boss_hp_per_depth: { value: 0.4, min: 0, max: 1, step: 0.05 },
  boss_dmg: { value: 1.15, min: 0.5, max: 3, step: 0.05 },         // all damage the hero takes in a boss's room x this
  boss_souls: { value: 500, min: 0, max: 3000, step: 50 },
  soul_gain: { value: 0.6, min: 0.1, max: 2, step: 0.05 },       // share of a kill's souls that is paid out (bosses too)
  cache_souls: { value: 90, min: 0, max: 600, step: 10 },        // souls x depth in a treasure room's chest
  landing_heal: { value: 0.5, min: 0, max: 1, step: 0.05 },      // share of the missing HP given back on arriving at floor 2 and 3 (no bonfire there)
  arrow_speed: { value: 520, min: 200, max: 1000, step: 10 },    // px/s
  arrow_gravity: { value: 300, min: 0, max: 1000, step: 10 },    // px/s²
  // --- [player variety] ---
  pc_chain_window: { value: 0.35, min: 0.05, max: 0.5, step: 0.01 }, // s after a swing ends in which J chains into the next hit
  pc_hit2_dmg: { value: 1.0, min: 0.5, max: 2, step: 0.05 },        // chain hit 2 (backhand) damage multiplier
  pc_fin_dmg: { value: 1.6, min: 1, max: 3, step: 0.05 },           // chain hit 3 (finisher) damage multiplier
  // v0.8 combo (design/v08/oynanis-elestirileri.md): down, up, thrust in ~0.6 s (Wanderer), then no attack for pc_combo_lock s
  pc_swing_time: { value: 0.56, min: 0.3, max: 1.5, step: 0.02 },   // hits 1 and 2: multiplier on the skull's atk_time
  pc_air_time: { value: 0.8, min: 0.3, max: 1.5, step: 0.02 },      // air slash: multiplier on atk_time
  pc_min_swing: { value: 0.13, min: 0.05, max: 0.3, step: 0.01 },   // s, no swing is shorter (the fast skulls stay readable)
  pc_combo_lock: { value: 0.8, min: 0, max: 3, step: 0.05 },        // s without attacks after the third hit
  pc_crouch_h: { value: 28, min: 20, max: 50, step: 1 },             // crouch: body height, px (52 standing); arrows fly over it
  pc_crouch_move: { value: 0.45, min: 0, max: 1, step: 0.05 },       // crouch: share of the run speed
  sw_enabled: { value: 1, min: 0, max: 1, step: 1 },                 // Second Wind: rise once per bonfire
  sw_hp: { value: 0.5, min: 0.05, max: 1, step: 0.05 },              // Second Wind: share of max HP on rising
  sw_time: { value: 1.9, min: 0.6, max: 5, step: 0.1 },              // Second Wind: s from the fall to standing
  sw_iframes: { value: 1.5, min: 0, max: 5, step: 0.1 },             // Second Wind: s untouchable after rising
  em_ebb_dmg: { value: 0.85, min: 0.3, max: 2, step: 0.05 },         // Ebb: own damage while Slack Tide runs (its strength is the slow)
  pc_hold_knock: { value: 0.12, min: 0, max: 1, step: 0.02 },       // hits 1 and 2: share of the knockback kept, so the combo stays in reach
  pc_step_in: { value: 190, min: 0, max: 500, step: 10 },           // px/s forward step as hits 2 and 3 start
  pc_dmg: { value: 1.25, min: 0.5, max: 3, step: 0.05 },            // ground combo damage: partly makes up for the lock; a Hollow (60 HP) falls to Wanderer's third hit
  pc_wick_big: { value: 1.8, min: 1, max: 4, step: 0.1 },           // Wick's third fireball: size multiplier
  sp_free_cd: { value: 5, min: 0.5, max: 20, step: 0.5 },           // s between uses of U, and of Down+U; no Ember
  pc_fin_time: { value: 0.75, min: 0.3, max: 2, step: 0.05 },       // finisher (thrust) duration and active-window multiplier
  pc_fin_reach: { value: 1.45, min: 1, max: 2, step: 0.05 },         // finisher hitbox size multiplier
  pc_pogo_speed: { value: 520, min: 0, max: 900, step: 10 },        // px/s upward bounce on an air slash's first hit
  pc_air_move: { value: 0.8, min: 0.2, max: 1, step: 0.05 },        // horizontal speed multiplier during an air slash
  pc_air_fwd: { value: 10, min: -20, max: 40, step: 1 },            // px the air-slash box sits ahead of the player's center
  // --- [meta] ---
  meta_candles: { value: 3, min: 0, max: 8, step: 1 },              // candles (spare lives) a run starts with
  meta_embers_floor: { value: 6, min: 0, max: 100, step: 1 },      // embers per floor reached at run end
  meta_embers_boss: { value: 15, min: 0, max: 200, step: 1 },       // embers per boss killed
  meta_souls_per_ember: { value: 35, min: 1, max: 200, step: 1 },   // souls held at run end per ember
  meta_offer_embers: { value: 20, min: 0, max: 200, step: 1 },      // embers for a Bonfire Offering
  enemy_scale: { value: 1.2, min: 0.8, max: 1.6, step: 0.02 },      // enemies (not bosses): drawn size and the body your blows hit
  player_scale: { value: 0.9, min: 0.6, max: 1.2, step: 0.02 },     // the hero's drawn size
  an_crouch_drop: { value: 14, min: 0, max: 20, step: 0.5 },        // px the hips sink in a full crouch
  an_crouch_fold: { value: 0.6, min: 0, max: 1.2, step: 0.05 },     // rad the torso folds forward in a full crouch
  skull_drop_chance: { value: 0.05, min: 0, max: 1, step: 0.01 },   // chance a killed enemy (not a boss) drops a random skull
  start_fights: { value: 2, min: 0, max: 4, step: 1 },              // plain fights that open floor 1, before any shop, shrine or elite
  hub_start_x: { value: 880, min: 70, max: 1200, step: 10 },        // where the hero stands in the hub at the start of a run
  meta_locked_skull_chance: { value: 0.35, min: 0, max: 1, step: 0.05 }, // chance a locked skull still appears on a floor
  meta_cost_1: { value: 40, min: 0, max: 500, step: 5 },            // embers, first shrine tier
  meta_cost_2: { value: 90, min: 0, max: 800, step: 5 },            // embers, second shrine tier
  meta_cost_3: { value: 160, min: 0, max: 1200, step: 5 },          // embers, third shrine tier
  meta_vigor_pct: { value: 0.08, min: 0, max: 0.3, step: 0.01 },    // +max HP fraction per Marrow shrine tier
  // --- [combat] ---
  cb_ember_hit: { value: 6, min: 0, max: 30, step: 1 },              // Ember per landed hit
  cb_ember_perfect: { value: 20, min: 0, max: 60, step: 1 },         // Ember per perfect dodge
  cb_ember_stagger: { value: 15, min: 0, max: 50, step: 1 },         // Ember for a kill or for breaking a windup/shield
  cb_ember_decay: { value: 5, min: 0, max: 30, step: 0.5 },          // Ember lost per second with no enemy alive
  cb_perfect_window: { value: 0.15, min: 0.02, max: 0.35, step: 0.01 }, // s from dodge start that counts as perfect
  cb_perfect_slow_scale: { value: 0.35, min: 0.05, max: 1, step: 0.05 }, // time scale after a perfect dodge
  cb_perfect_slow_time: { value: 0.15, min: 0, max: 1, step: 0.01 },  // real s of that slow-mo
  cb_final_slow_scale: { value: 0.4, min: 0.05, max: 1, step: 0.05 }, // time scale after the last kill of a room
  cb_final_slow_time: { value: 0.3, min: 0, max: 1.5, step: 0.05 },   // real s of that slow-mo
  cb_final_hitstop: { value: 0.12, min: 0, max: 0.4, step: 0.01 },    // s freeze on the last kill of a room
  cb_charm_drop_chance: { value: 0.18, min: 0, max: 1, step: 0.01 },  // chance a cleared combat room leaves a charm reliquary
  cb_spur_dmg: { value: 5, min: 0, max: 40, step: 1 },                // Ashen Spur burning trail damage
  // --- [empower] v0.8: Ember buys a timed, passive power per skull (empower.js; design/v08/oynanis-elestirileri.md) ---
  em_cost: { value: 60, min: 0, max: 100, step: 5 },                // Ember per empowerment
  em_dur: { value: 8, min: 1, max: 30, step: 0.5 },                 // s it lasts
  em_gain: { value: 0.35, min: 0, max: 1, step: 0.05 },             // Ember gained while empowered, as a fraction (no endless uptime)
  em_wand_speed: { value: 1.3, min: 1, max: 2.5, step: 0.05 },      // Wanderer: attack speed
  em_wand_burn: { value: 1, min: 0, max: 5, step: 1 },              // Wanderer: Burn stacks per hit
  em_shade_move: { value: 1.25, min: 1, max: 2, step: 0.05 },       // Shade: run speed
  em_shade_speed: { value: 1.2, min: 1, max: 2.5, step: 0.05 },     // Shade: attack speed
  em_shade_copy: { value: 0.4, min: 0, max: 1, step: 0.05 },        // Shade: the shadow's hit, fraction of yours
  em_shade_delay: { value: 0.14, min: 0.02, max: 0.5, step: 0.01 }, // s the shadow strikes behind you
  em_ward_taken: { value: 0.5, min: 0, max: 1, step: 0.05 },        // Warden: damage taken multiplier
  em_wick_side: { value: 0.6, min: 0, max: 1, step: 0.05 },         // Wick: damage of each of the two extra fireballs
  em_hush_speed: { value: 1.35, min: 1, max: 2.5, step: 0.05 },     // Hush: attack speed
  em_hush_crit: { value: 0.35, min: 0, max: 1, step: 0.05 },        // Hush: chance of a double-damage hit
  em_hush_mult: { value: 2, min: 1, max: 4, step: 0.1 },            // Hush: damage of that hit
  em_grave_dmg: { value: 1.4, min: 0, max: 5, step: 0.1 },          // Gravedigger: spike damage, x skull damage
  em_grave_reach: { value: 220, min: 60, max: 500, step: 10 },      // Gravedigger: px the spikes run ahead
  em_glass_dmg: { value: 1.35, min: 1, max: 3, step: 0.05 },        // Glass Crown: damage
  em_glass_kill: { value: 1.5, min: 0, max: 5, step: 0.25 },        // Glass Crown: s added per kill
  em_glass_max: { value: 16, min: 1, max: 40, step: 1 },            // Glass Crown: s, longest total
  em_mill_r: { value: 190, min: 40, max: 500, step: 10 },           // Millstone: pull radius px
  em_mill_pull: { value: 34, min: 0, max: 120, step: 2 },           // Millstone: px pulled per swing that lands
  em_rot_heal: { value: 2, min: 0, max: 10, step: 0.5 },            // Rotbeak: HP per hit on a rotted enemy
  em_rot_cap: { value: 24, min: 0, max: 100, step: 1 },             // Rotbeak: most HP one empowerment can give
  em_ebb_r: { value: 250, min: 60, max: 500, step: 10 },            // Ebb: slow field radius px
  em_ebb_k: { value: 0.5, min: 0.1, max: 1, step: 0.05 },           // Ebb: time scale of enemies and shots inside
  em_thread_t: { value: 5, min: 0.5, max: 20, step: 0.5 },          // Cradle: s a thread holds
  em_thread_share: { value: 0.45, min: 0, max: 1, step: 0.05 },     // Cradle: damage shared to the other threaded enemies
  // --- [skulls_plus] ---
  sp_fireball_speed: { value: 420, min: 150, max: 900, step: 10 },   // px/s, Wick light attack
  sp_fireball_dmg: { value: 14, min: 1, max: 60, step: 1 },          // Wick fireball damage
  sp_fireball_gravity: { value: 520, min: 0, max: 1500, step: 10 },  // px/s², short arc
  sp_fireball_delay: { value: 0.08, min: 0, max: 0.3, step: 0.01 },  // s into the attack before the throw
  sp_pyre_time: { value: 2.5, min: 0.5, max: 6, step: 0.1 },         // s the Pyre Bloom burns
  sp_pyre_width: { value: 160, min: 60, max: 400, step: 10 },        // px
  sp_pyre_dmg: { value: 8, min: 1, max: 40, step: 1 },               // per tick
  sp_pyre_tick: { value: 0.5, min: 0.1, max: 2, step: 0.05 },        // s between ticks
  sp_hush_counter: { value: 40, min: 0, max: 150, step: 5 },         // Still Hour counter damage
  sp_hush_radius: { value: 260, min: 50, max: 800, step: 10 },       // px, stagger radius
  sp_hush_slowmo: { value: 0.4, min: 0, max: 1.5, step: 0.05 },      // s of world slow-motion
  sp_hush_slowmo_scale: { value: 0.35, min: 0.05, max: 1, step: 0.05 }, // time scale during it
  sp_hush_enemy_slow: { value: 1.2, min: 0, max: 4, step: 0.1 },     // s enemies stay slowed
  sp_hush_enemy_slow_k: { value: 0.3, min: 0.05, max: 1, step: 0.05 }, // enemy time multiplier
  sp_pillar_dmg: { value: 18, min: 1, max: 80, step: 1 },            // per Upheaval pillar
  sp_pillar_gap: { value: 0.12, min: 0.02, max: 0.5, step: 0.01 },   // s between pillars
  sp_pillar_spacing: { value: 62, min: 30, max: 140, step: 2 },      // px between pillars
  sp_pillar_launch: { value: 620, min: 0, max: 1400, step: 20 },     // px/s upward launch on small enemies
  sp_glass_dmg_mult: { value: 2, min: 1, max: 4, step: 0.1 },        // Glass Crown damage multiplier
  sp_glass_hp_mult: { value: 0.5, min: 0.1, max: 1, step: 0.05 },    // Glass Crown max HP multiplier
  sp_shard_dmg: { value: 12, min: 1, max: 60, step: 1 },             // per Shatterglass shard
  sp_shard_speed: { value: 520, min: 150, max: 1200, step: 10 },     // px/s
  sp_shard_count: { value: 8, min: 3, max: 16, step: 1 },
  // --- [enemy variety] ---
  ep_combo_depth: { value: 2, min: 1, max: 6, step: 1 },           // floor from which attack variants roll (floor 1 = onboarding)
  ep_combo_chance: { value: 0.35, min: 0, max: 1, step: 0.05 },    // hollow/reassembler: chance of a follow-up swing
  ep_combo_gap: { value: 0.4, min: 0.4, max: 1, step: 0.02 },      // s, windup before the follow-up (>= 0.4 telegraph floor)
  ep_delay_chance: { value: 0.3, min: 0, max: 1, step: 0.05 },     // knight: chance of a held (delayed) windup
  ep_delay_extra: { value: 0.3, min: 0, max: 0.8, step: 0.05 },    // s added to the knight windup when delayed
  ep_volley_chance: { value: 0.3, min: 0, max: 1, step: 0.05 },    // archer: chance a shot is a volley
  ep_volley_count: { value: 3, min: 2, max: 5, step: 1 },          // arrows per volley
  ep_volley_spread: { value: 9, min: 0, max: 30, step: 1 },        // degrees, outermost arrow offset either side
  ep_antiair_h: { value: 40, min: 0, max: 120, step: 5 },          // px the melee hitbox extends upward vs an airborne player above
  ep_lunge: { value: 160, min: 0, max: 400, step: 10 },            // px/s forward lunge on a melee swing
  // --- [rooms] ---
  rm_combat_weight: { value: 40, min: 0, max: 200, step: 5 },     // weight of a combat slot staying combat (specials sum to 60)
  rm_max_specials: { value: 3, min: 0, max: 6, step: 1 },         // special rooms per floor (before the shrine/peddler guarantee)
  rm_elite_hp: { value: 1.8, min: 1, max: 4, step: 0.1 },         // elite HP multiplier
  rm_elite_dmg: { value: 1.3, min: 1, max: 3, step: 0.05 },       // elite damage multiplier
  rm_elite_souls: { value: 2.5, min: 1, max: 6, step: 0.1 },      // elite souls multiplier
  rm_shrine_cost: { value: 0.2, min: 0.05, max: 0.5, step: 0.05 },// fraction of max HP offered at a shrine
  rm_trial_time: { value: 30, min: 10, max: 60, step: 1 },        // s, Ember Trial length
  rm_trial_souls: { value: 180, min: 0, max: 1500, step: 25 },    // souls x depth for enduring a trial
  rm_spike_dmg: { value: 20, min: 0, max: 80, step: 1 },          // spike pit damage
  rm_rock_dmg: { value: 18, min: 0, max: 80, step: 1 },           // falling rock damage
  rm_rock_tele: { value: 0.7, min: 0.2, max: 2, step: 0.05 },     // s, falling rock shadow telegraph
  rm_price_mult: { value: 1, min: 0.2, max: 3, step: 0.05 },      // Ash Peddler price multiplier
  rm_sealed_chance: { value: 0.2, min: 0, max: 1, step: 0.05 },   // chance per floor of a Sealed Crypt wall
  rm_curse_dmg: { value: 0.25, min: 0, max: 1, step: 0.05 },      // Curse of Wrath: extra damage taken
  rm_tint: { value: 1, min: 0, max: 2, step: 0.1 },               // floor colour wash strength
  // --- [room variety] ---
  rm_squad_chance: { value: 0.5, min: 0, max: 1, step: 0.05 },    // chance a combat room opens with a themed squad (TABLES.squads)
  rm_aff_swift: { value: 0.7, min: 0.4, max: 1, step: 0.05 },     // Swift elite affix: windup time multiplier (floored at 0.4 s)
  rm_aff_poise: { value: 2, min: 0, max: 6, step: 1 },            // Stalwart elite affix: first N flinches/knockbacks ignored
  // --- [bosses] ---
  bs_bell_hp: { value: 900, min: 200, max: 4000, step: 50 },        // Bellwarden HP on its home floor (2)
  bs_root_hp: { value: 1300, min: 200, max: 5000, step: 50 },       // Mother of Cinders HP on its home floor (3)
  bs_recover: { value: 0.75, min: 0.6, max: 2, step: 0.05 },         // s rest window after each boss attack
  bs_weak_mult: { value: 2, min: 1, max: 4, step: 0.1 },            // damage x while stunned / core exposed
  bs_bell_phase2: { value: 0.4, min: 0.1, max: 0.9, step: 0.05 },   // HP fraction where Dissonance starts
  bs_toll_speed: { value: 420, min: 150, max: 800, step: 10 },      // px/s toll ring waves
  bs_hands_tele: { value: 0.6, min: 0.4, max: 1.2, step: 0.05 },    // s crack-line telegraph of Choir Hands
  bs_bell_heavy: { value: 30, min: 5, max: 100, step: 1 },          // min hit damage that cracks the bell
  bs_bell_hits: { value: 3, min: 1, max: 8, step: 1 },              // heavy bell hits to drop it
  bs_bell_stun: { value: 4, min: 1, max: 8, step: 0.25 },           // s the priest is stunned
  bs_root_lash_speed: { value: 600, min: 250, max: 1200, step: 10 },// px/s root line travel
  bs_root_tele: { value: 0.7, min: 0.4, max: 1.2, step: 0.05 },     // s red telegraph per root segment
  bs_core_window: { value: 1.3, min: 0.5, max: 3, step: 0.05 },     // s core stays exposed after a lash
  bs_heart_pull: { value: 160, min: 0, max: 400, step: 10 },        // px/s Heartbeat pull
  bs_heart_zone: { value: 260, min: 100, max: 500, step: 10 },      // px red burst zone before the heart
  bs_summons_per_phase: { value: 2, min: 0, max: 4, step: 1 },      // wisp summons per phase
  bs_card_time: { value: 2.5, min: 0, max: 5, step: 0.1 },          // s boss intro title card
  // --- [enemies2] ---
  e2_gnawer_hp: { value: 20, min: 5, max: 80, step: 1 },           // Gnawer (ceiling dropper)
  e2_gnawer_dmg: { value: 9, min: 1, max: 40, step: 1 },
  e2_gnawer_speed: { value: 215, min: 60, max: 400, step: 5 },     // px/s on the ground
  e2_gnawer_trigger: { value: 70, min: 20, max: 200, step: 5 },    // px, horizontal reach that wakes it
  e2_gnawer_tremble: { value: 0.45, min: 0.1, max: 1, step: 0.05 },// s of falling dust before the drop
  e2_gnawer_windup: { value: 0.4, min: 0.1, max: 0.8, step: 0.02 },// s, white eye before a bite
  e2_censer_hp: { value: 95, min: 30, max: 300, step: 5 },        // Censer Bearer (support, poise)
  e2_censer_dmg: { value: 24, min: 5, max: 60, step: 1 },
  e2_censer_speed: { value: 55, min: 20, max: 150, step: 5 },      // px/s
  e2_censer_windup: { value: 0.7, min: 0.3, max: 1.5, step: 0.05 },// s, orange eye before the 180° swing
  e2_censer_recover: { value: 1.1, min: 0.3, max: 2.5, step: 0.05 },// s punish window after the swing
  e2_censer_aura: { value: 200, min: 80, max: 400, step: 10 },     // px aura radius
  e2_censer_buff: { value: 0.25, min: 0, max: 1, step: 0.05 },     // +damage for enemies in the aura
  e2_smoke_time: { value: 3.0, min: 0.5, max: 8, step: 0.25 },     // s the smoke cloud lingers
  e2_smoke_slow: { value: 0.55, min: 0.2, max: 1, step: 0.05 },    // player move-speed multiplier inside smoke
  e2_lantern_hp: { value: 45, min: 10, max: 150, step: 5 },        // Lantern Widow
  e2_lantern_range: { value: 360, min: 150, max: 600, step: 10 },  // px cone length
  e2_lantern_cone: { value: 21, min: 8, max: 45, step: 1 },        // degrees, cone half-angle
  e2_lantern_mark: { value: 0.8, min: 0.2, max: 2, step: 0.05 },   // s in the light before the mark
  e2_lantern_cd: { value: 3.2, min: 1, max: 8, step: 0.1 },        // s after a throw before marking again
  e2_moth_dmg: { value: 9, min: 1, max: 40, step: 1 },
  e2_moth_speed: { value: 125, min: 40, max: 300, step: 5 },       // px/s, slow homing
  e2_moth_turn: { value: 2.4, min: 0.5, max: 8, step: 0.1 },       // rad/s steering
  e2_hound_hp: { value: 34, min: 10, max: 120, step: 2 },          // Bonehound (packs of 2)
  e2_hound_dmg: { value: 12, min: 1, max: 40, step: 1 },
  e2_hound_speed: { value: 245, min: 80, max: 450, step: 5 },      // px/s
  e2_hound_windup: { value: 0.4, min: 0.15, max: 1, step: 0.05 },  // s, white eye before the lunge
  e2_hound_lunge: { value: 560, min: 200, max: 900, step: 10 },    // px/s lunge speed
  e2_hound_retreat: { value: 0.65, min: 0.2, max: 2, step: 0.05 }, // s backing off after a bite
  // --- [audio] ---
  // --- [anim] ---
  an_lean: { value: 0.14, min: 0, max: 0.5, step: 0.01 },       // rad of lean at full run speed
  an_spring_k: { value: 300, min: 50, max: 900, step: 10 },     // squash/stretch spring stiffness
  an_spring_c: { value: 16, min: 2, max: 60, step: 1 },         // squash/stretch damping
  an_land_squash: { value: 7, min: 0, max: 20, step: 0.5 },     // landing squash kick
  an_jump_stretch: { value: 6, min: 0, max: 20, step: 0.5 },    // take-off stretch kick
  an_skid_time: { value: 0.2, min: 0, max: 0.5, step: 0.01 },   // s skid pose when reversing at speed
  an_settle_time: { value: 0.26, min: 0, max: 0.6, step: 0.01 },// s stop-settle overshoot
  an_land_time: { value: 0.3, min: 0.05, max: 0.8, step: 0.01 },// s landing crouch at full fall speed
  an_jump_hold: { value: 2, min: 0, max: 4, step: 1 },          // frames of take-off crouch before the lift shows
  an_smear_life: { value: 0.11, min: 0.03, max: 0.3, step: 0.01 }, // s a blade smear arc stays
  an_smear_width: { value: 11, min: 3, max: 24, step: 0.5 },    // px thickness of the smear's leading edge
  an_death_time: { value: 1.3, min: 0.5, max: 3, step: 0.05 },  // s collapse into a bone pile
  an_swap_time: { value: 0.46, min: 0.2, max: 1, step: 0.02 },  // s head pop + new skull landing
  an_blend_fast: { value: 0.06, min: 0.01, max: 0.3, step: 0.01 },  // s pose melt into an attack or a hurt
  an_blend_time: { value: 0.14, min: 0.01, max: 0.5, step: 0.01 },  // s pose melt into any other clip
  an_step_walk: { value: 7, min: 2, max: 20, step: 0.5 },          // px half step length at a slow walk
  an_step_run: { value: 13, min: 4, max: 30, step: 0.5 },          // px half step length at full run speed
  an_duty_walk: { value: 0.56, min: 0.2, max: 0.8, step: 0.02 },   // part of a cycle a foot stays planted, slow walk
  an_duty_run: { value: 0.34, min: 0.2, max: 0.8, step: 0.02 },    // same at full run speed
  an_flutter: { value: 0.16, min: 0, max: 0.5, step: 0.02 },       // cape and scarf flutter at full run speed
  // --- [enemy_anim] ---
  ea2_blend_fast: { value: 0.05, min: 0.01, max: 0.3, step: 0.01 }, // s pose melt into an attack or a stagger
  ea2_blend_time: { value: 0.18, min: 0.01, max: 0.5, step: 0.01 }, // s pose melt into any other state
  // --- [particles] ---
  fx_ember_glow: { value: 4, min: 0, max: 10, step: 0.5 },         // glow radius of an ember, times its size
  fx_dust_size: { value: 2.6, min: 1, max: 6, step: 0.2 },         // final radius of a dust puff, times its size
  // --- [polish-presentation] ---
  pr_dark: { value: 0.62, min: 0, max: 1, step: 0.02 },           // darkness of unlit areas (0 = no lighting pass)
  pr_shafts: { value: 0.8, min: 0, max: 1, step: 0.05 },          // strength of light shafts through the arches
  pr_fog: { value: 1, min: 0, max: 2, step: 0.05 },               // floor fog opacity multiplier
  pr_torch_light: { value: 230, min: 60, max: 400, step: 10 },    // px radius of a torch's light
  pr_player_light: { value: 150, min: 0, max: 300, step: 10 },    // px radius of the player's faint glow
  pr_ghost_delay: { value: 0.45, min: 0, max: 1.5, step: 0.05 },  // s before the HP damage trail starts draining
  pr_ghost_rate: { value: 0.6, min: 0.1, max: 3, step: 0.05 },    // fraction of max HP drained per second by the trail
  pr_soul_count: { value: 7, min: 1, max: 20, step: 0.5 },        // souls counter count-up speed (1/s)
  ea2_spring_k: { value: 320, min: 50, max: 900, step: 10 },        // squash spring stiffness (1/s^2)
  ea2_spring_damp: { value: 14, min: 2, max: 40, step: 1 },         // squash spring damping (1/s)
  ea2_land_kick: { value: 5, min: 0, max: 15, step: 0.5 },          // squash velocity kick on landing
  ea2_jump_kick: { value: 4, min: 0, max: 15, step: 0.5 },          // stretch kick on jump/hop
  ea2_hit_kick: { value: 6, min: 0, max: 15, step: 0.5 },           // squash kick when hit
  ea2_attack_kick: { value: 5, min: 0, max: 15, step: 0.5 },        // stretch kick on attack start
  ea2_anticipation: { value: 0.12, min: 0, max: 0.35, step: 0.01 }, // windup crouch (fraction of height)
  ea2_lunge: { value: 0.14, min: 0, max: 0.4, step: 0.01 },         // attack forward stretch (fraction)
  ea2_lean: { value: 0.12, min: 0, max: 0.4, step: 0.01 },          // rad lean at full run
  ea2_recoil_tilt: { value: 0.22, min: 0, max: 0.6, step: 0.01 },   // rad tilt away from a hit
  ea2_recoil_time: { value: 0.25, min: 0.05, max: 1, step: 0.05 },  // s recoil decay
  ea2_flash_time: { value: 0.18, min: 0.05, max: 0.6, step: 0.01 }, // s hit glow decay
  ea2_walk_bob: { value: 2, min: 0, max: 6, step: 0.5 },            // px body dip per footfall
  ea2_stride_rate: { value: 0.16, min: 0.04, max: 0.4, step: 0.01 },// rad of walk phase per px travelled
  ea2_boss_squash: { value: 0.04, min: 0, max: 0.1, step: 0.01 },   // max boss squash fraction
  ea2_fly_bob: { value: 3, min: 0, max: 10, step: 0.5 },            // px flyer bob
  ea2_fly_stretch: { value: 0.3, min: 0, max: 0.6, step: 0.02 },    // flyer stretch along velocity
  ea2_ghost_time: { value: 0.4, min: 0.1, max: 1.5, step: 0.05 },   // s death ghost collapse
  // --- [polish-feel] ---
  pf_hitstop_light: { value: 0.04, min: 0, max: 0.2, step: 0.005 },  // s freeze on a light hit
  pf_hitstop_heavy: { value: 0.09, min: 0, max: 0.25, step: 0.005 }, // s freeze on a heavy / special / resonant hit
  pf_hitstop_kill: { value: 0.12, min: 0, max: 0.3, step: 0.005 },   // s freeze on a kill
  pf_heavy_dmg: { value: 46, min: 5, max: 100, step: 1 },            // a hit dealing at least this counts as heavy
  pf_shake_max: { value: 30, min: 0, max: 60, step: 1 },             // px of shake at full trauma (shake = trauma^2 * this)
  pf_trauma_decay: { value: 1.8, min: 0.2, max: 6, step: 0.1 },      // trauma lost per second
  pf_trauma_per_shake: { value: 0.045, min: 0, max: 0.2, step: 0.005 }, // trauma per unit of a legacy addShake(v)
  pf_punch: { value: 5, min: 0, max: 20, step: 0.5 },                // px camera kick toward a heavy hit (light = half)
  pf_knock_light: { value: 380, min: 0, max: 800, step: 10 },        // px/s knockback on enemies without poise
  pf_knock_lift: { value: 170, min: 0, max: 500, step: 10 },         // px/s upward pop on enemies without poise
  pf_knock_heavy: { value: 110, min: 0, max: 400, step: 10 },        // px/s shove on poised (heavy) enemies
  pf_knock_friction: { value: 7, min: 1, max: 20, step: 0.5 },       // 1/s knockback slide decay while staggered
  pf_ground_accel: { value: 4200, min: 500, max: 20000, step: 100 }, // px/s^2 run start on the ground
  pf_ground_decel: { value: 5200, min: 500, max: 20000, step: 100 }, // px/s^2 stopping on the ground
  pf_turn_accel: { value: 9000, min: 500, max: 30000, step: 100 },   // px/s^2 reversing direction (snappy turns)
  pf_air_accel: { value: 2800, min: 300, max: 20000, step: 100 },    // px/s^2 air control
  au_music_volume: { value: 0.35, min: 0, max: 1, step: 0.05 },  // music bus gain
  au_sfx_volume: { value: 0.8, min: 0, max: 1, step: 0.05 },     // sound-effect bus gain
  au_reverb_mix: { value: 0.3, min: 0, max: 1, step: 0.05 },     // send level into the shared crypt reverb
  au_crossfade: { value: 1.5, min: 0.2, max: 5, step: 0.1 },     // s, music state crossfade
  ui_pad_deadzone: { value: 0.35, min: 0.05, max: 0.9, step: 0.05 },  // gamepad stick deadzone (0..1)
  ui_menu_repeat_delay: { value: 0.35, min: 0.1, max: 1, step: 0.05 }, // s a held menu direction waits before repeating
  ui_menu_repeat_rate: { value: 0.08, min: 0.02, max: 0.3, step: 0.01 }, // s between repeats of a held menu direction
};

window.PX_ONLY = true; // the old painted sheets (assets/sprites) are not loaded: every picture comes from assets/px
window.GAME_VERSION = '1.0.1'; // the one place the version text comes from (splash screen; the desktop build checks it)
// Data tables: one row per skull / enemy kind. Not sliders; edit the numbers here.
window.TABLES = {
  // dmg, atk_time (s), active window (s), reach (w,h px), speed (px/s), jumps, special, sp_cost, sp_cd (s), sp_dur (s)
  skulls: {
    wanderer: { name: 'Wanderer', desc: 'Balanced blade.', color: [230, 222, 200], dmg: 20, atk_time: 0.32, active: [0.08, 0.20], reach: [46, 34], speed: 300, jumps: 1, special: 'ember', sp_name: 'Ember Slash', sp_cost: 30, sp_cd: 2.5, sp_dur: 0.45 },
    shade: { name: 'Shade', desc: 'Swift. Double jump.', color: [170, 190, 230], dmg: 13, atk_time: 0.20, active: [0.04, 0.13], reach: [40, 30], speed: 370, jumps: 2, special: 'dash', sp_name: 'Phantom Dash', sp_cost: 25, sp_cd: 1.8, sp_dur: 0.25 },
    warden: { name: 'Warden', desc: 'Heavy and slow.', color: [210, 170, 140], dmg: 36, atk_time: 0.52, active: [0.22, 0.34], reach: [64, 40], speed: 235, jumps: 1, special: 'slam', sp_name: 'Grave Slam', sp_cost: 40, sp_cd: 4.0, sp_dur: 0.55 },
  },
  // State-machine enemies (idle -> chase -> windup -> attack -> recover). Times in s, speeds px/s.
  enemies: {
    hollow: { size: [32, 50], hp: 60, speed: 110, dmg: 15, reach: [46, 30], windup: 0.45, active: 0.15, recover: 0.6, poise: false, souls: 30, ranged: false, aggro: 450, range: 55 },
    archer: { size: [28, 48], hp: 40, speed: 95, dmg: 12, reach: [0, 0], windup: 0.70, active: 0.10, recover: 1.3, poise: false, souls: 40, ranged: true, aggro: 620, range: 430, keep: 250 },
    knight: { size: [40, 62], hp: 120, speed: 75, dmg: 30, reach: [72, 40], windup: 0.75, active: 0.20, recover: 0.9, poise: true, souls: 90, ranged: false, aggro: 500, range: 78 },
    reassembler: { size: [32, 50], hp: 50, speed: 105, dmg: 14, reach: [46, 30], windup: 0.45, active: 0.15, recover: 0.6, poise: false, souls: 45, ranged: false, aggro: 450, range: 55 },
    mourner: { size: [38, 58], hp: 90, speed: 70, dmg: 16, reach: [40, 42], windup: 0.45, active: 0.15, recover: 0.75, poise: true, souls: 70, ranged: false, aggro: 480, range: 50 },
  },
  wisp: { hp: 30, dmg: 14, souls: 35, hover_h: 120, speed: 165, windup: 0.55, dive_speed: 650, stun: 0.8, cooldown: 1.2, aggro: 620 },
  priest: { hp: 40, dmg: 18, souls: 55, speed: 90, aggro: 640, cast_range: 580, keep_near: 260, keep_far: 460, blink_dist: 140, blink_windup: 0.5, cast_gap: 0.35, cast_count: 3, cast_cd: 2.6, blink_cd: 2.0 },
  reassembler_pile_time: 4.0,
  mourner: { block_chip: 0.10, break_dmg: 30, broken_time: 1.5, turn_delay: 0.4, bash_push: 480 },
  // [kind, first floor, weight, placement]  placement: ground | platform | air
  spawn_table: [
    ['hollow', 1, 6, 'ground'],
    ['archer', 1, 3, 'platform'],
    ['knight', 2, 2, 'ground'],
    ['wisp', 1, 2, 'air'],
    ['reassembler', 1, 2, 'ground'],
    ['priest', 2, 2, 'ground'],
    ['mourner', 2, 2, 'ground'],
  ],
  // Themed enemy squads (room variety): [name, firstFloor, weight, kinds]. A squad is only drawn when
  // every kind is also in that floor's spawn_table pool (enemies2 kinds are appended there at load).
  squads: [
    ['nest', 1, 3, ['archer', 'archer', 'hollow']],
    ['pack', 1, 3, ['bonehound', 'hollow']],                    // a bonehound brings its own packmate (enemies2.js)
    ['swarm', 1, 2, ['wisp', 'gnawer', 'gnawer', 'reassembler']],
    ['wall', 2, 3, ['knight', 'archer', 'archer']],
    ['choir', 2, 2, ['mourner', 'priest', 'censer']],
  ],
  floor_names: ['The Ossuary', 'Kiln Depths', 'Choir of Ash', 'The Hollow Deep', 'Ember Root'],
};
