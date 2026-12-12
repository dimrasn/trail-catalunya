# trailraces.cat audience: what is happening (read 2026-12-12)

## Main read

**Bottom line.** Real people are about 25–30 a week, mostly from Spain via Google. In early September it was about 157 a week. Vercel shows 522 visitors in the last 31 days, but about 78% of them are automated traffic. The decline has two causes. Google demoted the site on 23 Sep. And the calendar is running out of races: 51 upcoming, all in December, and no 2027 rows in the database yet. The 5 Oct–2 Nov freeze happened after the fall had started. It deepened the fall but did not start it.

**Facts**
1. Vercel, 12 Nov–12 Dec: 522 visitors and 551 pageviews. 407 of the 522 came from China, Singapore, Hong Kong, Mexico or the US. All 407 had no referrer and viewed about one page each.
2. Visitors from Spain and Europe: about 128 in 31 days. 93 of them came from Google or Bing.
3. The Spanish peak was the week of 23 Nov, when 50 visitors landed on `/race/trail-intercasteller`. That race ran on 28 Nov.
4. Clicks from AI tools over 31 days: chatgpt.com 1 and perplexity.ai 1.
5. Live ChatGPT fetches, where a person's ChatGPT session opened one of our pages: 175 a week at the end of August, 49 a week in October, 3–5 a week since mid-November.
6. Googlebot still crawls 140–300 pages a week, so Google has not stopped visiting. Clicks collapsed on 23 Sep, with average position going from 10.8 to 40.3. This comes from Google Search Console as recorded in the tracker on 2 Nov. I did not re-read it today.
7. The sitemap now lists 98 URLs. At launch it listed 226. Past races still return 404, because the past-race fix was never merged.

**Judgements**
- The Google demotion is the largest cause. The September spam update began on 24 Sep, one day after the cliff. This is the 2 Nov judgement, which I could not re-verify.
- The calendar running out matters next, and it gets worse every week. People plan spring races in December and January and search for "<race> 2027". We have no pages for those searches.
- The Nov 18–22 spike was bots, not people. The human trend is flat to down.

**Next steps, ranked**
1. Publish 2027 and keep past race pages live by merging `fix/past-race-pages`. This proves out if the sitemap goes back above 250 URLs and Google impressions for "2027" searches appear within 2–3 weeks.
2. Add content to the top ~30 race pages that the source calendar does not have: drive time, route, and what the race is actually like. This is the only real way back from the demotion. It proves out if race-page average position returns below 15. Expect it to take months.
3. Get organisers and clubs to link to our race pages. Race weeks already bring searchers, and the AI tools cite organiser sites instead of us. Proof: more referring domains, and more visits that are not from search.

Before any of this, fix the measurement (detail below). Today the headline visitor number is mostly bots.

---

## 1. Weekly trend

**Human visits (Vercel).** The free Hobby plan keeps only 31 days, so data before 12 Nov is gone. The week labelled 9 Nov covers only 12–15 Nov, and the week labelled 7 Dec covers only 7–12 Dec.

| Week (Mon) | All visitors / pageviews | Europe visitors | Visitors with a referrer | Fact or judgement |
|---|---|---|---|---|
| 9 Nov (4 days) | 147 / 151 | 24 | 16 | Fact, Vercel |
| 16 Nov | 324 / 328 | 25 | 22 | Fact. 139 from China and 78 from Singapore with no referrer, so bots (judgement) |
| 23 Nov | 79 / 97 | 66 | 59 | Fact. Intercasteller race week |
| 30 Nov | 51 / 52 | 14 | 13 | Fact |
| 7 Dec (6 days) | 51 / 58 | 12 | 11 | Fact |
| Early Sep, for comparison | 157 visitors / 321 pageviews in 7 days; google.com 117, chatgpt.com 3 | — | — | Prior reading, tracker.md 2026-09-06, from Dima's dashboard. Not re-verified |

**AI tools and crawlers (Supabase `crawler_hits`, hits per week; race pages = distinct race pages fetched).** The 7 Dec week is partial (7–12 Dec).

| Week | chatgpt-user (live fetches) | oai-searchbot hits / race pages | googlebot hits / race pages | bingbot hits / race pages | claudebot race pages | perplexitybot race pages |
|---|---|---|---|---|---|---|
| 17 Aug | 17 | 185 / 135 | 118 / 60 | 9 / 0 | 0 | 0 |
| 24 Aug | 130 | 592 / 213 | 599 / 187 | 14 / 0 | 4 | 0 |
| 31 Aug | 175 | 82 / 7 | 259 / 79 | 144 / 95 | 0 | 3 |
| 7 Sep | 126 | 350 / 187 | 155 / 52 | 110 / 39 | 0 | 2 |
| 14 Sep | 68 | 276 / 41 | 145 / 43 | 117 / 48 | 0 | 1 |
| 21 Sep | 65 | 1,376 / 179 | 104 / 34 | 113 / 55 | 0 | 0 |
| 28 Sep | 57 | 523 / 96 | 108 / 38 | 204 / 112 | 196 | 1 |
| 5 Oct (freeze) | 49 | 278 / 40 | 96 / 29 | 241 / 88 | 2 | 3 |
| 12 Oct (freeze) | 49 | 347 / 56 | 205 / 56 | 152 / 69 | 0 | 164 |
| 19 Oct (freeze) | 49 | 688 / 79 | 210 / 90 | 175 / 77 | 3 | 5 |
| 26 Oct (freeze) | 28 | 699 / 66 | 150 / 46 | 202 / 86 | 0 | 5 |
| 2 Nov (fixed) | 15 | 942 / 52 | 312 / 124 | 188 / 70 | 0 | 9 |
| 9 Nov | 9 | 531 / 30 | 182 / 74 | 197 / 74 | 0 | 0 |
| 16 Nov | 4 | 228 / 15 | 275 / 95 | 259 / 89 | 143 | 8 |
| 23 Nov | 5 | 118 / 7 | 280 / 88 | 265 / 97 | 0 | 6 |
| 30 Nov | 3 | 211 / 12 | 296 / 96 | 188 / 82 | 0 | 6 |
| 7 Dec (6 days) | 5 | 494 / 32 | 138 / 46 | 153 / 75 | 11 | 11 |

Rechecks against earlier readings:
- These are calendar weeks, so they do not match the rolling 7-day windows of the earlier readings exactly.
- 2 Nov week: chatgpt-user 15 and bingbot 188. These match the earlier reading of 15 and about 204.
- Googlebot at launch was 599 in the 24 Aug week, which matches.
- In December, oai-searchbot mostly fetches `/`, `/about`, `/for-agents` and `robots.txt` (207 of its 494 hits), not race pages.

**MCP server.** Calls ran at 70–130 a week from September to December (`mcp_invocations`). Only 13 real queries were ever logged in `mcp_query_log`, and 5 of them are from today. Judgement: most calls are connection handshakes and directory scanners, not people asking questions. The homepage "ask AI" box has 3 submissions ever, the last on 20 Sep.

## 2. Where humans come from (Vercel, 12 Nov–12 Dec, facts)

- **Referrers:** none 424 (407 of them in the bot-country group); google.com 72; bing.com 24; duckduckgo 5; yahoo 3; ecosia 2; qwant 2; chatgpt.com 1; perplexity.ai 1; substack 1. No UTM campaigns.
- **Spain only:** google 70, bing 23, none 10. So real visitors come from search, and roughly 1 in 4 of them from Bing.
- **Landing pages (Spain):** `/race/trail-intercasteller` 64; `/race/passafred` 10 (race on 22 Nov); `/race/cursa-de-l-esquiador` 5; `/` 5. People search for one race by name in the week it runs. The homepage barely draws search traffic.
- **Country:** China 179, Spain 114, Singapore 104, US 47, Mexico 40, Hong Kong 37, France 4, UK 3, others 1 each.
- **Device:** Spain is 58 mobile and 56 desktop. The bot-country group is Chrome or Mobile Safari on desktop, Mac and iOS, with no referrer, never Android.

## 3. Why: each cause tested

| Cause | Evidence (facts) | Verdict (judgement) |
|---|---|---|
| (iii) Google demotion | Google clicks fell from 72/day on 20 Sep to 5 on 23 Sep and stayed at 0–2 a day. Average position went from 10.8 to 40.3. Google announced its September spam update for 24 Sep. Googlebot crawl volume did not fall. *(From the tracker, 2 Nov; not re-read today.)* | **Main cause.** The timing matches the cliff day and the size is about −90%. It came before the freeze. |
| (i) Calendar frozen 5 Oct–2 Nov | The scrape failed 5 times, all with "sanity gate failed" (`scrape_runs`). ChatGPT live fetches had already fallen from 175 to 57 a week before 5 Oct, held at 49 during the freeze, then fell to 3–15 after. Vercel holds no human data for that window. | **Coincides with** a continued slide. It did not start it. The 2 Nov repair removed 115 races, and those URLs now return 404, which coincides with the further fall in ChatGPT fetches. |
| (ii) Seasonality and missing 2027 | Races in the database: Sep 134, Oct 162, Nov 157, Dec 74, 2027: 0. 51 upcoming active races, the last on 31 Dec. Sitemap down from 226 URLs to 98. The race week of Intercasteller brought 50 visitors. | **Real and getting worse.** Supply is roughly halved in December and hits zero on 1 Jan until 2027 is loaded. The size of the human effect cannot be split from the Google demotion with 31 days of data. |
| (iv) Bots in the human count | 407 of 522 visitors (78%) came from China, Singapore, Hong Kong, Mexico or the US, with no referrer and about one page each. They peaked 16–22 Nov, when China had 139 visitors and Spain 23. | **Yes, large.** Vercel's headline number overstates people about 4×. Any trend read from the raw total is wrong. |

## 4. Actions (ranked by expected effect on real visitors)

1. **Publish the 2027 calendar and merge `fix/past-race-pages`.**
   - Why: search demand in Dec–Jan is for "<race> 2027", and the site has no page for it. The sitemap has 98 URLs left.
   - Proves it worked: sitemap above 250 URLs within 1 week, then Google impressions on "2027" searches within 2–3 weeks.
   - Estimate: in early September, 226 pages gave about 157 visitors a week. Even demoted, doubling the page count should raise Bing and DuckDuckGo visits. Those are about 30 a month now, so plausibly 50–60.
2. **Unique content on the top 30 race pages:** drive time from Barcelona, honest difficulty, route, and what the race is actually like.
   - Why: this is the only lever against a demotion for low-value programmatic pages, and the same gap is why AI tools cite organiser sites instead of us.
   - Proves it worked: race-page average position in Search Console back below 15, and chatgpt.com plus perplexity.ai referrals above 0 a week.
   - Timing: slow. Expect months.
3. **Race-week outreach: organisers and clubs link to the race page.** Intercasteller shows that race-week searchers exist. Links bring direct visits and help ranking.
   - Proves it worked: referring domains in Search Console under Links, and visitors from non-search referrers in Vercel.

Prerequisite, which does not change visitor numbers but makes them readable:
- Save Vercel numbers weekly, because the free plan deletes them after 31 days.
- Report Europe-only, referred visitors as the headline.

## 5. Sources reached, and what Dima should read

- **Reached:**
  - Vercel Web Analytics, through the `vercel api` command line. The Vercel MCP tool returned "Web Analytics not found"; the command line worked but is capped at the last 31 days.
  - Supabase tables `crawler_hits` (20 Aug–12 Dec), `seo_readings`, `mcp_invocations`, `mcp_query_log`, `intent_log`, `scrape_runs` and `races`.
  - Live URL and sitemap checks with curl.
  - `docs/seo/tracker.md` for the earlier Google Search Console readings.
- **Not reached:** Google Search Console, Bing Webmaster Tools, and Vercel data before 12 Nov.

**Google Search Console (property trailraces.cat):**
1. Performance → Search results → Date: Last 6 months → Dates tab. Check whether clicks recovered at all after 23 Sep.
2. Same report → Queries tab → filter "Query contains 2027". Check whether impressions exist that we cannot serve.
3. Same report → Pages tab. Note the average position of `/race/` pages now against 8.6 in early September.
4. Indexing → Pages. Note the count of indexed pages and of "Not found (404)" pages.
5. Settings → Crawl stats. Check the share of responses that are 404.
6. Security & Manual actions → Manual actions. Recheck that there are none.

**Bing Webmaster Tools:**
1. Search Performance → last 3 months. Note clicks, impressions and average position.
2. URL Submission → IndexNow. Check whether submissions continue after 31 Aug.
3. Backlinks → referring domains.

## Side note (security, not applied)

Supabase flags `public.scrape_runs` as having row-level security disabled, so anyone with the public key can read or change it. Possible fix: `ALTER TABLE public.scrape_runs ENABLE ROW LEVEL SECURITY;`. Before running it, add a read policy for the service role, or the scraper's own writes may break. This is Dima's call.

**Still open:** the Search Console and Bing reads above, owned by Dima and needing his login. The 2027 load is in progress in another session today.
