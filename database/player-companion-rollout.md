# Evergarden Player Companion — review and rollout

## What this adds
- A standalone, mobile read-only player sheet with refresh every 15 seconds while visible.
- DM sheet → Manage player link. The DM must be signed in and the current campaign saved and confirmed in the cloud before creating a link. 256-bit random URL-fragment capability; only its SHA-256 hash is stored server-side. The raw link is shown once for copy; reopening lets the DM replace/revoke, not retrieve the secret. Links expire in 90 days. Anyone with the link can view that character until expiration/revocation; send privately, not in a public group. Replacing immediately invalidates the previous link.
- Latest confirmed cloud save is read at request time. Browser-only unsynced edits are not visible, and no new save, recovery or trigger is introduced. Sheet HP and combat HP remain distinct.
- Only allowlisted typed character fields, own purse/holdings and own active combat stats are returned. No personal player name, DM character notes, campaign, NPC, other hero, secrets, ledger, enemy data, account identity or raw save. Reviewed character features/inventory/spells are free text; DM should not put secret notes in player-facing fields. No write capabilities for players. No external analytics or third-party assets.

## Deployment gate
1. Review the protected feature PR, including the SQL and independent browser / disposable PostgreSQL tests. Do not apply to production or merge until Dennis explicitly approves.
2. On separate approval, check production schema metadata and advisors; review the current known project and apply `database/player-companion.sql` as a **single additive migration** with Supabase. Do not execute the test fixture against production. Existing cloud saves/history schema and rows must not change. This script does not run in GitHub Pages or CI against the live project.
3. Verify new schema grants/RLS/functions; the dedicated `sh_player_private` schema must not be in exposed schemas. Use a disposable synthetic project/fixture for behavioral testing; do not create a real link or alter a hero without DM confirmation. Check advisors and ensure anonymous requests cannot query the current campaign or the link table.
4. After approved merge and Pages deploy, open a confirmed DM character sheet, create one link, copy it to the intended player, and open it on a separate phone/private window. Confirm it only displays that character. Repeat for all six. Never share DM credentials or full JSON backups.

## Disable / rollback
If required, revoke a single link from the DM UI (or remove that owner's link rows in a separately authorized database action). Disable anonymous wrapper execution to suspend all player links. Full rollback after explicit approval: remove the two public functions, the dedicated private helper schema, and new link table after reviewing dependencies. Never drop or alter the cloud save/history tables. Existing links will stop working; character sheets and preparation are unaffected.
