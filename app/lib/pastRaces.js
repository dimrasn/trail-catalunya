// Past and unlisted race pages — pure helpers, mirrored by pastRaces.test.mjs.
//
// Why this exists (2026-11-02): a race page that was published, indexed by
// Google and fetched by name by ChatGPT/Claude/Perplexity went 404 the Monday
// after its event, because `races.js` drops REMOVED rows and the page used
// `dynamicParams = false`. 90 such URLs still drew ~1,000 bot fetches in the
// 30 days after they died. The fix keeps every URL that was ever public alive,
// and says plainly on the page that the edition is over or no longer listed.

// First day race pages were public (trailraces.cat went live 2026-08-20). A
// REMOVED event last seen before this never had a URL, so we do not mint one:
// a page that never existed is new thin content, not a kept promise.
export const SITE_LAUNCH_ISO = '2026-08-20'

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

// Loose slug identity: case, accents and every non-alphanumeric dropped, so
// "moontrail-llavaneres", "Moon_Trail Llavaneres" and "moon-trail-llavaneres"
// are the same key. Assistants guess slugs; a guessed 404 is a lost answer.
export function normalizeSlug(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

// The one id a mistyped slug unambiguously means, else null (never guess
// between two candidates — a wrong redirect is worse than a 404).
export function resolveSlugAlias(slug, ids) {
  const key = normalizeSlug(slug)
  if (!key) return null
  const hits = []
  for (const id of ids || []) {
    if (id === slug) return null // an exact id is not an alias
    if (normalizeSlug(id) === key) hits.push(id)
  }
  return hits.length === 1 ? hits[0] : null
}

// What a page that is not a live listing should say about itself:
//   'suspended' — the source marks it SUSPESA (suspended); we relay, not interpret.
//   'past'      — the listed date (or multi-day end) is behind us. We say "listed
//                 for <date>, which has passed", never "took place": weekly scrapes
//                 (and a 5-week freeze in Oct 2026) mean we cannot tell a race that
//                 ran from one the source swapped for a new listing (Tap Trail →
//                 Tap Trail Cassà, 2026).
//   'unlisted'  — the source dropped it while its date was still ahead or unknown:
//                 cancelled, moved or renamed; we do not know which.
//   null        — a live listing.
export function pastKind(race, today) {
  if (race.status === 'SUSPESA') return 'suspended'
  const end = race.dateEnd || race.date
  if (end && end < today) return 'past'
  if (race.status === 'REMOVED') return 'unlisted'
  return null
}

// Keep only removed events that (a) had a public URL — last seen on or after
// launch — and (b) do not collide with a live event, by grouping key or by id.
// A live event always wins its URL.
export function keepRetiredEvents(removedEvents, liveEvents, launchISO = SITE_LAUNCH_ISO) {
  const liveKeys = new Set(liveEvents.map(e => `${(e.url || '').trim()}::${(e.town || '').trim()}`))
  const liveIds = new Set(liveEvents.map(e => e.id))
  return removedEvents.filter(e => {
    if (!e.lastSeen || e.lastSeen.slice(0, 10) < launchISO) return false
    if (liveKeys.has(`${(e.url || '').trim()}::${(e.town || '').trim()}`)) return false
    if (liveIds.has(e.id)) return false
    return true
  })
}
