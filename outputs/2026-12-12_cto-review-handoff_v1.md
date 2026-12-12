# Handoff: independent CTO review of the December bundle, before Dima approves

You are an independent CTO reviewer. Dima, the owner and an executive rather than an engineer, will approve or reject a bundle of changes to trailraces.cat based on your verdict. The author of the bundle and of the reviews below is another AI agent working in a different session. Assume it shares blind spots with its own sub-agents, and check its claims instead of trusting them. Today is 2026-12-12. The deadline that matters is the weekly scrape on **Mon 21 Dec 2026, 05:00 UTC**. The golden reference races in branch 1 expire on 20 Dec.

**This review is report-only.**
- Do not commit, push, merge, deploy, apply migrations, trigger a scrape, run a GitHub workflow, send email, submit anything to Google or Bing, or write to any database.
- Supabase: read-only SELECTs only.
- When you fetch the live site, use a neutral User-Agent. The site's middleware logs any request whose User-Agent names a bot into `crawler_hits`. Another reviewer polluted it today with 3 fake "googlebot" rows at 17:25 UTC.

## 1. The system, in five lines

- **Site:** trailraces.cat, a Catalan trail-race calendar. Next.js 16 on Vercel, deployed from `main` of `dimrasn/trail-catalunya`. `main` has a rule requiring pull requests.
- **Data:** Supabase project `qaebfhbdfjvzhmvcjroz`. A weekly pg_cron job (Mon 05:00 UTC) calls the Edge Function `scrape-trails`, which scrapes ultrescatalunya.com, upserts into `races` and triggers a Vercel rebuild.
- **Agent server:** a public MCP server (Edge Function `mcp`) serves the same data to AI agents. Deploys go only through `scripts/deploy-mcp.sh`, which tests, deploys from a fresh `origin/main` and verifies the live build SHA.
- **Product rule:** confidently wrong information is worse than missing information (`docs/rules.md`).
- **Cold start:** read `AGENTS.md`, then `README.md`, both on `origin/main`. Tests: `deno test --allow-read supabase/functions/ eval/` and `node --test app/lib/*.test.mjs app/components/*.test.mjs`. Deno is at `~/.local/bin/deno`.

## 2. State today (facts; verify the ones your verdict depends on)

| Fact | Source |
|---|---|
| `origin/main` = `797d604` (docs) on top of `472454e`, the 2027 calendar release, which is live on the site and the agent server (build `472454e`) | `git log origin/main`; MCP `initialize` → `serverInfo.build` |
| Both pushes went straight to `main`, bypassing its pull-request rule with admin rights. PR #4 (docs only) is open | GitHub push output; https://github.com/dimrasn/trail-catalunya/pull/4 |
| The forced scrape on 12 Dec succeeded: 758 rows (2026: 183, 2027: 575), +569 | `scrape_runs` id 45 |
| Every Monday scrape since 2 Nov succeeded. Before that, 5 weeks failed silently (5 Oct – 2 Nov) | `scrape_runs` |
| `scrape_runs` has row-level security off, and `anon` holds INSERT/UPDATE/DELETE on it | `has_table_privilege('anon','public.scrape_runs','INSERT')` |
| No independent freshness alarm exists. The alert email secrets (`RESEND_API_KEY`, `ALERT_FROM`, `ALERT_TO`) are not set | repo has no `.github/workflows/`; Supabase secret names |
| Search Console, read live today: 1–22 Sep = 613 clicks, 14.6k impressions, position 7.6. 13 Nov – 10 Dec = 61 clicks, 631 impressions, position 23.4. About 230 pages stayed indexed through the 23 Sep collapse. 133 URLs are now 404, growing since ~21 Oct. No manual action, no security issue | `outputs/2026-12-12_reviews/2026-12-12_seo-audit_v1.md` |
| About 30 real visitors a week, 1.2 pages each. Clicks to organiser sites are not tracked. The ask box and the MCP show no outside use | `outputs/2026-12-12_reviews/2026-12-12_visitor-actions_v1.md`, `…_audience-analysis_v1.md` |

## 3. The bundle Dima is asked to approve

| # | Change | Where the code is | Author's claim |
|---|---|---|---|
| B1 | **November safeguards.** Pre-publication validation (`validate.ts`); atomic publish via the RPC `publish_scrape()` with a migration that also locks `scrape_runs` writes; alert outcome recorded per run; an independent GitHub Actions freshness check (`.github/workflows/scrape-freshness.yml`, daily 06:05 UTC); MCP freshness reporting fresh/stale/unknown; no `InStock` without evidence; historical-mode "NEXT UP" fix | Worktree `~/Claude/Trails/trail-catalunya-hardening`, branch `fix/post-incident-hardening`, **32 uncommitted files** based on `eea0ff0`. Review doc with the activation order: `outputs/2026-11-02_post-incident-fixes_v1.md` in that worktree. Audit it answers: `~/Claude/Trails/trail-catalunya-audit/outputs/2026-11-02_audit-findings_v1.md` | Locally verified on 2 Nov: deno 185, node 152, build OK, SQL proven on PGlite (real Postgres 16) 7/7. Read-only dry run against the live source passed. **Not yet rebased** onto `472454e`, which changed `scrape-trails/index.ts` and `parser.ts`. Its golden references expire 20 Dec |
| B2 | **Permanent race pages.** Stop 404ing finished races: keep every once-public URL alive with a "past edition" label, plus alias redirects. Proposed extension: one address per race series, carrying across editions | Worktree `~/Claude/Trails/trail-catalunya-seo`, branch `fix/past-race-pages`, commit `5d3469d` (5 Nov, never pushed) | SEO review: right direction, but it ties the URL to one edition; needs a rebase onto `472454e` |
| B3 | **Hide undated thin pages from Google** (`noindex`) until they have a confirmed date or our own content; merge one-race-many-towns pages | Not written yet | SEO review must-fix #2: 163 of 391 pages are undated with nothing of ours |
| B4 | **Year in race titles**, ≤60 characters; deterministic slug assignment (8 colliding-name groups can swap addresses between builds) | Not written yet | SEO review rows 4 and 7 |
| B5 | **Outbound-click logging** for the organiser link and the Ask Claude / Ask ChatGPT buttons, to our own table through a route copied from `app/api/intent/route.js` | Not written yet | Web analyst: the one action that matters is invisible today; about an hour of work |

The proposal is to ship B1–B5 together before the 21 Dec scrape, then watch Search Console for two weeks.

## 4. What I want from you

1. **A verdict per item:** approve / approve with changes / reject / split out, each with its reason. Say whether B1 should ship alone first, because it carries the deploy and migration risk, while B2–B5 are site-only.
2. **Check B1 for real.**
   - Rebase it mentally onto `472454e`. What conflicts, and does the 2027 two-page fetch (`scrape-trails/sources.ts`) still pass the new `validate.ts`? `validate.ts` judges coverage per month; next-year months appear and vanish as the source publishes them.
   - Is the activation order in its review doc safe? Migration before function deploy, or every scrape refuses.
   - Is `publish_scrape()` correct for 758 rows in one JSON payload?
   - Do the refreshed golden references still exist in the live data? Some move dates.
3. **Challenge B3 hardest.** The searches that earned September's clicks were "*race name* 2026" for upcoming races. In December–January people search "*race* 2027", and most 2027 pages are exactly the undated ones B3 would hide. Is `noindex` the right lever, or does it cut the only demand we have? Propose the alternative you would pick.
4. **Challenge the diagnosis.** The SEO review attributes the 23 Sep collapse mainly to a site-wide quality judgement ("scaled content"). The alternatives are the end of a new-site trial period and Google's September spam update. Which evidence in Search Console or the data would separate them, and does the bundle make sense under each?
5. **Anything missing.** Is there a cheaper or higher-leverage move than this bundle, for example getting organisers and clubs to link to us, or Catalan/Spanish pages? Is anything in the bundle wasted effort if Google never lifts the demotion?
6. **Process.** How should this land, given the pull-request rule on `main`, the four parallel worktrees, and the 21 Dec deadline? Give the merge order.

## 5. Evidence to read (all on disk)

- Today's reviews (sub-agents of the bundle's author; treat as claims to check): `outputs/2026-12-12_reviews/` → `2026-12-12_cto-status_v1.md`, `2026-12-12_audience-analysis_v1.md`, `2026-12-12_visitor-actions_v1.md`, `2026-12-12_seo-audit_v1.md`.
- Combined page for Dima: `outputs/2026-12-12_status-and-audience_v1.html`.
- Open loops L18–L23: `docs/open-loops.md` on branch `docs/2027-release-notes` (PR #4).
- Earlier: `outputs/2026-09-17_cto-audit_v1.md` (main checkout `~/Claude/Trails/trail-catalunya`, untracked), `docs/ROADMAP.md`, `docs/seo/tracker.md`.
- Known reviewer errors already corrected: the audience review said locking `scrape_runs` "could block the scraper's own writes". It cannot, because the scraper uses the service role, which bypasses row-level security; B1's migration keeps public SELECT.

## 6. Deliverable

Write `outputs/2026-12-12_cto-review-verdict_v1.md` in your own scratch location, or in `~/Claude/Trails/trail-catalunya-2027/outputs/` uncommitted, and return it as your final message.
- A BLUF of at most 150 words: approve / approve with changes / don't approve, and the single most important change.
- One table, one row per item B1–B5 plus anything you add: verdict, reason, the change you require, risk if shipped as is.
- Facts and judgements in separate columns. Every fact carries its source (file:line, query, URL) and date.
- A merge-and-activation order with an owner and date per step. Owners: Dima, or the implementing agent.
- Plain English for Dima. No internal IDs (B1, L18) in the BLUF.
- Name exactly what you could not check, and why.
