# RUMMYTUMMY V5.0 — Definitive Edition

- Master difficulty: bounded lookahead using remaining-hand potential and penalty risk; exact joker replacement and immediate valid reuse; no access to hidden opponent hands or upcoming draws.
- Local league against twelve rivals, 13 rounds with a bye, 12 human fixtures, simulated other fixtures, top-four playoff, promotion/relegation across four league divisions and trophy shelf. League divisions are separate from rating divisions.
- Selection rectangle, right-click splitting of runs, smart placement in noncompetitive modes, 8-pixel snap in free placement, optional automatic sorting.
- Post-game score table, XP and level display, approximate missed-simple-move analysis, 10/30/100-game form and records.
- 30 additional fixed puzzles (36 total), seeded monthly challenge and random puzzles, eight-stage survival.
- Optional synthesized ambient music, existing tile sounds and opponent portraits retained.
- Indexed meld generation and duplicate tile-ID rejection; compact save retry if storage is full; validated V5 saves; recent round reward deduplication.
- V4.2 responsive layout, focus mode, colours, solo/offline approach and existing local storage keys retained.
- Tests: `node tests/rules.test.cjs`, `node tests/v4.test.cjs`, `node tests/v5.test.cjs`. Executed their assertions through a JS test harness: 2,544 assertions passed; all 11 modes initialized, saved and restored in a simulated DOM. Tested the 30 new puzzle solutions and 120 generated variants, league promotion/playoff and all eight survival stages. Real-browser layout, pointer gestures, sound/music, PWA installation and deployment still require manual verification. Analysis and AI are bounded heuristics, not exhaustive optimal play. The monthly and random puzzles use deterministic templates; league opponents' other results are simulated rather than full AI games.
