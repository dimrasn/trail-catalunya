// Server-side data layer: fetch races from Supabase at build time,
// collapse one-row-per-distance into one-event-per-card with a
// `distances[]` array (matching the existing UI shape), and join
// drive times from the JSON cache.
//
// This module is imported by app/page.js. With Next.js's default
// caching for fetch and the `revalidate` export below, the page is
// statically generated at build time. The Vercel deploy hook (fired
// by the Edge Function after a scrape) re-runs the build, so users
// always see data within a few minutes of the latest scrape.

import { createClient } from '@supabase/supabase-js'
import driveTimes from '@/data/towns-drive-times.json'
import townsGeocoded from '@/data/towns-geocoded.json'
import { enrichmentForDisplay } from './enrichment.js'
import { expectedMonthFromRows } from './format.js'
import { tasteForDisplay, tasteSummary, tasteFlags, kidsFromTaste } from './taste.js'
import { batchAppliesTo } from './edition.js'
import { keepRetiredEvents, SITE_LAUNCH_ISO } from './pastRaces.js'
import { fetchAllRows } from './supabasePaging.js'
// Canonical taste artifact (plan v3, KTD1 — committed JSON bundled into the site
// build; the MCP bundles the same file). Keyed by race_url::town.
import tasteProfiles from '../../docs/enrichment/2026-batch/parsed/taste.json'
// Reviewed route maps (Codex-approved 2026-08-27; socials shelved). Keyed by
// source_url::town, attached event-level. A route map, not "the" course — the UI says
// to confirm the exact course on the official site.
import raceRoutes from '../../docs/enrichment/2026-batch/routes.json'
// Town corrections applied at grouping so they survive the weekly scrape:
// canonicalTown merges spelling variants of one town into one event; provinceFor
// overrides a wrong scraped province. Mirror of supabase/functions/mcp/grouping.ts.
import townCorrections from '../../data/town-corrections.json'

function canonicalTown(t) {
  return townCorrections[t]?.canonical || t
}
function provinceFor(rawTown, fallback) {
  return (townCorrections[rawTown]?.province ||
    townCorrections[canonicalTown(rawTown)]?.province || fallback)
}

const tasteByEvent = new Map(
  (tasteProfiles || []).map(p => [`${(p.url || '').trim()}::${(p.town || '').trim()}`, p]),
)

const routesByEvent = new Map(
  ((raceRoutes && raceRoutes.races) || []).map(r => [
    `${(r.source_url || '').trim()}::${(r.town || '').trim()}`,
    (r.tracks || []).map(t => t.url),
  ]),
)

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

const KIDS_KEYWORDS = [
  'cadet', 'juvenil', 'junior', 'jove', 'nens', 'mini',
  'infant', 'kids', 'escolar', 'benjamí', 'aleví', 'prebenjamí',
]

function isKidsName(name) {
  const lower = name.toLowerCase()
  return KIDS_KEYWORDS.some(k => lower.includes(k))
}

function slugify(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// Tiny deterministic hash (djb2 \u2192 base36) to disambiguate event ids when
// name + town collide but the URL differs.
function shortHash(s) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36).slice(0, 6)
}

// Parse the multi-day end date from a date_display string like
// "11-12/04/2026" or "29/8-05/09/2026". Returns YYYY-MM-DD or null.
function parseDateEnd(dateDisplay, dateIso) {
  if (!dateDisplay || !dateIso) return null
  const s = dateDisplay.trim()
  const year = dateIso.slice(0, 4)

  // Cross-month: "29/8-05/09/2026"
  let m = s.match(/^(\d{1,2})\/(\d{1,2})-(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) {
    const [, , , d2, mo2, y] = m
    return `${y}-${String(parseInt(mo2)).padStart(2, '0')}-${String(parseInt(d2)).padStart(2, '0')}`
  }

  // Same-month: "11-12/04/2026"
  m = s.match(/^(\d{1,2})-(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) {
    const [, , d2, mo, y] = m
    return `${y}-${String(parseInt(mo)).padStart(2, '0')}-${String(parseInt(d2)).padStart(2, '0')}`
  }

  return null
}

// Parse a price text like "23€", "ESGOTADES", "" into a number or null.
function parsePrice(priceStr) {
  if (!priceStr || !priceStr.trim()) return null
  const s = priceStr.trim().toUpperCase()
  if (s.includes('ESGOTADES') || s.includes('SOLD OUT') || s.includes('ESGOTAT')) return null
  const cleaned = priceStr.replace(/[€\s]/g, '').replace(',', '.')
  const n = parseFloat(cleaned)
  return Number.isNaN(n) ? null : n
}

// Group DB rows (one row = one race × one distance) into events
// (one event = one race; multiple distances inside).
//
// Grouping key: (race_url, town) — same as parse-csv.py used to do for
// the static races.json. Two distances of "Volta a Peramola" in Peramola
// with the same URL collapse into a single card with multiple chips.
// `reservedIds` lets a second grouping pass (retired races, see getRetiredRaces)
// never steal a slug from the live pass: a live event always keeps its URL.
function groupRowsIntoEvents(rows, reservedIds = []) {
  const groups = new Map()
  const order = []

  for (const row of rows) {
    const url = (row.race_url || '').trim()
    // Canonical town so spelling variants of one town merge into one event.
    const town = canonicalTown((row.town || '').trim())
    const key = `${url}::${town}`
    if (!groups.has(key)) {
      groups.set(key, [])
      order.push(key)
    }
    groups.get(key).push(row)
  }

  const usedIds = new Set(reservedIds)
  const events = []

  for (const key of order) {
    const groupRows = groups.get(key)

    // Pick the canonical event name: first non-kids row, else first row.
    const mainRows = groupRows.filter(r => !isKidsName(r.race_name || ''))
    const eventName = ((mainRows[0] || groupRows[0]).race_name || '').trim()
    const rawTown = (groupRows[0].town || '').trim()
    const province = provinceFor(rawTown, ((mainRows[0] || groupRows[0]).province || '').trim())
    const url = (groupRows[0].race_url || '').trim()
    const town = canonicalTown(rawTown)

    // Pick the first non-null date for the event-level date.
    let dateIso = null
    let dateEndIso = null
    let dateDisplay = null
    for (const r of groupRows) {
      if (r.date) {
        dateIso = r.date
        dateDisplay = r.date_display
        dateEndIso = parseDateEnd(r.date_display || '', r.date)
        break
      }
    }

    // No exact date, but the source still tells us the month — every dateless
    // row carries month_num + year. Surfacing "expected September 2026" beats
    // "To be announced"; it is an EXPECTATION, never a date (docs/rules.md R6),
    // so it is kept in its own fields and never written into `date`.
    //
    // Published ONLY when the source agrees with itself (R6, amended
    // 2026-08-23 after audit). Three ways it can disagree, all suppressed:
    //   - month_num out of range, or year absent;
    //   - rows within one event naming different months/years;
    //   - date_display carrying a bare year that contradicts `year`
    //     (live: Radikal Estana says month "Agost 2026" but date_display "2027").
    // 4 of 91 events tripped the last check when this was written.
    let expectedMonth = null
    let expectedYear = null
    if (!dateIso) {
      const em = expectedMonthFromRows(groupRows)
      if (em) {
        expectedMonth = em.month
        expectedYear = em.year
      }
    }

    // Detect status flags.
    let soldOut = false
    let kidsRun = false

    // Build the distances[] array.
    const distances = []
    for (const r of groupRows) {
      const rowName = (r.race_name || '').trim()
      if (isKidsName(rowName)) kidsRun = true

      if (r.distance_km == null || r.distance_km === '') continue

      // Supabase numerics come back as strings — normalize to numbers.
      const km = typeof r.distance_km === 'string' ? parseFloat(r.distance_km) : r.distance_km
      if (Number.isNaN(km)) continue

      const elev =
        r.elevation_m == null || r.elevation_m === ''
          ? null
          : (typeof r.elevation_m === 'string' ? parseInt(r.elevation_m) : r.elevation_m)

      const price = parsePrice(r.price)
      if (r.status === 'SOLD_OUT' || (r.price && r.price.toUpperCase().includes('ESGOTADES'))) {
        soldOut = true
      }

      const dist = { km }
      if (elev != null && !Number.isNaN(elev)) dist.elevationGain = elev
      if (price != null) dist.price = price
      if (rowName && rowName !== eventName) dist.variantName = rowName

      distances.push(dist)
    }

    // Sort distances longest first.
    distances.sort((a, b) => b.km - a.km)

    // Stable, unique id: fall back to town slug, then a URL hash, when the
    // base slug is taken (same name+town, different URL would otherwise collide).
    let id = slugify(eventName)
    if (usedIds.has(id)) {
      const withTown = `${id}-${slugify(town)}`
      id = usedIds.has(withTown) ? `${withTown}-${shortHash(url)}` : withTown
    }
    usedIds.add(id)

    // Drive time and lat/lng from the JSON caches.
    const driveMinutes = driveTimes[town] ?? null
    const geo = townsGeocoded[town] || null

    const event = {
      id,
      name: eventName,
      url,
      date: dateIso,
      town,
      province,
      status: groupRows[0].status,
      distances,
    }
    if (dateEndIso) event.dateEnd = dateEndIso
    if (expectedMonth != null) {
      event.expectedMonth = expectedMonth
      event.expectedYear = expectedYear
    }
    if (driveMinutes != null) event.driveMinutes = driveMinutes
    if (geo) {
      event.lat = geo.lat
      event.lng = geo.lng
    }
    if (soldOut) event.soldOut = true
    if (kidsRun) event.kidsRun = true
    // When the scraper last saw any row of this event — the honest "as of"
    // for a retired page, and the gate that keeps never-public events unminted.
    const lastSeen = groupRows.reduce(
      (m, r) => (r.last_seen && (!m || r.last_seen > m) ? r.last_seen : m), null)
    if (lastSeen) event.lastSeen = lastSeen

    events.push(event)
  }

  // Sort: dated events first (chronologically), TBD at the end.
  events.sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date)
    if (a.date) return -1
    if (b.date) return 1
    return a.name.localeCompare(b.name)
  })

  return events
}

export async function getRaces() {
  // Fail loud during build if env vars aren't set, rather than silently
  // shipping an empty page.
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set for the build',
    )
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  })

  // Pull every active row in one shot. ~700 rows is fine to fetch at
  // build time. Skip status=REMOVED — those are deletions we shouldn't
  // surface anymore.
  const { data, error } = await supabase
    .from('races')
    .select('*')
    .eq('source', 'ultrescatalunya')
    .neq('status', 'REMOVED')
    .neq('status', 'SUSPESA')

  if (error) throw new Error(`Supabase fetch failed: ${error.message}`)

  const events = groupRowsIntoEvents(data || [])

  // Attach the taste layer (Slice 1) at the (race_url, town) grain. Missing
  // profile is non-fatal — the page renders fine without it (degrade-to-today).
  let tasteJoins = 0
  for (const ev of events) {
    // 2026-batch data only for 2026 editions (app/lib/edition.js).
    if (!batchAppliesTo(ev)) continue
    const profile = tasteByEvent.get(`${(ev.url || '').trim()}::${(ev.town || '').trim()}`)
    const t = tasteForDisplay(profile)
    if (t) { ev.taste = t; tasteJoins++ }
    // Compact, claim-tagged projection for the AI handoff (Step 3 / review #6) —
    // the SITE mirror of the MCP list projection. Computed from the raw profile
    // here so the raw taste (and its evidence) never ships to the client.
    const summary = tasteSummary(profile)
    if (summary) ev.tasteSummary = summary
    const flags = tasteFlags(profile)
    if (flags) ev.tasteFlags = flags
    // Backfill kidsRun from an organizer-stated kids race the race NAME misses.
    if (!ev.kidsRun && kidsFromTaste(profile)) ev.kidsRun = true
  }
  if (process.env.NODE_ENV !== 'production' || process.env.TASTE_JOIN_LOG) {
    console.log(`[taste] ${tasteJoins} of ${events.length} events joined a taste profile (${tasteByEvent.size} profiles available)`)
  }

  // Attach reviewed route maps (event-level; several = the different distances).
  for (const ev of events) {
    if (!batchAppliesTo(ev)) continue
    const routes = routesByEvent.get(`${(ev.url || '').trim()}::${(ev.town || '').trim()}`)
    if (routes && routes.length) ev.routes = routes
  }

  // Attach enriched stable facts (Phase 2a) at the event grain (race_url, town).
  // Missing table or rows is non-fatal — the site renders fine without them.
  const { data: enrichRows } = await supabase
    .from('race_enrichment')
    .select('race_url, town, start_time, price, confirmed_status')
  if (enrichRows && enrichRows.length > 0) {
    const byEvent = new Map(
      enrichRows.map(r => [`${(r.race_url || '').trim()}::${(r.town || '').trim()}`, r]),
    )
    for (const ev of events) {
      const display = enrichmentForDisplay(byEvent.get(`${ev.url}::${ev.town}`))
      if (display) ev.enrichment = display
    }
  }

  return events
}

// Get the timestamp of the most recent successful scrape, used in the
// footer's "Last updated" label so users can see how fresh the data is.
// Retired races: events the source calendar has dropped (status REMOVED) or
// marks suspended (SUSPESA) whose page was public at some point — so their URLs
// keep answering instead of 404ing the week after the event. They never appear on the homepage; they
// exist for the people and assistants who arrive by name. Rules in
// app/lib/pastRaces.js; the page says "past edition" / "no longer listed".
export async function getRetiredRaces(liveEvents) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set for the build',
    )
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  })
  // Paged: the API caps a request at 1,000 rows and cuts silently. Retired rows
  // only ever grow (335 on 2026-12-25, ~512 after the 2026 calendar retires,
  // past 1,000 once 2027 does), so this read walks every page. An error on any
  // page throws.
  //
  // The ORDER decides page addresses, so do not change it casually. Row order
  // picks an event's name (first non-kids row) and which of two same-named
  // events gets the bare slug. Rule: the event seen most recently keeps the
  // address (last_seen, newest first); inside an event, rows follow the calendar
  // (date) like the live listing did; race_hash (the primary key) breaks ties so
  // pages never overlap. Checked 2026-12-25 against production: this order keeps
  // 147 of 149 retired addresses and every address the 2026 rows hold today,
  // where a plain race_hash order moved 5 and broke one live address at rollover.
  const data = await fetchAllRows((from, to) => supabase
    .from('races')
    .select('*')
    .eq('source', 'ultrescatalunya')
    .in('status', ['REMOVED', 'SUSPESA'])
    .gte('last_seen', SITE_LAUNCH_ISO)
    .order('last_seen', { ascending: false })
    .order('date', { ascending: true, nullsFirst: false })
    .order('race_hash', { ascending: true })
    .range(from, to))

  const grouped = groupRowsIntoEvents(data, liveEvents.map(e => e.id))
  const retired = keepRetiredEvents(grouped, liveEvents)
  for (const ev of retired) {
    // 2026-batch data only for 2026 editions (app/lib/edition.js) — same gate
    // as the live pass, so a retired 2027 page never inherits 2026 taste notes.
    if (!batchAppliesTo(ev)) continue
    const t = tasteForDisplay(tasteByEvent.get(`${(ev.url || '').trim()}::${(ev.town || '').trim()}`))
    if (t) ev.taste = t
  }
  return retired
}

export async function getLastUpdated() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  })

  const { data } = await supabase
    .from('scrape_runs')
    .select('run_at')
    .eq('source', 'ultrescatalunya')
    .eq('status', 'success')
    .order('run_at', { ascending: false })
    .limit(1)

  return data?.[0]?.run_at || null
}
