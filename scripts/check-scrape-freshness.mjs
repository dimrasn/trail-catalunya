#!/usr/bin/env node
// Independent scrape monitor. Two modes, run by two separate workflows so that
// a database alarm and a site-delivery problem arrive as different emails:
//
//   node scripts/check-scrape-freshness.mjs publication   # .github/workflows/scrape-freshness.yml
//   node scripts/check-scrape-freshness.mjs delivery      # .github/workflows/site-delivery.yml
//   node scripts/check-scrape-freshness.mjs upkeep        # site-delivery.yml, own job (golden refresh)
//
// Needs SUPABASE_URL and SUPABASE_ANON_KEY (public; the site ships them).
// Exit 0 = fine. Exit 1 = anything else: stale data, a query error, a timeout,
// a missing timestamp, missing config. DRILL=1 (publication mode) fails on
// purpose, to prove a failed SCHEDULED run reaches a human.
//
// Read-only: two GETs on the public REST API (+ the homepage in delivery mode).
// Decision rules live in app/lib/scrapeFreshnessCheck.js (unit-tested).

import { appendFileSync } from 'node:fs'
import { evaluateFreshness, evaluateGoldenRefresh, evaluateSiteDelivery, parseFooterDate } from '../app/lib/scrapeFreshnessCheck.js'

const TIMEOUT_MS = 20_000
// Neutral browser User-Agent: the site logs bot User-Agents into crawler_hits.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
const SITE_URL = (process.env.SITE_URL || 'https://trailraces.cat').replace(/\/$/, '')
const MODE = process.argv[2] || 'publication'
const errors = []
const lines = []

async function getJson(base, key, path) {
  const res = await fetch(`${base}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json', 'User-Agent': UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`GET ${path.split('?')[0]} → HTTP ${res.status}`)
  const body = await res.json()
  if (!Array.isArray(body)) throw new Error(`GET ${path.split('?')[0]} → not an array`)
  return body
}

async function publication(base, key) {
  if (process.env.DRILL === '1') {
    errors.push('DRILL: deliberate failure to prove that a failed SCHEDULED check reaches the maintainer — reply/acknowledge, then delete the FRESHNESS_DRILL variable')
    return
  }
  const [s, r, latest] = await Promise.all([
    getJson(base, key, 'scrape_runs?select=id,run_at&source=eq.ultrescatalunya&status=eq.success&order=run_at.desc&limit=1'),
    getJson(base, key, 'races?select=last_seen&source=eq.ultrescatalunya&last_seen=not.is.null&order=last_seen.desc&limit=1'),
    getJson(base, key, 'scrape_runs?select=id,run_at,status,error_message&source=eq.ultrescatalunya&order=run_at.desc&limit=1'),
  ])
  const success = s[0]?.run_at ?? null
  const lastSeen = r[0]?.last_seen ?? null
  const v = evaluateFreshness({ nowMs: Date.now(), latestSuccessAt: success, latestLastSeenAt: lastSeen })
  lines.push(`Expected Monday's scrape of ${v.expectedSince} or later.`)
  lines.push(`Latest successful scrape: ${success ?? 'none'} (run #${s[0]?.id ?? '—'}). Newest published race row: ${lastSeen ?? 'none'}.`)
  const run = latest[0]
  if (run && run.status !== 'success') {
    lines.push(`Most recent run #${run.id} (${run.run_at}) is '${run.status}': ${String(run.error_message || '').slice(0, 400)}`)
  }
  errors.push(...v.failures)
}

async function delivery(base, key) {
  // Latest successful run that CHANGED data — only those request a rebuild.
  const changing = await getJson(
    base, key,
    'scrape_runs?select=id,run_at,added,changed,removed&source=eq.ultrescatalunya&status=eq.success&or=(added.gt.0,changed.gt.0,removed.gt.0)&order=run_at.desc&limit=1',
  )
  const changedAt = changing[0]?.run_at ?? null
  const res = await fetch(`${SITE_URL}/`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`site homepage → HTTP ${res.status}`)
  const footerDate = parseFooterDate(await res.text())
  const v = evaluateSiteDelivery({ nowMs: Date.now(), latestChangingSuccessAt: changedAt, footerDate })
  lines.push(`Latest data-changing scrape: ${changedAt ?? 'none'} (run #${changing[0]?.id ?? '—'}). Site footer: Last updated ${footerDate ?? 'unreadable'}.`)
  if (v.note) lines.push(v.note)
  errors.push(...v.failures)
}

async function upkeep(base, key) {
  const s = await getJson(base, key, 'scrape_runs?select=id,run_at,diff_report&source=eq.ultrescatalunya&status=eq.success&order=id.desc&limit=1')
  let refreshBy = null
  try {
    refreshBy = JSON.parse(s[0]?.diff_report || 'null')?.validation?.stats?.golden_refresh_by ?? null
  } catch { /* legacy non-JSON */ }
  const v = evaluateGoldenRefresh({ nowMs: Date.now(), refreshBy })
  lines.push(`Golden references refresh-by: ${refreshBy ?? 'not recorded'} (run #${s[0]?.id ?? '—'}).`)
  if (v.note) lines.push(v.note)
  errors.push(...v.failures)
}

async function main() {
  const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '')
  const key = process.env.SUPABASE_ANON_KEY || ''
  if (!base || !key) {
    errors.push('SUPABASE_URL and/or SUPABASE_ANON_KEY not set (GitHub repo variables) — cannot check')
    return
  }
  if (MODE === 'publication') return publication(base, key)
  if (MODE === 'delivery') return delivery(base, key)
  if (MODE === 'upkeep') return upkeep(base, key)
  errors.push(`unknown mode "${MODE}" (expected publication | delivery | upkeep)`)
}

await main().catch((e) => errors.push(`${MODE} check failed: ${e instanceof Error ? e.message : String(e)}`))

for (const e of errors) console.log(`::error::${e.replace(/\n/g, ' ')}`)
for (const l of lines) console.log(l)
const title = MODE === 'upkeep'
  ? (errors.length ? '## ⚠️ trailraces.cat upkeep needed' : '## ✅ trailraces.cat upkeep: nothing due')
  : MODE === 'delivery'
  ? (errors.length ? '## ❌ trailraces.cat site has NOT received the latest data' : '## ✅ trailraces.cat site shows the latest data')
  : (errors.length ? '## ❌ Monday scrape is NOT published' : '## ✅ Monday scrape is published')
const summary = [title, ...lines.map((l) => `- ${l}`), ...errors.map((e) => `- **Error:** ${e}`)].join('\n')
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
process.exit(errors.length ? 1 : 0)
