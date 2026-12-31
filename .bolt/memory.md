# Project memory

## Product intent & audience

- Android Gradle project that hosts an HTML5/Canvas game ("Cobra Man" / **Sands of Fury**). The web game lives in `public/` and `public/cobra_man_assets/`; the game's HTML page (`sands_of_fury.html`) resides in `app/src/main/assets/` with copies of the cobra_man assets there.
- User works incrementally, assigning one feature at a time.

## Brand personality & voice

- Game theme: boss-driven action (7 bosses incl. `boss_shadow_fang`, `boss_armory_warden`, `boss_biolab_abomination`, `boss_iron_viper_mech`, `boss_dock_captain_vane`, `boss_dr_fang_apex_mech`), story/cutscene-heavy (motion comics, video cutscenes, "Major Rampage" intro).

## Visual design & UX direction

- Assets: ~26 numbered webp images, 7 boss webp images, 9 webm cutscene videos (intro, world serpent, ending, one per boss 1–6), `comics/ending_dawn_storyboard.webp`, `images/desk_ninja_studios.webp`.
- Game modules in `public/cobra_man_assets/` (JS): `adService.js`, `assets.js`, `campaignManager.js`, `motionComic.js`, `musicManager.js`, `storyData.js`, `videoCutscene.js` — implies cutscene/campaign/story systems separate from core gameplay.

## Decisions, constraints & rationale

- Do NOT delete `app/`, `gradle/`, `build.gradle.kts`, `settings.gradle.kts`.
- Do NOT create a Node/Vite server or modify Gradle files.
- Note: no HTML file inside `public/` — the game page lives only in Android app assets (with asset copies); keep this duplication in mind when editing features.

## Open questions & assumptions

- Assumed `public/cobra_man_assets/` mirrors the copies under `app/src/main/assets/`; sync strategy between the two asset locations is unclear.
- Awaiting first feature assignment from user.