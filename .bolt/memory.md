# Project memory

## Product intent & audience

- Android Gradle project hosting an HTML5/Canvas game ("Cobra Man" / **Sands of Fury**). Playable game page (`sands_of_fury.html`) lives only in `app/src/main/assets/`; no HTML entry in `public/`.
- User works incrementally, one feature at a time, and previews changes in the web build.

## Brand personality & voice

- Boss-driven action game (7 bosses incl. `boss_shadow_fang`, `boss_armory_warden`, `boss_biolab_abomination`, `boss_iron_viper_mech`, `boss_dock_captain_vane`, `boss_dr_fang_apex_mech`); story/cutscene-heavy (motion comics, video cutscenes, "Major Rampage" intro).

## Visual design & UX direction

- Assets: ~26 numbered webp images, 7 boss webps, 9 webm cutscene videos, `comics/ending_dawn_storyboard.webp`, `images/desk_ninja_studios.webp`.
- JS modules in `public/cobra_man_assets/`: `adService.js`, `assets.js`, `campaignManager.js`, `motionComic.js`, `musicManager.js`, `storyData.js`, `videoCutscene.js` — cutscene/campaign/story systems separate from core gameplay, which is inline in the main HTML.
- Established juice/feel conventions (see Anaconda Crush super, now the reference pattern): procedural multi-layer effects anchored to `enemy.groundY`, squash/stretch synced to damage ticks with hit-flash (white sprite + red overlay), spawn elastic scale-in, energy burst FX, ~50ms hitstop, camera shake, brief background dim (applied once, not per-effect-instance, to avoid stacking), expanding ground shadow, dust particles, sideways enemy launch on finish.

## Decisions, constraints & rationale

- Do NOT delete `app/`, `gradle/`, `build.gradle.kts`, `settings.gradle.kts`; do NOT create a Node/Vite server or modify Gradle files.
- All code changes go into the live game in `app/src/main/assets/` (including `sands_of_fury.html` and its JS/assets) so the Android APK build gets them; JS changes must be mirrored to `public/cobra_man_assets/`.
- The game page exists only in Android assets; the cobra_man assets are duplicated between `public/cobra_man_assets/` and `app/src/main/assets/` — keep this duplication in mind. Core gameplay (combat, abilities, effects) is inline in `sands_of_fury.html`, so most feature edits touch only that file and there is nothing to mirror.

## Open questions & assumptions

- Assumed `public/cobra_man_assets/` mirrors the copies under `app/src/main/assets/`; sync strategy between the two asset locations is unclear.