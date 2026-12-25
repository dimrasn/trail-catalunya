// Decision logic for the independent scrape monitors. Pure, no network,
// injected clock; tested in scrapeFreshnessCheck.test.mjs.
//
// Three separate questions, deliberately kept apart (Codex review 2026-12-13):
//
// 1. PUBLICATION (evaluateFreshness) — did Monday's 05:00 UTC scrape publish
//    to the database? Run by .github/workflows/scrape-freshness.yml at 06:05
//    UTC daily. This is the ALARM: the workflow fails, GitHub emails.
// 2. DELIVERY (evaluateSiteDelivery) — did the last scrape that CHANGED data
//    reach the website? An unchanged scrape succeeds without a rebuild (the
//    deploy hook fires only on changes), so delivery is judged against the
//    latest data-changing run, never the latest run. Separate workflow
//    (site-delivery.yml), separate email.
// 3. DID THE MONITOR RUN AT ALL (evaluateMonitorRan) — GitHub cannot alert about
//    a scheduled job it never started. A person (or a local task acting for
//    them) runs scripts/check-monitor-ran.mjs on Monday morning; it requires a
//    SCHEDULED run created on THAT Monday. Sunday's daily run never counts.
//
// Why (2026-11-02 incident): five Monday scrapes failed in a row and nobody
// knew; alert secrets were missing and pg_cron reported "succeeded" because it
// only queues an HTTP call. These checks read what was actually published.

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
// pg_cron fires at exactly 05:00; slack absorbs clock skew only.
const SLACK_MS = 5 * MIN

const parse = (v) => (typeof v === 'string' && v ? Date.parse(v) : NaN)
const iso = (ms) => new Date(ms).toISOString()

/** Monday 00:00 UTC of the week containing nowMs. */
function mondayOf(nowMs) {
  const d = new Date(nowMs)
  const daysSinceMonday = (d.getUTCDay() + 6) % 7 // Sunday → 6
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday)
}

// The 05:00 UTC Monday run whose 06:00 deadline is the most recent one passed.
export function expectedRunSince(nowMs) {
  let monday0500 = mondayOf(nowMs) + 5 * HOUR
  if (nowMs < monday0500 + HOUR) monday0500 -= 7 * DAY
  return monday0500
}

// 1. PUBLICATION. Once Monday 06:00 UTC has passed, the latest successful
// scrape AND the newest published race row (`last_seen`, which the scraper
// stamps with the run's start time) must both be at or after that Monday's
// 05:00 UTC. A run that started earlier — a Sunday manual scrape included —
// does not satisfy Monday. Missing or unparseable timestamps fail. Checked
// daily, so a miss keeps failing until fixed.
export function evaluateFreshness({ nowMs, latestSuccessAt, latestLastSeenAt }) {
  const since = expectedRunSince(nowMs)
  const failures = []
  const success = parse(latestSuccessAt)
  const lastSeen = parse(latestLastSeenAt)
  if (Number.isNaN(success)) failures.push(`no parseable successful scrape timestamp (got ${JSON.stringify(latestSuccessAt)})`)
  else if (success < since - SLACK_MS) failures.push(`latest successful scrape ${latestSuccessAt} is older than the expected run ${iso(since)}`)
  if (Number.isNaN(lastSeen)) failures.push(`no parseable published race timestamp (got ${JSON.stringify(latestLastSeenAt)})`)
  else if (lastSeen < since - SLACK_MS) failures.push(`newest published race row last_seen ${latestLastSeenAt} is older than the expected run ${iso(since)}`)
  return { ok: failures.length === 0, failures, expectedSince: iso(since) }
}

// 2. DELIVERY. The homepage footer prints the UTC date of the latest successful
// scrape AT BUILD TIME ("Last updated 12 December 2026", app/page.js). The
// scraper requests a rebuild only when data changed. So: once the latest
// data-changing successful run is older than BUILD_GRACE, the footer must show
// that run's date or later. An unchanged run sets no expectation.
// Known limit (stated, not hidden): the footer carries a DATE, not a build or
// data revision, so a stale build from earlier the same UTC day is not
// detectable here. Closing that needs a revision marker on the page (site PR).
const BUILD_GRACE_MS = 2 * HOUR
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function parseFooterDate(html) {
  const m = /Last updated\s*(?:<!--\s*-->)?\s*(\d{1,2}) ([A-Z][a-z]+) (\d{4})/.exec(String(html || ''))
  if (!m) return null
  const mi = MONTHS.indexOf(m[2])
  if (mi < 0) return null
  return `${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

export function isDataChangingRun(run) {
  if (!run) return false
  return (Number(run.added) || 0) + (Number(run.changed) || 0) + (Number(run.removed) || 0) > 0
}

export function evaluateSiteDelivery({ nowMs, latestChangingSuccessAt, footerDate }) {
  if (!footerDate) return { ok: false, failures: ['site footer has no readable "Last updated" date'] }
  const changed = parse(latestChangingSuccessAt)
  if (Number.isNaN(changed)) return { ok: true, failures: [], note: 'no data-changing successful run on record' }
  const changedDay = iso(changed).slice(0, 10)
  if (nowMs - changed <= BUILD_GRACE_MS) {
    return { ok: true, failures: [], note: `data changed at ${iso(changed)}; still inside the ${BUILD_GRACE_MS / HOUR}h rebuild grace` }
  }
  if (footerDate < changedDay) {
    return {
      ok: false,
      failures: [`the site says "Last updated ${footerDate}" but data changed on ${changedDay} (${iso(changed)}) — the rebuild did not reach readers`],
    }
  }
  return { ok: true, failures: [] }
}

// 3. DID MONDAY'S SCHEDULED MONITOR RUN? Target = the most recent Monday whose
// 08:00 UTC has passed (two hours of headroom over the 06:05 schedule, which
// GitHub may start late). Only a run with event "schedule" CREATED inside that
// Monday's 06:00–12:00 UTC window counts. A manual run, a Sunday run or a
// Tuesday run does not. The workflow must also still be enabled.
const WATCH_FROM = 6 * HOUR
const WATCH_DEADLINE = 8 * HOUR
const WATCH_TO = 12 * HOUR

export function targetMonitorMonday(nowMs) {
  let monday = mondayOf(nowMs)
  if (nowMs < monday + WATCH_DEADLINE) monday -= 7 * DAY
  return monday
}

export function evaluateMonitorRan({ nowMs, runs, workflowState }) {
  const monday = targetMonitorMonday(nowMs)
  const from = monday + WATCH_FROM
  const to = monday + WATCH_TO
  const failures = []
  if (workflowState !== 'active') {
    failures.push(`the scrape-freshness workflow is "${workflowState ?? 'unknown'}", not "active" — GitHub will not start it (re-enable it in the Actions tab)`)
  }
  const mondayRuns = (Array.isArray(runs) ? runs : []).filter((r) => {
    const t = parse(r?.createdAt)
    return r?.event === 'schedule' && t >= from && t < to
  })
  const run = mondayRuns.sort((a, b) => parse(b.createdAt) - parse(a.createdAt))[0] ?? null
  if (!run) {
    failures.push(`GitHub did not start the scheduled monitor on Monday ${iso(monday).slice(0, 10)} (no "schedule" run created between 06:00 and 12:00 UTC) — check the database yourself`)
  } else if (run.status !== 'completed') {
    failures.push(`Monday's scheduled monitor run is still "${run.status}" — look again in 30 minutes`)
  } else if (run.conclusion !== 'success') {
    failures.push(`Monday's scheduled monitor run FAILED ("${run.conclusion}"): the scrape is not published, or the check broke — open ${run.url ?? 'the run'}`)
  }
  return { ok: failures.length === 0, failures, monday: iso(monday).slice(0, 10), run }
}

// 4. UPKEEP (full patch only). The reference races in golden.ts expire; each
// run records `golden_refresh_by`. A warning on a green job emails nobody, so
// this fails — in its own job, never in the publication alarm — from 14 days
// before that date.
const GOLDEN_LEAD_MS = 14 * DAY
export function evaluateGoldenRefresh({ nowMs, refreshBy }) {
  const t = parse(refreshBy)
  if (Number.isNaN(t)) return { ok: true, failures: [], note: 'no golden_refresh_by recorded (pre-safeguards run)' }
  if (t - nowMs <= GOLDEN_LEAD_MS) {
    return { ok: false, failures: [`golden reference races must be refreshed by ${refreshBy} (supabase/functions/scrape-trails/golden.ts) — not an outage; the Monday scrape refuses once too few references remain`] }
  }
  return { ok: true, failures: [] }
}
