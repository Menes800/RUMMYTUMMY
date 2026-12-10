# RUMMYTUMMY V6.0 — Professional Edition

## New features
- Adaptive board zoom measures the actual available board area and reduces tile size to a readable minimum. Manual zoom and free placement remain available.
- Last opponent moves show new tiles (green), moved tiles / reassigned jokers (blue dashed), changed groups (blue), and a compact move summary.
- Select entire hand and new keyboard shortcuts A, C, F, M; selection changes update existing tile elements without rebuilding the board.
- Independent board size, group spacing, seat widths, tile contrast, animation speed, auto-fit, move marks and keyboard preferences.
- Seventeen career milestones with one-time XP claims, including historical results where available; monthly summaries of stored match history.
- Personality-aware AI extension selection and master planning using only visible board and own hand, not hidden hands or future draws.
- Existing V5 modes, career, backup format, rules and screen-first design preserved. V6 save schema includes recent opponent moves; earlier saves migrate using defaults.
- Updated offline shell asset versions.

## Validation
- Existing and V6 test suites executed through a JavaScript harness: 2,561 assertion checks passed.
- All eleven modes initialized, saved and restored in a simulated DOM. V5 restore, auto-fit with simulated measurements, move summary, display preferences, hand selection, and all five bot difficulties checked.
- Simulated gameplay conserved all 106 unique tile IDs and valid groups; not every simulated run reached a winner within the test cap.
- HTML nesting, 164 unique IDs, JS syntax, stylesheet braces and cache asset references checked.

## Limits
Actual browser rendering, pointer interaction, performance timing, offline activation and deployment have not been verified. Automatic fitting stops at a readable minimum; a crowded board can still require scrolling. The AI uses bounded heuristics, not exhaustive optimal play. Career history is limited to retained match records. 
