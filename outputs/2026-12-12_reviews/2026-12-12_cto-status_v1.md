# trailraces.cat: CTO status, 12 Dec 2026

## Bottom line

The system is running: every weekly update since the 2 Nov fix has succeeded (5 Mondays, plus that day's re-run), and the site and the AI-agent server both serve data that is 5 days old. But it is running without any of the protections the November audit asked for. Those fixes have sat on a laptop for 40 days. They were never saved to the repository and never switched on. And the calendar runs out on 31 Dec: there is no 2027 race in the database. Another agent is adding the 2027 calendar now. Until the alarm is live, nobody would notice if that change breaks the weekly update.

On the product side, nothing has moved since 17 Sep. The ask-box was last used on 20 Sep (2 uses since 17 Sep, none in 83 days). The agent server answered 5 race searches in 90 days; 3 of them fall on our own check days (17 Sep, 2 Nov twice), so at most 2 could be outside users.

## 1. Health today

| Fact (source, read 12 Dec) | Judgement |
|---|---|
| Five of five Monday updates succeeded from 9 Nov to 7 Dec, plus the forced re-run on 2 Nov (`scrape_runs`, ids 39–44). | The fix holds. |
| On 23 Nov the update removed 135 races: 107 already run, 24 with no date, 4 dated 23–29 Nov (`races`). | This is normal: the source drops finished races. I did not check why the 4 future races were removed; they may have been cancelled. |
| There are 174 active races. The last dated one is on 31 Dec, and none are in 2027 (`races`). | The calendar ends in 19 days. This is the top risk. |
| Live homepage: "NEXT UP Trail Ardenya 12 Dec", 35 December races, November shows 0 (trailraces.cat, fetched today). | Correct. |
| The live agent server runs build `2cf4873`. The newest commit on `main` is `eea0ff0`, which only changes docs. Data is 5 days old and not flagged stale (MCP `initialize` and `whats_on`). | The live server is up to date. |
| `whats_on` with no dates returns 50 November races that have already run. With dates it is correct; `search_races` is correct. | A small bug. An agent that asks "what's on" without dates gets past races. |

## 2. Risks from the 2 Nov audit: all still open

| Risk | Fact | Status |
|---|---|---|
| Anyone with the site's public key can write fake update records | Row-level security (the database rule that controls who can change a row) is off on `scrape_runs`, and the public role can insert, update and delete there (`has_table_privilege`, `pg_class`) | OPEN |
| No independent alarm for a stale calendar | `origin/main` has no `.github/workflows`, and `cron.job` has no freshness job | OPEN |
| Failure emails cannot be sent | Edge-function secret names: `RESEND_API_KEY`, `ALERT_FROM` and `ALERT_TO` are absent (`supabase secrets list`, names only) | OPEN |
| The 2027 switchover | The 2027 source page is live (HTTP 200). The scraper still reads only 2026. | Fix in progress (other agent) |
| A failed update can publish half-old, half-new data; quality checks only warn after data is written | The fix only exists as uncommitted files | OPEN |

## 3. Unmerged work

| Branch | Fact | My call |
|---|---|---|
| `fix/post-incident-hardening` | 0 commits, 32 uncommitted files, untouched since 2 Nov | Commit today, then review and activate (rec 1) |
| `fix/past-race-pages` | 1 commit from 5 Nov, local only, 0 behind main | Merge after the hardening branch (shared page file) |
| `fix/offer-validfrom` | 1 commit from 30 Sep, local only, 18 behind | Fold into the hardening branch's offers module, then close |
| `feat/card-quality-tier0` | 1 commit, 74 behind; marked CLOSED in AGENTS.md | Close; save its 18 uncommitted docs (incl. the Sep audit) to main |
| `feat/multi-select-filters` | 5 commits, 96 behind, from 23 Aug | Close: the feature shipped by another route |

## 4. Roadmap

Since 17 Sep the gating step has not moved. The ask-box was last used on 20 Sep (`intent_log`, 3 rows ever). Agent-server searches since 17 Sep: 5 (`mcp_query_log`, excluding today's 4 test calls); 3 fall on our own audit and incident days, the other 2 (11 Oct, 8 Dec) are unattributed. The 400 or so monthly server "invocations" (`mcp_invocations`) count every request, so they are most likely connection probes, not searches (judgement: they far outnumber logged searches). Web traffic: crawlers are steady at about 1,000 race-page hits a week; the analyst covers the rest.

## 5. Recommendations, ranked by stakes

1. **Get the 2027 calendar live before 28 Dec, with an alarm behind it.** Why: from 1 Jan the product is empty. Smallest next step: commit the hardening branch today, then activate its steps 1–5 (merge, GitHub alarm, test drill, database lock) before the 2027 change ships on 14 or 21 Dec.
2. **Close the public write hole.** Why: one migration fixes it, the same one as in rec 1. If the hardening merge slips, apply just this migration on its own.
3. **Decide whether this is a product or a learning project.** Why: three months of build with zero users. Smallest next step: one distribution post, or write down "learning project" and stop scheduling build.

---

## Detail

### Sources checked (all read-only, 12 Dec 2026)
- Supabase project `qaebfhbdfjvzhmvcjroz`: `scrape_runs`, `races`, `cron.job`, `cron.job_run_details`, `intent_log`, `mcp_invocations`, `mcp_query_log`, `seo_readings`, `crawler_hits`, `pg_class`/`pg_policies`, `list_edge_functions` (scrape-trails v10, mcp v27).
- Live: `https://trailraces.cat/` (Vercel cache HIT, page generated ~9 Dec); MCP `initialize`, `tools/list`, `whats_on` (no args; 12–14 Dec; Jan–Mar 2027), `search_races` (no args → 36 races, all Dec or undated).
- Git: `origin/main` after `git fetch`; all local branches; worktrees `-hardening`, `-seo`, `-validfrom`, `-codex`, `-audit`, `-fdr`, `-port`, main checkout.
- `supabase secrets list` (names only).
- Could NOT check: GitHub Actions runs or settings (`gh run list` returned nothing), Vercel deploy log, whether any alert email ever arrived, your outreach.

### Notes for the maintainer
- **Note on the 2027 work (judgement):** the live safety check measures the new data against the races already in the database that are still to come, or have no date. If the scraper switches to the 2027 page alone, December's remaining 2026 races vanish from the new data at once, and the check may refuse the update. Read both years' pages until 31 Dec, or test against the live check before deploying.
- **The race reference list in the hardening branch expires on 20 Dec** (its own doc). Refresh it before merging, or it will warn on the first run.
- My own MCP calls today added 4 rows to `mcp_query_log` and about 6 to `mcp_invocations` (read-only by design, but the server logs every call).
- The local `main` branch is stuck at `5de04cd` (28 Aug), 70+ commits behind `origin/main`. Deploy only from a fresh `origin/main` worktree.
- The main checkout sits on `feat/card-quality-tier0` with 18 uncommitted docs, including the 17 Sep CTO audit itself.
- Hygiene: the race project's database also holds a `whoop_daily` table (personal health data; row-level security on, no access rules, so the public cannot read it). It belongs in another project.
- Golden checks on live `main` still run after data is written and only warn (unchanged since the audit).
