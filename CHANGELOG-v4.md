# RUMMYTUMMY V4.0 — Classic Table

## Changes
- Six main menu views: Play, Career, Statistics, Challenges, Collections and Settings.
- Physical tile rack, click-to-draw stock, multi-tile hand rearrangement, move effects, and synthesized tile sounds.
- Twelve illustrated opponent avatars, individual match statistics and move reactions.
- Six rating divisions, career opponent unlocks, monthly season rewards, weekly missions and a rotating local tournament calendar.
- Rating history, average measured active playtime, best turn (tiles played), mode-filtered history (latest 1,000 recorded rounds) and per-opponent win rates.
- New burgundy and slate felt, porcelain and stone tiles, titles and profile avatar styles. No purchases or multiplayer.
- Versioned local JSON backup/import, validated tile identities and save warning; export can work even if local storage is full.
- PWA manifest, icon and offline service worker. First online load is required to cache resources; installation depends on browser support.

## Verification
- JavaScript syntax and HTML IDs/nesting checked.
- 11 original rule/AI assertions and 15 V4 regression assertions.
- Simulated DOM startup/navigation, all nine mode initializations and backup round-trips, malformed backup rejection, save failure handling, and simulated restoration of versions 16/21/30/40.
- Simulated normal/hard/expert turns checked for conservation of all 106 tile IDs and valid melds.
- Real-browser visual rendering, audio, drag gestures, offline service worker and OS installation still need manual verification.

Existing game data stays in the same local storage keys. All statistics, rankings, and tournaments are local, not online competitions. Old matches without timing/rating samples are not backfilled with invented data.
