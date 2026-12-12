# trailraces.cat: did visitors do anything? (read 2026-12-12)

## Main read

**Bottom line.** We cannot see whether real visitors click through to organisers. That click is not recorded anywhere. What we can see points to looking and leaving: 1.2 pages per visitor, and almost none of the ~120 European visitors in 31 days moved on to a second race. The ask-AI box has been unused since 20 Sep.

| Facts (source, period) | Judgements |
|---|---|
| **Custom events:** none are coded. `app/` has no `track(` call; only `<Analytics />` in `app/layout.js:48`. Vercel also refuses custom-event reads on the free Hobby plan ("requires Pro", HTTP 402, today). | Even a `track()` call added today could not be read without upgrading. |
| **Organizer link and Ask Claude / Ask ChatGPT buttons** on race pages are plain links that open a new tab (`app/race/[slug]/page.js:313` and `:327`), with nothing that logs the click. | The most valuable action on the site is invisible. |
| **Europe, 12 Nov–12 Dec (Vercel):** 121 visitors, 145 pageviews, so 1.2 pages each. 108 of the 121 came from a search engine or another site. | A typical visit is one race page from Google, then leave. |
| **Second page:** summed across pages, distinct-page visits come to 128 against 121 visitors. At most ~7 people opened a second distinct page. The homepage got 9 European visitors. | Visitors almost never browse to the homepage or to another race. |
| **Repeat views:** 15 of the 24 extra pageviews were Trail Intercasteller (79 views from 64 visitors in race week). | Some returned to the same race page, perhaps to check details before race day. This cannot be proven. |
| **Filters:** no URL with `?month=`, `?dist=` or any other query string appears in Vercel. The filters rewrite the address with `history.replaceState` (`app/components/RaceList.jsx:114`). | Filter use is not measurable today. Either Vercel does not record query strings, or nobody filtered. With 9 homepage visitors, nearly zero either way. |
| **Ask-AI box (`intent_log`):** 3 rows ever. One on 12 Sep with no text; two on 20 Sep, both "mallorca" with the October filter, 5 seconds apart. | These look like tests, not visitors. |
| **MCP server (`mcp_query_log`):** 13 queries ever. They include "CTO audit — live freshness check" (17 Sep), a 2 Nov pair, and 6 on 12 Dec around today's 2027 release. | All or nearly all are our own agents. No outside agent usage is visible. |
| **Other action tables:** `web_search_cache` 0 rows, `whoop_daily` 0, `mcp_rate_limit` 2. Nothing else records a visitor action (checked the full `public` table list). | — |

**Cheapest gap to close.** One `outbound_click` record with fields `race_id`, `kind` (`organizer`, `ask_claude`, `ask_chatgpt`) and `host`.
- **Where it fires:** a small client-side link component wrapping the organizer `<a>` at `app/race/[slug]/page.js:313` and the two Ask buttons at `:327`.
- **How it is sent:** on click, `navigator.sendBeacon('/api/click', …)`. Never block the click.
- **Where it lands:** a new `app/api/click/route.js` that copies the existing `app/api/intent/route.js` and its Supabase function. One new table, `outbound_clicks`.
- **Why this route:** it reuses a pattern already built and tested. It works on the free plan. It is a first-party request, so ad blockers that hide Vercel's script are less likely to stop it.
- **Rejected:** Vercel `track()`, because it cannot be read on Hobby. A `/go/<race>` redirect, because it adds a hop on the registration path and changes how search engines see the outbound links.
- **Metric next month:** organizer clicks ÷ European race-page visitors, i.e. the share who go to register. Recommendation only, not implemented.

---

## Detail

**Every page European visitors landed on (Vercel, 12 Nov–12 Dec, visitors / pageviews):**
- `/race/trail-intercasteller` 64 / 79
- `/race/passafred` 10 / 10
- `/` 9 / 11
- `cursa-de-l-esquiador` 5 / 5
- `cursa-solidaria-contra-la-leucemia` 5 / 5
- 2 visitors each: `cros-3-turons-la-diablada`, `cursa-de-la-dona`, `cursa-lo-pastisset`, `pujada-a-sant-pau`, `roc-de-la-clusa-trail`
- 1 visitor each: 25 more race pages, mostly December Sant Silvestre races

Vercel's API gives totals of visitors and pageviews only. It shows no paths from one page to the next and no per-visitor sessions, so "where people went after landing" can only be bounded, not traced.

**Caveats:**
- Europe means visitors from ES, FR, GB, CH, IE, FI, HR, AL and UA; the other countries in the filter (AD, DE, IT, PT, NL, BE) had no visitors. The bot group from the first report (CN, SG, HK, US, MX with no referrer) is excluded.
- Vercel resets a visitor's ID each day. Over 31 days that overcounts unique people a little, which makes 1.2 pages per visitor a slight understatement.
- Ad blockers hide some real visits from Vercel entirely.

**A possible blind spot.** The Ask ChatGPT button opens ChatGPT with a prompt that includes the race URL. ChatGPT then fetches the page, which shows up as `chatgpt-user` in `crawler_hits`. Some of those 3–5 fetches a week could be our own handoffs, but nothing separates them today. The `outbound_click` record above would.

**Sources checked:**
- Vercel Web Analytics through the `vercel` command line: pageviews by path, route and country.
- Vercel custom events: refused, plan limit.
- Supabase `intent_log`, `mcp_query_log`, and the full list of tables.
- Code in `/Users/dima/Claude/Trails/trail-catalunya-2027`: `app/layout.js`, `app/race/[slug]/page.js`, `app/components/AskAI.jsx`, `app/components/RaceList.jsx`, `app/lib/intent.js`, `app/api/intent/route.js`.

**Still open:**
- Whether to build `outbound_click`. Your call; about a 1-hour build, reusing the intent pattern.
- The Search Console reads from the first report, which need your login.
