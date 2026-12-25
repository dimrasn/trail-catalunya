# Open loops — race-card quality

Commitments with owners and due dates. A commitment with no destination is a
commitment that gets dropped. Companion to `docs/rules.md` (the rules ledger).

Created 2026-08-23. Review weekly, alongside the Monday scrape.

## Status key
`open` · `blocked` (name the blocker) · `done` (keep one cycle, then delete)

---

## Awaiting Dima's verdict

| # | Loop | Owner | Due | Status |
|---|---|---|---|---|
| L18 | **Approve the trackability build unit (T1–T3):** outbound-click beacon + UTM tagging + funnel queries in the ritual. Requirements: `docs/seo/2026-08-24-trackability-requirements.md`. | Dima | 2026-08-31 | open |
| L19 | **Email capture decision (T7):** architect recommends NO email gate on AI/MCP features (kills the citation channel; reverses the audited anonymity stance); instead opt-in per-race alerts ("email me when registration opens"), built after T1 shows where demand is. Dima's counter-idea (gate) and the recommendation both in the requirements doc. | Dima | 2026-08-31 | open |
*(L1 and L2 closed 2026-08-23 — see Done.)*

## In flight

| # | Loop | Owner | Due | Status |
|---|---|---|---|---|
| L14 | **R12 schema work must precede the Plan 3 backfill.** Shared `drivable / no_road_access / unknown` contract across site JSON + `towns` table, or 176 towns get written under a contract we know is wrong. | agent | with Plan 3 | open |
| L15 | **Build the canonical name registry (R13)** before any Plan 2 identity change; pin display name and slug independently. | agent | with Plan 2 | open |
| L16 | **MCP expected-month parity — BUILT, not deployed.** `grouping.ts` + `filters_core.ts` now carry expectedMonth with mirrored tests (`041457c`). Awaiting re-audit, then a code-only MCP deploy. | agent | after re-audit | open |
| L17 | **Verify the live MCP version before deploying.** Merged `AGENTS.md` is internally inconsistent — one line says multi-value MCP is DEPLOYED & VERIFIED, another says main is ahead of live at v11. Confirm the actual live version (call `initialize`) before any deploy so we know what we are shipping on top of. | agent | before MCP deploy | open |
| L13 | **Pre-existing on `main`:** `deno test` type-check fails at `difficulty_test.ts:96` — `drive_max` is not declared in `VariantFilter`. Reproduced with all Plan-1 changes stashed. Blocks the documented test command; 114 tests pass with `--no-check`. May already be fixed on `feat/multi-select-filters` — check before fixing. | agent | 2026-08-30 | open |
| L4 | Geocode + drive-time backfill for **176 active towns** via OSRM/Nominatim (Dima's call 2026-08-23: automate free, no API spend). Acceptance: Monells ≈86 min vs his hand-measured 1h26m. | agent | with location plan | open |
| L5 | Add the golden assertion so a new town missing geocode/drive time fails loudly (R11). Must cover **both** consumers per R7 — Supabase check post-scrape, and a build/CI check on the committed JSON caches. | agent | with location plan | open |
| L6 | Redirect map for every slug that moves when the naming rule changes (R9). Must exist before the identity plan ships. | agent | with identity plan | open |
| L7 | Mirror all identity/date changes into `supabase/functions/mcp/grouping.ts` with parity tests (R8). A code-only MCP deploy is required — `taste.json` untouched, so the inline-size trap does not apply. | agent | with identity plan | open |
| L22 | **Switch on the Monday alarm.** Pull request `chore/scrape-freshness-alarm` open since 2026-12-25. In order: set repository variables `SUPABASE_URL` and `SUPABASE_ANON_KEY`; merge; set `FRESHNESS_DRILL=1`, confirm the GitHub email from the next scheduled 06:05 UTC run reached Dima, delete the variable. Steps in `AGENTS.md` "Monitoring". | Dima (yes on each), agent | 2027-01-03 merge · 2027-01-05 drill | open |
| L23 | **Lock `scrape_runs`.** Row-level security is off and the public key can insert, update and delete, so a fake "success" row can silence the alarm and change "Last updated". SQL written, not applied: `supabase/migrations/20261225120000_scrape_runs_lock.sql`. Apply through the SQL editor, never `db push`. | Dima (yes), agent | 2027-01-05 | open |
| L24 | **Email alerts from the scrape function: leave off or set up.** `RESEND_API_KEY`, `ALERT_FROM`, `ALERT_TO` are not set, so `sendAlert` has never sent anything. Recommendation: leave off — the GitHub alarm reports the fact; set up a mail provider only if the failure reason is wanted in the email. | Dima | 2027-01-08 | open |

## Carried from the audit, not yet scheduled

| # | Loop | Owner | Due | Status |
|---|---|---|---|---|
| L8 | **Stage races.** Pyrenees Stage Run (8 days, 240 km) and Brama Stage Run render as single-day. Full model deferred, but the audit ruled the false single-day presentation cannot wait — needs a Tier 0 end-date override. | agent | with identity plan | open |
| L9 | **Historical page retention.** `dynamicParams = false` means a `REMOVED` event's page 404s at the next rebuild, so "the page persists" is currently impossible. Needs a historical source or a canonical-route registry. **2026-11-02:** built without a new source — the REMOVED rows already in `races` are the history. `fix/past-race-pages` (worktree `trail-catalunya-seo`) keeps every URL that was public (last seen ≥ 2026-08-20), labelled "Past edition" / "No longer listed"; rules in `app/lib/pastRaces.js`. 90 such URLs were 404 while drawing ~1,000 bot fetches in 30 days (`docs/seo/tracker.md`, 2026-11-02 rows). **2026-12-25:** cherry-picked onto main as `fix/keep-retired-pages` with the edition gate, a paged read and an address-preserving row order; pull request open. 149 retired pages rebuilt (395 live + 149 = 544); preview checks in the pull request. | Dima (merge) | 2027-01-03 | built, pull request open |
| L20 | **Google channel decision.** Google impressions collapsed 23 Sep 2026 (1,628/day → ~10/day) and have not recovered; no technical cause found; coincides with the September 2026 spam update (Search Status Dashboard, 24 Sep). Dima decides whether Google stays a channel worth building content for (Slice-2 facts, editorial) or the bet goes all-in on the agent channel. Evidence: `docs/seo/tracker.md` 2026-11-02 rows. | Dima | 2026-11-30 | open |
| L21 | **Year rollover check, Mon 2027-01-04 after 06:30 UTC.** On Sun 3 Jan save every `/race/` URL from the production sitemap; on Monday request each one. Success: all answer 200. Already known to move (live-pass slug rules, not fixed in the retired-pages change): `/race/la-crematorrons` switches from the Riudecols 2026 race to the Castellar del Vallès 2027 race and `/race/la-crematorrons-castellar-del-valles` stops answering; `espintrail-vertical` and `rialp-matxicots` (retired 28 Sep) come back as `espintrail` and `mitja-matxicots`. Decide whether these four get a redirect — ties into L6 (redirect map) and L15 (name registry). | agent, then Dima | 2027-01-04 | open |
| L10 | **Series / editions model.** The durable entity is the race, not the edition. Correct home for next-edition rollover and for the taste layer — attaching taste to an edition is what produces the T2 prior-edition bleed. | — | 2026-10-01 | open |
| L11 | Homepage JSON-LD marks all 17 past-dated events `EventScheduled` (filters on `r.date` only, independent of the client-side homepage filter). | agent | with lifecycle plan | open |
| L12 | Data-quality flags found in passing: `Radikal Estana` has `month='Agost 2026'` but `date_display='2027'`; 11 rows under 10 m climb/km (`Cursa de la Vaca` is 2 m/km); elevation inversions on `Cursa del Torró` and `Corriols de Guardiola`. | — | 2026-09-15 | open |

---

## Done

| # | Loop | Closed |
|---|---|---|
| — | Outside audit of the Tier 0 spec (Codex, different harness per the workspace rule). Verdict: not ready. 6 author errors confirmed, incl. the 176-vs-86 sizing error that invalidated a decision already taken. | 2026-08-23 |
