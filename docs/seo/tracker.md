# SEO/GEO measurement loop — tracker

The loop only *learns* if every weekly reading ends in a written decision and a
later reading checks it. Data with no decisions is a dashboard, not a loop. This
file is where decisions accumulate and close — if it fills with closed decisions,
the loop is learning; if it's empty, it isn't, no matter how much data flows.

Run the ritual weekly, same weekday, 28-day windows (7-day is noise).

## Is the loop actually working? — two levels

**Level 1 — plumbing alive (checkable within days):** the signals are flowing.
- Crawler signal: the query below returns real Googlebot/Bingbot rows on `/race/%` paths (not zero). If still empty after ~a week → stage 1 is dead → sitemap/robots/indexing problem (that's itself the first learning).
- Index signal: GSC → Indexing → Pages shows submitted ≈ 226 and indexed count rising.
- Click/referrer signal: Vercel Web Analytics shows page views once any traffic arrives (navigate the live site yourself to seed the first data points; disable content blockers).

**Level 2 — learning alive (checkable over weeks):** the Decisions ledger below
accumulates rows that *close* — a reading led to an action, and a later reading
confirmed or refuted it. No closing rows = not learning yet.

## Weekly ritual (15 min)

Who runs what, settled 2026-09-06 after an agent ran the whole thing end to end.
An agent with the Chrome connector drives GSC in Dima's logged-in browser, so
steps 1, 2, 3 and 5 need no human. Step 4 needs him only because the Vercel
Web Analytics **API 404s on the Hobby plan** (`get_web_analytics` → "Web
Analytics not found") while the dashboard has the data — a plan limit, not a
misconfiguration; do not "fix" it. Step 6 needs him because Perplexity now
gates that query behind sign-up and an agent must not create accounts.

1. *(agent)* GSC → Indexing → Pages: indexed vs submitted.
2. *(agent)* GSC → Performance: `/race/` vs homepage, impressions + position per type.
   URL-filter shortcut, no clicking: append `&breakdown=page&page=*%2Frace%2F`
   to the performance URL. The rows-per-page dropdown does not respond to
   synthetic clicks — read the full table via page text instead, it renders all
   rows regardless of the "1-10 of N" label.
3. *(agent)* Crawler table (query below): Googlebot trend + GPTBot/ClaudeBot/Perplexity presence.
4. *(Dima)* Vercel Analytics referrers: chatgpt.com/perplexity.ai (AI channel) + strava/whatsapp (share loop).
5. *(agent)* Tracer read from GSC query filters — see the Tracer log method note below.
6. *(Dima)* **AI-citation probe** — the agent channel fires no pixel, so probe it by hand: ask ChatGPT, Claude, and Perplexity a real question ("trail race near Barcelona in October, around 25k") and record whether/how trailraces.cat surfaces. Log below. This is the only read on the bet you care about most, and it works today with zero traffic.

**A reading that finds breakage ships the fix (Dima, 2026-11-02: "please fix things
yourself").** When the ritual turns up something broken and the fix is reversible,
the same run builds it in a `git worktree` on a branch, runs the suites and the
build, writes the ledger row, and leaves Dima one question: push or not. A list of
manual steps for him is the failure mode, not the deliverable.

## Crawler query (real schema: bot, path, ua, hit_at)
```sql
-- Are bots crawling the new race pages, and which bots (last 7 days)?
select bot,
       count(*) as hits,
       count(distinct path) filter (where path like '/race/%') as race_pages_crawled
from crawler_hits
where hit_at > now() - interval '7 days'
group by bot
order by hits desc;
```
`race_pages_crawled` climbing toward 226 = Google/Bing working through the new
surface. Presence of `gptbot`/`claudebot`/`perplexitybot` rows = the AI channel
is forming (they're reading you).

## AI fetch-mix signal — discovery vs race pages (added 2026-08-24)

On-demand user fetches (`chatgpt-user`, later `perplexity-user`/`claude-user` if
they appear) are the one live read on how AI assistants *use* the product:
homepage fetch = a discovery question, `/race/{slug}` fetch = a race-name
question. Track the mix weekly; it decides where the next unit of work goes.

```sql
-- Weekly fetch mix, genuine on-demand user fetches only.
-- The UA filter drops the vuln-scanner spoofing ChatGPT's UA (its string is
-- malformed: "Gecko; compatible" vs the real "Gecko); compatible").
select date_trunc('week', hit_at)::date as week,
       count(*) filter (where path = '/') as homepage,
       count(*) filter (where path like '/race/%') as race_pages,
       count(distinct path) filter (where path like '/race/%') as distinct_races
from crawler_hits
where bot in ('chatgpt-user','perplexity-user','claude-user')
  and ua like '%Gecko); compatible%'
group by 1 order by 1;

-- Which races get asked about (feeds Slice-2 enrichment priority):
select path, count(*) as fetches, max(hit_at)::date as last
from crawler_hits
where bot in ('chatgpt-user','perplexity-user','claude-user')
  and ua like '%Gecko); compatible%' and path like '/race/%'
group by 1 order by 2 desc;
```

Decision rule (evaluate ~2026-09-14, after 3 weeks of data AND race pages >60%
indexed so the confound is gone):
- Race-page share still <20% of fetches → the AI channel is a discovery
  channel → next unit of work goes to the discovery surface: homepage
  extractability first, then pull `/near-barcelona` forward as the AI answer
  page (the Google doorway-risk argument for gating R4 doesn't apply to
  on-demand AI fetches).
- Race-page share climbing toward parity → Tier-1 race questions are the
  demand → next unit goes to race-page completeness (Slice-2 operational
  facts, description + og-image), prioritized by the per-race fetch counts.
- Either way: races fetched by name are enrichment-priority candidates —
  cross-read with the MCP query log (`query_text` + filter keys), which is the
  only source that records what was actually *asked*.

Baseline week 0 (Aug 21–24): homepage 18, race pages 2 (cursa-del-torro,
la-6-6-de-bellaterra), distinct races 2.

## Decisions ledger
One row per decision. It's not closed until the recheck outcome is filled.

| Date | Reading (signal → value) | Decision / action | Recheck date | Outcome |
|---|---|---|---|---|
| 2026-08-20 | Baseline. 226 race pages + sitemap live; crawler log + Vercel Analytics just wired; GSC indexed count not yet read. | None — instrumentation in place; start weekly ritual next week. | 2026-08-27 | **Closed 2026-09-04** — crawl signal alive on every channel; googlebot has now touched 230 distinct `/race/` paths (≥226 surface) in 30d. |
| 2026-08-20 | GSC emailed: 5 non-critical Event fields missing (performer/offers/image/description/organizer). Positive signal — Google is parsing the SportsEvent JSON-LD, so index-plumbing is alive at week 0. | Not a task. Bundle two truthful fixes into the next race-page touch: `description` (reuse the existing metadata builder) + per-race og-image (next/og pattern; real payoff is social cards). Consciously ignore `performer` (N/A to a race), `offers` (already correct — absent only when no price), `organizer` (no data → revisit at R7 outreach). | after those fixes ship | _open_ |
| 2026-08-24 | GSC emailed: impressions collection started 2026-08-21 — pages appearing in Google results at day 1, weeks ahead of the 4–12-week calibration. Crawler table (all-time, day 0–4): googlebot 154 hits / 64 race pages; oai-searchbot 226 hits / 138 race pages; claudebot 102; gptbot 11; perplexitybot 11; **chatgpt-user 25 hits / 2 race pages** — live ChatGPT sessions already fetching the site for users. bingbot only 12 hits / 0 race pages. | Stage-1 plumbing confirmed alive on both channels (classic + AI); no code action. Watch bingbot: if still 0 race pages at the 08-27 ritual, verify sitemap status in Bing Webmaster and ship the IndexNow ping (R0 leftover). First full ritual (GSC indexed count, tracers, AI-citation probe) due 2026-08-27. | 2026-08-27 | **Closed 2026-09-04** — bingbot descended: 82 hits / 35 race pages in 30d (63 / 35 in the last 7d). IndexNow ping NOT needed; R0 leftover dropped. |
| 2026-08-24 | AI fetch mix, week 0: 18 homepage / 2 race-page genuine chatgpt-user fetches — AI channel behaves as a discovery channel so far, but race pages are 4 days old (confounded by indexability). | Adopted the fetch-mix signal + decision rule (section above): re-read 2026-09-14 with 3 weeks of data and >60% race-page indexing; until then no roadmap reallocation. No-regret action now: homepage extractability pass (question-shaped headings, labeled data) since it's demonstrably the AI harvest surface. | 2026-09-14 | **Closed 2026-11-02** — the rule resolved itself: race-page share of genuine chatgpt-user fetches passed parity in mid-October (week of 12 Oct: 32 race / 17 home; 19 Oct: 29 / 20). The homepage-extractability pass was never built; the design port (12 Sep) rebuilt the homepage for humans instead. Superseded by the 2026-11-02 rows. |
| 2026-09-04 | Weekly crawl, 7d: googlebot 196 hits / 52 race pages · chatgpt-user 159 / 40 · applebot 100 / 84 · oai-searchbot 69 / 5 · bingbot 63 / 35 · claudebot 17 / 0 · yandexbot 12 / 4 · gptbot 7 / 0 · perplexitybot 5 / 1 · duckduckbot 3 / 0. 30d cumulative: googlebot 230 distinct race pages, oai-searchbot 226 — the full surface has been crawled by both the classic and the AI-search index. All three AI-lab bots present (claudebot, gptbot, perplexitybot) but they sit on the homepage/index; only OpenAI's stack descends into `/race/*`. | No code action on crawl — stage 1 is done and stays green. Note the asymmetry for R7: Anthropic/Perplexity crawlers are not reaching race pages, so internal linking from the homepage into `/race/*` is the lever if we want them deeper. Missed the 2026-08-27 ritual (task did not fire); GSC/tracer/AI-probe rows still unfilled for two weeks. | 2026-09-11 | **Closed 2026-11-02** — the asymmetry is gone without any linking work: in the 30d to 2 Nov claudebot touched 201 distinct race pages and perplexitybot 164 (gptbot still 0, but oai-searchbot covers OpenAI). Crawl stays green on every channel. |
| 2026-09-04 | AI fetch mix moved hard. Week of 08-24: 78 homepage / 52 race pages / 33 distinct. Week of 08-31: 58 / 42 / 27. Race-page share ≈ 40–42% of genuine on-demand fetches, up from 10% at week 0 — decisively past the 20% threshold and climbing toward parity. Top races asked about by name: burriac-atac (8), moon-trail-llavaneres (8), la-marrana-skyrace (5), pedraforca-xtrail (4), cursa-de-la-vinya-i-el-pampol (4). Also found: `/race/moontrail-llavaneres` fetched 5× and returns **404** — assistants are guessing slugs. | Per the 08-24 decision rule this reads as "climbing toward parity" → next unit of work goes to race-page completeness (Slice-2 operational facts, description + og-image), prioritized by the per-race fetch counts above. Formal call still due 2026-09-14 with the indexing confound checked, but the direction is already clear. Cheap no-regret fix first: slug aliasing / fuzzy 404 → nearest race, since a guessed-slug 404 is a lost answer in exactly the channel we're betting on. | 2026-09-14 | **Closed 2026-11-02** — neither fix shipped in September (no commit touched the site between 12 Sep and 2 Nov). `/race/moontrail-llavaneres` was still being fetched and still 404 on 2 Nov. Both now built on `fix/past-race-pages` (slug alias → 308, see the 2026-11-02 row). Slice-2 facts remain unbuilt. |

| 2026-09-06 | **First full GSC read (agent-run, Dima's Chrome).** Indexing: **230 indexed / 4 not** (3 "Discovered – not indexed", 1 "Crawled – not indexed"), last update 28/08 — the 226-page surface is essentially fully indexed at week 3, so the indexing confound on the 08-24 fetch-mix rule is GONE. Performance (19/08–04/09, all-time): **102 clicks, 2.62k impressions, CTR 3.9%, avg position 10.8**. Split: `/race/` = 101 clicks / 2.42k impr / 4.2% / **pos 8.6**; homepage = 1 click / 22 impr / **pos 35.9**. 199 pages and 200 queries have impressions. Every top query is `<race name> + 2026` (trail rocallaura 2026 → 7 clicks; kom trail 2026 → 3; transgavarres 2026 → 2 clicks on 110 impr). Category terms are present but buried: `*barcelona` family pos 47.5, `*catal` family pos 41.5, both 0 clicks. Vercel 7d (Dima's dashboard): 157 visitors / 321 pageviews / 83% bounce; referrers google.com 117, **chatgpt.com 3**, bing.com 1. | Three things follow. (1) The calibration note is beaten — this is week-8 behaviour at week 3, so stop reading "impressions ≈ 0 is normal" as cover; the system works. (2) The race-name long tail is the whole engine and it ranks (pos 8.6); the discovery surface does not (homepage pos 35.9, category families pos 41–48). That is now the *second* independent argument for the homepage-extractability pass already adopted on 08-24 — Google ranks our race pages, AI assistants harvest our homepage, and the homepage is the weak half in both readings. Do it next. (3) chatgpt.com referrals are non-zero at week 3 — the AI channel produces humans, not just fetches. | 2026-09-13 | **Closed 2026-11-02, overtaken** — the curve kept rising to 72 clicks / 1,628 impressions on 20 Sep, then collapsed on 23 Sep (5 / 62) and never came back. See the 2026-11-02 Google row; (2) was never built. |
| 2026-09-06 | Tracer method was costing 8 manual SERP checks a week and had produced zero rows in three weeks. GSC now carries a real query distribution (200 queries), which answers the same question better. | Replaced the hand-SERP tracer step with a GSC query-filter read (see Tracer log note). Keep the SERP check only for competitor identity, which GSC cannot report. Weekly ritual rewritten accordingly: steps 1–3 and 5 are agent-runnable; only the AI-citation probe needs Dima. | 2026-09-13 | **Closed 2026-11-02** — method held: this run read both families from GSC in two URL loads. Correction to the 09-06 note: the ChatGPT and Perplexity probes ARE agent-runnable in Dima's Chrome (done today); only Claude's composer rejects automated input. |
| 2026-11-02 | **Google collapsed on 23 Sep and has not recovered — fact, GSC Days table.** Daily clicks / impressions: 20 Sep 72 / 1,628 · 21 Sep 56 / 1,111 · 22 Sep 33 / 732 · **23 Sep 5 / 62** · every day since 0–2 / 1–35. Last 28 days: 7 clicks, 290 impressions, avg position 40.3 (was 10.8 in the first 17 days). Same remaining pages, 4× worse position: `la-destralera` 15 impr / 0 clicks. Ruled out (facts): manual action — none; security issues — none; host status — "no problems in 90 days", 99% of crawl requests 200; robots.txt allows all; no `noindex`, canonical correct, Googlebot gets the full HTML (checked with curl -A Googlebot); homepage still links 84 race pages server-side; no Vercel firewall config exists. Timing (facts): Google's Search Status Dashboard lists the **September 2026 spam update, started 24 Sep 2026, ran 13 days 16 hours**. The design port shipped 12–14 Sep, nine days earlier, and changed fonts/homepage, not race-page markup. **Judgement:** the cliff is the spam update classifying a 226-page programmatic index of another site's calendar as scaled/scraped content — the one-day, whole-site, position-not-indexing shape fits an algorithmic demotion, not a technical break. Bing is unaffected (bingbot 216 race pages in 30d). | No technical fix exists for this; the recovery lever is content Google cannot get from the source calendar (per-race editorial, operational facts, routes — the Slice-2 work), and it is slow. **Decision for Dima:** whether Google is still a channel worth building for, or the bet goes all-in on the agent channel, where the site is read daily (below). Until he decides, no SEO roadmap work; the loop keeps measuring. | 2026-11-30 | _open_ |
| 2026-11-02 | **90 race URLs went 404 while still being fetched — fact.** 90 distinct `/race/*` paths crawled in the last 30 days are not in today's sitemap (148 URLs) and all return 404 (checked one by one); together they drew ~1,000 bot fetches in those 30 days, including chatgpt-user on `pedraforca-xtrail`, `burriac-atac`, `cursa-de-la-vinya-i-el-pampol`, `la-marrana-skyrace`. Cause: a race drops from `getRaces()` the Monday after it runs (status REMOVED) and `dynamicParams=false` makes the URL vanish — open loop L9. The 2 Nov calendar un-freeze (`2cf4873`, −115 races) turned a trickle into a wave. GSC had noticed 9 of them (last update 23 Oct). Also still live: guessed slug `/race/moontrail-llavaneres` (6 fetches, 404). | Built on `fix/past-race-pages` (worktree `trail-catalunya-seo`, tests 144/144): retired events (REMOVED, last seen ≥ 2026-08-20 so only URLs that were ever public, no collision with a live event) get their page back with a "Past edition — took place on …" or "No longer listed — the source dropped it on …" ribbon, Event JSON-LD kept for past editions and dropped for unlisted ones, retired URLs in the sitemap at priority 0.3; an unknown slug now resolves to the one id it loosely matches (308) or 404s. Pure rules + tests: `app/lib/pastRaces.js`. Needs: Dima's go on merging to `main` (auto-deploys), then recheck the 90 paths return 200 and GSC's 404 count falls. | 2026-11-09 | _open_ |
| 2026-11-02 | **The agent channel is the live one — facts, crawler_hits.** 30d: oai-searchbot 2,132 hits / 99 race pages; claudebot 377 / 201; perplexitybot 245 / 164; chatgpt-user 189 genuine on-demand fetches / 53 distinct race pages. Fetch mix by week (home / race / distinct): 28 Sep 46 / 8 / 6 · 5 Oct 33 / 16 / 15 · 12 Oct 17 / 32 / 21 · 19 Oct 20 / 29 / 23 · 26 Oct 12 / 15 / 13 — race pages overtook the homepage in mid-October. Volume is about half of late August (then ~130/wk, now ~50/wk). Most-asked by name, 30d: brama-stage-run 10, trail-del-bisaura 7, marato-muntanya-de-catalunya 4, cursa-solidaria-4-camins 4. **Citation probe (same question in all three engines, see log):** ChatGPT and Perplexity both answered with OUR races (Congost, Fem Sui, Bisaura, Dragonera, Rural Trail, Marató de Muntanya) and cited organizer sites, trailruntemple and ultrescatalunya — **not trailraces.cat**. Judgement: they read us (the fetch log proves it) and answer from us, but attribute to the primary sources; a scraped-calendar page has nothing citable that the organizer's page lacks. | Record, no action this week. The attribution gap is the same gap as the Google one: content that only exists here (drive time is the one such fact, and neither engine quoted it). Watch next 2 weeks whether the 404 fix lifts chatgpt-user race fetches back toward September levels (Sept races were the ones they asked for). | 2026-11-16 | _open_ |

## Tracer log
The 8 canaries (same weekday weekly). Note position or "not found".

**Method changed 2026-09-06 — read tracers from GSC, not from a hand SERP check.**
The site now has 2.6k impressions across 200 real queries, so GSC reports the
*actual* average position real Spanish searchers saw, on the real query
distribution. That strictly dominates one incognito SERP sample: it is unbiased
by the sampling moment, it covers the paraphrases people actually type, and it
costs one URL instead of eight tabs. Read it with a "queries containing" filter:
`…/performance/search-analytics?resource_id=https%3A%2F%2Ftrailraces.cat%2F&breakdown=query&query=*<term>`.
Consequence: columns are now *term families* (every query containing the token),
not the single literal phrase, and the number is the family's average position.
Keep the hand SERP check only when you need to see WHO outranks us — GSC reports
our position, never the competitor.

| Date | trail races near barcelona | carreras de montaña cerca de barcelona | curses de muntanya prop de barcelona | trail moixeró 2026 | montlude skyrace | marató del montseny 2026 | prades epic trail inscripcions | trail races catalonia 2026 |
|---|---|---|---|---|---|---|---|---|
| 2026-08-20 | — | — | — | — | — | — | — | — |
| 2026-09-06 (GSC, 19/08–04/09) | 47.5 · `*barcelona` family, 15 impr, 0 clicks | 47.5 (same family) | 41.5 · `*catal` family, 22 impr, 0 clicks | no impressions — no Moixeró race page exists | 6.0 · 1 impr | 50 · "maraton del montseny", 1 impr (page avg 27.5) | 15.3 · `*prades` family, 4 impr (page avg 14.2) | 41.5 (same `*catal` family) |
| 2026-11-02 (GSC, 04/10–31/10) | 62.8 · `*barcelona` family, 4 impr, 0 clicks | 62.8 (same family) | 77.2 · `*catal` family, 24 impr, 0 clicks | not read — site-wide collapse makes single terms moot | not read | not read | not read | 77.2 (same `*catal` family) |

## AI-citation probe log
Weekly. Ask each engine a real race question; note if trailraces.cat surfaces and how (cited/linked/not at all). Pair with the `crawler_hits` GPTBot/ClaudeBot/Perplexity rows (they read you) — a citation here means they're also answering with you.

| Date | Question asked | ChatGPT | Claude | Perplexity |
|---|---|---|---|---|
| 2026-11-02 | trail race near Barcelona in October, around 25k (asked in Dima's logged-in Chrome) | **Not cited.** Answered with our races (Congost 25 km/+1,500, Fem Sui, Marató de Muntanya de Catalunya, Trail del Bisaura, La Dragonera) with 2026 dates and drive times; links went to congosttrailchallenge.cat and femsui.cat. | **Not run** — claude.ai's composer rejects prefilled and typed input from the extension; needs a hand-typed probe. | **Not cited.** Answered with Rural Trail, Trail del Bisaura, La Dragonera, Congost; sources trailruntemple (×3) and ultrescatalunya. |

## Timeline calibration (don't panic)

**Re-superseded 2026-11-02 — the baseline is now the post-23-Sep floor, not the
September curve.** Google impressions fell from ~1,600/day to ~10/day on 23 Sep
and stayed there (ledger, 2026-11-02 Google row; coincides with the September
2026 spam update). Read every Google number against that floor: 290 impressions
in 28 days is the new normal until something changes it, and a week at that level
is not news. News would be a sustained week above ~50/day, or a further drop.

**Superseded by reality 2026-09-06 — this section was calibrated for a normal
new .cat domain and this site beat it by roughly five weeks.** At week 3 it had
230/234 pages indexed, 2.62k impressions, 102 clicks and average position 10.8
on race pages. Keep the section as the record of what was expected, but do NOT
use "impressions ≈ 0 is normal" to excuse a flat week from here on: the baseline
is now the actual curve above, and a stall against *that* is a real signal. The
one clause still live is the last one — category terms are still the months-4-6
question, and they currently sit at position 41–48.

- Weeks 0–4: only indexed-count matters; impressions ≈ 0 is normal.
- Weeks 4–12: first impressions at position 20–60 = system proving out.
- Months 4–6: judge category terms. Planning demand peaks Dec–Feb; real harvest is the spring-2027 season.
- Decision rule: nothing moving at week 8 → indexing problem, not content — fix coverage, not copy.
