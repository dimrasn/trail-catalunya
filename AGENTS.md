# Trail Catalunya — agent guide

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may
all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

## Cold-start reading order

1. `README.md` — live architecture: 3 surfaces (site / weekly scraper / MCP
   server) over one Supabase dataset. Trust this, not any `CLAUDE.md`/`AGENTS.md`
   in a parent directory (stale v1, superseded June 2026).
2. `docs/rules.md` — **the race-card quality rules ledger.** Single place a
   rule about what we publish, and how honestly, is allowed to live. Read it
   before changing anything user-facing; write Dima's verdicts into it before
   the session ends (he talks, he does not edit markdown). Open commitments:
   `docs/open-loops.md`.
3. `## Deployment state` below — what's live vs built-but-NOT-deployed.

**INCIDENT 2026-11-02 — calendar frozen 5 weeks, fixed same day (`2cf4873`).** Scrapes failed every Monday 2026-10-05 → 11-02 (sanity gate counted ~209 finished races in its baseline; finished races are only removed by a successful run, so it could never recover). Last good scrape before the fix: 2026-09-28. Nobody noticed for 5 weeks: no alert email was ever sent — `sendAlert` returns silently when `RESEND_API_KEY`, `ALERT_FROM` or `ALERT_TO` is missing, and none of the three is set (confirmed 2026-12-25; see "Monitoring" below for the alarm that replaces it). Fixes: `sanityBaseline()` = upcoming + undated rows; month-only races in a past month now hidden (site + MCP `not_before`); `enrichment_view_test` clock pinned (it had been failing since ~21 Sep, which blocked `deploy-mcp.sh`). Deployed: scrape-trails + MCP (build `2cf4873`, live-verified); forced scrape OK (300 rows, +22 / −115 / ~34 changed). Live homepage verified opening on November. Open: why the outage was silent; the "PAST RACES 0" counter; audit brief `outputs/2026-11-02_audit-handoff_v1.md`.

   **enrich-races is NOT live**: don't apply its migrations or "fix" its absence
   without the activation checklist.
4. Tests before touching code:
   `deno test --allow-read supabase/functions/ eval/` and
   `node --test app/lib/enrichment.test.mjs`. The `--allow-read` flag is REQUIRED
   — without it 12 scrape-trails tests false-fail on `fixture.html` read access
   (NotCapable), which looks like a code defect but isn't.
   Known quirk: local `deno check` on files importing supabase-js fails on
   `npm:@supabase/realtime-js` resolution — **local only, deploys fine, do not fix**.
5. `supabase/migrations/` in filename order — the real schema. `races` is one
   row per race×distance; the app and MCP group into events by `(race_url, town)`.
6. `docs/brainstorms/` → `docs/plans/` by date prefix — design rationale for the
   MCP server (06-21) and enrichment (06-23). Their Scope Boundaries sections
   list what is deliberately not built.
7. Data flow: pg_cron Mon 05:00 UTC → `scrape-trails` (x-scrape-secret) →
   upsert + golden assertions + Resend alerts → Vercel deploy hook → site rebuild.
   Manual re-run: README "Operations".
8. Site drive times come from `data/towns-drive-times.json` (committed JSON),
   NOT the `towns` table — only MCP reads the table. New town in a scrape →
   drive time is null until the "New town" runbook (README) is run. The
   site→towns migration is deliberately deferred (enrichment plan, Scope Boundaries).

## Deployment state (last verified 2026-12-25)

**Past-race pages + slug aliases — pull request open from `fix/keep-retired-pages`, NOT merged (2026-12-25).**
Hard date: merge before Mon 2027-01-04 05:00 UTC, when the 2026 calendar leaves the
source and 177 rows / 98 events retire. Merge = production deploy; Dima merges.
Race URLs used to 404 the Monday after the event (REMOVED rows leave `getRaces()`,
`dynamicParams=false`). Now `getRetiredRaces(live)` rebuilds every REMOVED or
SUSPESA event whose page was ever public (last seen ≥ 2026-08-20, no collision with
a live event — a live event always keeps its slug), the page shows a "Past edition" /
"No longer listed" / "Suspended" ribbon (Event JSON-LD kept for past editions,
dropped for unlisted and suspended), the sitemap lists them at priority 0.3, and an
unknown slug 308s to the one id it loosely matches (`La_Dragonera-Trail` →
`la-dragonera-trail`) or 404s. Pure rules + tests in `app/lib/pastRaces.js`.
Homepage and MCP untouched (retired events never enter `getRaces()`).
- Built 2026-11-02 as `5d3469d` on `fix/past-race-pages`, cherry-picked onto main
  2026-12-25 with three additions: the 2026-batch edition gate on retired pages
  (`batchAppliesTo`), a paged read (`app/lib/supabasePaging.js` — the API cuts at
  1,000 rows silently; retired rows pass 1,000 in autumn 2027), and the source
  credit as a link on the home and race pages.
- **The ORDER of the retired read decides page addresses** — `last_seen` newest
  first, then `date`, then `race_hash`. Do not swap it for a plain `race_hash`
  order: checked against production on 2026-12-25, that moves 5 retired addresses
  and breaks `/race/volta-a-la-maria-la-nocturna` at the rollover. Comment in
  `app/lib/races.js` `getRetiredRaces`.
- Numbers on 2026-12-25: 395 live pages + 149 retired (102 past, 42 no longer
  listed, 5 suspended) = 544 race pages, sitemap 547 URLs. 186 retired events had a
  public page; 37 of them are not rebuilt because a live event (the 2027 edition)
  holds the same `race_url::town` and wins the address. Node suite 147.
- Known address changes, not fixed here (live-pass slug rules, `docs/open-loops.md`
  L21): at the 4 Jan rollover `/race/la-crematorrons` switches from the Riudecols
  2026 race to the Castellar del Vallès 2027 race, and
  `/race/la-crematorrons-castellar-del-valles` stops answering. Two pages retired
  since 28 Sep come back under another distance's name (`espintrail`, not
  `espintrail-vertical`; `mitja-matxicots`, not `rialp-matxicots`).
Context: Google impressions collapsed on 23 Sep 2026 (spam update, 24 Sep) — see
`docs/seo/tracker.md`; the SEO loop's open decision is `docs/open-loops.md` L20.

**Design port (study identity) — merged to `main` 2026-09-12 (site auto-deploys).**
The homepage renders the design study's layout on live data: masthead → hero →
month-at-a-glance (named superlatives + NEXT UP) → question-cell filter panel
(per-option counts) → sort/view controls → ruled list, plus a WEEKENDS view
(Fri–Sun rungs per month, undated seated). Identity: cream `#F7F6F1`, terracotta
`#A8412A`, Archivo/Manrope/IBM Plex Mono — re-pointed through the `fdr-*` tokens,
so race pages ride the same board. Filter domains changed: SIX ITRA difficulty
levels (`vh+` = legacy alias) and FOUR distance buckets (`10-21`; `10-15`/`15-21`
resolve as aliases) — site + intent-log SQL + MCP mirror. The "Next two weekends"
horizon and "closest match" blocks are RETIRED (decision log Addendum 2). Honesty:
outbound race link guarded + host-derived label (34 socials say "Organizer on
Instagram" etc.); empty `race_url` fails the Monday scrape (golden sweep).
OPERATIONAL TAIL of this merge: (1) apply migration
`20260911120000_intent_log_four_distance_buckets.sql` to prod (carries the 09-10
six-level file forward; until applied the intent log DROPS rows with new filter
values); (2) redeploy the MCP via `scripts/deploy-mcp.sh` for six-level difficulty
parity (check live version first — L17). Suites at merge: node 144 · deno 154 ·
build 240 pages. Review trail: `outputs/2026-09-11_design-port-handoff_v1.md` +
pre-ship review fixes (deno mirror typo, 390px overflow, dt2 contrast).


**Enrichment Slice 1 → shipped as REVIEWED ROUTE MAPS ONLY (site + MCP LIVE & VERIFIED
2026-08-27, origin/main `249c8e2`).** get_race returns `routes` (Wikiloc/Komoot/Strava
route-map URLs, event-level); list tools expose `has_route`; the race page shows a "Route
maps" section framed "confirm the exact course on the site." Verified live: MCP
`get_race(cursa-15-pobles)` returns 4 route URLs, `has_route` true on the 10 route races;
trailraces.cat/race/cursa-15-pobles renders all 4. **20 routes / 10 races**, built from a
local crawl → `docs/enrichment/2026-batch/routes.json`. This is the surviving core of a
3-round Codex honesty review; the rest was cut:
- **Generated CHARACTER — deferred.** Published confidently-wrong facts (a fabricated
  "Montseny natural park" that passed a substring evidence check; 269/416 fields no
  evidence). Needs a real grounding gate — spec in `docs/enrichment/fields-spec.md`.
- **SOCIAL links — shelved.** A social handle can't be tied to a race from strings (a
  town-named race collides with its municipality's account, `ajllavaneres`).
- **ROUTE identity** is auto-proven (slug names the race: distinctive ≥5-char non-generic
  token, no prior-edition year, cross-event-deduped) THEN reviewed: Codex read all 25
  proposed and withheld 5 (3× 2025-edition Colldejou, 1× 2023 Folguerolenca — years in the
  route TITLE not the slug — and a Bocafoscant route matching only the town token). The
  `WITHHELD` ledger (by route id, with reasons) is committed in
  `scripts/enrich-routes-proposal.ts` — the candidate→approval-ledger→publish flow, Codex
  the one-time reviewer. `routes.json` is the publication; `link-candidates.json` is the
  internal high-recall record (imported by nothing). To refresh: re-crawl
  (`scripts/enrich-crawl.ts`) → `enrich-extract-links.ts` (candidates) →
  `enrich-routes-proposal.ts` (routes.json) — new/changed routes need re-review before they
  publish. Reusable groundwork on `main`: durable content-addressed corpus
  (`docs/enrichment/2026-batch/_corpus/`) + the classifier (host-exact allowlist, spoof/CDN
  rejection, seed-page/tenancy, dedup), `scripts/enrich-extract-links_test.ts` (5 green).
  Closeout of the broader attempt: `outputs/2026-08-26_enrichment-links-closeout_v1.md`.
  DIRECTION (Dima): these algorithmic validation passes want a dedicated "pass-runner"
  service, not per-slice scripts (fields-spec.md).

**Ask-box intent logging (Step 3, U3) — FULLY LIVE & VERIFIED on prod 2026-08-25.**
Migration `20260825120000_intent_log.sql` applied to prod (via Supabase MCP
`apply_migration`) and verified: `intent_log` table + `log_intent()`/`intent_allowlist()`
functions live, RLS on / 0 policies, `execute` granted to `anon` and revoked from
public, `pg_cron` job `intent_log_purge` scheduled `17 4 * * *` (server-side cron —
runs regardless of any app being open; unrelated to the Claude-app scheduled-task
window caveat elsewhere in this file). Pre-apply it was proven on the real prod
Postgres inside a rolled-back transaction (Free plan blocks Supabase branching):
semantic validation strips junk chips/filters + invalid provider + forged
has_intent; the 61st write/minute is rejected (circuit breaker); the 90-day purge
NULLs old goal_text and keeps the aggregate. A smoke row was written via the RPC
and deleted — the log starts at 0 rows. Front-end shipped with the `main` merge.
Plan: `docs/plans/2026-08-25-001-feat-intent-logging-plan.md` (credential-free,
90-day text retention; reviewed by 4 CE personas + Codex). Every ask-box submit
(Ask-Claude/ChatGPT/Copy) fires a handoff-first, never-awaited POST to
`app/api/intent/route.js` → the anon `SECURITY DEFINER` RPC `log_intent()` (the
TRUST BOUNDARY: canonical chip-id/filter/provider validation + size caps + a cost
circuit breaker). Chips log as stable IDS, labels go to the prompt. Canonical
vocab in `app/lib/intent.js`, JS↔SQL parity-tested against `intent_allowlist()`.
Privacy: inline notice by the box (`aria-describedby`) + `/for-agents` note;
`goal_text` NULL-purged at 90d by `pg_cron` (`intent_log_purge`), aggregate kept.
Data is a DIRECTIONAL hint, not decision-grade (a public-key caller can still
inflate valid rows up to the ceiling). Suites at merge: node 108 · deno 143.
**ACTIVATION (Dima):** apply `supabase/migrations/20260825120000_intent_log.sql`
to remote (via the Supabase MCP — a branch first, then merge). Until applied, the
route returns 204 and the RPC call no-ops (best-effort by design — no errors, no
lost handoffs). No new env var, no MCP redeploy. Verify post-apply: call
`log_intent(...)` directly as `anon` with junk → rows normalized/rejected, not
poisoned; an aged row's `goal_text` goes NULL; `cron.job` shows `intent_log_purge`.

**Full de Ruta LIGHT REDESIGN — merged to `main` 2026-08-25 (site auto-deploys
via Vercel).** The dark skin is RETIRED. Both product pages rebuilt in the light
"Full de Ruta" system: race page on the tier ladder (status ribbon → verdict +
difficulty scale → gate strip → act zone → ladder/table → taste), homepage with
promise header, difficulty filter row (`dif` URL param, event-max scope, raw D+
demoted behind MORE), V2 cards (warm NEAR/MID/FAR drive chips, enumerated
distances, complete-data-only climb via `climbSummary`), "Next two weekends"
horizon (real Fri–Sun windows), one labelled closest-match block after input,
palette-tinted AI buttons. Design semantics live in `app/lib/semantics.js`
(tested) — change colours/bands THERE. Decision record:
`outputs/2026-08-24_design-decision-log_v1.md` (+ addendum) — owner rulings
supersede the design-system readme where they differ. Pre-merge gates: external
design review + Codex integrity review (all 8 findings fixed:
`outputs/2026-08-25_codex-review-findings_fdr_v1.md`). This merge also lands
`feat/card-quality-tier0` (expected-month site display) — that branch is CLOSED.
Suites at merge: node 83 · deno 143 · build 238 pages.

**MCP redeployed 2026-08-25 (origin/main `5a72739`) — on-ramp fixes + honesty patch.**
Dogfood round 2 (mine + an independent Codex pass): `search_races` now **excludes past
races by default** (`include_past:true` to opt in); a real **`night`** filter on
search_races/whats_on; **`limit` is honored** (was ignored). Honesty: the INSTRUCTIONS +
untrusted-notice now forbid relaying start/cutoff/price/sold-out taken from taste prose as
current (verify at url) — the deeper "strip operational facts from taste DATA" is backlogged.
Opening-move guidance added (read training data first; never force abstract self-categorising;
give concrete pickable options with an out). Backlog + Codex diff:
`docs/dogfood/2026-08-25-mcp-dogfood-gaps.md`. Deno 149. Prior MCP note (ce161b5) below.

**MCP redeployed 2026-08-25 (origin/main `ce161b5`, build-SHA verified via
`scripts/deploy-mcp.sh`).** This shipped the previously-undeployed changes
(expected-month parity, honest tbd count, restored search_races schema +
`tools_schema_test.ts`) AND closed the agent-parity gap: **`search_races` +
`whats_on` now accept a `difficulty` filter** (`easy|moderate|hard|vh+`,
OR-matched, event-max scope), mirroring the site's `matchesDifficulty` via a
shared `eventMatchesDifficulty` in `filters_core.ts` (an unrated event never
matches). Verified live: `difficulty:"vh+"` → 9 races (Very hard/Extreme/Brutal),
`difficulty:"easy"` → only Easy. Deno suite 147. So the agent-native filter set
now matches the site — ready for the Step-4 dogfood.

**External-review P1 fixes — DEPLOYED & VERIFIED LIVE (2026-08-25, origin/main
`a640eb4`).** A Codex review of the delivery/taste/U4 work found 11 issues; the
live/delivery ones are fixed and verified on the MCP:
- **Honest technicality flag (#1).** `taste_flags.technicality` now bands from the
  organizer EVIDENCE quote, not our blended `value` prose — UTSM's organizer said
  "accessible"; the words "rocky Montsant" were our caution and had manufactured a
  false organizer `high` flag. A follow-up added word-boundaries (Catalan
  "baixada"=descent must not read as "baixa"=low). Live: UTSM `taste_flags:null`,
  Falset `moderate`, Vilaverd `high`; full-corpus sweep = 10 flags, all
  organizer-grounded. `app/lib/taste.js` ↔ `taste_view.ts`, +regressions.
- **U4 no-fetch fix (#9).** BEST NEXT RACE now ranks from LIST fields first and
  fetches `get_race` only for finalists; novelty = shortlist distinctiveness
  unless the user supplies history. Live in `protocol.ts` INSTRUCTIONS.
- **Deploy hardening (#2/#3/#4)** in `scripts/deploy-mcp.sh`: fail-closed test
  gate (deno absent ⇒ refuse, or `--skip-tests` to attest); a build-SHA marker in
  `serverInfo.build` (`build_info.ts`) that the probe polls for the EXACT shipped
  SHA (proves the new artifact is live, not a stale edge response); a serialize
  lock + pre-deploy `origin/main` re-check. **Deno IS available at
  `~/.local/bin/deno`** — the full gate runs for an agent; Dima's login shell has
  no deno on PATH (that's why the earlier "command not found"). The build-marker
  probe replaced the old generic `"instructions"` grep.
- Plan/doc findings (#5–#8, #10, #11) propagated into the Step-3 plan + the
  trackability doc (PREP only, unbuilt). Deferred generator nits (Slice-2): the
  `none.`-style punctuation-normalized unknown sentinel isn't caught by
  `isUnknownValue`; the UTSM technicality `value` still blends organizer+our-read
  under one `organizer_fact` label (display only — the machine flag is fixed).

**Multi-select site filters + multi-value MCP filters — DEPLOYED & VERIFIED
(2026-08-23).** The site supports OR within each Distance/Drive/Elevation/Month/
Province row and AND across rows, with backward-compatible single-value URLs.
`search_races`/`whats_on` accept scalar-or-array province/month values,
`dist_ranges`/`elev_ranges` for disjoint bands, and `drive_min` + `drive_max` for
a drive-time band; legacy scalar inputs remain supported. Pure logic lives in
`app/lib/filters.js` (site) and `supabase/functions/mcp/filters_core.ts` (MCP,
kept out of tools.ts so it's testable without supabase-js); disjoint-range
matching is in `difficulty.ts`. **Site LIVE** — merged to `main` and pushed;
verified on trailraces.cat (`?dist=10-15,15-21` → 106 races, the OR of the two
buckets). **MCP LIVE** — redeployed via the Supabase CLI from disk; verified live
(`search_races province:"BARCELONA,GIRONA" month:9` → 27 races spanning both
provinces = Girona 10 + Barcelona 17; scalar `province:"GIRONA"` → 10, back-compat
intact). Tests: 55 node + 134 deno. NOTE: an MCP client that connected BEFORE this
deploy keeps the old cached tool schema (province as string, no `dist_ranges`) —
the server honours the new shapes regardless; reconnect to see the new schema.

**Taste layer Slice 1 — LIVE on site + MCP (2026-08-22).** The taste layer
(editorial + clean character attributes, honesty-labelled by claim_strength;
operational facts deferred to Slice 2) is generated by `scripts/build-taste.mjs`
→ `docs/enrichment/2026-batch/parsed/taste.json` (git-versioned source), gated by
the pure module `app/lib/taste.js` ↔ `supabase/functions/mcp/taste_view.ts`
(parity-tested, 5 each). **Site LIVE** — `races.js` imports the JSON at build;
80/84 profiles join; the race page shows "Our take" + "Character". **MCP LIVE at
v11** — `tools.ts` bundles `mcp/taste.json` + per-tool projection (list =
`taste_available` + `taste_summary`; get_race = full `taste`), untrusted-notice +
INSTRUCTIONS extended. Verified live: get_race returns labelled taste, search
returns the compact summary only.

**Taste dogfood + the 2026-08-23 review are DEPLOYED & VERIFIED LIVE (MCP v15,
2026-08-23).** `taste_flags` (night + technicality band in the list projection,
gated to organizer-stated fields + affirmative wording — a negation like "no
night mention" never sets night:true) and the PROJECTED-TIME fix (interval reps
are NOT a valid Riegel anchor — excluded; keep the no-anchor "suggest a TT" flag)
are live, along with the review's honesty fixes: source-silence no longer
publishes as an organizer fact (isUnknownValue broadened), and only matched
enclosing quote-pairs are trimmed (no unbalanced quotes). Verified on the live
MCP: `get_race(pujada-al-montsia)` has no "No indication."; only real night races
carry `taste_flags.night`; zero unbalanced quotes across the taste corpus. The
required Deno suite (`deno test --allow-read supabase/functions/ eval/`) is green
(135/135). Review + fixes: `outputs/2026-08-23_step*` + commit 579f595.
**VERSION-TRACKING TRAP:** parallel sessions deploy the MCP independently, so the
version moves without notice (v11→v15 in one day). NEVER trust a version number
written here — always `list_edge_functions` before naming a release, and deploy
from a `git worktree add <tmp> origin/main` (fetch first) so a stale local `main`
can't ship old source (that bug shipped a stale v15 once). The working dir is
often on a parallel session's branch — do NOT deploy from it. Slice-1 dogfood
gap list: `docs/dogfood/2026-08-22-slice1-gaps.md`; the bet is validated
(readiness composition works on real Strava). Slice-2 backlog:

**Update 2026-08-24 (merged from `feat/card-quality-tier0`):** that branch adds
one more undeployed MCP change — expected-month parity (`expectedMonth`/
`expectedYear` in `grouping.ts` + `filters_core.ts`, so source-dated-but-dayless
races answer a month filter). Built + mirrored-tested, NOT deployed, pending
re-audit. Per the version-tracking trap above, `list_edge_functions` before any
deploy — the site-side expected-month display shipped with the FdR redesign
branch and does not depend on the MCP deploy.
operational facts (start/cutoffs, compound-bullet manual split + prior-edition
gate), merge `_overrides/*` (Burriac runner/PDF notes), technicality-coverage
salvage, chunk-3 url-only join (town backfill), the 4 non-joining + exception tail.

**Deploy trap (durable):** the Supabase MCP `deploy_edge_function` tool is
inline-only and `mcp/taste.json` is ~165KB — too large to hand-inline safely (a
JSON error would 500 the public MCP). So **any MCP deploy that changes taste.json
must go through the Supabase CLI from disk** (Dima logs in): from the repo root,
`supabase login` (once) → `supabase link --project-ref qaebfhbdfjvzhmvcjroz` →
`supabase functions deploy mcp --no-verify-jwt`. The CLI (v2.90.0) reads all
`mcp/` files from disk — no inlining. Run `link`/`deploy` from the repo root, NOT
`~` (else "Entrypoint path does not exist"). Docker-not-running is a benign warn.
Code-only MCP changes (no taste.json size issue) can still use the MCP tool.



**MCP version 10 + difficulty index — DEPLOYED & VERIFIED 2026-08-22.** The
difficulty metric now uses ITRA's *published* km-effort scale (verified at
itra.run): `itra_points` 0-6 (ITRA's table), a 6-level `difficulty_level` word
(Easy/Moderate/Hard/Very hard/Extreme/Brutal, ITRA points 4+5 merged into
Extreme), and `d_plus_per_km` (vertical density) — per distance + event-max
(`scope:event_max`, null unless every distance has D+). Shipped on race pages
("Difficulty: <word> · <km-effort> km-effort" + "Climb: <n> m/km" + an ITRA-logic
note) and all three MCP tools; the earlier homemade bands are gone. Shared pure
module `supabase/functions/mcp/difficulty.ts` ↔ `app/lib/format.js`, parity-
guarded by mirrored tests (`difficulty_test.ts` + `app/lib/format.test.mjs`,
11 each). Includes the 5 Codex-review fixes to the first difficulty cut. v10
deployed via Supabase MCP `deploy_edge_function` from encoded source (all 10
files); verified live: `get_race(ultra-pirineu)` → `{km_effort:166,
itra_points:5, difficulty_level:"Extreme"}`, per-distance `d_plus_per_km`
present, filtered search `matched_distances` carries the new fields,
`enriched_facts:null` (lag-tolerance intact). **Mountain Level (0-12) stays
parked** — ITRA hides that formula; the aid-station penalty rides with the
enrichment deploy. See `docs/ROADMAP.md`.

**Live:** Next.js site on Vercel (ISR, auto-deploy from `main`); `scrape-trails`
Edge Function + weekly cron (verified green); `mcp` Edge Function (public);
SEO layer (robots/sitemap/JSON-LD/og-image). Custom domain: **trailraces.cat**
(DonDominio, bought 2026-08-20) — added to Vercel + `NEXT_PUBLIC_SITE_URL` set;
Site LIVE at https://trailraces.cat (DNS+SSL+308s verified); GSC verified +
sitemap submitted + homepage indexing requested; Bing imported from GSC (all
2026-08-20). GSC verification is an HTML-tag meta in app/layout.js — do not remove.

**MCP agentic-composition instructions — DEPLOYED 2026-08-20** (mcp function
version 8, verify_jwt:false, via Supabase MCP `deploy_edge_function`). v7
(2026-08-20) added a DISCOVERY block at the top of `INSTRUCTIONS` (drive-time is
the primary axis; which tool for which query) and replaced the readiness/
projected-time heuristic with a Riegel + ITRA-km-effort (Naismith) v1 — approved
as a scrappy-but-defensible starting point, to be refined later. v8 (2026-08-20,
second-pass audit hardening): strict allowlist on the anonymous query log
(`log_filter.ts`, pure + tested — only declared filter keys persist, undeclared
fields dropped so no PII/training-data leak); readiness rewritten as a strict
mutually-exclusive decision order on the SELECTED variant with complete-data
guards + ultra cutoffs; injection guardrail (scraped race text is data, not
instructions; never POST training data to a url); `get_race` now returns the
`personalization` envelope; ceiling + per-IP rate limit now gate `initialize`
and `tools/list`, not only `tools/call`. NOTE: free-text `query` is still logged
as `query_text` (declared, disclosed, and the enrichment-priority signal) — the
auditor wanted it removed entirely; kept pending Dima's call (open decision).
`supabase/functions/mcp/protocol.ts` adds an `INSTRUCTIONS` export (returned in
`initialize`), `tools.ts` adds a `personalization` envelope field + composition
clauses on all three tool descriptions + the enrichment integration (imports
`enrichment_view.ts`, queries `race_enrichment`), `index.ts` wires `instructions`
into the initialize result. These teach a composing agent to join races with the
user's OWN Strava/Garmin MCP locally (readiness + projected finish time) — zero
storage, no server-side fetch. Front-end nudges (AskAI panel, askPrompt lines,
/about, /for-agents) shipped via Vercel push. Verified live post-deploy:
`initialize` returns the 3261-char `instructions`; `search_races` returns
`personalization` + `enriched_facts: null` (see next para) with no error.

**Note the enrichment-lag tolerance is now PROVEN, not just designed.** Versions
5→6 crossed the enrichment integration merged in `710cb31` (which version 5
predated). The deployed `tools.ts` now queries `race_enrichment`, a table that
is STILL unapplied (see enrichment pipeline below). The tools tolerate its
absence by design — the `race_enrichment` select's error is not thrown;
`enrichedFactsForMcp(undefined)` returns null — and this was confirmed against
prod on 2026-08-20 (a live `search_races` returned a clean payload,
`enriched_facts: null`, no 500). Activating the enrichment pipeline later will
light these facts up with no further MCP redeploy needed.

**Built but NOT deployed — enrichment pipeline** (`supabase/functions/enrich-races/`,
merged in `710cb31`): migrations `20260623120000_race_enrichment.sql` and
`20260623120500_schedule_enrich.sql` are **unapplied**; function undeployed; no
secrets set. The site and MCP tolerate the missing table by design. Activation
checklist, in order:
1. Recompute worst-case token cost vs the €5/month cap (plan KTD3; constants in
   `enrich-races/cost.ts` are provisional).
2. Seed real eval snapshots (`enrich-races/fixtures/README.md`) — the display
   gate is untrustworthy on the 3 synthetic seeds.
3. `supabase secrets set ANTHROPIC_API_KEY ENRICH_SECRET` (dedicated Anthropic
   key with provider-side spend limit ≤ the cap).
4. Vault entries `enrich_secret`, `enrich_races_url` (out-of-band).
5. Apply the schema migration.
6. `supabase functions deploy enrich-races --no-verify-jwt`.
7. Apply the cron migration **last** (it schedules POSTs to the function —
   applying it first fires crons at a nonexistent endpoint).

## Monitoring — the Monday alarm (added 2026-12-25, pull request open, NOT merged)

The scrape function cannot report a run that never started, and its own email
alerts are not configured (see "Provisioned infra"). The alarm is a GitHub
Actions job outside Supabase: `.github/workflows/scrape-freshness.yml`, daily at
06:05 UTC, runs `node scripts/check-scrape-freshness.mjs publication`. Two
read-only requests with the public key: the newest successful row in
`scrape_runs` and the newest `races.last_seen`. Both must be at or after the most
recent Monday 05:00 UTC, or the job fails and GitHub emails whoever last edited
the workflow's `cron` line. It fails again every day until fixed. Rules and 22
tests: `app/lib/scrapeFreshnessCheck.js` / `.test.mjs`.

To switch it on, in this order (each needs Dima's yes):
1. Set the two repository variables (public values from `.env.local`):
   `gh variable set SUPABASE_URL -R dimrasn/trail-catalunya --body "$NEXT_PUBLIC_SUPABASE_URL"`
   and the same for `SUPABASE_ANON_KEY`. **Before the merge** — without them the
   job fails every morning with "not set".
2. Merge the pull request. A scheduled workflow runs only from `main`.
3. Drill: set repository variable `FRESHNESS_DRILL=1`, let the next SCHEDULED
   06:05 UTC run fail, Dima confirms the GitHub email arrived, delete the
   variable. A manual "Run workflow" proves delivery only to whoever clicked.
4. Apply `supabase/migrations/20261225120000_scrape_runs_lock.sql` through the
   SQL editor (below). Until then anyone with the public key can insert a fake
   "success" row and silence the alarm.

Known limits: GitHub may start a scheduled job late; GitHub disables schedules
in public repos after 60 days without repository activity (the workflow tries to
re-enable itself; that this resets the timer is unproven); the alarm proves a run
was published, not that the published data is right. The copied files mention
`site-delivery.yml` and `scripts/check-monitor-ran.mjs` — both were left out on
purpose (they need data only the unshipped scraper rework writes) and live as
untracked files in the `trail-catalunya-safeguards` worktree.

## Database changes — never `supabase db push`

Never run `supabase db push` or `supabase migration up` against this project.
The database's migration history does not match `supabase/migrations/`
(`list_migrations`, 2026-12-25): it holds 12 entries under different timestamps,
three of them with no file here (`create_web_search_cache`, `create_whoop_daily`,
`seo_readings_weekly`), while four files here have no entry — two applied by
hand (`crawler_hits`, `intent_log_six_difficulty_levels`), two deliberately NOT
applied (`20260623120000_race_enrichment.sql`, `20260623120500_schedule_enrich.sql`)
— plus `20261225120000_scrape_runs_lock.sql`, waiting for Dima's yes. A push would
try to run all of them. Apply one statement block at a time through the Supabase
SQL editor, after Dima's yes, and commit the same SQL as a file for the record.

## Provisioned infra (names only — values live in Supabase/Vercel dashboards)

- Supabase project: `qaebfhbdfjvzhmvcjroz`.
- Vercel project: `trail-catalunya` (`prj_kmAJZb6QBJk0IQuQIqCgVf6JIwSh`,
  team `team_pN0P95wmwoYttZ31w3tnMCio`); prod alias `trail-catalunya.vercel.app`;
  custom domain `trailraces.cat` (+ `www` 308→apex), registrar DonDominio.
- GitHub: `dimrasn/trail-catalunya`, deploys from `main`.
- Edge Function secrets, as set (`supabase secrets list`, 2026-12-25):
  `SCRAPE_SECRET`, `VERCEL_DEPLOY_HOOK_URL`, plus Supabase's own defaults.
  **NOT set: `RESEND_API_KEY`, `ALERT_FROM`, `ALERT_TO`** — so the function's own
  email alerts send nothing (this file said they were provisioned until
  2026-12-25; that was wrong). Leaving them off is the recommendation: the
  GitHub alarm below covers it. Future: `ANTHROPIC_API_KEY`, `ENRICH_SECRET`.
- Edge Function versions (`list_edge_functions`, 2026-12-25): `mcp` version 28,
  `scrape-trails` version 11. Other sessions deploy independently — check again
  before naming a release.
- GitHub repository variables (public values, for the alarm): `SUPABASE_URL`,
  `SUPABASE_ANON_KEY` — **not set yet** on 2026-12-25; optional `FRESHNESS_DRILL`.
- Vault secrets (pg_cron auth): `scrape_secret`, `scrape_trails_url`; future:
  `enrich_secret`, `enrich_races_url`.
- Cron jobs: `scrape-trails-weekly` (Mon 05:00 UTC); future `enrich-races-weekly`
  (Mon 06:00–06:50 UTC, 6 fires).
- Build env (Vercel + local `.env.local`): `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public by design), optional `NEXT_PUBLIC_SITE_URL`.
